import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three/webgpu'
import { dist, offset } from '../src/core/math'
import { ground } from '../src/core/land'
import { citizens } from '../src/core/residents'
import { panoramas } from '../src/core/panorama'
import { roadById, spawn } from '../src/core/roads'
import { Simulation, STEP } from '../src/game/sim'
import { neutral } from '../src/game/drive'
import { boards, carSpecs } from '../src/game/data'
import { drivingAction, type Controls } from '../src/game/input'
import { currentStage } from '../src/game/errands'
import { finishedPages, hasReturnLetter, pageReward } from '../src/game/letters'
import { parseSave } from '../src/game/save'
import { captureTrip, resolveTrip } from '../src/game/resume'
import { Motion } from '../src/view/motion'
import { CameraRig } from '../src/view/camera'

const map = new Simulation().map
const setup = () => {
  const s = new Simulation(undefined, map)
  s.locals = []
  s.leaveCamp()
  return s
}
function lens() {
  const camera = new PerspectiveCamera(54, 16 / 9, 0.12, 3000)
  const ctrl = { orbit: 0, elevation: 0, zoom: 1, lookBack: false, drag: null } as Controls
  const rig = new CameraRig(camera, ctrl)
  return { camera, ctrl, rig }
}
const advance = (s: Simulation, n: number) => {
  for (let i = 0; i < n; i++) s.tick({ ...neutral(), throttle: 1, boost: true })
}

