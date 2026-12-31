import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three/webgpu'
import { regionAt, REGIONS } from '../src/core/world'
import { Climate } from '../src/game/climate'
import { driver } from '../src/game/drive'
import { cityBus, civilHull, traffic } from '../src/game/explore'
import { busStyle, regionalModels, trafficStyle } from '../src/view/regional-traffic'
import { TrafficViews } from '../src/view/traffic'

const cars = traffic()
const themed = cars.filter(car => trafficStyle(car) > busStyle)

test('regional traffic keeps both wagon colours, the bus service and each loop’s home livery', () => {
  const regions = new Map<number, number>()
  assert.ok(themed.length > 0 && themed.length < cars.length / 4)
  for (const car of cars) {
    const style = trafficStyle(car)
    if (cityBus(car.id)) assert.equal(style, busStyle)
    else if (style <= busStyle) assert.equal(style, car.id % 6)
    else {
      assert.ok(car.id % 6 === 4 || car.id % 6 === 5)
      const p = car.path.points[0]
      const home = regionAt(p.x, p.z)
      const away = { ...car, x: -1940, z: -1940 }
      assert.equal(trafficStyle(away), style)
      if (regions.has(home)) assert.equal(regions.get(home), style)
      regions.set(home, style)
    }
  }
  assert.equal(regions.size, REGIONS.length)
  assert.equal(new Set(regions.values()).size, regionalModels.length)
  assert.equal(new Set(cars.map(trafficStyle)).size, busStyle + 1 + regionalModels.length)
})

test('each regional body and its light inserts fit the compact traffic hull in one instance batch', () => {
  const view = new TrafficViews(new Scene())
  assert.equal(view.buckets.length, view.bulbs.length)
  assert.ok(view.buckets.length <= busStyle + 1 + 4)
  for (const style of new Set(themed.map(trafficStyle))) {
    const body = view.buckets[style],
      bulbs = view.bulbs[style]
    const hull = civilHull(themed.find(car => trafficStyle(car) === style)!.id)
    assert.equal(body.instanceMatrix, bulbs.instanceMatrix)
    assert.ok(body.geometry.attributes.position.count / 3 < 2000)
    for (const mesh of [body, bulbs]) {
      const geometry = mesh.geometry
      for (const attribute of ['position', 'normal', 'color'])
        assert.ok(geometry.getAttribute(attribute).array.every(Number.isFinite))
      geometry.computeBoundingBox()
      const { min, max } = geometry.boundingBox!
      assert.ok(Math.max(-min.x, max.x) <= hull.width)
      assert.ok(Math.max(-min.z, max.z) <= hull.length)
      assert.ok(min.y >= 0 && max.y <= hull.height)
    }
  }
})

test('regional lights follow the visible car at night and leave no instances in events or out of range', () => {
  const view = new TrafficViews(new Scene())
  for (const style of new Set(themed.map(trafficStyle))) {
    const car = themed.find(c => trafficStyle(c) === style)!
    const frame = {
      inEvent: false,
      tour: null,
      intro: false,
      car: driver(car),
      locals: [car],
      climate: new Climate(),
    }
    view.update(frame)
    assert.equal(view.buckets[style].count, 1)
    assert.ok(view.buckets[style].visible && !view.bulbs[style].visible)
    frame.climate.night = 1
    view.update(frame)
    assert.equal(view.bulbs[style].count, 1)
    assert.ok(view.bulbs[style].visible)
    view.update({ ...frame, inEvent: true })
    assert.ok(view.buckets.every(b => !b.visible) && view.bulbs.every(b => !b.visible))
    frame.car.x += 227
    view.update(frame)
    assert.ok(view.buckets.every(b => b.count === 0) && view.bulbs.every(b => b.count === 0))
  }
})
