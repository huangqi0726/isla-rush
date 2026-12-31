import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { carSpecs } from '../src/game/data'
import { defaultSave } from '../src/game/save'
import type { Simulation } from '../src/game/sim'
import { cockpit, cockpitEye, cockpitPose } from '../src/view/cockpit'

function setup() {
  const sim = {
    save: defaultSave(),
    car: {
      x: 9,
      y: 340,
      z: 241,
      h: 0.73,
      pitch: 0.15,
      roll: -0.07,
      bouncePitch: 0,
      bounceRoll: 0,
      speed: 27.7,
      rpm: 0.71,
      gear: 3,
      steer: 0.4,
      nitro: 0.8,
    },
    climate: { night: 0.19 },
  } as Simulation
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(66, 16 / 9, 0.1, 3000)
  const rig = cockpit(scene, camera)
  const update = (on = true, yaw = 0, pitch = 0) => {
    if (on) cockpitPose(camera, sim.car, sim.save.model, yaw, pitch)
    rig.update(sim, 1 / 60, on, yaw, pitch)
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
  }
  const get = (name: string) => scene.getObjectByName('cockpit-' + name) as T.Mesh
  return { sim, scene, camera, rig, update, get }
}

test('the fifth camera is lazy, remains fixed to the driver while looking around and disposes on a paint change', () => {
  const { scene, sim, camera, rig, update, get } = setup()
  update(false)
  assert.equal(scene.children.length, 0)
  update()
  const base = scene.children[0],
    facing = base.quaternion.clone()
  const wheel = get('wheel')
  for (const [yaw, pitch] of [
    [1, 0.21],
    [-0.92, -0.28],
    [3.5, 0.77],
  ]) {
    update(true, yaw, pitch)
    assert.ok(base.quaternion.angleTo(facing) < 1e-6)
    assert.ok(camera.quaternion.angleTo(facing) > 0.8)
    assert.ok(base.position.equals(camera.position))
    assert.equal(get('wheel'), wheel)
  }
  update(false)
  assert.ok(!base.visible)
  let released = false
  wheel.geometry.addEventListener('dispose', () => {
    released = true
  })
  sim.save.wraps[sim.save.model] = 1
  update()
  assert.ok(released)
  assert.equal(scene.children.length, 1)
  rig.dispose()
  assert.equal(scene.children.length, 0)
})

test('every car has an eye point below its roof and a complete instrument panel', () => {
  const { sim, scene, camera, get, update, rig } = setup()
  for (const [model, spec] of carSpecs.entries()) {
    sim.save.model = model
    update()
    const eye = cockpitEye(model)
    assert.ok(eye.height < spec.mountY && eye.height > 1)
    assert.ok(get('wheel') && get('readings') && get('bonnet'))
    let faces = 0,
      draws = 0
    scene.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      const g = o.geometry
      draws++
      faces += (g.index?.count ?? g.attributes.position.count) / 3
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
    })
    assert.ok(draws <= 8 && faces < 15000, spec.name)
    for (const aspect of [16 / 9, 0.51]) {
      camera.aspect = aspect
      update()
      const ray = new T.Raycaster()
      for (const u of [-0.24, 0, 0.24])
        for (const v of [-0.112, 0.16, 0.464]) {
          ray.setFromCamera(new T.Vector2(u, v), camera)
          assert.equal(ray.intersectObjects(scene.children).length, 0, spec.name + ' blocked the road')
        }
    }
  }
  rig.dispose()
})

test('turning, shifts, analogue needles and charge update only the moving parts', () => {
  const { sim, update, get, rig } = setup()
  update()
  const d = sim.car,
    wheel = get('wheel')
  const speed = get('speed'),
    revs = get('revs')
  const before = [speed.rotation.z, revs.rotation.z]
  const display = get('readings').geometry
  const digits = display.index!,
    version = digits.version
  assert.ok(wheel.rotation.z < 0)
  update()
  assert.equal(digits.version, version)
  d.steer = -1
  d.rpm = 0.94
  d.speed = 60
  d.nitro = 0.15
  update()
  assert.ok(wheel.rotation.z > 0)
  assert.ok(speed.rotation.z < before[0] && revs.rotation.z < before[1])
  assert.equal(digits.version, version + 1)
  const lit = display.drawRange.count
  d.gear = -1
  update()
  assert.equal(digits.version, version + 2)
  assert.equal(get('readings').geometry, display)
  d.nitro = 1
  update()
  assert.ok(display.drawRange.count > lit)
  sim.save.model = 7
  d.gear = 1
  update()
  const ev = get('readings').geometry.index!,
    original = ev.version
  d.gear = 3
  update()
  assert.equal(ev.version, original)
  rig.dispose()
})
