import test from 'node:test'
import assert from 'node:assert/strict'
import { approach, stunts, enterDrift, slideScore, zones, totalStuntStars } from '../src/game/stunts'
import { ghostAt, parseGhost } from '../src/game/ghost'
import { contact, hulls } from '../src/core/collision'
import { landmarks } from '../src/core/places'
import { angle, dist, offset, randomSeed } from '../src/core/math'
import { ground, pavementY, terrainY } from '../src/core/land'
import { navigate, nearestRoad, roads, roadById, spawn } from '../src/core/roads'
import { boards, ramps, races, traps, paints, carSpecs } from '../src/game/data'
import { neutral, carContact, type Input } from '../src/game/drive'
import { Simulation } from '../src/game/sim'
import { defaultSave, parseSave, unlocked } from '../src/game/save'
import { lap, pilot } from './pilot'

const example = new Simulation()
const fresh = () => new Simulation(defaultSave(), example.map)
function advance(s: Simulation, n: number, change: Partial<Input> = {}) {
  const inp = { ...neutral(), ...change }
  for (let i = 0; i < n; i++) s.tick(inp)
}
test('terrain stays below road fibres and the entire road network is navigable', () => {
  for (const r of roads) {
    for (const q of r.points) {
      assert.ok(terrainY(q.x, q.z) <= pavementY(q.x, q.z) + 0.038, r.id + ' ground')
      assert.ok(ground(q.x, q.z) > 0, r.id + ' water')
    }
    for (const b of roads) {
      const a = r.pose(0.382),
        end = b.pose(0.756),
        line = navigate(a, end)
      assert.ok(dist(line.at(0), a) < 0.02 && dist(line.at(line.length), end) < 0.02)
      assert.ok(line.points.every((p, i) => !i || dist(p, line.points[i - 1]) < 6.5))
    }
  }
})
test('a direct route in either direction stays on the selected section of road', () => {
  const r = roadById.AB
  for (const [from, to] of [
    [26, 125],
    [311, 7],
    [174.6, 174.7],
  ]) {
    const route = navigate(r.at(from), r.at(to))
    assert.ok(Math.abs(route.length - Math.abs(to - from)) < 0.05)
    assert.ok(Math.cos(route.at(0).h - r.at(from).h) * Math.sign(to - from) > 0.93)
  }
})
test('parked at camp until first input, then brake, reverse and handbrake', () => {
  const s = fresh()
  advance(s, 300)
  assert.equal(dist(spawn, s.car), 0)
  advance(s, 275, { throttle: 1 })
  assert.ok(!s.intro && s.speed > 79)
  advance(s, 50, { throttle: 1, handbrake: true, steer: 1 })
  assert.ok(s.car.drift && s.car.slip > 0.2)
  s.teleport(roadById.AB.at(72))
  advance(s, 158, { throttle: 1 })
  advance(s, 152, { brake: 1 })
  assert.ok(s.car.speed < 0 && s.car.gear === -1)
})
test('boost consumes reserve, releasing it recharges and increases straight-line acceleration', () => {
  const a = fresh(),
    b = fresh()
  advance(a, 210, { throttle: 1, boost: true })
  advance(b, 210, { throttle: 1 })
  assert.ok(a.speed > b.speed + 40 && a.nitro < 0.61)
  const n = a.nitro
  advance(a, 80, { brake: 1 })
  assert.ok(a.nitro > n && !a.car.boosting)
})
test('parallel side contact preserves longitudinal velocity, rear contact transfers momentum', () => {
  const s = fresh()
  const d = s.car
  d.h = d.vel = 0
  d.speed = 32
  for (let j = 0; j < 240; j++) carContact(d, 0, 29, 1, 0, 0.0001)
  assert.equal(d.speed, 32)
  const downstream = carContact(d, 0, 19, 0, 1, 0.01)
  assert.ok(downstream > 0 && d.speed < 32 && d.speed > 19)
  assert.ok(Math.abs(32 - d.speed - downstream) < 0.0001)
  const before = d.speed
  carContact(d, 0, 38, 0, 1, 0.01)
  assert.equal(d.speed, before)
})
test('pause freezes the field, countdown and timer; rewind restores both player and rivals', () => {
  const s = fresh()
  s.startRace(0)
  advance(s, 99, { throttle: 1 })
  assert.equal(s.car.speed, 0)
  s.open('pause')
  const count = s.run!.count
  advance(s, 400)
  assert.equal(s.run!.count, count)
  s.back()
  for (let i = 0; i < 956; i++) s.tick(pilot(s))
  const r = s.run!,
    pos = { ...s.car },
    other = r.rivals[2].s,
    checkpoint = r.gate
  assert.ok(checkpoint > 0)
  s.open('pause')
  advance(s, 80, { throttle: 1 })
  assert.deepEqual(s.car, pos)
  s.back()
  advance(s, 184, { rewind: true })
  assert.ok(
    s.rewind &&
      s.run!.time < r.time - 3 &&
      s.run!.gate < checkpoint &&
      dist(s.car, pos) > 25 &&
      s.run!.rivals[2].s < other
  )
  advance(s, 5, { throttle: 1 })
  assert.ok(!s.rewind)
})
test('out-of-order gate and shortcuts cannot finish an event', () => {
  const s = fresh()
  s.startRace(0)
  advance(s, 335)
  const r = s.race!,
    finish = r.path.at(r.path.length)
  s.car.x = finish.x
  s.car.z = finish.z
  advance(s, 10)
  assert.equal(s.run!.gate, 0)
  assert.equal(s.results, null)
  s.reset()
  assert.ok(s.run!.gate === 0 && dist(s.car, r.spawn) < r.gates[0] - 2)
  s.retry()
  assert.equal(s.run!.time, 0)
  s.finishFree()
  assert.equal(s.race, null)
})
test('ocean recovery and manual respawn keep the vehicle on dry road', () => {
  const s = fresh()
  s.teleport({ x: 651, z: 713, h: 1 })
  advance(s, 2)
  assert.ok(s.car.y > 1 && nearestRoad(s.car).error < 0.03)
  s.teleport({ ...roadById.AB.at(175, 31), h: Math.PI })
  s.reset()
  assert.ok(nearestRoad(s.car).error < 0.03 && Math.abs(angle(s.car.h - Math.PI)) < 1)
})
test('all bonus boards are reachable and pay exactly once', () => {
  const s = fresh()
  s.save.visited.fill(true)
  for (const [i, b] of boards.entries()) {
    const blockers = s.map.obstacles.filter(o => o.from < ground(b.x, b.z) + 2.5 && contact(b, hulls[2], o))
    assert.ok(!blockers.length, 'board ' + i + ': ' + blockers.map(o => o.kind))
    s.teleport(b)
    advance(s, 5)
    assert.equal(s.save.xp, (i + 1) * 500)
    s.teleport(b)
    advance(s, 4)
    assert.equal(s.save.xp, (i + 1) * 500)
  }
  assert.ok(unlocked(s.save, 3))
})
test('each landmark is counted once, including the full set bonus', () => {
  const s = fresh()
  for (const src of landmarks) {
    s.teleport(src.pose)
    advance(s, 4)
    const n = s.save.xp
    s.teleport(src.pose)
    advance(s, 8)
    assert.equal(s.save.xp, n)
  }
  assert.ok(s.save.visited.every(Boolean))
  assert.equal(s.save.xp, 250 * (landmarks.length - 1) + 1000)
})
test('the scenic tour completes a loop without rewards and returns control on request', () => {
  const s = fresh()
  s.startTour()
  advance(s, 330)
  assert.ok(s.tour && s.speed > 45)
  advance(s, 1, { steer: 0.4 })
  assert.equal(s.tour, null)
  s.startTour()
  advance(s, 18600)
  assert.equal(s.intro, true)
  assert.equal(s.save.xp, 0)
  assert.ok(!s.save.visited.some(Boolean))
})
test('both directions trigger a speed trap, with repeated fast passes on cooldown', () => {
  for (const [i, t] of traps.entries()) {
    const s = fresh(),
      q = t.pose
    s.teleport({ ...offset(q, q.h, 0, -2), h: q.h })
    s.car.speed = 39
    advance(s, 15)
    assert.ok(s.save.traps[i] > 125)
    const score = s.save.xp
    s.teleport({ ...offset(q, q.h, 0, 2), h: q.h + Math.PI })
    s.car.speed = 55
    advance(s, 15)
    assert.equal(s.save.xp, score)
    s.teleport({ ...offset(q, q.h, 0, 2), h: q.h + Math.PI })
    advance(s, 435)
    s.car.speed = 55
    advance(s, 15)
    assert.ok(s.save.traps[i] > 180)
  }
})
test('fast travel aims at the ramp and gives each vehicle a clear run-up', () => {
  const s = fresh()
  s.locals = []
  for (const t of stunts.filter(t => t.group === 'ramps'))
    for (const model of carSpecs.keys()) {
      s.save.model = model
      s.teleport(approach(t))
      let distance = 0
      for (let n = 0; n < 710; n++) {
        s.tick({ ...neutral(), throttle: 1 })
        if (s.car.landing) {
          distance = s.car.landing
          break
        }
      }
      assert.ok(distance > 14, t.name + ' car ' + model + ' jumped ' + distance)
    }
})
test('all eight jumps launch from their actual ramps and settle on landing', () => {
  for (const [i, [p]] of ramps.entries()) {
    const s = fresh()
    s.teleport({ ...offset(p, p.h, 0, -10), h: p.h })
    s.car.speed = 31
    let peak = 0
    for (let j = 0; j < 234; j++) {
      s.tick({ ...neutral(), throttle: 1 })
      peak = Math.max(peak, s.car.air)
    }
    assert.ok(peak > 2.5 && !s.car.flight && s.save.ramps[i] > 18)
  }
})
test('parse and persist a save, tolerate corrupt or out-of-date versions, keep locked cars locked', () => {
  const s = defaultSave()
  assert.deepEqual(parseSave('abc'), s)
  assert.deepEqual(parseSave(null), s)
  assert.deepEqual(parseSave('{"version":9}'), s)
  s.model = 3
  assert.equal(parseSave(JSON.stringify(s)).model, 2)
  s.xp = 8190
  s.paints[1] = 4
  s.traps[0] = 130
  assert.deepEqual(parseSave(JSON.stringify(s)), s)
  const corrupt = parseSave('{"version":1,"prefs":{"camera":928},"paints":[-20,536],"xp":"5555"}')
  assert.equal(corrupt.prefs.camera, 3)
  assert.equal(corrupt.xp, 0)
  assert.deepEqual(corrupt.paints.slice(0, 2), [0, paints.length - 1])
})
test('drift zones score distance made toward the exit in either direction, never circle farming', () => {
  for (const [i, z] of zones.entries())
    for (const dir of [1, -1]) {
      const d = fresh().car,
        route = z.path
      const a = route.at(dir === 1 ? 0 : route.length)
      const prev = offset(a, a.h, 0, -dir * 0.25)
      const cur = offset(a, a.h, 0, dir * 0.25)
      Object.assign(d, cur, { h: a.h, speed: 30, drift: true, slip: 0.46 })
      const state = enterDrift(d, prev)
      assert.equal(state?.zone, i)
      assert.equal(state.direction, dir)
      let result = 'active'
      for (let j = 1; j < Math.ceil(route.length / 0.29) + 3 && result === 'active'; j++) {
        const q = route.at(dir === 1 ? j * 0.29 : route.length - j * 0.29)
        Object.assign(d, { x: q.x, z: q.z })
        result = slideScore(state, d, 0.01)
        if (j === 170) {
          const was: number = state.points
          for (let k = 0; k < 25; k++) slideScore(state, d, 0.01)
          assert.equal(state.points, was)
        }
      }
      assert.ok(result === 'done' && state.points > z.targets[2])
    }
  const data = defaultSave()
  assert.equal(totalStuntStars(data), 0)
  data.ramps.fill(65)
  data.traps.fill(240)
  data.drifts.fill(2600)
  assert.equal(totalStuntStars(data), stunts.length * 3)
})
test('record ghost and checkpoint splits, reuse them after a restart, and reject malformed traces', () => {
  const s = fresh(),
    id = races.findIndex(r => r.solo)
  const r = lap(s, id, 0)
  assert.ok(r.finish)
  const pb = s.save.ghost!
  assert.ok(pb.points.length > 1000 && pb.splits.length === races[id].gates.length)
  const near = ghostAt(pb, 0)!,
    mid = ghostAt(pb, r.time / 2)!
  assert.ok(near && mid && dist(near, mid) > 140)
  assert.equal(ghostAt(pb, r.time + 4), null)
  assert.equal(parseGhost({ model: 2, points: [0, 0, 0] }), null)
  const restored = parseSave(JSON.stringify(s.save))
  assert.deepEqual(restored.ghost, pb)
  s.retry()
  advance(s, 420, { throttle: 1 })
  const prior = s.recording!.points.length
  advance(s, 30, { rewind: true })
  advance(s, 12, { throttle: 1 })
  assert.ok(s.recording!.points.length < prior)
  assert.deepEqual(s.save.ghost, pb)
})
test('deterministic randomized input and resets never produce an invalid velocity or pose', () => {
  const s = fresh(),
    rng = randomSeed(87)
  for (let i = 0; i < 1000; i++) {
    if (i % 100 === 0) s.teleport(roads[i / 100].pose(0.32))
    advance(s, 10, {
      throttle: rng() > 0.24 ? 1 : 0,
      brake: rng() < 0.084 ? 1 : 0,
      steer: rng() * 2 - 1,
      handbrake: rng() < 0.13,
      boost: rng() > 0.72,
      rewind: rng() > 0.94,
    })
    const d = s.car
    assert.ok([d.x, d.y, d.z, d.speed, d.h, d.nitro, d.pitch, d.roll].every(Number.isFinite))
    assert.ok(d.nitro >= 0 && d.nitro <= 1 && d.speed >= -16.01 && d.speed < 91)
  }
})
for (const [i, r] of races.entries()) {
  test('starts, passes the full sequence and records a result for ' + r.name, () => {
    const s = fresh()
    const record = lap(s, i, 2)
    assert.ok(record.finish && record.count === record.gate)
    assert.equal(record.restores, 0)
    assert.ok(s.panel === 'results' && s.save.times[i] > 0 && s.save.medals[i] >= 1)
    const before = s.save.xp
    advance(s, 90)
    assert.equal(s.save.xp, before)
    s.retry()
    assert.equal(s.run!.gate, 0)
    s.finishFree()
    assert.equal(s.panel, null)
  })
}
