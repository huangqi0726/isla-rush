import assert from 'node:assert/strict'
import test from 'node:test'
import { CollisionWorld, contact, hulls } from '../src/core/collision'
import { angle } from '../src/core/math'
import type { ObjectMap } from '../src/core/objects'
import { roadById } from '../src/core/roads'
import { carSpecs } from '../src/game/data'
import { driver, drive, neutral, carContact, hit } from '../src/game/drive'
import { contactStep } from '../src/game/contact-response'

// Reproducible approach down a straight in the city. Leave enough margin to
// check the full footprint, including the corner about which the car pivots.
function runWall(degrees: number, speed: number, model: number, material = 'rail') {
  const road = roadById.丙秋.at(58)
  const h = Math.PI - (degrees * Math.PI) / 180,
    car = driver({ ...road, h })
  const world = new CollisionWorld(),
    hull = hulls[model]
  const x = road.x + hull.width * Math.abs(Math.cos(h)) + hull.length * Math.sin(h) + 0.239
  world.addWall({ x, z: road.z - 39 }, { x, z: road.z + 132 }, 0.21, material, 5)
  car.speed = speed
  let peakYaw = 0,
    peakPitch = 0,
    events = 0,
    scrape = 0,
    back = 0,
    peakRoll = 0
  for (let i = 0; i < 85; i++) {
    const heading = car.h
    drive(car, neutral(), carSpecs[model], world as ObjectMap, 0.01)
    peakYaw = Math.max(peakYaw, Math.abs(angle(heading - car.h)))
    peakPitch = Math.max(peakPitch, Math.abs(car.bouncePitch))
    peakRoll = Math.max(peakRoll, Math.abs(car.bounceRoll))
    back = Math.max(back, -car.speed)
    scrape = Math.max(scrape, car.scrape)
    if (car.impact > 2.46) events++
    assert.ok(!contact(car, hull, world.obstacles[0]) && car.x < x, 'crossed ' + material + ' at ' + degrees)
    assert.ok(Number.isFinite(car.speed) && Math.abs(car.speed) <= speed + 0.001)
  }
  return { car, peakYaw, peakPitch, peakRoll, events, scrape, back }
}

test('glancing rail contact glides, leaves steering control, and does not replay crash feedback at every seam', () => {
  for (const id of carSpecs.keys())
    for (const degrees of [3, 6, 12, 21, 35, 57]) {
      const r = runWall(degrees, 42, id)
      assert.ok(r.peakYaw <= 0.0225, 'instant rotation at ' + degrees)
      assert.ok(r.scrape > 0.08 && r.peakRoll > 0)
      assert.ok(r.events <= 1, JSON.stringify({ id, degrees, events: r.events }))
      if (degrees <= 12) assert.ok(r.car.speed > 35 && Math.abs(angle(Math.PI - r.car.h)) < 0.054)
    }
})
test('frontal and oblique high-speed impacts cannot tunnel or kick the car into a fast reverse', () => {
  for (const model of carSpecs.keys())
    for (const speed of [16, 42, 88])
      for (const degrees of [17, 49, 74, 88, 90]) {
        const r = runWall(degrees, speed, model, 'stone')
        assert.ok(
          r.back < 3 && r.peakYaw <= 0.0225,
          JSON.stringify({ speed, degrees, model, back: r.back, turn: r.peakYaw })
        )
        if (degrees === 90) {
          assert.equal(r.events, 1)
          assert.ok(r.peakPitch > 0.01 && r.peakPitch <= 0.057 && r.peakRoll < 0.0001)
          assert.ok(Math.abs(r.car.bouncePitch) < 0.0002)
          assert.equal(r.car.hitKind, 'stone')
        }
      }
})
test('left, right and rear contacts give a signed reaction that settles without lifting a resting car', () => {
  for (const side of [1, -1]) {
    const d = driver({ x: 0, z: 0, h: 0 })
    d.vel = side * 0.44
    d.speed = 29
    hit(d, -side, 0, 0.02, 0.041, 'bridge-rail')
    assert.equal(d.hitSide, side)
    assert.equal(d.h, 0)
    contactStep(d, 0.01)
    assert.ok(d.bounceRoll * side < 0)
    for (let n = 0; n < 150; n++) contactStep(d, 0.01)
    assert.equal(d.bounceRoll, 0)
    assert.equal(d.scrape, 0)
    assert.equal(d.vy, 0)
  }
  const d = driver({ x: 0, z: 0, h: 0 })
  carContact(d, 0, 22, 0, -1, 0.02)
  assert.equal(d.hitEnd, -1)
  assert.equal(d.hitKind, 'vehicle')
  assert.ok(d.speed > 0 && d.speed < 22)
  contactStep(d, 0.01)
  assert.ok(d.bouncePitch > 0)
})
test('repeated stationary contact does not bounce, spin, or accumulate energy', () => {
  const d = driver({ x: 0, z: 0, h: 0 })
  for (let i = 0; i < 500; i++) {
    contactStep(d, 0.01)
    d.speed = 0.21
    hit(d, 0, 1, 0.0001)
    assert.equal(d.speed, 0)
    assert.equal(d.impact, 0)
    assert.equal(d.crash, 0)
    assert.equal(d.h, 0)
  }
})
