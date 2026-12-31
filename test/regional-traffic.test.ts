import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, Matrix4, Scene, Vector3 } from 'three/webgpu'
import { regionAt, REGIONS } from '../src/core/world'
import { Climate } from '../src/game/climate'
import { driver } from '../src/game/drive'
import { cityBus, civilHull, traffic, type LocalCar } from '../src/game/explore'
import { busStyle, regionalModels, trafficStyle } from '../src/view/regional-traffic'
import { TrafficViews } from '../src/view/traffic'
import { npcFleet, rims } from '../src/view/npc-models'
import { wheelPhase } from '../src/view/npc-wheels'

const cars = traffic()
const samples = npcFleet.map((_, index) => cars.find(a => trafficStyle(a) === index)!)
const frameFor = (a: LocalCar) => ({
  inEvent: false,
  tour: null,
  intro: false,
  car: driver(a),
  locals: [{ ...a, turn: 0.15, braking: false, indicator: 0, speed: 12 }],
  climate: new Climate(),
  elapsed: 0,
})

test('regional service cars keep their loop livery and all civilian variants fit their original hull family', () => {
  const regions = new Map<number, number>()
  let themed = 0
  for (const a of cars) {
    const style = trafficStyle(a)
    const m = npcFleet[style]
    const away = { ...a, x: -1940, z: -1940 }
    assert.equal(trafficStyle(away), style)
    if (cityBus(a.id)) assert.equal(style, busStyle)
    else {
      assert.notEqual(style, busStyle)
      assert.deepEqual(civilHull(m.family), civilHull(a.id))
    }
    if (style > busStyle && style <= busStyle + regionalModels.length) {
      const p = a.path.points[0],
        home = regionAt(p.x, p.z)
      if (regions.has(home)) assert.equal(regions.get(home), style)
      regions.set(home, style)
      assert.equal(m.kind, regionalModels[style - busStyle - 1])
      themed++
    }
  }
  assert.ok(themed > 0 && themed < cars.length / 4)
  assert.equal(regions.size, REGIONS.length)
  assert.equal(new Set(regions.values()).size, regionalModels.length)
  assert.ok(samples.length >= 18 && samples.every(Boolean))
})

test('each body, wheel and lamp stays inside civilHull in both detail levels', () => {
  const view = new TrafficViews(new Scene())
  const point = new Vector3(),
    world = new Matrix4(),
    part = new Matrix4()
  const profiles = new Set<string>()
  for (const [i, a] of samples.entries()) {
    const hull = civilHull(a.id)
    const m = npcFleet[i]
    const frame = frameFor(a)
    frame.climate.night = 1
    frame.locals[0].braking = true
    view.update(frame)
    const wheels = view.wheels[rims.indexOf(m.rim)]
    assert.equal(wheels.count, 4)
    const body = view.buckets[i],
      far = view.distant[i]
    profiles.add([m.belt, m.roof, ...m.cabin].join('/'))
    assert.ok(body.geometry.attributes.position.count / 3 < 2200)
    assert.ok(far.geometry.attributes.position.count / 3 < 1100)
    for (const mesh of [body, far]) {
      const geometry = mesh.geometry
      for (const attr of ['position', 'normal', 'color', 'coat'])
        assert.ok(geometry.getAttribute(attr).array.every(Number.isFinite))
      geometry.computeBoundingBox()
      const { min, max } = geometry.boundingBox!
      assert.ok(Math.max(-min.x, max.x) <= hull.width && Math.max(-min.z, max.z) <= hull.length, m.kind)
      assert.ok(min.y >= -1e-6 && max.y <= hull.height, m.kind)
    }
    body.getMatrixAt(0, world)
    world.invert()
    for (const mesh of [wheels, view.bulbs])
      for (let n = 0; n < mesh.count; n++) {
        mesh.getMatrixAt(n, part)
        part.premultiply(world)
        const positions = mesh.geometry.attributes.position
        for (let j = 0; j < positions.count; j++) {
          point.fromBufferAttribute(positions, j).applyMatrix4(part)
          assert.ok(
            Math.abs(point.x) <= hull.width + 0.001 &&
              Math.abs(point.z) <= hull.length + 0.001 &&
              point.y >= -0.001 &&
              point.y <= hull.height + 0.001,
            m.kind
          )
        }
      }
  }
  assert.equal(profiles.size, npcFleet.length)
})

