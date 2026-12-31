import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three/webgpu'
import { carSpecs, paints } from '../src/game/data'
import { hulls } from '../src/core/collision'
import { vehicleDimensions } from '../src/view/car'
import { CoachKit, Windscreen } from '../src/view/coachwork'
import { wheelDetail, wheelGeometry } from '../src/view/wheel-detail'
import { drivingCabin } from '../src/view/cabin'
import { optics } from '../src/view/optics'

test('all eight cars have round treads, separate brakes and detailed cabins within their silhouette', () => {
  for (const model of carSpecs.keys()) {
    const dimensions = vehicleDimensions[model],
      hull = hulls[model],
      spec = carSpecs[model]
    const { radius: r, width: w, wheelZ: z } = dimensions
    const wheel = wheelDetail(model, r)
    assert.equal(wheelDetail(model, r), wheel, 'changing paint must reuse machined wheels')
    const low = wheelGeometry(model, r, true)
    const cabin = drivingCabin(model, dimensions, paints[spec.default])
    const trim = new CoachKit(),
      lamps = new CoachKit(),
      brakes = new CoachKit()
    optics(model, dimensions, trim, lamps, brakes)
    for (const g of [
      wheel.tyre,
      wheel.brake,
      low,
      cabin.geometry(),
      ...[trim, lamps, brakes].filter(k => k.p.length).map(k => k.geometry()),
    ]) {
      g.computeBoundingBox()
      const b = g.boundingBox!
      const normals = g.getAttribute('normal')
      const v = new Vector3()
      for (let j = 0; j < normals.count; j++)
        assert.ok(v.fromBufferAttribute(normals, j).lengthSq() > 0.98, spec.id)
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      if (g === wheel.tyre || g === wheel.brake || g === low) {
        assert.ok(w - 0.081 + Math.max(Math.abs(b.max.x), Math.abs(b.min.x)) <= hull.width + 0.001, spec.id)
        assert.ok(z + r < hull.length)
        if (g !== wheel.brake) assert.ok(Math.abs(b.min.y + r) < 0.005, spec.id)
      } else {
        assert.ok(b.min.x >= -hull.width && b.max.x <= hull.width, spec.id)
        assert.ok(b.max.y <= hull.height + 0.025 && b.min.y >= 0, spec.id + ' height')
      }
    }
    assert.ok(wheel.tyre.attributes.position.count < 22000, spec.id)
    assert.ok(low.attributes.position.count < 1000, spec.id)
  }
})
test('curved windscreen retains mounting corners with smooth outward normals', () => {
  const g = new Windscreen()
    .quad([-1, 1, -1], [1, 1, -1], [0.8, 1.55, -0.4], [-0.8, 1.55, -0.4], '#446699')
    .geometry()
  const norm = g.attributes.normal,
    positions = g.attributes.position
  assert.ok(positions.count > 120)
  assert.ok([...positions.array].every(Number.isFinite))
  const v = new Vector3()
  let crown = 0
  for (let i = 0; i < norm.count; i++) {
    v.fromBufferAttribute(norm, i)
    assert.ok(Math.abs(v.length() - 1) < 0.00001 && v.z < 0)
    const point = v.fromBufferAttribute(positions, i)
    crown = Math.max(crown, -1 + ((point.y - 1) * 0.6) / 0.55 - point.z)
  }
  assert.ok(crown > 0.034 && crown < 0.09)
  g.computeBoundingBox()
  assert.equal(g.boundingBox!.max.x, 1)
  assert.equal(g.boundingBox!.min.x, -1)
})
