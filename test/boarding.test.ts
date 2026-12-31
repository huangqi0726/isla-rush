import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, Quaternion } from 'three/webgpu'
import { hulls, signedDistance, boxAt } from '../src/core/collision'
import { offset } from '../src/core/math'
import { roadById, spawn } from '../src/core/roads'
import { DoorApproach } from '../src/game/approach-door'
import { neutral } from '../src/game/drive'
import type { Controls } from '../src/game/input'
import { Simulation, STEP } from '../src/game/sim'
import { Boarding } from '../src/view/boarding'
import { CameraRig } from '../src/view/camera'
import { JiYao } from '../src/view/jiyao'
import { Motion } from '../src/view/motion'
const world = new Simulation().map
const site = roadById.Da.at(301)
function setup(m = 2, mode = 0) {
  const sim = new Simulation(undefined, world)
  sim.locals = []
  sim.save.model = m
  sim.save.prefs.camera = mode
  sim.teleport(site)
  const input = { orbit: 0, elevation: 0, zoom: 1, lookBack: false, drag: null } as Controls
  const camera = new PerspectiveCamera(54, 16 / 9, 0.1, 4000)
  const rig = new CameraRig(camera, input)
  rig.update(sim, 1 / 60)
  return { sim, camera, rig }
}
function exit(model = 2, side = -1) {
  const { sim, camera, rig } = setup(model)
  assert.ok(sim.toggleWalk())
  const d = sim.walker!,
    car = sim.parked!
  Object.assign(d, offset(car, car.h, side * (hulls[model].width + 0.61), -0.584))
  const take = new Boarding(sim, true, d, camera)
  return { sim, camera, rig, d, car, take }
}
test('both door sides support a continuous seat to standing path on all eight models', () => {
  const actor = new JiYao()
  const names = [
    'head',
    'left-wrist',
    'right-wrist',
    'left-boot',
    'right-boot',
    'left-shin',
    'right-shin',
    'left-cuff',
    'right-cuff',
  ]
  const bones = names.map(name => actor.root.getObjectByName(name)!)
  const frames = bones.map(() => ({ p: new Vector3(), q: new Quaternion() }))
  const tick = new Vector3(),
    turn = new Quaternion()
  for (const m of hulls.keys())
    for (const sign of [-1, 1]) {
      const { sim, car, d, take } = exit(m, sign)
      const from = { ...d }
      const seconds = take.duration / 120
      assert.equal(take.open, 0)
      assert.equal(take.side, sign)
      for (let j = 0; j <= 120; j++) {
        const passage = take.pose(sim)
        actor.root.position.set(passage.x, passage.y, passage.z)
        actor.root.scale.setScalar(passage.scale)
        actor.root.rotation.y = -passage.h
        actor.update(
          { time: 2 + j * seconds, action: 'idle', passage, lookYaw: passage.look, ground: () => 0 },
          seconds
        )
        actor.root.updateMatrixWorld(true)
        for (const [index, o] of bones.entries()) {
          const last = frames[index],
            label = m + ' ' + o.name + ' at ' + j
          o.getWorldPosition(tick)
          o.getWorldQuaternion(turn)
          if (j) {
            assert.ok(tick.distanceTo(last.p) < 0.134, label + ' jumped position')
            assert.ok(turn.angleTo(last.q) < 0.62, label + ' rotated abruptly')
          }
          if (o.name.endsWith('cuff') || o.name.endsWith('shin')) assert.ok(o.scale.y < 1.018, label + ' stretched')
          last.p.copy(tick)
          last.q.copy(turn)
        }
        if (!j) assert.ok(Math.abs(passage.hip * passage.scale - take.layout.seatY) < 0.003)
        if (j === 60) assert.equal(take.open, m === 5 ? 0 : 1)
        if (j < 120) take.advance(seconds, neutral(), sim)
      }
      assert.equal(take.open, 0)
      assert.equal(sim.parked, car)
      assert.deepEqual(sim.walker, from)
      assert.ok(Math.abs(actor.root.position.x - d.x) < 0.001)
      assert.ok(Math.abs(actor.root.position.z - d.z) < 0.001)
      assert.equal(actor.root.scale.x, 1)
    }
  actor.dispose()
})
test('every camera mount can enter and leave without snapping through the roof', () => {
  const dt = 1 / 60
  for (const m of [0, 2, 5, 7])
    for (const mode of [0, 1, 2, 3, 4]) {
      const { sim, camera, rig } = setup(m, mode)
      const position = camera.position.clone(),
        orientation = camera.quaternion.clone()
      let fov = camera.fov
      for (const steppingOut of [true, false]) {
        const before = sim.walker
        assert.ok(sim.toggleWalk())
        const transition = new Boarding(sim, steppingOut, (before ?? sim.walker)!, camera)
        for (let i = 0; i < 90; i++) {
          sim.tick(neutral())
          rig.update(sim, dt)
          if (transition.advance(dt, neutral(), sim)) transition.camera(camera, sim, rig.cockpitActive)
          const label = m + ' mount ' + mode + ' frame ' + i
          assert.ok(camera.position.distanceTo(position) < 0.82, label + ' position')
          assert.ok(camera.quaternion.angleTo(orientation) < 0.097, label + ' angle')
          assert.ok(Math.abs(camera.fov - fov) < 2.6, label + ' lens')
          position.copy(camera.position)
          orientation.copy(camera.quaternion)
          fov = camera.fov
        }
        assert.equal(rig.cockpitActive, mode === 4 && !steppingOut)
      }
    }
})
test('approaching the car walks around the body and defers to fresh manual input', () => {
  const { sim } = setup()
  for (const [m, hull] of hulls.entries())
    for (const side of [-1, 1])
      for (const [x, z] of [
        [0, 3.24],
        [0.8, 3.54],
        [0.877, -3.75],
        [0.12, -3.27],
        [1.8, 1.9],
        [1.9, -2.1],
        [2.64, 1.1],
      ]) {
        sim.teleport(site)
        sim.save.model = m
        const car = sim.car
        assert.ok(sim.toggleWalk())
        const d = sim.walker!
        const start = offset(car, car.h, side * x, z)
        Object.assign(d, start, { h: Math.atan2(car.x - start.x, start.z - car.z) })
        const hullAt = {
          ...car,
          box: boxAt(car, hull.width, hull.length),
          kind: 'car',
          radius: 0,
          height: hull.height,
          from: car.y,
          top: car.y + hull.height,
        }
        const plan = DoorApproach.plan(sim)!
        assert.ok(plan)
        assert.equal(plan.control(sim, { ...neutral(), throttle: 1 }, STEP), 'stop')
        let ready = false
        for (let j = 0; j < 540; j++) {
          const action = plan.control(sim, neutral(), STEP)
          if (action === 'ready') {
            ready = true
            break
          }
          if (action === 'stop') break
          sim.tick(action)
          assert.ok(signedDistance(hullAt, d.x, d.z) > 0.319)
        }
        assert.ok(ready && sim.atCar, 'approach ' + m + ' ' + side + ' ' + x + ' ' + z)
      }
})
test('door sounds trigger once at the latch, step and close, even when the action speeds up', () => {
  for (const m of [2, 5, 7])
    for (const hz of [22, 60, 144]) {
      const { sim, d, camera } = exit(m)
      for (const out of [true, false]) {
        if (!out) sim.board()
        const take = new Boarding(sim, out, d, camera)
        const cues: string[] = []
        const press = { ...neutral(), throttle: 1, boost: true }
        let time = 0
        while (take.advance(1 / hz, press, sim, (_, cue) => cues.push(cue))) time += 1 / hz
        assert.ok(time < 0.65)
        assert.deepEqual(cues, m === 5 ? ['plant'] : ['release', 'plant', 'close'])
      }
    }
})
test('reversing a door gesture reuses its opening; menus and teleports discard it', () => {
  const { sim, camera, take, d } = exit()
  take.advance(0.201, neutral(), sim)
  assert.ok(take.open > 0.11 && take.open < 0.99)
  sim.board()
  const back = new Boarding(sim, false, d, camera, take)
  assert.ok(Math.abs(back.open - take.open) < 1e-10)
  assert.ok(!take.advance(STEP, neutral(), sim))
  sim.open('photo')
  assert.ok(!back.advance(STEP, neutral(), sim))
  sim.teleport(spawn)
  assert.ok(!back.advance(STEP, neutral(), sim))
})
test('step counter and velocity interpolate across the fixed update without changing the source', () => {
  const { sim } = exit()
  const motion = new Motion()
  for (const boost of [false, true, false])
    for (let i = 0; i < 65; i++) {
      const w = sim.walker!
      const a = w.steps!,
        v = w.speed
      motion.capture(sim)
      sim.tick({ ...neutral(), throttle: 1, boost })
      const before = w.steps!,
        b = w.speed
      for (const f of [0, 0.17, 0.51, 0.88, 1]) {
        const d = motion.sample(sim, f).walker!
        assert.ok(Math.abs(d.steps! - (a + (before - a) * f)) < 1e-8)
        assert.ok(Math.abs(d.speed - (v + (b - v) * f)) < 1e-8)
      }
      assert.equal(w.steps, before)
      assert.equal(w.speed, b)
    }
})
