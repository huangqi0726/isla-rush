import assert from 'node:assert/strict'
import test from 'node:test'
import { boxAt, hulls, signedDistance } from '../src/core/collision'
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
  assert.ok(d.x < start.x - 2 && Math.abs(d.z - start.z) < 0.002)
  assert.ok(Math.abs(d.speed - 2.52) < 0.001)
  for (let i = 0; i < 90; i++) walk(d, { ...run, steer: 1 }, -Math.PI / 4, p, 0, map, dt)
  assert.ok(d.speed > 6.1 && d.speed <= 6.121)
  assert.ok(!canBoard(d, p, 0))
  assert.ok(d.stride > 6)
  for (let i = 0; i < 48; i++) walk(d, neutral(), 1.27, p, 0, map, dt)
  assert.equal(d.speed, 0)
  const rest = { ...d }
  walk(d, neutral(), -2, p, 0, map, dt)
  assert.deepEqual(d, rest)
})

test('the parked vehicle remains solid while turning into it and sliding round its corner', () => {
  for (const model of hulls.keys()) {
    const p = driver(deck.at(286)),
      d = stepOut(p, model, map)!
    const fixed = { ...p }
    for (let i = 0; i < 160; i++) {
      walk(d, run, i < 50 ? Math.PI / 2 : Math.PI / 4, p, model, map, dt)
      assert.ok(range(p, model, d) >= 0.31999)
      if (i === 107) assert.ok(toLocal(p, d).along > 1.91)
    }
    assert.ok(toLocal(p, d).along > hulls[model].length + 1)
    assert.deepEqual(p, fixed)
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
  assert.ok(d.grounded && d.vy === 0 && d.stride === 0)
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