test('headlights dim at rest, brake lamps brighten and one indicator side flashes independently', () => {
  const view = new TrafficViews(new Scene()),
    frame = frameFor(samples[0])
  const a = frame.locals[0],
    lights = view.bulbs
  const lamp = (i: number) => {
    const c = new Color()
    lights.getColorAt(i, c)
    return c
  }
  view.update(frame)
  assert.equal(lights.count, 0)
  frame.climate.night = 1
  view.update(frame)
  assert.equal(lights.count, 4)
  const front = lamp(0).r,
    tail = lamp(1).r
  a.speed = 0
  a.braking = true
  view.update(frame)
  assert.equal(lights.count, 5)
  assert.ok(lamp(0).r < front && lamp(1).r > tail)
  a.indicator = -1
  view.update(frame)
  assert.equal(lights.count, 7)
  assert.ok(lamp(2).g > 1 && lamp(2).b < 0.1)
  frame.elapsed = 0.55
  view.update(frame)
  assert.equal(lights.count, 5)
  frame.inEvent = true
  view.update(frame)
  assert.equal(lights.visible, false)
  assert.ok([...view.buckets, ...view.wheels, ...view.distant].every(b => !b.visible))
})

test('wheel travel is signed, stationary at a stop and continuous across the seam in both directions', () => {
  const m = npcFleet[0]
  const view = new TrafficViews(new Scene())
  const frame = frameFor(samples[0])
  frame.locals[0].turn = 0
  const body = new Matrix4(),
    wheel = new Matrix4()
  for (const direction of [-1, 1]) {
    const car = { ...samples[0], direction, s: 145 }
    const before = wheelPhase(car, m.radius)
    assert.equal(wheelPhase({ ...car }, m.radius), before)
    car.s += direction * 0.35
    assert.ok(Math.abs((wheelPhase(car, m.radius) - before) * m.radius + 0.35) < 0.001)
    car.s = car.path.length
    assert.ok(Math.abs(Math.sin(wheelPhase(car, m.radius))) < 1e-9)
    car.s = 0
    assert.equal(Math.abs(wheelPhase(car, m.radius)), 0)
    // Forward is -Z in model space. A point at the bottom of either tyre
    // must turn rearwards to cancel forward displacement at the contact.
    for (const motion of [-1, 1]) {
      frame.locals[0].direction = direction
      frame.locals[0].s = 0.026 * direction * motion
      view.update(frame)
      view.buckets[0].getMatrixAt(0, body)
      body.invert()
      for (let n = 0; n < 4; n++) {
        view.wheels[rims.indexOf(m.rim)].getMatrixAt(n, wheel)
        wheel.premultiply(body)
        const point = new Vector3(0, -1, 0).applyMatrix4(wheel)
        assert.ok(Math.abs(point.z - wheel.elements[14] - 0.026 * motion) < 0.001)
      }
    }
  }
})

test('a full visible pool shares rim and signal batches and drops all stale instances', () => {
  const view = new TrafficViews(new Scene()),
    frame = frameFor(cars[0])
  frame.climate.night = 1
  frame.locals = cars.slice(0, 160).map((a, i) => ({
    ...a,
    x: frame.car.x + (i < 80 ? 19 : 86),
    z: frame.car.z,
    braking: true,
    indicator: 1,
    speed: 12,
  }))
  const count = (b: typeof view.buckets) => b.reduce((sum, v) => sum + v.count, 0)
  view.update(frame)
  assert.equal(count(view.buckets), 80)
  assert.equal(count(view.distant), 80)
  assert.equal(count(view.wheels), 320)
  assert.equal(view.shadows.count, 160)
  assert.ok(view.bulbs.count >= 800)
  frame.car.x += 401
  view.update(frame)
  assert.equal(count([...view.buckets, ...view.distant, ...view.wheels, view.bulbs, view.shadows]), 0)
})
