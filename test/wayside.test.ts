import assert from 'node:assert/strict'
import test from 'node:test'
import { signedDistance } from '../src/core/collision'
import { buildLand, ground } from '../src/core/land'
import { dist, offset } from '../src/core/math'
import { ObjectMap } from '../src/core/objects'
import { panoramas } from '../src/core/panorama'
import { citizens } from '../src/core/residents'
import { nearestRoad, spawn } from '../src/core/roads'
import { waysideRadii } from '../src/core/wayside'
import { REGIONS, regionAt } from '../src/core/world'
import { gateways } from '../src/game/data'
import { waysideModels } from '../src/view/wayside'

buildLand()
const map = new ObjectMap()
const art = waysideModels()
const sites = map.props.filter(p => waysideRadii[p.kind])
const all = map.props.filter(p => art.kit[p.kind])

test('scenic details frame all photo stops, island approaches and workbenches without changing the cove', () => {
  assert.equal(sites.filter(p => p.kind === 'wayCamera').length, panoramas.length)
  for (const [region] of REGIONS.entries()) {
    const items = sites.filter(q => regionAt(q.x, q.z) === region)
    assert.ok(items.length >= 8)
    assert.ok(items.some(p => p.kind === 'wayCamera' && dist(p, panoramas[region].pose) < 22))
    assert.ok(items.some(p => dist(p, gateways[region]) < 36))
    if (region) assert.ok(items.some(p => dist(p, citizens[region].pose) < 12))
  }
  assert.ok(sites.filter(p => nearestRoad(p).road.id === 'AB').length >= 7)
  const shore = sites.filter(p => p.kind === 'wayHarbour' && nearestRoad(p).road.id === 'AB')
  assert.ok(shore.length >= 1 && shore.every(p => nearestRoad(p).side < 0))
  assert.ok(all.every(p => dist(p, spawn) > 46))
})

test('portable roadside gear never adds a wall, blocks a route or overlaps a resident or a patrol stop', () => {
  for (const p of all) {
    const r = waysideRadii[p.kind],
      size = (r ?? 0.665) * p.s
    const road = nearestRoad(p)
    assert.ok(road.error >= road.road.width / 2 + size + 0.46, p.kind)
    assert.equal(p.y, ground(p.x, p.z))
    assert.ok(map.living.every(q => dist(p, q) > 17 + size))
    const image = panoramas[regionAt(p.x, p.z)]
    if (dist(p, image.pose) < 42) {
      const dx = p.x - image.pose.x,
        dz = p.z - image.pose.z
      const norm = dist(image.pose, image.center)
      const x = (image.center.x - image.pose.x) / norm,
        z = (image.center.z - image.pose.z) / norm
      assert.ok(dx * x + dz * z <= -image.camera.back - 3 || Math.abs(dx * z - dz * x) >= size + 3.41)
    }
    for (const { pose, stop } of citizens) {
      assert.ok(dist(p, pose) > size + 1.68 && dist(p, stop) > size + 3.92)
      assert.ok(dist(p, offset(pose, pose.h, -0.936, -0.236)) > size + 1.26)
      assert.ok(dist(p, offset(pose, pose.h, 1.87, -1.39)) > size + 1.23)
    }
    map.around(p.x, p.z, b => assert.ok(signedDistance(b, p.x, p.z) > size + 0.38))
    if (r) {
      assert.ok(p.looseId !== undefined)
      assert.equal(map.loose.items[p.looseId].motion, 'skid')
    } else assert.equal(p.looseId, undefined)
  }
})

test('each travel prop has a warm insert, contact shadow and bounded footprint', () => {
  for (const [name, k] of Object.entries(art.kit)) {
    const r = waysideRadii[name]
    const lit = art.emission[name]
    if (r) assert.ok(lit.p.length > 0 && art.shadows[name] > r * 2)
    assert.ok(art.ranges[name] <= 110)
    const vertices = k.p.concat(lit?.p ?? [])
    assert.ok(vertices.length / 9 < (r ? 1800 : 340))
    for (let i = 0; i < vertices.length; i += 3) {
      assert.ok(Math.hypot(vertices[i], vertices[i + 2]) <= (r ?? 0.665), name)
      assert.ok(vertices[i + 1] < (r ? 1.87 : 0.55), name)
    }
  }
})
