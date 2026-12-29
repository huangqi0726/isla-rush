import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { hulls } from '../src/core/collision'
import { spawn } from '../src/core/roads'
import { driver, toLocal } from '../src/game/drive'
import type { Simulation } from '../src/game/sim'
import { Effects } from '../src/view/actors'
import {
  collisionMaterial,
  impactLevel,
  impactPan,
  impactPoint,
  renderImpact,
  scrapeLevel,
} from '../src/game/contact-feedback'

test('Metal, bodywork, stone, timber and hay have distinct damped, bounded impact sounds', () => {
  const kinds = ['bridge-rail', 'vehicle', 'basaltCrown', 'daleBeech', 'hay'].map(collisionMaterial)
  assert.deepEqual(kinds, ['metal', 'vehicle', 'stone', 'wood', 'soft'])
  const signals = kinds.map(kind => {
    const soft = impactLevel(3, kind),
      hard = impactLevel(30, kind)
    assert.ok(soft.gain < hard.gain && soft.cutoff < hard.cutoff && soft.count === 0)
    assert.equal(hard.count, kind === 'soft' ? 0 : 6)
    const data = new Float32Array(7104)
    renderImpact(data, 24000, kind)
    assert.ok(data.every(v => Math.abs(v) < 1))
    assert.ok(data[0] === 0 && data.at(-1) === 0)
    const energy = (samples: Float32Array) => samples.reduce((total, x) => total + x * x, 0)
    const start = energy(data.slice(0, 2400))
    assert.ok(start > 1 && energy(data.slice(-2400)) < start * 0.002)
    return start
  })
  assert.equal(new Set(signals).size, 5)
})

test('Contact locations lie on each rotated hull and the stereo field follows the view', () => {
  const d = { ...driver(spawn), h: 1.376, pitch: 0, roll: 0 }
  for (const [model, body] of hulls.entries()) {
    for (const [side, end] of [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
      [0.6, 0.8],
    ]) {
      d.hitSide = side
      d.hitEnd = end
      const p = impactPoint(d, model),
        q = toLocal(d, p)
      const edge = Math.max(Math.abs(q.side) / body.width, Math.abs(q.along) / body.length)
      assert.ok(Math.abs(edge - 1) < 1e-8)
      assert.ok(Math.abs(q.side * end - q.along * side) < 1e-8)
      assert.ok(p.y > d.y && p.y < d.y + body.height)
    }
  }
  assert.ok(impactPan(d) > 0)
  assert.ok(impactPan(d, { x: -Math.cos(d.h), z: -Math.sin(d.h) }) < 0)
  d.speed = 38
  d.scrape = 0.86
  assert.ok(scrapeLevel(d) > 0.5)
  assert.equal(scrapeLevel({ ...d, speed: 0 }), 0)
  assert.equal(scrapeLevel({ ...d, flight: 1 }), 0)
})

test('Debris is bounded, starts at the struck edge and reuses the existing draw buffers', t => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => ({ getContext: () => ctx }) },
  })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'document', old)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  const scene = new T.Scene()
  const fx = new Effects(scene, new T.PerspectiveCamera())
  const d = { ...driver(spawn), speed: 37, impact: 3, hitSide: 1, hitKind: 'rail', h: 0, vel: 0, pitch: 0, roll: 0 }
  const sim = { car: d, cameraCut: 0, driving: true, climate: { wet: 0 }, save: { model: 2 } } as Simulation
  fx.fragment(d, 'crash')
  fx.update(sim, 0.016)
  assert.equal(fx.particles.length, 0)
  assert.equal(fx.mist.instanceMatrix.version + fx.dust.instanceMatrix.version, 0)
  d.impact = 32
  fx.fragment(d, 'crash')
  fx.fragment(d, 'crash')
  assert.equal(fx.particles.length, 6)
  const first = new Set(fx.particles)
  assert.ok(fx.particles.every(p => p.shape === 'spark' && p.x > d.x + 1.3 && p.vz < 2))
  fx.update(sim, 0.016)
  assert.equal(fx.dust.count, 6)
  assert.equal(fx.dust.instanceMatrix.updateRanges[0].count, 6 * 16)
  fx.update(sim, 0.52)
  assert.ok(!fx.dust.visible)
  d.hitKind = 'redwood'
  fx.fragment(d, 'crash')
  assert.equal(fx.particles.length, 6)
  assert.ok(fx.particles.every(p => first.has(p) && p.shape === 'chip'))
  sim.rewind = true
  fx.update(sim, 0.016)
  assert.equal(fx.particles.length, 0)
  assert.equal(scene.children.length, 3)
  sim.rewind = false
  d.hitKind = 'bridge-rail'
  d.scrape = 1
  for (let i = 0; i < 12; i++) fx.update(sim, 1 / 60)
  assert.ok(fx.dust.count >= 1 && fx.dust.count <= 3)
  d.scrape = 0
  d.drift = true
  fx.update(sim, 0.016)
  fx.count = 1199
  d.z -= 0.44
  fx.update(sim, 0.016)
  assert.equal(fx.rubber.count, 1200)
  assert.deepEqual(fx.rubber.instanceMatrix.updateRanges, [
    { start: 1199 * 16, count: 16 },
    { start: 0, count: 16 },
  ])
  const version = fx.rubber.instanceMatrix.version
  d.drift = false
  fx.update(sim, 0.016)
  assert.equal(fx.rubber.instanceMatrix.version, version)
})
