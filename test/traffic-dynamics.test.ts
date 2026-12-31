import test from 'node:test'
import assert from 'node:assert/strict'
import { carPair, CollisionWorld, contact, hulls } from '../src/core/collision'
import { dist, mod } from '../src/core/math'
import { Path, roadById } from '../src/core/roads'
import { driver, neutral } from '../src/game/drive'
import { civilHull, clearTraffic, liveTraffic, traffic, trafficProgress, type LocalCar } from '../src/game/explore'
import { Simulation, STEP } from '../src/game/sim'
import { pilot } from './pilot'

const straight = new Path([
  { x: 0, z: 0 },
  { x: 0, z: -800 },
])
function civilian(id: number, s: number, direction = 1, path: Path = straight): LocalCar {
  const lane = direction * 2.765,
    p = path.at(s, lane)
  return {
    ...p,
    h: p.h + (direction < 0 ? Math.PI : 0),
    id,
    s,
    lane,
    v: 12,
    direction,
    hand: 1,
    wide: 0,
    path,
    avoid: 0,
    lastPass: -20,
    turn: 0,
  }
}

test('civilian lanes close without teleporting sideways, even in a sharp turn', () => {
  const fleet = traffic()
  for (const road of new Set(fleet.map(car => car.path))) {
    for (const side of [-7.4, 2.765, 7.4]) assert.ok(dist(road.at(0, side), road.at(road.length, side)) < 0.001)
  }
  const car = fleet[417],
    pool = [car]
  const pos = car.path.at(1294, -7.39)
  Object.assign(car, pos, { s: 1294, lane: -7.39, direction: 1, hand: -1 })
  const d = driver({ x: pos.x - 114, z: pos.z, h: 0 })
  for (let i = 0; i < 240; i++) {
    const last = { x: car.x, z: car.z }
    liveTraffic(pool, d, i * 0.01, 0.01)
    assert.ok(dist(car, last) < 0.49, 'wide lane jumped at ' + car.s)
  }
  assert.ok(car.s > 1304)
})

test('a hit transfers speed to the civilian and the vehicles separate before cruise resumes', () => {
  for (const rear of [true, false]) {
    const a = civilian(0, 100),
      cars = [a]
    const d = driver(straight.at(rear ? 95.5 : 104.5, a.lane))
    if (!rear) d.h = d.vel = Math.PI
    d.speed = rear ? 35 : 25
    let pushes = 0
    for (let i = 0; i < 600; i++) {
      // Isolate the contact impulse: let the player coast at the velocity
      // returned by the solver without engine input or rolling resistance.
      if (i) {
        d.x += Math.sin(d.vel) * d.speed * STEP
        d.z -= Math.cos(d.vel) * d.speed * STEP
      }
      const prev = { x: d.x, z: d.z }
      liveTraffic(cars, d, i * STEP, STEP)
      if (dist(prev, d) > 0.0001) pushes++
      assert.ok(!carPair(a, civilHull(a.id), d, hulls[2]))
      if (i === 0) assert.ok((a.impulse ?? 0) * (rear ? 1 : -1) > 5)
      if (i === 20) assert.ok(rear ? a.s > 103 : a.s < 100)
    }
    assert.ok(pushes >= 1 && pushes <= 3, 'repeated pushes: ' + pushes)
    assert.equal(a.impulse, 0)
    assert.ok(a.s > 120 && dist(a, d) > 10)
  }
})

test('opposing traffic and buses can pass an offset parked pickup without touching', () => {
  for (const side of [0, 1.4, 1.8, 2.765]) {
    const p = straight.at(145, side),
      d = driver(p)
    const cars = [
      civilian(307, 100),
      civilian(1, 125),
      civilian(2, 165, -1),
      civilian(3, 185, -1),
      civilian(319, 205, -1),
    ]
    for (let i = 0; i < 1100; i++) {
      liveTraffic(cars, d, i * STEP, STEP)
      for (const a of cars) {
        assert.ok(!carPair(d, hulls[2], a, civilHull(a.id)))
        for (const b of cars) if (a.id < b.id) assert.ok(!carPair(a, civilHull(a.id), b, civilHull(b.id)))
      }
    }
    assert.equal(dist(p, d), 0)
    assert.ok(
      cars.every(a => (a.s - 145) * a.direction > 5),
      'blocked at ' + side
    )
  }
})

