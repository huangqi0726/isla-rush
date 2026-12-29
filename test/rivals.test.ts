import test from 'node:test'
import assert from 'node:assert/strict'
import { carPair, hulls } from '../src/core/collision'
import { angle, dist } from '../src/core/math'
import { carSpecs, races, rivalModel, segmentPose, type Race } from '../src/game/data'
import { driver, neutral, toLocal } from '../src/game/drive'
import { createRace, raceStep, resetPose } from '../src/game/race'
import { Simulation } from '../src/game/sim'

const dt = 0.01
const event = (id: string) => races.find(r => r.id === id)!

test('reset on GO preserves the full run-up, including the solo grid', () => {
  const s = new Simulation()
  for (const [i, r] of races.entries()) {
    s.startRace(i)
    const spawn = { ...s.car },
      run = s.run!
    run.count = dt
    s.tick(neutral())
    assert.equal(run.count, 0)
    s.reset()
    assert.ok(dist(s.car, spawn) < 1e-6, r.id)
    s.tick({ ...neutral(), throttle: 1 })
    s.reset()
    assert.ok(toLocal(r.spawn, s.car).along < -21, r.id)
    assert.equal(run.gate, 0)
    assert.ok(run.rivals.every(a => !carPair(s.car, hulls[2], a, hulls[rivalModel[a.index]])))
  }
})

test('a crowded reset chooses a clear lane without advancing to the next gate', () => {
  const r = event('sunset'),
    run = createRace(r)
  run.gate = 1
  run.progress = r.gates[0] + 41
  const blocked = resetPose(r, run)
  Object.assign(run.rivals[0], blocked)
  const clear = resetPose(r, run)
  assert.ok(!carPair(clear, hulls[2], run.rivals[0], hulls[rivalModel[0]]))
  assert.ok(r.path.closest(clear).s <= run.progress)
})

test('a personal time trial on a regular grid resets on the centre line', () => {
  const r = event('sunset'),
    run = createRace(r)
  run.rivals = []
  const start = segmentPose(r.path, run.progress, 0)
  assert.ok(dist(resetPose(r, run), start) < 1e-6)
  run.progress += 0.001
  assert.ok(dist(resetPose(r, run), start) < 1e-6)
  run.progress = 42
  assert.ok(dist(resetPose(r, run), r.path.at(38)) < 1e-6)
})

test('early checkpoint credit never changes the live order of two close cars', () => {
  const r = event('sunset'),
    run = createRace(r)
  const s = r.gates[0]
  run.rivals.length = 1
  run.progress = s - 1.4
  const bot = run.rivals[0]
  Object.assign(bot, r.path.at(s - 0.7, bot.lane), { s: s - 0.7, speed: 30 })
  const d = driver(r.path.at(s - 1.1, 2.58))
  d.speed = 30
  raceStep(r, run, d, r.path.at(s - 1.4, 2.58), dt, 2)
  assert.equal(run.gate, 1)
  assert.equal(run.place, 2)
})

test('photo finishes use the crossing order within a tick, with no early finish bonus', () => {
  const r = event('sunset'),
    end = r.path.length
  for (const [remaining, place] of [
    [0.06, 2],
    [0.27, 1],
  ]) {
    const run = createRace(r)
    run.time = 30
    run.gate = r.gates.length - 1
    run.progress = end - 1
    run.rivals.length = 1
    const bot = run.rivals[0]
    const d = driver(segmentPose(r.path, end - 0.2, 2.58))
    d.speed = 40
    raceStep(r, run, d, segmentPose(r.path, end - 0.6, 2.58), dt, 2)
    assert.equal(run.gate, r.gates.length - 1)
    Object.assign(bot, segmentPose(r.path, end - remaining, bot.lane), { s: end - remaining, speed: 30 })
    const previous = { ...d }
    Object.assign(d, segmentPose(r.path, end + 0.2, 2.58))
    raceStep(r, run, d, previous, dt, 2)
    assert.equal(run.gate, r.gates.length)
    assert.ok(bot.finish > 30.01 && bot.finish < run.time)
    assert.equal(run.place, place)
    assert.equal(run.time, 30.02)
  }
})

test('a finished rival cannot collide with a later arrival or change its result', () => {
  const r = event('sunset'),
    run = createRace(r)
  const bot = run.rivals[0]
  run.rivals.length = 1
  run.time = 36
  run.gate = r.gates.length - 1
  Object.assign(bot, r.path.at(r.path.length, bot.lane), { s: r.path.length, speed: 40, finish: 35 })
  const d = driver(bot),
    previous = { ...d }
  raceStep(r, run, d, previous, dt, 2)
  assert.deepEqual(d, previous)
  assert.equal(bot.finish, 35)
  assert.equal(run.place, 2)
})

test('rivals brake on the straight before the city turn and respect their power limits', () => {
  const r = event('downtown'),
    run = createRace(r)
  const d = driver(r.spawn)
  d.x += 10000
  run.rivals.length = 1
  const a = run.rivals[0],
    car = carSpecs[rivalModel[a.index]]
  let early = false
  for (let i = 0; i < 3000; i++) {
    const before = a.speed,
      s = a.s
    raceStep(r, run, d, d, dt, 2)
    assert.ok(a.speed - before <= car.power * dt + 1e-6)
    assert.ok(before - a.speed <= 20 * dt + 1e-6)
    assert.ok(Math.abs(a.s - s - a.speed * dt) < 1e-6)
    const h = r.path.at(s).h
    if (
      a.braking &&
      Math.abs(angle(r.path.at(s + 10).h - h)) < 0.04 &&
      Math.abs(angle(r.path.at(s + 100).h - h)) > 1
    )
      early = true
  }
  assert.ok(early)
})

test('the whole field can pass a stationary pickup in either lane or on the centre line', () => {
  const r = event('sunset')
  for (const side of [-2.58, 0, 2.58]) {
    const run = createRace(r)
    run.gate = 1
    run.progress = 154
    const p = r.path.at(run.progress, side),
      d = driver(p)
    for (let i = 0; i < 1500; i++) raceStep(r, run, d, d, dt, 2)
    assert.equal(dist(d, p), 0)
    assert.ok(run.rivals.every(a => a.s > 170))
  }
})

function field(r: Race, difficulty: number) {
  const run = createRace(r)
  const d = driver(r.spawn)
  d.x += 10000
  while (run.time < 200 && run.rivals.some(a => !a.finish)) {
    raceStep(r, run, d, d, dt, difficulty)
    for (const a of run.rivals) {
      if (a.finish) continue
      for (const b of run.rivals) {
        if (b.finish || b.index >= a.index || Math.abs(a.s - b.s) > 80) continue
        assert.ok(!carPair(a, hulls[rivalModel[a.index]], b, hulls[rivalModel[b.index]]), r.id + ' at ' + a.s)
      }
    }
  }
  assert.ok(run.rivals.every(a => a.finish > 0))
  return run.rivals.sort((a, b) => a.finish - b.finish)
}

test('the field stays separated on hairpins and different car classes lead on dirt and long straights', () => {
  const dust = event('dust')
  const [easy, standard, hard] = [0, 1, 2].map(level => field(dust, level)[0])
  assert.ok(easy.finish > standard.finish && standard.finish > hard.finish)
  assert.equal(rivalModel[hard.index], 1)
  const fast = field(event('harbour'), 2)
  assert.equal(rivalModel[fast[0].index], 3)
  field(event('lake'), 2)
})
