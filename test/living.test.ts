import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { preserve } from '../src/core/backcountry'
import { signedDistance } from '../src/core/collision'
import { buildLand, terrainY } from '../src/core/land'
import { establishedPlaces, livingKinds, livingRadii } from '../src/core/living'
import { livingThemes, waystops } from '../src/core/living-sites'
import { dist, gridKey, type Point } from '../src/core/math'
import { ObjectMap } from '../src/core/objects'
import { roadById, roadNear, roads } from '../src/core/roads'
import { regionAt, REGIONS } from '../src/core/world'
import { boards, gateways, races, ramps, traps } from '../src/game/data'
import { adventures } from '../src/game/journeys'
import { livingLights, livingModels, livingMotion, livingShadows } from '../src/view/living'

buildLand()
const map = new ObjectMap()
const equipment = map.props.filter(p => p.kind.startsWith('living'))

test('named waystops cover every island and leave a ten metre lane through the displays', () => {
  assert.equal(waystops.length, 70)
  assert.equal(map.living.length, waystops.length)
  assert.equal(new Set(waystops.map(p => p.key)).size, waystops.length)
  assert.equal(new Set(waystops.map(p => p.name)).size, waystops.length)
  assert.equal(livingThemes.length, REGIONS.length)
  for (const id of REGIONS.keys()) {
    const island = map.living.filter(p => p.region === id)
    assert.ok(island.some(p => p.road && roadById[p.road].closest(p).error < 56))
    assert.ok(island.some(p => !p.road && !roadNear(p.x, p.z)))
  }
  for (const [i, p] of map.living.entries()) {
    assert.equal(regionAt(p.x, p.z), p.region)
    assert.equal(waystops[i].key, p.region + '.' + p.variant)
    assert.equal(dist(p, waystops[i].pose), 0)
    const nearby = equipment.filter(q => dist(p, q) < 13)
    assert.ok(nearby.length >= 8, p.name)
    for (const q of nearby) {
      const lateral = (q.x - p.x) * Math.cos(p.h) + (q.z - p.z) * Math.sin(p.h)
      assert.ok(Math.abs(lateral) - livingRadii[q.kind] * q.s >= 5, p.name + ' ' + q.kind)
    }
  }
})

test('equipment yields to vehicles and stays clear of roads, trailheads and collectibles', () => {
  const reserved = [
    ...boards,
    ...ramps.map(r => r[0]),
    ...gateways,
    ...traps.map(t => t.pose),
    ...races.map(r => r.spawn),
    ...adventures.flatMap(a => a.marks),
  ]
  assert.ok(!map.obstacles.some(p => p.kind.startsWith('living')))
  assert.deepEqual(new Set(equipment.map(p => p.kind)), new Set(livingKinds))
  for (const p of equipment) {
    const r = livingRadii[p.kind] * p.s
    const road = roadNear(p.x, p.z)
    assert.ok(!road || road.error > road.road.width * 0.5 + r + 2, p.kind)
    assert.ok(p.y > 1 && !preserve(p, r), p.kind)
    assert.ok(
      reserved.every(q => dist(p, q) > 36 + r),
      p.kind
    )
    map.around(p.x, p.z, o => assert.ok(signedDistance(o, p.x, p.z) > r, p.kind + ' ' + o.kind), r)
    assert.notEqual(p.looseId, undefined, p.kind)
    const loose = map.loose.items[p.looseId!]
    assert.equal(loose.prop, p)
    assert.equal(loose.shape.radius, r)
  }
})

// Keep the survey independent of the generator's spacing and random seed.
// A gap is a sample with no human activity within 120 metres, measured on
// the ground plane. This is a proximity survey, not a visibility estimate.
function coverage(features: Point[]) {
  const cells = new Map<number, Point[]>()
  for (const p of features) {
    const key = gridKey(p.x, p.z, 120)
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key)!.push(p)
  }
  return (p: Point) => {
    const key = gridKey(p.x, p.z, 120)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const row = cells.get(key + i * 4096 + j)
        if (row?.some(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 120 ** 2)) return true
      }
    return false
  }
}
test('new activity reduces gaps both along roads and in the backcountry', t => {
  const existing = coverage(establishedPlaces(map)),
    added = coverage(equipment)
  const road = { total: 0, before: 0, after: 0 },
    field = { ...road }
  function count(p: Point, survey: typeof road) {
    survey.total++
    if (existing(p)) return
    survey.before++
    if (!added(p)) survey.after++
  }
  for (const r of roads) if (!r.bridge) for (let s = 0; s < r.length; s += 20) count(r.at(s), road)
  for (let x = -4550; x < 4550; x += 55)
    for (let z = -4550; z < 4550; z += 55) {
      if (terrainY(x, z) > 1.4 && !roadNear(x, z)) count({ x, z }, field)
    }
  t.diagnostic(JSON.stringify({ road, field, equipment: equipment.length }))
  assert.ok(road.after < road.before * 0.34)
  assert.ok(field.after < field.before * 0.5)
})

test('discovery models, lights and contact shadows agree, and animation is bounded and culled', () => {
  const models = livingModels()
  assert.deepEqual(Object.keys(models).sort(), [...livingKinds].sort())
  assert.deepEqual(Object.keys(livingShadows).sort(), Object.keys(models).sort())
  for (const [kind, kit] of [...Object.entries(models), ...Object.entries(livingLights())]) {
    assert.ok(models[kind])
    assert.ok(kit.p.length > 0 && kit.p.length < 9 * 700, kind)
    assert.ok(kit.p.every(Number.isFinite) && kit.n.every(Number.isFinite) && kit.c.every(Number.isFinite))
  }
  const scene = new T.Scene(),
    motion = livingMotion(scene, map)
  const active = () => scene.children.filter(o => o.visible) as T.InstancedMesh[]
  for (const p of map.living) {
    motion.update(8, p, 0.92)
    const visible = active()
    assert.ok(visible.length >= 3 && visible.length <= 4, p.name)
    for (const m of visible) {
      assert.ok(m.count > 0 && m.count <= m.instanceMatrix.count)
      assert.ok(m.instanceMatrix.array.every(Number.isFinite))
    }
    const first = visible[0].instanceMatrix.array.slice()
    motion.update(8.6, p, 0.92)
    assert.notDeepEqual(visible[0].instanceMatrix.array, first)
    motion.update(8, p, 0.92)
    assert.deepEqual(visible[0].instanceMatrix.array, first)
  }
  motion.update(3, { x: 4600, z: -4600 }, 0)
  assert.equal(active().length, 0)
})
