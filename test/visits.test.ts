import test from 'node:test'
import assert from 'node:assert/strict'
import { citizens } from '../src/core/residents'
import { panoramas } from '../src/core/panorama'
import { drivingAction, padShortcut } from '../src/game/input'
import { Simulation } from '../src/game/sim'
import { currentStage, errandGoal, workProgress } from '../src/game/errands'
import { driver, neutral } from '../src/game/drive'
import { races } from '../src/game/data'
import { captureTrip, resolveTrip } from '../src/game/resume'
import { parseSave } from '../src/game/save'
import { nextStop } from '../src/game/stops'
import { applyWrap, paintFor, liveries } from '../src/game/gallery'
import { panoramaCamera, inFrame } from '../src/view/picture'
import { PerspectiveCamera } from 'three/webgpu'
import { dist } from '../src/core/math'
const map = new Simulation().map
function setup() {
  const sim = new Simulation(undefined, map)
  sim.locals = []
  return sim
}
test('the spawn angler takes a stopped greeting but a race destination takes precedence', () => {
  const sim = setup()
  sim.leaveCamp()
  assert.equal(drivingAction(sim), 'chat')
  assert.equal(padShortcut(sim, 'KeyQ'), 'chat')
  sim.car.speed = 7
  assert.notEqual(drivingAction(sim), 'chat')
  sim.car.speed = 0
  sim.setWaypoint(races[0].spawn, races[0].name)
  assert.notEqual(drivingAction(sim), 'chat')
  sim.nav = null
  sim.talk()
  assert.equal(sim.speaker, 0)
  assert.equal(sim.panel, 'chat')
  sim.open('fishing', 'chat')
  sim.landFish({ index: 0, name: '珊瑚鲷', cm: 26, best: 26, record: true, first: true })
  const first = sim.save.xp
  assert.equal(first, 600)
  sim.landFish({ index: 0, name: '珊瑚鲷', cm: 25, best: 26, record: false, first: false })
  assert.equal(sim.save.xp, first)
  sim.back()
  assert.equal(sim.dialogue, 'caught')
  assert.equal(sim.panel, 'chat')
  sim.back()
  assert.ok(sim.driving)
})
test('six island jobs have two distinct requirements, a named return visit and a single XP payout', () => {
  for (const c of citizens.slice(1)) {
    const sim = setup()
    sim.teleport(c.stop)
    assert.equal(sim.nearbyHost, c)
    sim.talk()
    sim.acceptErrand()
    const dest = errandGoal(sim.save)!
    assert.equal(sim.nav?.point, dest.point, c.name)
    for (const leg of [0, 1]) {
      assert.equal(sim.save.errand!.leg, leg)
      const stage = currentStage(sim.save)!
      assert.equal(sim.nav!.point, stage.point)
      assert.ok(dist(sim.nav!.route.points.at(-1)!, stage.point) < 3, c.name)
      sim.teleport(stage.point)
      if (stage.action === 'photo' || stage.action === 'horn') {
        sim.tick(neutral())
        assert.equal(drivingAction(sim), stage.action)
        sim.errandSignal(stage.action)
      } else if (stage.action === 'quiet' || stage.action === 'sample') {
        sim.car.speed = stage.action === 'quiet' ? 6 : 12
        for (let i = 0; i < 180 && sim.save.errand!.leg === leg; i++) sim.tick({ ...neutral(), throttle: 0.29 })
      } else {
        for (let i = 0; i < 210 && sim.save.errand!.leg === leg; i++) sim.tick(neutral())
      }
      assert.equal(sim.save.errand?.leg, leg + 1, c.name + ' ' + stage.name)
      assert.deepEqual(parseSave(JSON.stringify(sim.save)).errand, sim.save.errand)
    }
    assert.equal(sim.nav?.point, c.stop)
    sim.teleport(c.stop)
    const score = sim.save.xp
    sim.talk()
    assert.equal(sim.dialogue, 'completed')
    assert.equal(sim.save.errand, null)
    assert.equal(sim.save.xp - score, 600)
    assert.ok(sim.save.favors[c.region])
    sim.back()
    sim.talk()
    assert.equal(sim.save.xp - score, 600)
  }
})
test('a new job requires explicit replacement, missions do not progress during a race or fast drive', () => {
  const sim = setup()
  for (const c of citizens.slice(1, 3)) {
    sim.teleport(c.stop)
    sim.talk()
    sim.acceptErrand()
  }
  assert.equal(sim.dialogue, 'switch')
  assert.equal(sim.save.errand?.region, 1)
  sim.acceptErrand()
  assert.equal(sim.save.errand?.region, 2)
  const target = currentStage(sim.save)!
  sim.startRace(1)
  sim.run!.count = 0
  Object.assign(sim.car, driver(target.point))
  for (let i = 0; i < 250; i++) sim.tick(neutral())
  assert.equal(sim.save.errand?.leg, 0)
  sim.car.speed = 40
  for (const kind of ['quiet', 'rest', 'collect', 'measure', 'deliver', 'sample'] as const)
    assert.equal(workProgress(kind, 0.61, sim.car, 0.01), 0)
})
test('postcard lighting, landmark framing, unlocked paint and ordinary paint survive cuts and saves', () => {
  const sim = setup()
  sim.save.prefs.weather = 7
  const prefs = { ...sim.save.prefs }
  for (const v of panoramas) {
    assert.equal(applyWrap(sim.save, v.region + 1), false)
    sim.teleport(v.pose)
    sim.refreshClimate()
    const clock = sim.climate.hour,
      rain = sim.climate.rain
    sim.open('photo')
    assert.equal(sim.exposure?.view, v)
    for (const aspect of [16 / 9, 1, 390 / 844]) {
      const c = new PerspectiveCamera(56, aspect, 0.16, 3000)
      panoramaCamera(c, sim.car, v, 0, 0, 1)
      assert.ok(inFrame(c, v), v.name + ' should be framed')
      panoramaCamera(c, sim.car, v, Math.PI, 0, 1)
      assert.ok(!inFrame(c, v), 'facing away must not count')
    }
    assert.ok(sim.recordView(v))
    assert.equal(sim.recordView(v), false)
    sim.back()
    assert.deepEqual(sim.save.prefs, prefs)
    assert.equal(sim.climate.hour, clock)
    assert.equal(sim.climate.rain, rain)
    assert.ok(applyWrap(sim.save, v.region + 1))
    assert.equal(paintFor(sim.save, sim.save.model), liveries[v.region].primary)
  }
  const reload = parseSave(JSON.stringify(sim.save))
  assert.deepEqual(reload.wraps, sim.save.wraps)
  assert.deepEqual(reload.photos, sim.save.photos)
  assert.equal(parseSave('{"version":1,"wraps":[1,2,6,-1,0]}').wraps.some(Boolean), false)
  assert.equal(parseSave('{"version":1,"errand":{"region":9,"leg":2}}').errand, null)
})
test('resident and photo pins can be restored without untrusted text, and keep the original destination', () => {
  const sim = setup()
  sim.teleport(nextStop(1, citizens[0].stop, [])!.pose)
  for (const i of [0, 2, 5, 6]) {
    for (const p of [citizens[i].stop, panoramas[i].pose]) {
      sim.setWaypoint(p, '路标')
      assert.equal(sim.nav?.point, p)
      const route = resolveTrip(captureTrip(sim))
      assert.equal(route?.point, p)
      assert.notEqual(route?.label, '地图路标')
    }
  }
})
