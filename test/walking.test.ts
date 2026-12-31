import assert from 'node:assert/strict'
import test from 'node:test'
import { boxAt, hulls, signedDistance } from '../src/core/collision'
import { runSpeed, stepLength, walkSpeed } from '../src/core/gait'
import { buildLand, ground } from '../src/core/land'
import { angle, bearing, dist, offset } from '../src/core/math'
import { ObjectMap } from '../src/core/objects'
import { crater } from '../src/core/outer-islands'
import { panoramas } from '../src/core/panorama'
import { citizens } from '../src/core/residents'
import { bridges, roadById, spawn } from '../src/core/roads'
import { gateways } from '../src/game/data'
import { driver, neutral, toLocal, type Driver } from '../src/game/drive'
import { civilHull, cityBus, liveTraffic, traffic } from '../src/game/explore'
import { canBoard, pedestrianLimit, stepOut, walk, type Walker } from '../src/game/walking'

buildLand()
const map = new ObjectMap()
const dt = 0.01
const ahead = { ...neutral(), throttle: 1 }
const run = { ...ahead, boost: true }
const deck = roadById.Da
const range = (p: Driver, model: number, w: Walker) => {
  const m = hulls[model]
  return signedDistance(
    {
      ...p,
      radius: 0,
      kind: 'parked',
      from: p.y,
      top: p.y + m.height,
      height: m.height,
      box: boxAt(p, m.width, m.length),
    },
    w.x,
    w.z
  )
}

test('all eight cars have a safe exit at every host, photo spot, island entrance and bridge', () => {
  for (const pose of [
    ...citizens.map(c => c.stop),
    ...panoramas.map(c => c.pose),
    ...gateways,
    ...bridges.map(r => r.at(r.length * 0.5)),
  ]) {
    const p = driver(pose)
    for (const model of hulls.keys()) {
      const w = stepOut(p, model, map)!
      assert.ok(w && canBoard(w, p, model))
      assert.ok(w.grounded && range(p, model, w) > 0.32)
      assert.equal(w.y, ground(w.x, w.z))
      assert.equal(w.stride, 0)
      assert.equal(w.steps, 0)
    }
  }
})

test('a wall along a door uses the other door; a sealed parking spot or moving car cannot eject the player', () => {
  const p = driver(deck.at(119)),
    m = hulls[2]
  p.speed = 2
  assert.equal(stepOut(p, 2, map), undefined)
  p.speed = 0
  const wall = (x: number) => map.addWall(offset(p, p.h, x, -3.5), offset(p, p.h, x, 3.5), 0.072, 'wall', 3)
  wall(-m.width - 0.161)
  const d = stepOut(p, 2, map)!
  assert.ok(toLocal(p, d).side > m.width)
  wall(m.width + 0.161)
  assert.ok(toLocal(p, stepOut(p, 2, map)!).along < -m.length)
  map.addWall(offset(p, p.h, -2, -m.length - 0.154), offset(p, p.h, 2, -m.length - 0.154), 0.061, 'wall', 3)
  assert.equal(stepOut(p, 2, map), undefined)
})

test('camera-relative walking turns smoothly, normalises diagonal speed and comes to rest', () => {
  const p = driver(deck.at(202)),
    d = stepOut(p, 0, map)!
  const initial = d.h,
    start = { ...d }
  walk(d, ahead, -Math.PI / 2, p, 0, map, dt)
  assert.ok(Math.abs(angle(d.h - initial)) < 0.13)
  assert.ok(d.speed > 0 && d.speed < 0.3)
  for (let i = 0; i < 100; i++) walk(d, ahead, -Math.PI / 2, p, 0, map, dt)
  assert.ok(d.x < start.x - walkSpeed * 0.82 && Math.abs(d.z - start.z) < 0.002)
  assert.ok(Math.abs(d.speed - walkSpeed) < 0.001)
  assert.ok(!d.boosting)
  for (let i = 0; i < 90; i++) walk(d, { ...run, steer: 1 }, -Math.PI / 4, p, 0, map, dt)
  assert.ok(Math.abs(d.speed - runSpeed) < 0.001 && d.boosting)
  assert.ok(!canBoard(d, p, 0))
  for (let i = 0; i < 25; i++) walk(d, { ...run, steer: 1 }, -Math.PI / 4, p, 0, map, dt)
  assert.ok(d.stride > 6)
  for (let i = 0; i < 48; i++) walk(d, neutral(), 1.27, p, 0, map, dt)
  assert.equal(d.speed, 0)
  assert.ok(!d.boosting)
  const rest = { ...d }
  walk(d, neutral(), -2, p, 0, map, dt)
  assert.deepEqual(d, rest)
})

