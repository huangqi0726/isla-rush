import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { CollisionWorld, contact, hulls } from '../src/core/collision'
import { LooseIndex } from '../src/core/loose'
import { ground } from '../src/core/land'
import { offset } from '../src/core/math'
import type { Prop } from '../src/core/objects'
import { roadById } from '../src/core/roads'
import { carSpecs } from '../src/game/data'
import { driver, neutral, resolveObstacles } from '../src/game/drive'
import { displace, type Knock } from '../src/game/knock'
import { Simulation } from '../src/game/sim'
import { Batch } from '../src/view/kit'
import { animateLoose, knockMatrix } from '../src/view/knock'
const pose = { ...roadById.丙秋.at(58), h: 0 }
const y = ground(pose.x, pose.z)
function prop(kind: string, side = 0, along = 0): Prop {
  return { ...offset(pose, 0, side, along), h: 0, y, s: 1, kind }
}

test('a small prop yields to every vehicle, rear and front, in exactly the occupied lane', () => {
  const world = new CollisionWorld()
  const items = [
    prop('bollards'),
    prop('daleHay', 13),
    prop('birch', 18),
    prop('birch', 30),
    prop('forestRock', 50),
    prop('forestRock', 70),
    prop('flowerBox', 80),
  ]
  world.addBox(items[0], 1.65, 0.18, 'bollards', 1)
  for (const [i, r] of [0, 1.6, 0.39, 0.68, 1.06, 2].entries())
    if (i) world.addCollider(items[i], r, items[i].kind, 2)
  world.addBox(items[6], 0.91, 0.45, 'flowerBox', 0.8)
  const index = new LooseIndex(world, items)
  assert.deepEqual(
    index.items.map(i => i.motion),
    ['topple', 'roll', 'bend', 'roll', 'skid']
  )
  for (const model of carSpecs.keys())
    for (const direction of [-1, 1]) {
      const car = driver({ ...offset(pose, 0, 0, -direction * hulls[model].length), h: 0 })
      car.speed = direction === 1 ? 49 : -13
      const before = car.speed
      const moved = new Map<number, Knock>()
      resolveObstacles(car, world, model)
      assert.equal(car.speed, before)
      let count = 0
      const touch = (t: number) => displace(index, moved, t, car, model, () => count++)
      touch(0)
      assert.ok(Math.abs(car.speed) > Math.abs(before) * 0.97 && Math.abs(car.speed) < Math.abs(before))
      assert.ok(moved.get(0)!.z * direction < -0.95)
      assert.equal(car.impact, 0)
      touch(14)
      assert.equal(count, 1)
      assert.equal(moved.size, 1)
      car.x -= 80
      touch(15)
      assert.equal(moved.size, 0)
      car.x = pose.x + 1.65 + hulls[model].width + 0.01
      touch(16)
      car.x = pose.x
      car.y = y + 3
      touch(17)
      assert.equal(count, 1)
    }
  for (const i of [3, 5]) {
    const car = driver(items[i])
    resolveObstacles(car, world)
    assert.ok(!contact(car, hulls[2], world.obstacles[i]))
    assert.equal(items[i].looseId, undefined)
  }
})

test('a post folds before it can poke through a moving roof and a grazing table slides away', () => {
  const world = new CollisionWorld()
  const props = [prop('livingPennant'), prop('livingTea', 0.78), prop('livingTea', -0.78)]
  const index = new LooseIndex(world, props)
  for (const speed of [12, 25, 44, 77]) {
    const d = driver({ ...pose, z: pose.z + 2.58 })
    d.speed = speed
    const moved = new Map<number, Knock>()
    displace(index, moved, 0, d, 2, () => {})
    assert.equal(moved.size, 3)
    const base = new T.Matrix4()
    const post = knockMatrix(moved.get(0)!, 3.9 / speed, base)
    assert.ok(post.elements[5] < 0.125, speed + ' m/s')
    const right = knockMatrix(moved.get(1)!, 0.29, base).elements[12]
    const left = knockMatrix(moved.get(2)!, 0.29, base).elements[12]
    assert.ok(right > props[1].x + 1 && left < props[2].x - 1)
  }
})

