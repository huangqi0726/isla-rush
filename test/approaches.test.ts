import test from 'node:test'
import assert from 'node:assert/strict'
import { routeToPoint, snapField } from '../src/core/approaches'
import { routeAcrossTerrain, wildPlaces } from '../src/core/backcountry'
import { contact, hulls } from '../src/core/collision'
import { ground } from '../src/core/land'
import { dist, type Point } from '../src/core/math'
import { ObjectMap } from '../src/core/objects'
import { crater, springs } from '../src/core/outer-islands'
import { nearestRoad, roadById, subpath, type Path } from '../src/core/roads'
import { gateways } from '../src/game/data'
import { Simulation } from '../src/game/sim'
import { fieldDrive } from './wild-driver'

const sim = new Simulation()
sim.locals = []
sim.save.prefs.flow = 0
const map = sim.map
const island = wildPlaces.find(p => p.kind === 'tide')!

function routeCheck(path: Path, world: ObjectMap) {
  for (let s = 0; s < path.length; s += 1.36) {
    const p = path.at(s),
      y = ground(p.x, p.z)
    assert.ok(y > -0.37, 'deep water at ' + p.x + ', ' + p.z)
    world.around(p.x, p.z, o => {
      if (y + hulls[2].height >= o.from) assert.ok(!contact(p, hulls[2], o), o.kind + ' at ' + p.x + ', ' + p.z)
    })
  }
}

function driveEnds(from: Point, destination: Point, margin: number) {
  const route = routeToPoint(from, destination, map),
    end = route.points.at(-1)!
  assert.ok(dist(end, destination) <= margin)
  const back = routeToPoint(end, from, map)
  assert.ok(dist(back.points[0], end) < 0.01)
  for (const section of [
    subpath(route, Math.max(0, route.length - 470), route.length),
    subpath(back, 0, Math.min(470, back.length)),
  ]) {
    routeCheck(section, map)
    const run = fieldDrive(sim, section)
    assert.ok(run.metres < 5.25 && !run.hits && !run.recovery, JSON.stringify({ destination, run }))
  }
}

test('Equivalent coordinates select the original route, including both tidal approaches', () => {
  for (const place of wildPlaces) {
    const { x, z } = place.pose
    assert.equal(snapField({ x, z }), place)
    assert.equal(snapField({ x: x + 23, z }), place)
    const from = gateways[place.region]
    const route = routeToPoint(from, { x, z }, map)
    assert.deepEqual(route.points, routeAcrossTerrain(from, place.pose).points, place.name)
  }
  assert.equal(snapField({ x: island.pose.x + 64, z: island.pose.z }), island)
  assert.equal(snapField({ x: island.pose.x + 66, z: island.pose.z }), undefined)
  for (const p of island.paths) {
    const route = routeToPoint(p.at(0), { x: island.pose.x + 20, z: island.pose.z }, map)
    assert.ok(Math.abs(route.length - p.length) < 0.05)
    routeCheck(route, map)
  }
})

test('Normal road navigation and clear off-road connectors stay unchanged', () => {
  for (const [from, to] of [
    [gateways[5], gateways[6]],
    [roadById.AB.at(22), roadById.AB.at(190)],
    [gateways[6], springs],
  ]) {
    assert.deepEqual(routeToPoint(from, to, map).points, routeAcrossTerrain(from, to).points)
  }
})

test('Map clicks on both sides of the tidal islet remain drivable at high and low water', () => {
  for (const light of [0, 3]) {
    sim.save.prefs.light = light
    for (const p of [
      { x: 3156, z: 3599 },
      { x: 3294, z: 3598 },
      { x: 3045, z: 3554 },
      { x: 3427, z: 3555 },
    ]) {
      driveEnds(gateways[6], p, 0.01)
    }
  }
})

test('The route reaches the banks beside all three valley bridges without crossing a bridge rail', () => {
  for (const p of [
    { x: -3005, z: -3504 },
    { x: -2949, z: -2566 },
    { x: -2961, z: -1827 },
  ]) {
    assert.ok(nearestRoad(p).error > 18)
    driveEnds(gateways[5], p, 8)
  }
})

test('Clicks on lava and buildings finish at a safe stopping position', () => {
  const lookout = wildPlaces.find(p => p.kind === 'crater')!
  const route = routeToPoint(gateways[6], crater, map)
  assert.ok(dist(route.points.at(-1)!, lookout.pose) < 0.01)
  routeCheck(route, map)
  const barn = map.obstacles.find(o => o.kind === 'daleBarn')!
  const target = routeToPoint(gateways[5], barn, map)
  const end = target.points.at(-1)!
  assert.ok(dist(barn, end) < 18 && !contact(end, hulls[2], barn))
  routeCheck(target, map)
})

test('Local search can leave a three-sided enclosure and has a bounded fallback for a sealed one', () => {
  const world = new ObjectMap()
  const p = { x: 2140, z: 3484 }
  for (const side of [-1, 1]) {
    const z = p.z + side * 14
    world.addWall({ x: p.x - 24, z }, { x: p.x + 24, z }, 0.4, 'test fence', 2)
  }
  const close = (x: number) => world.addWall({ x, z: p.z - 14 }, { x, z: p.z + 14 }, 0.4, 'test fence', 2)
  close(p.x - 24)
  const around = world.around.bind(world)
  let probes = 0
  world.around = (...args) => {
    probes++
    around(...args)
  }
  const route = routeToPoint(gateways[6], p, world)
  assert.ok(probes <= 9000)
  assert.ok(dist(p, route.points.at(-1)!) < 0.01)
  routeCheck(route, world)
  const local = new Simulation(undefined, world)
  local.locals = []
  const drive = fieldDrive(local, subpath(route, route.length - 380, route.length))
  assert.ok(drive.metres < 5.25 && !drive.hits && !drive.recovery)
  close(p.x + 24)
  probes = 0
  const safe = routeToPoint(gateways[6], p, world)
  assert.ok(probes <= 9000)
  assert.ok(nearestRoad(safe.points.at(-1)!).error < 0.01)
  routeCheck(safe, world)
})