test('the parked vehicle remains solid while turning into it and sliding round its corner', () => {
  for (const model of hulls.keys()) {
    const p = driver(deck.at(286)),
      d = stepOut(p, model, map)!
    const fixed = { ...p }
    const start = toLocal(p, d).along
    // Starting 89 cm aft of the previous station adds 21 steps along the
    // diagonal. Check the same early progress and both absolute clearances.
    for (let i = 0; i < 181; i++) {
      walk(d, run, i < 50 ? Math.PI / 2 : Math.PI / 4, p, model, map, dt)
      assert.ok(range(p, model, d) >= 0.31999)
      if (i === 107) assert.ok(toLocal(p, d).along - start > 1.6)
      if (i === 128) assert.ok(toLocal(p, d).along > 1.91)
    }
    assert.ok(toLocal(p, d).along > hulls[model].length + 1)
    assert.deepEqual(p, fixed)
  }
})

test('analog walking, a held sprint and its release ease to their own speed and cadence', () => {
  const parked = driver(deck.at(251))
  const d = stepOut(parked, 1, map)!
  const travel = (input: typeof ahead, ticks: number, delta: number) => {
    for (let i = 0; i < ticks; i++) {
      const before = d.speed
      walk(d, input, parked.h, parked, 1, map, dt)
      assert.ok(Math.abs(d.speed - before) <= delta)
    }
  }
  const stick = { ...ahead, throttle: 0.25 }
  travel(stick, 25, 0.09)
  assert.ok(Math.abs(d.speed - walkSpeed / 4) < 1e-6)
  assert.ok(!d.boosting)
  for (const [input, speed] of [
    [ahead, walkSpeed],
    [run, runSpeed],
    [ahead, walkSpeed],
  ] as const) {
    travel(input, 41, 0.205)
    assert.ok(Math.abs(d.speed - speed) < 0.0001)
    assert.equal(d.boosting, input.boost)
    const before = d.steps!
    travel(input, 100, 0.001)
    assert.ok(Math.abs(d.steps! - before - speed / stepLength(speed)) < 1e-6)
  }
  travel(neutral(), 21, 0.12)
  assert.equal(d.speed, 0)
  const before = d.steps
  travel(neutral(), 50, 0.001)
  assert.equal(d.steps, before)
})

test('a sprint turn tracks travel; reversing plants the feet before running the opposite way', () => {
  const p = driver(deck.at(209))
  for (const side of [-1, 1, 0]) {
    const d = Object.assign(stepOut(p, 2, map)!, driver(deck.at(277)))
    for (let i = 0; i < 80; i++) walk(d, run, p.h, p, 2, map, dt)
    const input = { ...neutral(), boost: true, steer: side, brake: side === 0 ? 1 : 0 }
    const heading = p.h + (side ? (side * Math.PI) / 2 : Math.PI)
    let minimum = runSpeed,
      sideTravel = 0
    for (let i = 0; i < 98; i++) {
      const before = d.h
      walk(d, input, p.h, p, 2, map, dt)
      minimum = Math.min(minimum, d.speed)
      sideTravel += Math.abs(Math.sin(d.vel - d.h) * d.speed) * dt
      assert.ok(Math.abs(angle(d.h - before)) < 0.106)
      if (d.speed > walkSpeed) assert.ok(Math.cos(d.vel - d.h) > 0.94)
    }
    assert.ok(Math.abs(angle(d.h - heading)) < 0.025)
    assert.ok(sideTravel < 0.225)
    assert.ok(side ? minimum > 3 : minimum < 0.2)
    assert.ok(d.speed > runSpeed - 0.005)
  }
})

test('a held jump has one ballistic arc, no walking in the air, and respects low ceilings', () => {
  const p = driver(deck.at(338)),
    d = stepOut(p, 3, map)!
  const jump = { ...neutral(), handbrake: true }
  let high = 0,
    frames = 0
  for (let i = 0; i < 180; i++) {
    walk(d, jump, 0, p, 3, map, dt)
    if (!d.grounded) {
      frames++
      assert.ok(!canBoard(d, p, 3))
    }
    high = Math.max(high, d.air)
  }
  assert.ok(frames >= 75 && frames <= 77)
  assert.ok(high > 0.7 && high < 0.72)
  assert.ok(d.grounded && d.vy === 0 && d.stride === 0 && d.steps === 0)
  walk(d, neutral(), 0, p, 3, map, dt)
  map.addBox(d, 1.1, 0.91, 'overhead', 5, d.y, d.y + 1.96)
  const base = { ...d }
  for (let i = 0; i < 80; i++) {
    walk(d, jump, 0, p, 3, map, dt)
    assert.ok(d.y + 1.77 <= base.y + 1.961)
    assert.ok(dist(base, d) < 0.0001)
  }
  assert.ok(d.grounded)
})

