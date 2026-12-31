import { CoachKit, Windscreen } from '../src/view/coachwork'
import assert from 'node:assert/strict'
import test from 'node:test'
import { hulls } from '../src/core/collision'
import { carSpecs, paints } from '../src/game/data'
import { buildFleetBody, fleetShapes } from '../src/view/fleet'
import { Kit } from '../src/view/kit'
import { wheelGeometry, wheelDetail } from '../src/view/wheel-detail'

// Build the actual triangle buffers without a renderer. Number decals and
// bloom sprites are cosmetic, so only the physical meshes enter the bounds.
function build(index: number, low: boolean, paint: string) {
  const Build = low ? Kit : CoachKit
  const parts = {
    body: new Build(),
    glass: low ? new Kit() : new Windscreen(),
    headlights: new Build(),
    brakes: new Build(),
  }
  buildFleetBody(fleetShapes[index], { ...parts, paint, low })
  const wheel = wheelGeometry(4 + index, fleetShapes[index].radius, low)
  const body = parts.body.geometry()
  const front = parts.headlights.geometry()
  const tail = parts.brakes.geometry()
  const meshes = [body, front, tail, parts.glass.geometry(), wheel]
  for (const mesh of meshes) {
    mesh.computeBoundingBox()
    for (const name of ['position', 'normal', 'color']) {
      const attr = mesh.getAttribute(name)
      assert.ok(attr.count > 0 && attr.count % 3 === 0)
      assert.ok(attr.array.every(Number.isFinite))
    }
    const normal = mesh.attributes.normal
    for (let n = 0; n < normal.count; n += 3)
      assert.ok(Math.hypot(normal.getX(n), normal.getY(n), normal.getZ(n)) > 0.99)
  }
  const bounds = body.boundingBox!.clone()
  for (const mesh of meshes.slice(1, -1)) bounds.union(mesh.boundingBox!)
  const { width, wheelZ, radius } = fleetShapes[index]
  const rim = wheel.boundingBox!
  const wheels = Math.max(Math.abs(rim.min.x), rim.max.x) + width - 0.081
  const paintData = parts.body.c
  const count =
    (low ? 0 : (4 * wheelDetail(4 + index, radius).brake.attributes.position.count) / 3) +
    (meshes.reduce((total, m) => total + m.attributes.position.count, 0) + 3 * wheel.attributes.position.count) / 3
  for (const m of meshes) if (!m.userData.sharedWheel) m.dispose()
  return {
    width: Math.max(wheels, Math.abs(bounds.min.x), bounds.max.x),
    length: Math.max(radius + wheelZ, Math.abs(bounds.min.z), bounds.max.z),
    height: Math.max(radius * 2, bounds.max.y),
    clearance: bounds.min.y,
    tyreGap: radius + rim.min.y,
    headlightZ: front.boundingBox!.max.z,
    brakeZ: tail.boundingBox!.min.z,
    count,
    paintData,
  }
}
test('the original models retain their save indices and all eight entries have a paint and collision hull', () => {
  assert.deepEqual(
    carSpecs.map(c => c.id),
    ['gt', 'rally', 'trail', 'x', 'iron', 'kestrel', 'voyage', 'pulse']
  )
  assert.equal(hulls.length, carSpecs.length)
  assert.equal(new Set(carSpecs.map(c => c.number)).size, carSpecs.length)
  for (const spec of carSpecs) assert.ok(paints[spec.default])
})
test('four distinct new bodies keep their tyres and lighting inside the correct collision hull at both detail levels', () => {
  assert.equal(fleetShapes.length, 4)
  assert.equal(new Set(fleetShapes.map(layout => layout.build)).size, 4)
  for (const [i, layout] of fleetShapes.entries()) {
    const car = carSpecs[4 + i],
      hull = hulls[4 + i]
    const high = build(i, false, paints[car.default]),
      low = build(i, true, paints[car.default])
    for (const body of [high, low]) {
      for (const key of ['width', 'length', 'height'] as const) {
        assert.ok(body[key] <= hull[key] + 0.0001, car.name + ' outside the ' + key + ' bound')
        assert.ok(hull[key] - body[key] < 0.07, car.name + ' has an oversized ' + key + ' hull')
      }
      assert.ok(body.clearance > 0.045)
      assert.ok(Math.abs(body.tyreGap) < 0.004)
      assert.ok(body.headlightZ < 0 && body.brakeZ > 0)
    }
    assert.ok(car.mountY >= layout.roof && car.bonnet > layout.roof)
    assert.ok(layout.plate[1] < hull.length && layout.badge[0] < hull.width)
    assert.ok(low.count < high.count * 0.6, car.name + ' missing distance simplification')
    assert.ok(low.count < 8000, car.name + ' exceeded the distance mesh budget: ' + low.count)
    assert.ok(high.count < 39000, car.name + ' exceeded the player mesh budget')
    const repaint = build(i, true, paints[(car.default + 1) % paints.length])
    assert.equal(repaint.count, low.count)
    assert.ok(repaint.paintData.some((colour, k) => colour !== low.paintData[k]))
  }
})
