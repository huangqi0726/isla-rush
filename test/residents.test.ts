import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { contact, hulls, signedDistance } from '../src/core/collision'
import { ground, terrainY } from '../src/core/land'
import { dist, offset } from '../src/core/math'
import { citizens, fishingSpot } from '../src/core/residents'
import { nearestRoad, spawn } from '../src/core/roads'
import { REGIONS, regionAt } from '../src/core/world'
import { races } from '../src/game/data'
import { outposts } from '../src/game/journeys'
import { Simulation } from '../src/game/sim'
import { stopAt } from '../src/game/stops'
import { castMotion } from '../src/view/resident-fishing'
import { localWorkers, footway } from '../src/view/resident-routes'
import { residents } from '../src/view/residents'
import { Sidewalk } from '../src/view/sidewalk'

const sim = new Simulation()
const map = sim.map

test('seven working adults have a safe parking spot and a clear eye-level conversation', () => {
  assert.equal(citizens.length, REGIONS.length)
  assert.equal(new Set(citizens.map(q => q.name)).size, citizens.length)
  assert.equal(new Set(citizens.map(q => q.job)).size, citizens.length)
  for (const [i, c] of citizens.entries()) {
    const { pose, stop } = c
    assert.equal(c.region, i)
    assert.equal(regionAt(pose.x, pose.z), i)
    assert.equal(regionAt(stop.x, stop.z), i)
    assert.ok(dist(stop, pose) < 11, c.name)
    if (i) {
      const road = nearestRoad(stop)
      assert.ok(road.error >= road.road.width * 0.5 + 1.5, c.name)
      assert.ok(
        races.every(r => dist(stop, r.spawn) > 64),
        c.name
      )
      assert.ok(
        outposts.every(p => dist(p, stop) > 41),
        c.name
      )
    } else assert.equal(stop, spawn)
    assert.ok(!stopAt(stop))
    const y = ground(pose.x, pose.z)
    const eye = offset(pose, pose.h, 0.35, 2.45)
    assert.equal(map.sightline(pose, y + 1.42, eye, y + 1.58, 0.19), 1, c.name)
    map.around(pose.x, pose.z, o => assert.ok(signedDistance(o, pose.x, pose.z) > 0.83, c.name), 1)
    for (const hull of hulls) {
      map.around(stop.x, stop.z, o => assert.ok(!contact(stop, hull, o), c.name + ' ' + o.kind))
      for (const obj of map.loose.near(stop) ?? [])
        assert.ok(!contact(stop, hull, obj.shape), c.name + ' ' + obj.prop.kind)
    }
  }
})

test('workers use the edges of all 70 displays and leave the driving lane empty', () => {
  const workers = localWorkers(map)
  assert.ok(workers.some(w => w.stride > 0))
  for (const w of workers) assert.ok(footway(map, w))
  for (const site of map.living) {
    const staff = workers.filter(q => dist(site, q) < 14)
    assert.ok(staff.length > 0, site.name)
    for (const q of staff) {
      const lateral = (q.x - site.x) * Math.cos(site.h) + (q.z - site.z) * Math.sin(site.h)
      assert.ok(Math.abs(lateral) > 6, site.name)
    }
  }
})

test('the rod casts out over the sea and yields its exact tip and float to the fishing game', () => {
  const scene = new T.Scene(),
    people = residents(scene)
  const rod = scene.getObjectByName('pier-rod')!,
    line = scene.getObjectByName('angler-line')!
  const endpoint = () => rod.children[0].localToWorld(new T.Vector3(0, 0, 1))
  const { float, tip } = fishingSpot
  assert.ok(terrainY(float.x, float.z) < -2)
  assert.ok(terrainY(tip.x, tip.z) < -1.1)
  const point = new T.Vector3(tip.x, tip.y, tip.z)
  sim.teleport(spawn)
  sim.panel = null
  people.update(sim, 5)
  assert.ok(rod.visible && line.visible && point.distanceTo(endpoint()) < 1e-5)
  people.update(sim, 13.73)
  assert.ok(point.distanceTo(endpoint()) > 1.5)
  assert.ok(castMotion(14.29, false).air > 0.96)
  sim.panel = 'fishing'
  for (const t of [0, 5, 13.73, 14.7, 35.667]) {
    people.update(sim, t)
    assert.ok(rod.visible && !line.visible && point.distanceTo(endpoint()) < 1e-5)
  }
  sim.panel = null
})

test('one nearby host animates while distant groups stay hidden and yield to approaching cars', () => {
  const scene = new T.Scene(),
    people = new Sidewalk(scene, map)
  for (const c of citizens) {
    sim.teleport(c.stop)
    sim.panel = 'chat'
    sim.speaker = c.region
    const group = scene.getObjectByName('resident-' + c.region)!
    const pose = () => {
      scene.updateMatrixWorld(true)
      const state: number[] = []
      group.traverseVisible(o => state.push(...o.matrixWorld.elements))
      return state
    }
    people.update(sim, 4.24)
    assert.ok(group.visible)
    assert.equal(scene.children.filter(o => o.visible && o.name.startsWith('resident-')).length, 1)
    const first = pose()
    assert.ok(first.every(Number.isFinite))
    let triangles = 0
    group.traverseVisible(part => {
      if (part instanceof T.Mesh) triangles += part.geometry.getAttribute('position').count / 3
    })
    assert.ok(triangles > 0 && triangles < 5000, c.name)
    people.update(sim, 4.78)
    assert.notDeepEqual(pose(), first)
    people.update(sim, 4.24)
    assert.deepEqual(pose(), first)
    sim.panel = null
    sim.teleport(c.pose)
    people.update(sim, 4.35)
    assert.ok(!group.visible || !group.children[0].visible)
  }
  sim.teleport(spawn)
})

test('a visitor on foot can approach each host without triggering the vehicle avoidance pose', () => {
  const scene = new T.Scene(),
    people = residents(scene)
  const visitor = new Simulation(undefined, map)
  for (const c of citizens) {
    visitor.teleport(c.stop)
    assert.ok(visitor.toggleWalk(), c.name)
    const p = offset(c.pose, c.pose.h, 0, 1.02)
    visitor.car.x = p.x
    visitor.car.z = p.z
    people.update(visitor, 3.24)
    const group = scene.getObjectByName('resident-' + c.region)!
    assert.ok(group.visible && group.children.every(p => p.visible), c.name)
    assert.equal(group.children[0].position.lengthSq(), 0)
  }
})
