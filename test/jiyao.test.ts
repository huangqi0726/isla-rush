import { strict as assert } from 'node:assert'
import test from 'node:test'
import * as T from 'three/webgpu'
import { drivingPosition } from '../src/view/cabin'
import { vehicleDimensions } from '../src/view/car'
import { stepLength } from '../src/core/gait'
import { JiYao, type JiYaoPose } from '../src/view/jiyao'

const v = new T.Vector3()
const mesh = (model: JiYao, name: string) => model.root.getObjectByName(name) as T.Mesh

test('the articulated driver and on-foot assets have finite geometry and independent lifetimes', () => {
  const full = new JiYao(),
    driver = new JiYao('driver')
  const box = new T.Box3().setFromObject(full.root, true)
  assert.ok(Math.abs(box.min.y) < 0.001 && Math.abs(box.max.y - 1.77) < 0.03)
  for (const model of [full, driver]) {
    let count = 0,
      batches = 0
    const used = new Set<T.BufferGeometry>(),
      released = new Set<T.BufferGeometry>()
    model.root.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      batches++
      const g = o.geometry
      used.add(g)
      g.addEventListener('dispose', () => released.add(g))
      for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite))
      count += g.attributes.position.count / 3
    })
    if (model === full) assert.ok(count > 20000 && count < 40000 && batches <= 24)
    else assert.ok(count < 6000 && batches <= 9)
    model.dispose()
    assert.deepEqual(released, used)
  }
})

test('every planted sole follows the terrain during walking, running and a change of grade', () => {
  const model = new JiYao()
  for (const action of ['walk', 'run'] as const) {
    const speed = action === 'walk' ? 2.52 : 6.12
    const step = stepLength(speed)
    for (const grade of [0, 0.174, -0.19]) {
      const ground = (x: number, z: number) => grade * z + 0.052 * x
      let flight = 0
      for (let j = 0; j < 80; j++) {
        const stride = (j * step) / 40
        model.update({ action, time: stride / speed, speed, stride, ground }, 0)
        model.root.updateMatrixWorld(true)
        let clear = Infinity
        for (const f of ['left', 'right']) {
          const boot = mesh(model, f + '-boot'),
            pts = boot.geometry.attributes.position
          for (let n = 0; n < pts.count; n++) {
            v.fromBufferAttribute(pts, n).applyMatrix4(boot.matrixWorld)
            clear = Math.min(clear, v.y - ground(v.x, v.z))
          }
        }
        assert.ok(clear > -0.001, action + ' penetrated the surface')
        if (clear > 0.006) flight++
      }
      if (action === 'walk') assert.equal(flight, 0)
      else assert.ok(flight > 15 && flight < 40)
    }
  }
  // The end of a pier is not the ocean floor. Outliers from the adjacent
  // water cell must never pull the hips through the boards.
  model.update({ action: 'fish', time: 4, ground: () => -7.12 }, 0)
  assert.ok(mesh(model, 'hips').position.y > 0.84)
  model.dispose()
})

test('hands grip a tilted physical steering rim throughout a turn', () => {
  const driver = new JiYao('driver')
  // Share the production cabin coordinates. With the driver looking
  // through the windshield, the wheel should be below his sightline.
  for (const [model, size] of vehicleDimensions.entries()) {
    const { hip, high, deck, unit, cy, handwheel: wheel } = drivingPosition(model, size)
    const { radius } = wheel
    for (const steer of [-1, -0.5, 0, 0.5, 1]) {
      driver.update({ action: 'drive', time: 1, wheel, steer }, 1 / 60)
      const eye = hip + unit * mesh(driver, 'head').getWorldPosition(v).y
      const top = hip + unit * new T.Box3().setFromObject(mesh(driver, 'head'), true).max.y
      assert.ok(eye > deck + 0.072, 'eyes below dash on car ' + model)
      assert.ok(eye > cy + radius * unit * Math.cos(0.376) + 0.018, 'steering rim blocks car ' + model)
      assert.ok(top < high, 'hair clips roof on car ' + model)
      for (const id of ['right-grip', 'left-grip']) {
        mesh(driver, id).getWorldPosition(v)
        v.sub(new T.Vector3(wheel.x, wheel.y, wheel.z))
        v.applyAxisAngle(new T.Vector3(1, 0, 0), 0.376)
        assert.ok(Math.abs(v.z) < 1e-6)
        assert.ok(Math.abs(v.length() - radius) < 1e-6)
      }
      for (const name of ['left-cuff', 'right-cuff']) {
        assert.ok(Math.abs(mesh(driver, name).scale.y - 1) < 0.01)
      }
    }
  }
  driver.dispose()
})

