import test from 'node:test'
import assert from 'node:assert/strict'
import { angle, dist, mod } from '../src/core/math'
import { carPair, hulls } from '../src/core/collision'
import { regionAt } from '../src/core/world'
import { roads, roadById, bridges, nodes, type Path } from '../src/core/roads'
import { traffic, clearTraffic, liveTraffic, civilHull } from '../src/game/explore'
import { driver } from '../src/game/drive'
import { signalPhase, schedule, cityLinks, laneSide } from '../src/game/commute'

function opposingPair(path: Path, station: number, offset: number) {
  const pool = traffic()
  return [1, -1].map(direction => {
    const prototype = pool.find(a => a.path === path && a.direction === direction)!
    const s = mod(station - direction * offset, path.length)
    const side = laneSide(path, s, 1),
      lane = direction * side * 2.765
    const p = path.at(s, lane)
    return {
      ...prototype,
      ...p,
      s,
      hand: Math.sign(side),
      lane,
      h: p.h + (direction < 0 ? Math.PI : 0),
      speed: 12,
      v: 12,
    }
  })
}
test('both directions serve every bridge and change driving side only at the five city approaches', () => {
  const cars = traffic()
  const paths = [...new Set(cars.map(a => a.path))]
  for (const road of bridges) {
    const p = road.at(road.length * 0.5)
    const crossing = paths.find(q => q.closest(p).error < 1)
    assert.ok(crossing, road.id)
    const pair = opposingPair(crossing, crossing.closest(p).s, 0)
    for (const a of pair) assert.ok(a.lane * a.direction > 2.7)
  }
  const links = paths.slice(-cityLinks.length)
  for (const [i, path] of links.entries())
    for (const name of cityLinks[i].slice(2) as string[]) {
      const [x, z] = nodes[name],
        station = path.closest({ x, z }).s
      const pair = opposingPair(path, station, 39)
      const hand = pair.map(a => a.hand)
      const viewer = driver({ x: x + 70, z: z + 42, h: 0 })
      for (let tick = 0; tick < 1230; tick++) {
        const old = pair.map(a => [a.lane, a.h])
        liveTraffic(pair, viewer, tick * 0.01, 0.01)
        for (const [n, a] of pair.entries()) {
          assert.ok(Math.abs(a.lane - old[n][0]) <= 0.039)
          assert.ok(Math.abs(angle(a.h - old[n][1])) < 0.024)
        }
        assert.ok(!carPair(pair[0], civilHull(pair[0].id), pair[1], civilHull(pair[1].id)), name)
      }
      for (const [n, a] of pair.entries()) {
        assert.equal(a.hand, -hand[n], name)
        assert.ok(a.lane * a.direction * a.hand > 2.5, name)
        assert.ok(a.speed > 4, name)
      }
    }
})

test('a pickup turning on a city bridge is given room without teleporting or stretching the lanes', () => {
  const paths = [...new Set(traffic().map(a => a.path))].slice(-cityLinks.length)
  for (const id of ['G北', 'u樱', '岸β', '东汀', '湾礁']) {
    const r = roadById[id],
      p = r.at(r.length * 0.5)
    const path = paths.find(q => q.closest(p).error < 1)!
    const cars = opposingPair(path, path.closest(p).s, 32)
    const d = driver(p)
    for (let i = 0; i < 780; i++) {
      d.h = p.h + Math.PI * Math.min(1, i / 288)
      const prev = cars.map(a => a.lane)
      liveTraffic(cars, d, i * 0.01, 0.01, 2)
      assert.ok(dist(d, p) < 0.01, id)
      for (const [n, a] of cars.entries()) {
        assert.ok(Math.abs(a.lane - prev[n]) < 0.04)
        assert.ok(Math.abs(a.lane) + civilHull(a.id).width < r.width * 0.5)
        assert.ok(!carPair(a, civilHull(a.id), d, hulls[2]))
      }
    }
    for (const a of cars) assert.ok(dist(a, p) > 18 && a.speed > 4, id)
  }
})

test('the island commuter network covers side roads without lane-reversing hairpins', () => {
  const cars = traffic(),
    roadsByRegion = Array.from({ length: 7 }, () => [0, 0])
  assert.ok(cars.length >= 1450)
  assert.equal(new Set(cars.map(c => c.id)).size, cars.length)
  for (const path of new Set(cars.map(c => c.path))) {
    for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i - 1],
        b = path.points[i]
      // The inside lane must continue forwards on the tightest turn.
      assert.ok(b.s - a.s > Math.abs(angle(b.h - a.h)) * 2.765)
    }
  }
  for (const r of roads)
    if (!r.bridge) {
      for (let s = 0; s < r.length; s += 50) {
        const p = r.at(s)
        const row = roadsByRegion[regionAt(p.x, p.z)]
        row[0]++
        if (cars.some(a => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < 200 ** 2)) row[1]++
      }
    }
  for (const [count, covered] of roadsByRegion) assert.ok(covered / count > 0.93)
})
test('traffic brakes before the actual red light, waits and accelerates without teleporting on green', () => {
  const a = traffic()[232],
    plan = schedule(a.path),
    stop = plan.signals.find(q => q.index === 0)!
  assert.equal(stop.across, false)
  const q = a.path.at(stop.s - 59, -2.765)
  Object.assign(a, q, { lane: -2.765, v: 13, speed: 13, direction: 1 })
  const d = driver({ x: a.x + 100, z: a.z, h: 0 }),
    fleet = [a]
  let braked = false
  for (let i = 0; i < 850; i++) {
    const old = a.speed!
    liveTraffic(fleet, d, 9 + i * 0.01, 0.01)
    braked ||= !!a.braking
    assert.ok(a.speed! <= old + 0.04 && a.speed! >= old - 0.063)
    assert.ok(a.s < stop.s - stop.limit - civilHull(a.id).length + 0.1)
  }
  assert.ok(braked && a.braking && a.speed! < 0.1)
  const held = a.s
  for (let i = 0; i < 300; i++) liveTraffic(fleet, d, 18 + i * 0.01, 0.01)
  assert.ok(a.s > held + 8 && a.speed! > 5)
  for (let i = 0; i < 180; i++) assert.ok(signalPhase(0, i * 0.1) !== 0 || signalPhase(0, i * 0.1, true) !== 0)
})
test('a parked car on the lighthouse road no longer induces sideways jumps or long queues', () => {
  const car = driver(roadById.AB.pose(0.5, 2.765)),
    cars = traffic()
  clearTraffic(cars, car)
  const observed = new Set<number>()
  for (let i = 0; i < 2100; i++) {
    const near = cars.filter(a => Math.abs(a.x - car.x) < 100 && dist(a, car) < 95)
    const prev = near.map(a => [a.lane, a.h, a.x, a.z])
    liveTraffic(cars, car, i * 0.01, 0.01)
    for (const [k, a] of near.entries()) {
      const [lane, h, x, z] = prev[k]
      assert.ok(Math.abs(a.lane - lane) < 0.04 && Math.abs(angle(a.h - h)) < 0.024)
      if (Math.abs(a.avoid) > 1) observed.add(a.id)
      if (Math.hypot(a.x - x, a.z - z) > 0.055) {
        const turn = angle(Math.atan2(a.x - x, z - a.z) - a.h)
        assert.ok(Math.abs(turn) < 0.53)
      }
    }
  }
  assert.ok(observed.size > 2)
})
