import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { Vehicle, doorHandleAt, doorLayout, vehicleDimensions } from '../src/view/car'
import { drivingPosition } from '../src/view/cabin'
import { setReflections } from '../src/view/enamel'
import { Keepsakes } from '../src/view/souvenirs'
import { Kit } from '../src/view/kit'
import { panelCut } from '../src/view/vehicle-cut'

test('cut contours share the same edge, paint and unit normal without changing the closed mesh', () => {
  const source = new Kit()
    .quad([-1, 0, 0], [1, 0, 0], [1, 1, 0], [-1, 1, 0], '#000000', '#ffffff', '#ffffff', '#000000')
    .geometry()
  const before = source.getAttribute('position').array.slice()
  const { fixed, moving } = panelCut(source, [[1, 0, 0, 0]], [0, 1, 0, 1])
  assert.ok(moving)
  assert.deepEqual(source.getAttribute('position').array, before)
  assert.equal(source.index, null)
  const seam = new Set<number>()
  for (const [side, g] of [
    [-1, fixed],
    [1, moving],
  ] as const) {
    const { position, color, normal } = g.attributes
    const index = g.index!
    let area = 0
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map(j => {
        const id = index.getX(i + j)
        const v = new T.Vector3().fromBufferAttribute(position, id)
        assert.ok(v.x * side >= 0)
        if (v.x === 0) {
          if (side === -1) seam.add(id)
          else assert.ok(seam.has(id))
          assert.equal(color.getX(id), 0.5)
          assert.equal(normal.getZ(id), 1)
        }
        return v
      })
      area += new T.Triangle(a, b, c).getArea()
    }
    assert.equal(area, 1)
  }
  assert.ok(seam.size >= 3)
})

// Vehicle uses canvas only for the artwork on plates, tyres and decals.
// Exercise its real car geometry in Node without a rasteriser or GPU.
function canvas() {
  const calls =
    'arc beginPath fill fillRect fillText lineTo moveTo restore rotate roundRect save stroke strokeRect translate'
  const context = Object.fromEntries(calls.split(' ').map(name => [name, () => {}]))
  context.createRadialGradient = () => ({ addColorStop() {} })
  return { getContext: () => context }
}

test('all eight cars retain their body, decals and cabin through entry on both sides', t => {
  Object.defineProperty(globalThis, 'document', { value: { createElement: canvas }, configurable: true })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'document')
  })
  setReflections(new T.Texture(), new T.Texture())
  const items = new Keepsakes()
  for (const [model, shape] of vehicleDimensions.entries()) {
    const car = new Vehicle(model)
    items.equip(car, 1, 0)
    const accessory = car.body.children.at(-1)!
    const baseline = [...car.body.children]
    const meshes = baseline.filter((o): o is T.Mesh => o instanceof T.Mesh)
    const original = meshes.map(m => m.geometry)
    const layout = doorLayout(model)
    const { deck, hip } = drivingPosition(model, shape)
    assert.equal(layout.seatY, hip)
    assert.ok(Object.isFrozen(layout))
    const canopy = layout.kind === 'canopy'
    const closed = () => {
      assert.deepEqual(
        car.body.children.map(m => m.uuid),
        baseline.map(m => m.uuid)
      )
      for (const [i, m] of meshes.entries()) {
        assert.equal(m.geometry, original[i])
        assert.ok(m.visible)
      }
    }
    for (const side of [-1, 1] as const) {
      car.setDoor(side, 0)
      closed()
      if (layout.kind === 'climb') {
        car.setDoor(side, 1)
        closed()
        continue
      }
      const ray = canopy
        ? new T.Raycaster(new T.Vector3(0.087, 2, -0.063), new T.Vector3(0, -1, 0), 0, 1.257)
        : new T.Raycaster(
            new T.Vector3(1.42 * side, layout.sillY + 0.175, -0.051),
            new T.Vector3(-side, 0, 0),
            0,
            1.24
          )
      const skin = meshes.find(m => m.castShadow)!
      const cabin = meshes.find(m => m.material instanceof T.MeshPhongMaterial)!
      const shelf = new T.Raycaster(
        new T.Vector3(side * (layout.seatX || 0.094), deck + 0.065, -0.088),
        new T.Vector3(0, -1, 0),
        0,
        0.142
      )
      assert.ok(ray.intersectObject(skin).length, model + ' closed body')
      assert.ok(shelf.intersectObject(cabin).length, model + ' closed deck')
      car.setDoor(side, 0.41)
      const entry = car.body.getObjectByName('entry')!
      const arm = entry.getObjectByName(canopy ? 'canopy' : 'front-door')!
      assert.ok(arm.children.some(m => m instanceof T.Mesh && m.material === skin.material))
      assert.equal(accessory.parent, canopy ? arm : car.body)
      assert.equal(ray.intersectObject(skin).length, 0, model + ' blocked opening')
      assert.equal(shelf.intersectObject(cabin).length, 0, model + ' hidden seat')
      const badge = meshes.find(m => m.geometry instanceof T.PlaneGeometry && m.position.x * side > 0.74)!
      assert.equal(badge.visible, canopy)
      if (!canopy) assert.ok(arm.children.some(m => m instanceof T.Mesh && m.geometry === badge.geometry))
      for (const amount of [0.41, 0.98, 1.2]) {
        car.setDoor(side, amount)
        assert.equal(car.body.getObjectByName('entry'), entry)
        arm.updateMatrix()
        for (const inside of [false, true]) {
          const target = doorHandleAt(model, side, amount, inside)
          const start = doorHandleAt(model, side, 0, inside)
          assert.ok(start.applyMatrix4(arm.matrix).distanceTo(target) < 1e-6)
        }
      }
      car.setDoor(side, -0.01)
      closed()
      car.setDoor(side, 0.7)
      assert.equal(car.body.getObjectByName('entry'), entry)
      car.setDoor(side, 0)
    }
    car.setDoor(1, 0.4)
    car.setDoor(-1, 0.6)
    car.setDoor(-1, 0)
    closed()
    if (canopy) {
      // Switching the equipped object during a cut must not resurrect the old one.
      car.setDoor(1, 0.7)
      items.equip(car, 6, 1)
      const replacement = car.body.children.at(-1)!
      car.setDoor(-1, 0.5)
      assert.equal(accessory.parent, null)
      assert.equal(replacement.parent?.name, 'canopy')
      car.setDoor(-1, 0)
      assert.equal(replacement.parent, car.body)
    }
    items.detach()
    car.setDoor(-1, 0.6)
    const released = new Set<T.BufferGeometry>()
    car.body.getObjectByName('entry')?.traverse(o => {
      if (o instanceof T.Mesh && !original.includes(o.geometry)) {
        released.add(o.geometry)
        o.geometry.addEventListener('dispose', () => released.delete(o.geometry))
      }
    })
    if (layout.kind !== 'climb') assert.ok(released.size >= 2)
    car.dispose()
    assert.equal(released.size, 0)
    const low = new Vehicle(model, undefined, true)
    low.setDoor(1, 1)
    assert.equal(low.body.getObjectByName('entry'), undefined)
    low.dispose()
  }
})