test('walk, return, drive again and resume a route from the real parked car in all eight models', () => {
  const s = setup()
  for (let i = 0; i < carSpecs.length; i++) {
    s.save.model = i
    s.teleport(roadById.林桥.at(335))
    s.setWaypoint(citizens[3].stop, citizens[3].name)
    const car = s.car,
      pose = { ...car },
      from = captureTrip(s)
    assert.ok(from)
    car.nitro = 0.361
    assert.ok(s.toggleWalk())
    assert.equal(s.parked, car)
    assert.ok(s.atCar)
    assert.ok(s.toggleWalk())
    assert.equal(s.car, car)
    assert.ok(s.toggleWalk())
    const metres = s.save.metres
    advance(s, 210)
    assert.equal(s.history.length, 0)
    assert.equal(s.save.metres, metres)
    assert.ok(dist(s.car, car) > 5)
    assert.equal(s.toggleWalk(), false)
    assert.equal(captureTrip(s), from)
    assert.equal(resolveTrip(captureTrip(s))?.point, citizens[3].stop)
    s.reset()
    assert.equal(s.car, car)
    assert.equal(car.nitro, 0.361)
    assert.equal(dist(car, pose), 0)
    assert.equal(s.nav?.point, citizens[3].stop)
    assert.ok(!s.walker)
    advance(s, 25)
    assert.ok(s.save.metres > metres)
  }
})
test('walking cannot bypass event restrictions, rewind a vehicle or collect a car-only board', () => {
  const s = setup()
  s.car.speed = 3
  assert.equal(s.toggleWalk(), false)
  s.car.speed = 0.8
  s.tick(neutral())
  assert.ok(s.history.length)
  assert.ok(s.toggleWalk())
  Object.assign(s.car, { x: boards[0].x, z: boards[0].z })
  s.tick({ ...neutral(), rewind: true })
  assert.ok(!s.save.boards[0])
  assert.ok(!s.rewind)
  s.startRace(0, true)
  assert.equal(s.parked, null)
  assert.equal(s.toggleWalk(), false)
  s.finishFree()
  s.teleport(spawn)
  assert.ok(s.toggleWalk())
  s.startJourney(1)
  assert.equal(s.toggleWalk(), false)
  assert.equal(s.parked, null)
  s.startTour(0)
  assert.equal(s.toggleWalk(), false)
  s.teleport(spawn)
  assert.ok(s.toggleWalk())
  s.home()
  assert.equal(s.parked, null)
  assert.equal(s.toggleWalk(), false)
})
test('on foot a driver may talk and take a field photo, but never honk, scan or load a parked vehicle remotely', () => {
  const s = setup()
  for (const c of citizens) {
    s.teleport(c.stop)
    assert.ok(s.toggleWalk())
    assert.equal(drivingAction(s), 'chat')
    s.talk()
    assert.equal(s.speaker, c.region)
    s.back()
    assert.ok(s.walker)
  }
  for (const c of citizens.slice(1)) {
    for (const leg of [0, 1] as const) {
      s.save.errand = { region: c.region, leg }
      const stage = currentStage(s.save)!
      s.teleport(stage.point)
      assert.ok(s.toggleWalk(), stage.name)
      if (stage.action === 'photo') {
        assert.equal(drivingAction(s), 'photo')
        s.errandSignal('photo')
        assert.equal(s.save.errand.leg, 2)
      } else {
        assert.equal(s.nearbyTask, undefined)
        s.errandSignal('horn')
        for (let i = 0; i < 211; i++) s.tick(neutral())
        assert.equal(s.save.errand.leg, leg)
      }
    }
  }
})
test('a page needs both a favour and a picture, in either order, and the final letter survives reload', () => {
  const s = setup()
  for (const p of panoramas) {
    const i = p.region
    assert.equal(finishedPages(s.save), i)
    assert.equal(hasReturnLetter(s.save), false)
    if (i % 2) s.save.favors[i] = true
    s.teleport(p.pose)
    assert.ok(s.toggleWalk())
    s.open('photo')
    assert.ok(!s.photoPortrait)
    assert.equal(s.recordView(p), true)
    assert.equal(s.recordView(p), false)
    s.back()
    if (!(i % 2)) {
      assert.equal(pageReward(s.save, i), '')
      assert.equal(finishedPages(s.save), i)
      s.save.favors[i] = true
    }
    assert.ok(pageReward(s.save, i))
  }
  const reload = parseSave(JSON.stringify(s.save))
  assert.equal(finishedPages(reload), 7)
  assert.equal(hasReturnLetter(reload), true)
  assert.match(pageReward(reload, 6), /回信/)
  assert.equal(finishedPages(parseSave('{"version":1,"xp":8500}')), 0)
})
test('the actor and interpolated stride follow 100 Hz motion without moving the parked vehicle', () => {
  const s = setup(),
    motion = new Motion()
  motion.capture(s)
  assert.ok(s.toggleWalk())
  assert.equal(motion.sample(s, 0.5), s)
  advance(s, 49)
  motion.capture(s)
  const before = s.walker!.stride
  s.tick({ ...neutral(), throttle: 1 })
  const after = s.walker!.stride
  const frame = motion.sample(s, 0.5)
  assert.ok(after > before)
  assert.equal(frame.parked, s.parked)
  assert.ok(Math.abs(frame.walker!.stride - (before + after) * 0.5) < 0.00001)
  assert.equal(s.walker!.stride, after)
  s.reset()
  assert.equal(motion.sample(s, 0.5), s)
})
test('the walking arm keeps clearance at the harbour lights and through a narrow shopfront turn', () => {
  const s = setup()
  const { camera, rig } = lens()
  for (const c of [citizens[0], citizens[3]]) {
    for (const ratio of [16 / 9, 390 / 844]) {
      s.teleport(c.stop)
      s.save.prefs.camera = 4
      s.save.model = 2
      assert.ok(s.toggleWalk())
      camera.aspect = ratio
      if (c.region) s.walkYaw += 0.54
      rig.update(s, STEP)
      const heading = s.walkYaw,
        last = camera.position.clone()
      for (let n = 0; n < 182; n++) {
        if (c.region) advance(s, 1)
        rig.update(s, STEP)
        assert.ok(!rig.cockpitActive)
        assert.equal(s.walkYaw, heading)
        const head = new Vector3(s.car.x, s.car.y + 1.59, s.car.z)
        camera.updateMatrixWorld()
        assert.ok(camera.position.distanceTo(last) < 0.245)
        assert.ok(camera.position.distanceTo(head) > camera.near + 0.13)
        head.project(camera)
        assert.ok(Math.abs(head.x) < 0.9 && Math.abs(head.y) < 0.94 && Math.abs(head.z) < 1)
        last.copy(camera.position)
      }
    }
  }
})
test('portrait composition keeps the face framed and never steers the player', () => {
  const s = setup()
  const { camera, ctrl, rig } = lens()
  for (const c of [spawn, ...panoramas.map(p => p.pose), ...citizens.map(h => h.stop)]) {
    s.teleport(c)
    assert.ok(s.toggleWalk())
    const position = offset(s.car, s.car.h, 0),
      heading = s.car.h
    s.open('photo')
    s.photoPortrait = true
    for (const aspect of [16 / 9, 1, 390 / 844]) {
      camera.aspect = aspect
      for (const orbit of [0, 0.38, -0.49]) {
        ctrl.orbit = orbit
        rig.update(s, STEP)
        camera.updateMatrixWorld()
        const point = new Vector3(s.car.x, s.car.y + 1.61, s.car.z).project(camera)
        assert.ok(Math.abs(point.x) < 0.78 && Math.abs(point.y) < 0.9 && Math.abs(point.z) < 1)
      }
    }
    s.open('postcard', 'photo')
    s.back()
    assert.ok(s.photoPortrait)
    s.back()
    assert.equal(s.photoPortrait, false)
    assert.equal(s.car.h, heading)
    assert.equal(dist(position, s.car), 0)
  }
})

