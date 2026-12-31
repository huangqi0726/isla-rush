import { strict as assert } from 'node:assert'
import test from 'node:test'
import * as T from 'three/webgpu'
import { runSpeed, runWeight, stepLength, walkSpeed } from '../src/core/gait'
import { JiYao } from '../src/view/jiyao'
import { gaitFoot, rollOver } from '../src/view/walking-cycle'

const point = (person: JiYao, key: string) => person.root.getObjectByName(key)!.getWorldPosition(new T.Vector3())
const bend = (a: T.Vector3, b: T.Vector3, c: T.Vector3) =>
  T.MathUtils.radToDeg(a.clone().sub(b).angleTo(c.clone().sub(b)))
const knee = (person: JiYao) =>
  bend(point(person, 'right-thigh'), point(person, 'right-shin'), point(person, 'right-boot'))
const elbow = (person: JiYao) =>
  bend(point(person, 'right-sleeve'), point(person, 'right-cuff'), point(person, 'right-wrist'))
const flat = () => 0
test('support moves at ground speed through the heel and toe rolls with a continuous launch and landing', () => {
  for (const speed of [0.73, walkSpeed, 2.5, 3, 4, 5, runSpeed]) {
    const step = stepLength(speed),
      run = runWeight(speed)
    const at = (phase: number) => gaitFoot(phase, step, run)
    const origin = at(0)
    assert.ok(Math.abs(at(2).depth - origin.depth) < 0.00001)
    assert.ok(Math.abs(at(2).pitch - origin.pitch) < 0.00001)
    const contact = (t: number) => {
      const p = at(t)
      return p.depth - step * t - rollOver(p.pitch)
    }
    const planted = contact(0)
    for (let i = 1; i < 2000; i++) {
      const t = i / 1000
      if (at(t).swing === 0) assert.ok(Math.abs(contact(t) - planted) < 1e-6)
      assert.ok(
        Math.abs(at(t).depth - at(t - 0.001).depth) < 0.0025,
        'position jumps at ' + speed + ' m/s, phase ' + t
      )
    }
    assert.ok(Math.abs((origin.depth - at(1.9999).depth) / 0.0001 - step) < 0.005)
  }
})
test('the shoulders counter the hips, arms counter the legs and a runner folds the elbow', () => {
  const model = new JiYao()
  for (const running of [false, true]) {
    const speed = running ? runSpeed : walkSpeed
    const height = [],
      kneeAngles = [],
      elbows = [],
      knees = [],
      wrists = []
    for (let i = 0; i <= 200; i++) {
      const steps = i / 100
      model.update(
        { action: running ? 'run' : 'walk', time: (steps * stepLength(speed)) / speed, steps, speed, ground: flat },
        0
      )
      height.push(point(model, 'hips').y)
      kneeAngles.push(knee(model))
      elbows.push(elbow(model))
      knees.push(point(model, 'right-shin').z)
      wrists.push(point(model, 'right-wrist').z)
      if (i === 0) {
        assert.ok(point(model, 'right-thigh').z < point(model, 'left-thigh').z)
        assert.ok(point(model, 'right-sleeve').z > point(model, 'left-sleeve').z)
        assert.ok(point(model, 'right-boot').z < point(model, 'left-boot').z)
        assert.ok(point(model, 'right-wrist').z > point(model, 'left-wrist').z)
      }
      if (i) {
        assert.ok(Math.abs(kneeAngles[i] - kneeAngles[i - 1]) < (running ? 4.6 : 3.25))
        assert.ok(Math.abs(height[i] - height[i - 1]) < 0.0054)
      }
    }
    assert.ok(Math.max(...elbows) < (running ? 108 : 166))
    assert.ok(Math.min(...elbows) > (running ? 66 : 140))
    assert.ok(Math.min(...kneeAngles) > (running ? 34 : 94))
    assert.ok(Math.max(...kneeAngles) < 169)
    assert.ok(Math.max(...knees) - Math.min(...knees) > 0.42)
    assert.ok(Math.max(...wrists) - Math.min(...wrists) > (running ? 0.57 : 0.39))
    assert.ok(Math.max(...height) - Math.min(...height) > (running ? 0.078 : 0.038))
  }
  model.dispose()
})

test('forearms never flip when blending into or out of a run and jump', () => {
  const model = new JiYao(),
    names = ['left-cuff', 'right-cuff', 'right-boot', 'left-boot']
  const prev = names.map(() => new T.Quaternion())
  let steps = 0
  for (let i = 0; i < 360; i++) {
    const air = i >= 131 && i < 177
    const speed =
      i < 60
        ? Math.min(walkSpeed, i * 0.15)
        : i < 217
          ? Math.min(runSpeed, (i - 60) * 0.24 + walkSpeed)
          : Math.max(0, runSpeed - (i - 217) * 0.28)
    if (!air) steps += speed / (stepLength(speed) * 60)
    model.update(
      {
        action: air ? 'jump' : speed === 0 ? 'idle' : speed > walkSpeed ? 'run' : 'walk',
        time: i / 60,
        steps,
        speed,
        vy: air ? 3.74 - ((i - 131) * 9.81) / 60 : 0,
        landing: i >= 177 ? Math.max(0, 1 - (i - 177) / 10) : 0,
        ground: flat,
      },
      1 / 60
    )
    names.forEach((name, j) => {
      const bone = model.root.getObjectByName(name)!
      const current = bone.getWorldQuaternion(new T.Quaternion())
      if (i) assert.ok(current.angleTo(prev[j]) < 0.588, name + ' flipped at ' + i)
      assert.ok(bone.scale.y < 1.025)
      prev[j].copy(current)
    })
  }
  model.dispose()
})
