import assert from 'node:assert/strict'
import test from 'node:test'
import { dist } from '../src/core/math'
import { waystops } from '../src/core/living-sites'
import { carSpecs } from '../src/game/data'
import { neutral } from '../src/game/drive'
import { Simulation } from '../src/game/sim'
import { parseSave } from '../src/game/save'
import { captureTrip, resolveTrip, resumeTrip } from '../src/game/resume'
import { nextStop, stopAt, stopByPoint, stopProgress } from '../src/game/stops'
import { fieldDrive } from './wild-driver'

const sim = new Simulation()
sim.locals = []
sim.save.prefs.flow = 0
sim.save.prefs.weather = 1
test('all eight cars can leave the roadside and reach every stop without a crash or reset', () => {
  for (const model of carSpecs.keys()) {
    sim.save.model = model
    for (const stop of waystops) {
      sim.visitStop(stop, true)
      const path = sim.nav!.route
      assert.equal(sim.nav!.point, stop.pose, stop.name)
      assert.ok(path.length > 18 && dist(path.points.at(-1)!, stop.pose) < 1)
      const run = fieldDrive(sim, path)
      assert.ok(run.metres < 5.24 && !run.hits && !run.recovery, JSON.stringify({ model, stop: stop.name, run }))
      assert.ok(sim.save.stops.includes(stop.key), stop.name)
    }
  }
})
test('first visits refill nitro once and a cruise chains only unseen stops on the current island', () => {
  const s = new Simulation(undefined, sim.map)
  s.locals = []
  for (let region = 0; region < 7; region++) {
    const start = nextStop(region, s.car, s.save.stops)!
    s.visitStop(start, true, true)
    let count = 0
    while (s.nav) {
      const stop = stopByPoint.get(s.nav.point)!
      assert.equal(stop.region, region)
      assert.equal(s.nav.cruise, true)
      assert.equal(stopAt(stop.pose), stop)
      assert.ok(!s.save.stops.includes(stop.key))
      const { x, z, h } = stop.pose
      const cut = s.cameraCut
      const before = s.save.xp
      Object.assign(s.car, { x, z, h, vel: h, nitro: 0 })
      s.tick(neutral())
      assert.equal(s.cameraCut, cut)
      assert.equal(s.nitro, 1)
      const progress = stopProgress(region, s.save.stops)
      assert.equal(progress.count, ++count)
      assert.equal(s.save.xp - before, progress.total === count ? 500 : 100)
      s.car.nitro = 0.15
      const paid = s.save.xp
      s.tick(neutral())
      assert.equal(s.save.xp, paid)
      assert.ok(s.nitro < 0.16)
      assert.ok(count < 20)
    }
    assert.equal(nextStop(region, s.car, s.save.stops), undefined)
  }
  assert.equal(s.save.stops.length, 70)
  assert.equal(new Set(s.save.stops).size, 70)
  assert.deepEqual(parseSave(JSON.stringify(s.save)).stops, s.save.stops)
})
test('original saves retain all progress and a serialised stop or cruise restores the named destination', () => {
  const s = new Simulation(undefined, sim.map)
  const old = parseSave(
    JSON.stringify({ version: 1, model: 1, xp: 353, visited: [true, false, true], paints: [3, 4, 1, 6] })
  )
  assert.deepEqual(old.stops, [])
  assert.deepEqual(old.visited.slice(0, 3), [true, false, true])
  assert.deepEqual(old.paints.slice(0, 4), [3, 4, 1, 6])
  assert.deepEqual(parseSave(JSON.stringify({ version: 1, stops: ['0.4', '0.4', 0, 'bad', '1.2'] })).stops, [
    '0.4',
    '1.2',
  ])
  for (const cruise of [true, false]) {
    const stop = waystops[2]
    s.visitStop(stop, true, cruise)
    const trip = resolveTrip(captureTrip(s))
    assert.equal(trip?.point, stop.pose)
    assert.equal(trip?.label, stop.name)
    const target = new Simulation(undefined, sim.map)
    resumeTrip(target, trip!)
    assert.equal(target.nav?.point, stop.pose)
    assert.equal(!!target.nav?.cruise, cruise)
    assert.equal(target.save.stops.length, 0)
  }
})
test('overflight, race, and rewind cannot pay out a visit twice', () => {
  const s = new Simulation(undefined, sim.map)
  const { pose, key } = waystops[0]
  s.startRace(0)
  s.run!.count = 0
  Object.assign(s.car, pose)
  s.tick(neutral())
  assert.equal(s.save.stops.length, 0)
  s.teleport(pose)
  s.locals = []
  s.car.y += 8
  s.car.air = 8
  s.car.flight = 1
  s.car.speed = 1
  s.tick(neutral())
  assert.equal(s.save.stops.length, 0)
  for (let i = 0; i < 150; i++) s.tick(neutral())
  assert.deepEqual(s.save.stops, [key])
  for (let i = 0; i < 170; i++) s.tick({ ...neutral(), rewind: true })
  for (let i = 0; i < 165; i++) s.tick(neutral())
  assert.deepEqual(s.save.stops, [key])
  assert.equal(s.save.xp, 100)
})