test('falling props use shared ids and preserve static instances, illumination and shade after rewind', () => {
  const world = new CollisionWorld(),
    p = prop('lightbox')
  world.addBox(p, 0.43, 0.31, 'lightbox', 1.9)
  const index = new LooseIndex(world, [p])
  const car = driver({ ...pose, z: pose.z + 2 })
  car.speed = 28
  const moved = new Map<number, Knock>()
  displace(index, moved, 1, car, 2, () => {})
  const batches = [0, 1, 2].map(() => {
    const b = new Batch(new T.BoxGeometry(0.5, 1, 0.5))
    b.add([p.x + 8, p.y, p.z])
    b.add([p.x, p.y, p.z], 0.13, 1.22, 0, 0, p.looseId)
    b.build(new T.Scene())
    b.update(p, 1)
    return b
  })
  const shade = batches[2]
  function at(batch: Batch, i: number) {
    const m = new T.Matrix4()
    batch.mesh.getMatrixAt(i, m)
    return m.elements
  }
  const fixed = at(batches[0], 0),
    origin = at(batches[0], 1)
  animateLoose(batches, shade, moved, 1.25)
  assert.deepEqual(at(batches[0], 0), fixed)
  assert.deepEqual(at(batches[0], 1), at(batches[1], 1))
  assert.ok(at(batches[0], 1)[14] < origin[14] - 0.5)
  assert.equal(at(shade, 1)[14], at(batches[0], 1)[14])
  const mid = at(batches[0], 1)
  animateLoose(batches, shade, moved, 6)
  assert.ok(at(batches[0], 1)[13] < y - 3)
  const version = batches[0].mesh.instanceMatrix.version
  batches[0].update(p, 1)
  animateLoose(batches, shade, moved, 7)
  assert.equal(batches[0].mesh.instanceMatrix.version, version)
  animateLoose(batches, shade, moved, 1.25)
  assert.deepEqual(at(batches[0], 1), mid)
  moved.clear()
  animateLoose(batches, shade, moved, 0)
  for (const b of batches) {
    assert.equal(b.mesh.count, 2)
    assert.deepEqual(at(b, 1), origin)
  }
})

test('the actual island map supports passable clutter, rewind and independent sessions', () => {
  const sim = new Simulation()
  const index = sim.map.loose
  const types = new Set(index.items.map(q => q.prop.kind))
  for (const kind of [
    'cone',
    'bollards',
    'lightbox',
    'seat',
    'hay',
    'daleHay',
    'cactus',
    'forestRock',
    'livingPennant',
  ])
    assert.ok(types.has(kind), kind)
  for (const kind of [
    'redwood',
    'bridge-pier',
    'bridge-rail',
    'rim-rail',
    'arch',
    'rail',
    'daleBarn',
    'emberLodge',
    'foodTruck',
  ])
    assert.ok(
      sim.map.obstacles.some(q => q.kind === kind && q.looseId === undefined),
      kind
    )
  const cone = index.items.find(i => i.prop.kind === 'cone')!
  const p = cone.prop
  const start = { ...offset(p, p.h, -0.27, -5.67), h: p.h }
  sim.teleport(start)
  sim.locals = []
  sim.car.speed = 14
  let hit = 0
  sim.fx = (cue, pos) => {
    if (cue === 'cone' && pos === p) hit++
  }
  for (let i = 0; i < 36; i++) sim.tick(neutral())
  assert.equal(hit, 1)
  assert.ok(sim.knocked.has(cone.id))
  const independent = new Simulation(undefined, sim.map)
  assert.equal(independent.knocked.size, 0)
  for (let i = 0; i < 26; i++) sim.tick({ ...neutral(), rewind: true })
  assert.equal(sim.knocked.size, 0)
  for (let i = 0; i < 36; i++) sim.tick(neutral())
  assert.equal(hit, 2)
  sim.teleport(start)
  assert.equal(sim.knocked.size, 0)
})
