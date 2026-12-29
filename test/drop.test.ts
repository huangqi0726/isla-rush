import test from 'node:test'
import assert from 'node:assert/strict'
import { Euler, Vector3 } from 'three/webgpu'
import { ground } from '../src/core/land'
import { dist } from '../src/core/math'
import { carSpecs } from '../src/game/data'
import { neutral, type Driver } from '../src/game/drive'
import { Simulation, STEP } from '../src/game/sim'

const world = new Simulation()
const throttle = { ...neutral(), throttle: 1 }
function start(x: number, z: number, h: number, speed: number, model = 2) {
  const s = new Simulation(undefined, world.map)
  s.locals = []
  s.save.model = model
  s.teleport({ x, z, h })
  s.car.speed = speed
  return s
}

test('a descending car leaves both the tidal cliff and highland gorge without an upward kick', () => {
  for (const model of carSpecs.keys())
    for (const [x, z, h] of [
      [3080, 3364, Math.PI],
      [-2906, -2720, Math.PI / 2],
    ]) {
      const s = start(x, z, h, 30, model)
      for (let i = 0; i < 120 && !s.car.flight; i++) s.tick(throttle)
      const d = s.car
      assert.ok(d.flight && d.vy <= 0, JSON.stringify({ model, x, z }))
      assert.equal(d.lastRamp, -1)
      const initial = d.y,
        vy = d.vy
      for (let n = 1; n <= 80; n++) {
        s.tick(throttle)
        // Match the game's semi-implicit gravity integration at 100 Hz.
        const expected = initial + n * vy * STEP - (18.45 * STEP ** 2 * n * (n + 1)) / 2
        assert.ok(d === s.car && d.flight && Math.abs(d.y - expected) < 1e-6)
      }
      assert.ok(d.air > 15)
    }
})

test('a drop onto lower ground settles on contact and never scores as a stunt ramp', () => {
  const s = start(3526, 3313, Math.PI, 25)
  let peak = 0,
    resets = 0
  s.fx = cue => {
    if (cue === 'reset') resets++
  }
  for (let i = 0; i < 450 && !s.car.landing; i++) {
    s.tick(throttle)
    peak = Math.max(peak, s.car.air)
  }
  const d = s.car
  assert.ok(peak > 4 && d.landing > 25 && !d.flight && !d.vy && !d.air)
  assert.ok(d.y >= ground(d.x, d.z) && d.y - ground(d.x, d.z) < 0.6)
  assert.equal(d.lastRamp, -1)
  assert.equal(resets, 0)
  for (let n = 0; n < 15; n++) {
    s.tick(neutral())
    assert.ok(!s.car.flight && !s.car.landing)
  }
  assert.ok(s.save.ramps.every(n => n === 0))
})

// Actual low points of the Fox R4's front shackles, bumper and skid plate.
// Apply the same two transforms as the vehicle renderer, independently of
// the physics probes. A centre-height check alone misses nose penetration.
function frontClearance(d: Driver) {
  const body = new Euler(d.dive, 0, d.lean, 'YXZ')
  const root = new Euler(d.pitch, -d.h, d.roll, 'YXZ')
  let clearance = Infinity
  for (const [x, y, z] of [
    [-0.53, 0.562, -2.58],
    [0.53, 0.562, -2.58],
    [-0.856, 0.535, -2.38],
    [0.856, 0.535, -2.38],
    [0, 0.39, -2.06],
  ]) {
    const p = new Vector3(x, y, z).applyEuler(body).applyEuler(root)
    clearance = Math.min(clearance, d.y + 0.05 + p.y - ground(d.x + p.x, d.z + p.z))
  }
  return clearance
}

test('the pickup nose stays above the abrupt change from downhill to uphill', () => {
  const s = start(2873, 3360, Math.PI, 30)
  let minimum = Infinity,
    uphill = false,
    downhill = false
  for (let i = 0; i < 160; i++) {
    s.tick(throttle)
    minimum = Math.min(minimum, frontClearance(s.car))
    downhill ||= s.car.pitch < -0.45
    uphill ||= s.car.pitch > 0.45
  }
  assert.ok(uphill && downhill)
  assert.ok(minimum >= 0, 'minimum clearance ' + minimum)
})

test('the chassis resting across a steep dip cannot accumulate launch velocity', () => {
  const s = start(2873.3, 3399.4, Math.PI, 0)
  for (let i = 0; i < 80; i++) s.tick(neutral())
  const parked = { ...s.car }
  assert.ok(parked.y > ground(parked.x, parked.z) + 0.1)
  for (let i = 0; i < 400; i++) {
    s.tick(neutral())
    const d = s.car
    assert.ok(!d.flight && !d.vy && !d.landing && !d.air && Math.abs(d.climbRate) < 1e-5)
    assert.ok(dist(d, parked) < 1e-6 && Math.abs(d.y - parked.y) < 1e-5)
  }
})
