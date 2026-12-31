import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three/webgpu'
import { angle } from '../src/core/math'
import { ground } from '../src/core/land'
import { roadById } from '../src/core/roads'
import { neutral } from '../src/game/drive'
import { carSpecs } from '../src/game/data'
import type { Controls } from '../src/game/input'
import { Simulation } from '../src/game/sim'
import { CameraRig } from '../src/view/camera'

const sim = new Simulation()
sim.locals = []
const modes = ['追逐', '微缩', '低机位', '车头']
function view(mode: number) {
  sim.save.prefs.camera = mode
  sim.teleport(roadById.林桥.at(335))
  const lens = new PerspectiveCamera(57, 16 / 9, 0.16, 3000)
  const input = { orbit: 0, elevation: 0, lookBack: false, drag: null, zoom: 1 } as Controls
  const rig = new CameraRig(lens, input)
  const direction = new Vector3()
  function measure() {
    rig.update(sim, 0.01)
    const car = sim.car
    lens.getWorldDirection(direction)
    const heading = Math.atan2(direction.x, -direction.z)
    const along = (lens.position.x - car.x) * Math.sin(car.h) - (lens.position.z - car.z) * Math.cos(car.h)
    return { heading, along, offset: angle(heading - car.h) }
  }
  return { measure, input, lens }
}
for (const [mode, name] of modes.entries()) {
  test(name + ' keeps its side of the vehicle when braking, reversing and moving forward again', () => {
    const { measure, input } = view(mode)
    let last = measure(),
      negative = false,
      forward = false
    for (const [steps, throttle, brake] of [
      [85, 1, 0],
      [285, 0, 1],
      [220, 1, 0],
    ]) {
      for (let i = 0; i < steps; i++) {
        sim.tick({ ...neutral(), throttle, brake })
        const now = measure()
        assert.ok(Math.abs(angle(now.heading - last.heading)) < 0.025, 'camera spun while shifting')
        assert.ok(Math.abs(now.offset) < 0.02)
        assert.ok(mode === 3 ? now.along > 0.95 : now.along < -3.6, 'camera changed mounts')
        if (sim.car.speed < -8) negative = true
        if (negative && sim.car.speed > 4) forward = true
        last = now
      }
      if (brake) {
        assert.equal(sim.car.gear, -1)
        input.lookBack = true
        const back = measure()
        assert.ok(back.along > 3 && Math.cos(back.offset) < -0.999)
        input.lookBack = false
        const restored = measure()
        assert.ok(Math.abs(angle(restored.heading - last.heading)) < 0.01)
        assert.ok(Math.abs(restored.along - last.along) < 0.11)
      }
    }
    assert.ok(negative && forward)
  })
}
test('swapping between high and low cars preserves gallery framing and repeated selection is inert', () => {
  const { lens, input, measure } = view(0)
  const xp = sim.save.xp
  sim.save.xp = 8000
  sim.open('garage')
  input.orbit = 0.24
  input.elevation = 0.06
  measure()
  const position = lens.position.clone()
  const orientation = lens.quaternion.clone()
  for (const model of [4, 5, 6, 7, 0, 1, 3, 2]) {
    assert.ok(sim.swapCar(model))
    measure()
    assert.ok(lens.position.distanceTo(position) < 0.001, carSpecs[model].name)
    assert.ok(lens.quaternion.angleTo(orientation) < 0.001)
    const car = sim.car,
      cut = sim.cameraCut
    assert.equal(sim.swapCar(model), false)
    assert.equal(sim.car, car)
    assert.equal(sim.cameraCut, cut)
  }
  sim.save.xp = xp
  sim.open(null)
})
test('releasing a manual rear view on a steep climb restores the forward boom immediately', () => {
  for (const mode of modes.keys()) {
    const { lens, measure, input } = view(mode)
    sim.teleport(roadById.曜熔.at(35))
    sim.car.speed = -4
    for (let i = 0; i < 10; i++) measure()
    const expected = lens.position.clone()
    const original = lens.quaternion.clone()
    input.lookBack = true
    for (let i = 0; i < 12; i++) measure()
    input.lookBack = false
    for (let i = 0; i < 10; i++) {
      measure()
      assert.ok(lens.position.distanceTo(expected) < 0.24, 'rear sightline affected ' + modes[mode])
      assert.ok(lens.quaternion.angleTo(original) < 0.028, 'view jumped after Q in ' + modes[mode])
    }
  }
})

test('the hood camera stays clear of terrain when reversing down the tidal escarpment', () => {
  sim.save.prefs.weather = 1
  for (const model of carSpecs.keys()) {
    sim.save.model = model
    const { lens, measure } = view(3)
    sim.teleport({ x: 3080, z: 3375, h: 0 })
    for (let i = 0; i < 150; i++) {
      sim.tick({ ...neutral(), brake: i >= 30 ? 1 : 0 })
      const now = measure()
      const p = lens.position
      assert.ok(p.y - ground(p.x, p.z) > 0.39)
      assert.ok(now.along > 0.95 && Math.abs(now.offset) < 0.025)
    }
  }
  sim.save.model = 2
})

test('reverse steering follows body yaw across the angle boundary and preserves deliberate orbit input', () => {
  const { measure, input } = view(0)
  // Turn across ±π on the straight southbound bridge, with room to steer.
  sim.teleport({ ...roadById.G北.pose(0.45), h: Math.PI - 0.02 })
  const car = sim.car
  let last = measure()
  for (let i = 0; i < 165; i++) {
    sim.tick({ ...neutral(), brake: 1, steer: -0.17 })
    const now = measure()
    assert.ok(
      Math.abs(now.offset) < 0.16,
      JSON.stringify({ frame: i, offset: now.offset, yaw: car.yaw, slip: car.slip, impact: car.impact })
    )
    assert.ok(Math.abs(angle(now.heading - last.heading)) < 0.03)
    last = now
  }
  assert.ok(car.h > Math.PI && car.speed < -4)
  input.drag = 12
  input.orbit = 0.71
  assert.ok(Math.abs(measure().offset - 0.71) < 0.16)
})

test('locked mouse headings stay put through steering, timeout, reverse and a temporary rear view', () => {
  for (const mode of modes.keys()) {
    const { measure, input } = view(mode)
    const first = measure()
    input.freeLook = true
    input.orbit = 0.74
    input.elevation = 0.18
    input.onOrbit()
    const manual = measure()
    assert.ok(Math.abs(angle(manual.heading - first.heading) - 0.74) < 0.001)
    for (let i = 0; i < 650; i++) {
      sim.car.h += 0.006
      sim.car.speed = i < 300 ? 14 : -8
      sim.car.slip = 0.19 * Math.sin(i * 0.02)
      const frame = measure()
      assert.ok(Math.abs(angle(frame.heading - manual.heading)) < 0.001, modes[mode] + ' auto-turned')
    }
    assert.equal(input.orbit, 0.74)
    assert.equal(input.elevation, 0.18)
    input.lookBack = true
    assert.ok(Math.cos(measure().offset) < -0.99)
    input.lookBack = false
    assert.ok(Math.abs(angle(measure().heading - manual.heading)) < 0.001)
    input.freeLook = false
    input.orbit = input.elevation = 0
    assert.ok(Math.abs(measure().offset) < 0.19)
  }
})