test('the 100 Hz step counter integrates actual ground travel and freezes in flight', () => {
  const p = driver(deck.at(179)),
    d = stepOut(p, 0, map)!
  let steps = 0,
    metres = 0
  for (let i = 0; i < 592; i++) {
    const wasGrounded = d.grounded
    const start = { x: d.x, z: d.z }
    const moving = i < 528
    walk(
      d,
      { ...neutral(), throttle: moving ? 1 : 0, boost: i >= 157 && i < 443, handbrake: i === 334 },
      p.h,
      p,
      0,
      map,
      dt
    )
    if (wasGrounded && d.grounded) {
      const moved = dist(start, d)
      metres += moved
      steps += moved / stepLength(d.speed)
    }
    assert.ok(Math.abs(d.steps! - steps) < 1e-6)
    assert.ok(Math.abs(d.stride - metres) < 1e-6)
  }
  assert.equal(d.speed, 0)
  assert.ok(steps > 10 && metres > 15)
})

test('all seven conversations are reachable on foot and cannot be walked through, including the wooden jetty', () => {
  for (const c of citizens) {
    const p = driver(c.stop),
      d = stepOut(p, 2, map)!
    for (let i = 0; i < 540; i++) {
      walk(d, ahead, bearing(d, c.pose), p, 2, map, dt)
      assert.ok(dist(c.pose, d) >= 0.8699, c.name)
      assert.ok(range(p, 2, d) >= 0.3199)
      assert.ok(d.grounded)
    }
    assert.ok(dist(c.pose, d) < 1.21, c.name)
    if (!c.region) {
      assert.equal(d.y, 4.484)
      for (let i = 0; i < 128; i++) walk(d, run, -Math.PI / 2, p, 2, map, dt)
      assert.ok(d.x >= spawn.x - 11.38)
      assert.equal(d.y, 4.484)
    }
  }
})

test('shallow causeways remain walkable; deep water and the lava lake never offer an exit', () => {
  const wet = { hour: 17.36 }
  const p = driver({ x: 3040, z: 3550, h: Math.PI / 2 })
  const d = stepOut(p, 2, map, wet)!
  assert.ok(d.shallow)
  for (let i = 0; i < 70; i++) walk(d, ahead, p.h, p, 2, map, dt, wet)
  assert.ok(d.stride > 0.5 && d.shallow && d.speed < 2)
  assert.equal(stepOut(driver({ x: 4096, z: -3841, h: 0 }), 1, map), undefined)
  assert.equal(stepOut(driver({ ...crater, h: 0 }), 5, map), undefined)
})

test('traffic yields to a walker ahead and a close vehicle separates without damage or acceleration', () => {
  const p = driver(deck.at(414)),
    d = stepOut(p, 1, map)!
  const car = { ...traffic()[0], ...offset(d, d.h, 0, -14), h: d.h }
  assert.ok(pedestrianLimit(car, d) < 12)
  Object.assign(car, offset(d, d.h, 5, -14))
  assert.equal(pedestrianLimit(car, d), Infinity)
  Object.assign(car, offset(d, d.h, 0, -civilHull(car.id).length - 0.192))
  assert.equal(pedestrianLimit(car, d), 0)
  walk(d, neutral(), 0, p, 1, map, dt, { traffic: [car] })
  assert.ok(toLocal(car, d).along >= civilHull(car.id).length + 0.32)
  assert.equal(d.speed, 0)
  assert.equal(d.crash, 0)
  assert.equal(d.impact, 0)
})

test('a real commuter and a city bus stop at a crossing without scoring or moving the pedestrian', () => {
  const parked = driver(deck.at(185, -2.4)),
    pool = traffic()
  for (const local of [pool[0], pool.find(a => cityBus(a.id))!]) {
    const d = Object.assign(stepOut(parked, 1, map)!, driver(deck.at(260, 2.765)))
    const start = { ...d }
    const car = {
      ...local,
      ...deck.at(228, 2.765),
      path: deck,
      s: 228,
      v: 13.4,
      speed: 13.4,
      hand: 1,
      lane: 2.765,
      direction: 1,
      turn: 0,
    }
    const traffic = [car]
    for (let i = 0; i < 430; i++) {
      assert.equal(liveTraffic(traffic, parked, i * dt, dt, 1, i * dt, d), 0)
      walk(d, neutral(), 0, parked, 1, map, dt, { traffic })
      assert.ok(dist(d, car) > civilHull(car.id).length + 0.32)
    }
    assert.equal(car.speed, 0)
    assert.ok(car.braking)
    assert.ok(dist(start, d) < 0.0001)
    assert.equal(d.impact, 0)
    assert.equal(parked.crash, 0)
  }
})
