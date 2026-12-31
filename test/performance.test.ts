import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { Batch } from '../src/view/kit'

const origin = { x: 0, z: 0 }
const box = new T.BoxGeometry(2, 2, 2)
function positions(b: Batch) {
  const a = b.mesh.instanceMatrix.array
  return Array.from({ length: b.mesh.count }, (_, i) => a[i * 16 + 12]).sort((a, b) => a - b)
}

test('turning preserves the near set and refreshes only changed transforms', () => {
  const b = new Batch(box)
  for (const x of [-216, -75, 0, 70, 191]) b.add([x, 0, 0])
  b.build(new T.Scene())
  const stream = b.mesh.instanceMatrix
  const view = { x: 1, z: 0, cos: 0.4 }
  b.update(origin, 1, view)
  assert.deepEqual(positions(b), [-75, 0, 70, 191])
  const version = stream.version
  stream.clearUpdateRanges()
  b.update(origin, 1, view)
  assert.equal(stream.version, version)
  assert.notEqual(stream.usage, T.DynamicDrawUsage)
  b.update(origin, 1, { ...view, x: -1 })
  assert.deepEqual(positions(b), [-216, -75, 0, 70])
  assert.equal(stream.version, version + 1)
  assert.deepEqual(stream.updateRanges, [{ start: 48, count: 16 }])
  b.update({ x: 810, z: 1000 }, 1)
  assert.equal(b.mesh.visible, false)
  b.update(origin, 1)
  assert.deepEqual(positions(b), [-216, -75, 0, 70, 191])
})

test('the light frustum skips distant casters without changing the colour draw or losing scaled silhouettes', () => {
  const b = new Batch(box)
  b.add([195, 0, 0])
  b.add([84, 0, 0], 0, 40)
  b.add([15, 0, 0])
  b.build(new T.Scene())
  b.update(origin, 1)
  const sun = new T.OrthographicCamera(-49, 49, 49, -49, 1, 228)
  sun.position.z = 100
  sun.updateMatrixWorld()
  const m = b.mesh
  const none = undefined as never
  m.onBeforeShadow(none, none, none, sun, none, none, none)
  assert.deepEqual(positions(b), [15, 84])
  m.onAfterShadow(none, none, none, sun, none, none, none)
  assert.deepEqual(positions(b), [15, 84, 195])
  sun.position.x = 195
  sun.updateMatrixWorld()
  m.onBeforeShadow(none, none, none, sun, none, none, none)
  assert.ok(positions(b).includes(195))
  m.onAfterShadow(none, none, none, sun, none, none, none)
  assert.equal(m.count, 3)
})

test('animated roadside props reapply their original transforms even after a stationary camera cut', () => {
  const b = new Batch(box)
  b.add([4, 1, 0], 0, 1, 0, 0, 17)
  b.build(new T.Scene())
  b.update(origin, 1)
  const version = b.mesh.instanceMatrix.version
  b.update(origin, 1)
  assert.equal(b.mesh.instanceMatrix.version, version, 'stationary markers should not dirty the instance buffer')
  b.mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(85, 0, 0))
  b.update(origin, 1)
  assert.deepEqual(positions(b), [4])
  assert.equal(b.visible[0].id, 17)
})
