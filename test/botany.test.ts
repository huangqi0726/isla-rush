import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { botanicalDetail, cragMaterial } from '../src/view/botany'
import { templates } from '../src/view/models'
import { terrainProps } from '../src/view/wildlife'
import { highlandModels } from '../src/view/highlands'
import { calderaModels } from '../src/view/caldera'

const plants = { ...templates(), ...terrainProps(), ...highlandModels().kit, ...calderaModels().kit }
test('near foliage remains on the same model, rooted within its physical scale', () => {
  const heights: Record<string, number> = {
    palm: 9.75,
    datePalm: 8.71,
    emberPalm: 9.24,
    pine: 9.63,
    oak: 8.15,
    limeTree: 8.1,
    coralTree: 8.1,
    jacaranda: 8.02,
    redwood: 22.93,
    fir: 14.22,
    cedar: 10.7,
    birch: 13.35,
    aspen: 15.45,
    frostPine: 12.08,
    frostFir: 15.16,
    daleCypress: 11,
    daleBeech: 10.08,
  }
  for (const [name, height] of Object.entries(heights)) {
    const k = plants[name],
      detail = botanicalDetail(k)
    assert.ok(detail?.p.length, name)
    const g = k.geometry()
    g.computeBoundingBox()
    const bounds = g.boundingBox!
    assert.ok(bounds.min.y < 0 && Math.abs(bounds.max.y - height) < 0.851, name)
    assert.ok(k.p.length / 9 <= 1200, name)
    const vertices = detail.p
    bounds.expandByScalar(1.064)
    const v = new T.Vector3()
    for (let i = 0; i < vertices.length; i += 3) assert.ok(bounds.containsPoint(v.fromArray(vertices, i)), name)
    g.dispose()
  }
  assert.equal(botanicalDetail(plants.marker), undefined)
})
test('the island templates use finite, non-degenerate triangles at both scales', () => {
  for (const [name, kit] of Object.entries(plants)) {
    const detail = botanicalDetail(kit)
    if (!detail && !/^(grass|goldGrass|spire|granite|peak)/.test(name)) continue
    for (const k of [kit, detail]) {
      if (!k) continue
      assert.equal(k.p.length % 9, 0)
      assert.equal(k.p.length, k.n.length)
      assert.equal(k.p.length, k.c.length)
      assert.ok(k.p.every(Number.isFinite) && k.c.every(Number.isFinite), name)
      for (let i = 0; i < k.n.length; i += 9) assert.ok(Math.hypot(k.n[i], k.n[i + 1], k.n[i + 2]) > 0.99, name)
    }
  }
  assert.ok(plants.grass.p.length / 9 <= 36 && plants.goldGrass.p.length / 9 <= 36)
})
test('coastal cliffs respect live atmospheric fog without changing the shared road material', () => {
  const scene = new T.Scene()
  scene.fog = new T.FogExp2('#bae9eb', 0.0038)
  const m = cragMaterial(scene)
  assert.ok(m.outputNode && m.vertexColors && !m.fog)
  assert.equal(scene.fog.density, 0.0038)
  m.dispose()
})
