import test from 'node:test'
import assert from 'node:assert/strict'
import { driver } from '../src/game/drive'
import type { Simulation } from '../src/game/sim'
import { Motion } from '../src/view/motion'
import { FrameBudget, renderRatio } from '../src/view/resolution'

function scene() {
  const car = driver({ x: 0, z: 0, h: 0 })
  return { driving: true, cameraCut: 0, car, locals: [], rewind: false, run: null } as unknown as Simulation
}
test('rendering at 30/60/120/144Hz advances smoothly between fixed 100Hz samples without moving the physical car', () => {
  for (const rate of [30, 60, 120, 144]) {
    const s = scene(),
      m = new Motion()
    const d = s.car
    s.locals = [
      { x: 15, z: 5, h: 0 },
      { x: 936, z: 50, h: 0 },
    ] as typeof s.locals
    let accumulator = 0,
      previous = 0
    for (let frame = 0; frame < rate * 3; frame++) {
      accumulator += 1 / rate
      while (accumulator >= 0.01) {
        if (accumulator < 0.02) m.capture(s)
        d.x += 0.48
        s.locals[0].x += 0.48
        accumulator -= 0.01
      }
      const physical = d.x
      const view = m.sample(s, accumulator / 0.01)
      assert.equal(d.x, physical)
      if (frame >= 3) {
        assert.ok(Math.abs(view.car.x - previous - 48 / rate) < 1e-6, 'inconsistent frame at ' + rate)
        assert.ok(Math.abs(view.locals[0].x - view.car.x - 15) < 0.0001)
        assert.equal(view.locals.length, 1)
      }
      previous = view.car.x
    }
  }
})
test('camera cuts, rewinds and long warps never crossfade between locations', () => {
  const s = scene(),
    m = new Motion()
  m.capture(s)
  s.car.x = 800
  assert.equal(m.sample(s, 0.1), s)
  m.capture(s)
  s.car.x += 0.25
  s.cameraCut++
  assert.equal(m.sample(s, 0.1), s)
  m.capture(s)
  s.rewind = true
  assert.equal(m.sample(s, 0.2), s)
  s.rewind = false
  m.capture(s)
  s.car = driver({ x: 800, z: 0, h: 0 })
  assert.equal(m.sample(s, 0.7), s)
})
test('short stalls do not change quality. Persistent slow frames lower the balanced pixel budget and recover gradually', () => {
  const budget = new FrameBudget()
  for (let i = 0; i < 241; i++) budget.sample(i % 60 === 28 ? 0.064 : 1 / 60)
  assert.equal(budget.scale, 1)
  for (let i = 0; i < 360; i++) budget.sample(1 / 30)
  assert.ok(budget.scale < 0.85)
  for (let i = 0; i < 2700; i++) budget.sample(1 / 60)
  assert.equal(budget.scale, 1)
  assert.equal(renderRatio(1280, 720, 1, 1), 1)
  assert.equal(renderRatio(1280, 720, 1, 2, 0.77), 1.177)
  const r = renderRatio(3840, 2160, 1, 1)
  assert.ok(3840 * 2160 * r * r <= 2240001)
})