test('all seven hosts can pose with the driver from the car or the path, without advancing jobs or moving the clock', () => {
  const s = setup()
  const { camera, rig } = lens()
  for (const c of citizens)
    for (const foot of [true, false]) {
      s.teleport(c.stop)
      s.refreshClimate(53)
      if (foot) assert.ok(s.toggleWalk())
      s.talk()
      s.dialogue = 'story'
      const time = s.climate.hour,
        weather = s.climate.condition,
        prefs = { ...s.save.prefs }
      const d = { ...s.car }
      const parked = s.parked
      s.open('photo', 'chat')
      const group = s.together!
      assert.equal(group.host, c)
      assert.equal(s.climate.hour, time)
      assert.ok(s.photoPortrait)
      assert.equal(s.exposure, undefined)
      assert.ok(dist(c.pose, group.position) > 0.78)
      assert.ok(Math.abs(group.y - ground(c.pose.x, c.pose.z)) < 0.1)
      if (!c.region) assert.equal(group.y, 4.484)
      for (const aspect of [16 / 9, 1, 390 / 844, 568 / 320]) {
        camera.aspect = aspect
        rig.update(s, STEP)
        camera.updateMatrixWorld()
        assert.equal(s.map.sightline(group.center, group.y + 1.16, camera.position, camera.position.y, 0.19), 1)
        for (const p of [group.position, c.pose]) {
          for (const h of [0.13, 1.63, 1.996]) {
            const v = new Vector3(p.x, ground(p.x, p.z) + h, p.z).project(camera)
            assert.ok(
              Math.abs(v.x) < 0.91 && Math.abs(v.y) < 0.93 && Math.abs(v.z) < 1,
              c.name + ' at ' + aspect + ' height ' + h
            )
          }
        }
      }
      group.light = 3
      group.studioTime = true
      group.weather = 7
      s.refreshClimate()
      assert.equal(s.climate.condition, 7)
      s.open('postcard', 'photo')
      s.back()
      assert.equal(s.together, group)
      assert.equal(s.panel, 'photo')
      s.back()
      assert.equal(s.panel, 'chat')
      assert.equal(s.dialogue, 'story')
      assert.equal(s.speaker, c.region)
      assert.equal(s.together, undefined)
      assert.equal(s.photoPortrait, false)
      assert.deepEqual(s.car, d)
      assert.equal(s.parked, parked)
      assert.equal(s.climate.hour, time)
      assert.equal(s.climate.condition, weather)
      assert.deepEqual(s.save.prefs, prefs)
      assert.ok(!s.save.favors.some(Boolean))
      assert.ok(!s.save.photos.some(Boolean))
    }
})