test('distant progress remains exact across path wraps, filtered lists and a scene cut', () => {
  const pool = [civilian(317, 799), civilian(402, 1, -1)]
  const initial = pool.map(a => a.s),
    far = driver({ x: 1000, z: 1000, h: 0 })
  const subset = pool.filter(a => a.id === 402)
  const advances = [0, 0]
  for (let i = 0; i < 157; i++) {
    const cars = i >= 30 && i < 90 ? subset : pool
    liveTraffic(cars, far, i * STEP, STEP)
    for (const a of cars) advances[pool.indexOf(a)]++
    for (const [k, a] of pool.entries()) {
      const exact = mod(initial[k] + STEP * advances[k] * a.v * a.direction, a.path.length)
      assert.ok(Math.abs(trafficProgress(a) - exact) < 1e-8)
    }
  }
  const snapshot = pool.map(trafficProgress)
  clearTraffic(pool, far)
  for (const [i, a] of pool.entries()) {
    assert.equal(a.s, snapshot[i])
    assert.ok(dist(a, a.path.at(a.s, a.lane)) < 1e-8)
  }
})

test('rewind restores near-car impulse and distant progress before an outdoor run enters a race', () => {
  const sim = new Simulation(),
    road = roadById.乙夏
  sim.teleport(road.at(70, 2.765))
  sim.car.speed = 32
  const near = civilian(329, 80, 1, road),
    far = civilian(520, 150, 1, roadById.麦风)
  sim.locals = [near, far]
  const input = neutral()
  for (let i = 0; i < 65; i++) sim.tick(input)
  const before = { s: near.s, impulse: near.impulse!, far: trafficProgress(far) }
  assert.ok(before.impulse > 0)
  for (let i = 0; i < 5; i++) sim.tick(input)
  sim.tick({ ...input, rewind: true })
  assert.equal(near.s, Math.fround(before.s))
  assert.equal(near.impulse, Math.fround(before.impulse))
  assert.equal(trafficProgress(far), Math.fround(before.far))
  assert.ok(dist(near, road.at(near.s, near.lane)) < 1e-6)
  sim.tick(input)
  assert.ok(Math.abs(trafficProgress(far) - Math.fround(before.far) - far.v * STEP) < 1e-7)
  const paused = sim.locals.map(trafficProgress)
  sim.startRace(0)
  assert.equal(sim.car.impact, 0)
  for (let i = 0; i < 8000 && !sim.results; i++) sim.tick(pilot(sim))
  assert.ok(sim.results && sim.run!.gate === sim.race!.gates.length)
  assert.deepEqual(sim.locals.map(trafficProgress), paused)
  sim.finishFree()
  assert.ok(sim.locals.every(a => !a.impulse && dist(a, sim.car) > 12))
})

test('a long bus sees a narrow obstacle across a spatial cell boundary', () => {
  const world = new CollisionWorld(),
    bus = civilHull(307)
  for (const x of [-20.02, 19.98, 31.98]) {
    const p = { x, z: 0, h: Math.PI / 2 }
    world.addCollider({ x: x + 4.42, z: 0 }, 0.2, 'post', 4, 0)
    let overlaps = 0
    world.around(p.x, p.z, o => {
      if (contact(p, bus, o)) overlaps++
    })
    assert.equal(overlaps, 1)
  }
})

test('boarding next to the parked car keeps the nearby queue, speed and brake lights intact', () => {
  const sim = new Simulation()
  sim.teleport(roadById.丙秋.at(93, -2.15))
  assert.equal(sim.toggleWalk(), true)
  for (let i = 0; i < 860 && !sim.locals.some(a => dist(a, sim.parked!) < 11.4); i++) sim.tick(neutral())
  const nearby = sim.locals.filter(a => dist(a, sim.parked!) < 226)
  assert.ok(nearby.some(a => dist(a, sim.parked!) < 13))
  const states = () => nearby.map(a => [a.id, a.x, a.z, a.h, a.lane, a.s, a.speed, a.braking, a.indicator])
  const before = states()
  assert.equal(sim.toggleWalk(), true)
  assert.deepEqual(states(), before)
})
