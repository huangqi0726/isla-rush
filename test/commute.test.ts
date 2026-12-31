import test from 'node:test'
import assert from 'node:assert/strict'
import { angle, dist } from '../src/core/math'
import { regionAt } from '../src/core/world'
import { roads, roadById } from '../src/core/roads'
import { traffic, clearTraffic, liveTraffic, civilHull } from '../src/game/explore'
import { driver } from '../src/game/drive'
import { signalPhase, schedule } from '../src/game/commute'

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