test('the camera moves from belt to eye, the fishing grip remains in world space and root ownership is preserved', () => {
  const person = new JiYao(),
    root = person.root
  root.position.set(67, 14, -128)
  root.rotation.y = 2.83
  const waist = person.cameraLens.getWorldPosition(new T.Vector3())
  person.update({ action: 'photo', time: 2.1, lookYaw: 0.284, lookPitch: -0.152 }, 0)
  assert.ok(person.cameraLens.getWorldPosition(v).y - waist.y > 0.49)
  for (const action of ['idle', 'ready', 'talk', 'run', 'jump', 'walk', 'fish'] as JiYaoPose['action'][]) {
    for (let i = 0; i < 32; i++) {
      person.update({ action, time: 3 + i * 0.032, vy: 3.74 - i * 0.238, turn: 0.47, speed: 4.14 }, 0.032)
      root.updateMatrixWorld(true)
      root.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
  }
  assert.equal(root.rotation.y, 2.83)
  assert.deepEqual(root.position.toArray(), [67, 14, -128])
  root.worldToLocal(person.rightHand.getWorldPosition(v))
  assert.ok(v.x > 0 && v.y > 1 && v.z < -0.26)
  person.dispose()
})

test('all three portraits hold an open-eyed expression and a planted stance at shutter time', () => {
  const actor = new JiYao()
  const ground = (x: number, z: number) => 0.087 * x - 0.129 * z
  const snapshot = () => {
    actor.root.updateMatrixWorld(true)
    const matrices: number[] = []
    actor.root.traverseVisible(o => matrices.push(...o.matrixWorld.elements))
    assert.ok(matrices.every(Number.isFinite))
    return matrices
  }
  const expressions = new Set<T.BufferGeometry>()
  for (const portrait of [0, 1, 2]) {
    const frame: JiYaoPose = { action: 'portrait', portrait, ground, time: 0.669 }
    // .669 s is a closed eye in ordinary idle. The still image must not
    // inherit that blink or a raised heel from the last running step.
    actor.update({ action: 'run', speed: 6.12, stride: 1.437, time: 0.669 }, 0)
    actor.update(frame, 0)
    const first = snapshot()
    assert.equal(mesh(actor, 'eyes').scale.y, 1)
    expressions.add(mesh(actor, 'mouth').geometry)
    for (const side of ['left', 'right']) {
      const boot = mesh(actor, side + '-boot'),
        pts = boot.geometry.attributes.position
      let min = Infinity
      for (let j = 0; j < pts.count; j++) {
        v.fromBufferAttribute(pts, j).applyMatrix4(boot.matrixWorld)
        min = Math.min(min, v.y - ground(v.x, v.z))
      }
      assert.ok(Math.abs(min) < 0.0001)
      assert.ok(Math.abs(mesh(actor, side + '-cuff').scale.y - 1) < 0.001)
    }
    const y = actor.rightHand.getWorldPosition(v).y
    if (portrait === 0) assert.ok(y > 0.9 && y < 1.15)
    if (portrait === 1) assert.ok(y > 1.54)
    if (portrait === 2) {
      assert.ok(mesh(actor, 'rangefinder-strap').visible)
      const camera = mesh(actor, 'rangefinder').getWorldPosition(new T.Vector3())
      assert.ok(camera.y > 1.01 && camera.y < 1.33)
      for (const id of ['left-grip', 'right-grip'])
        assert.ok(mesh(actor, id).getWorldPosition(v).distanceTo(camera) < 0.084)
    }
    actor.update({ action: 'photo', time: 6.17 }, 0)
    actor.update({ ...frame, time: 21.7 }, 0)
    assert.deepEqual(snapshot(), first)
  }
  assert.equal(expressions.size, 3)
  actor.update({ action: 'idle', time: 0.669 }, 0)
  assert.ok(!mesh(actor, 'rangefinder-strap').visible)
  assert.ok(mesh(actor, 'eyes').scale.y < 0.1)
  actor.dispose()
})

test('the harbour idle breathes and blinks but never drops the camera from its strap', () => {
  const model = new JiYao()
  model.update({ action: 'ready', time: 0.669 }, 0)
  const closed = mesh(model, 'eyes').scale.y
  const yaw = mesh(model, 'head').rotation.y
  model.update({ action: 'ready', time: 2.44 }, 0.017)
  assert.ok(closed < 0.11 && mesh(model, 'eyes').scale.y > 0.93)
  assert.notEqual(mesh(model, 'head').rotation.y, yaw)
  const v = new T.Vector3()
  assert.ok(model.cameraLens.getWorldPosition(v).y < 1)
  model.dispose()
})
