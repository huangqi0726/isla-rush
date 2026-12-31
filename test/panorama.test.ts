import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { buildLand, ground, terrainY } from '../src/core/land'
import { angle, bearing, dist, offset } from '../src/core/math'
import { panoramas } from '../src/core/panorama'
import { nearestRoad, roadById } from '../src/core/roads'
import { REGIONS } from '../src/core/world'
import { panorama } from '../src/view/panorama'

buildLand()

test('each panorama has a road approach and a clear view across the terrain', () => {
  assert.equal(panoramas.length, REGIONS.length)
  for (const [i, v] of panoramas.entries()) {
    assert.equal(v.region, i)
    const road = roadById[v.road]
    assert.ok(road.closest(v.pose).error < road.width * 0.5 - 1.1, v.name)
    const d = dist(v.pose, v.center)
    assert.ok(d > 100 && d < 420, v.name)
    assert.ok(Math.abs(angle(bearing(v.pose, v.center) - v.pose.h)) < 0.53, v.name)
    const eye = ground(v.pose.x, v.pose.z) + 4.62
    for (let s = 0; s < d; s += 2) {
      const t = s / d,
        x = v.pose.x + t * (v.center.x - v.pose.x),
        z = v.pose.z + t * (v.center.z - v.pose.z)
      assert.ok(terrainY(x, z) < eye + t * (v.focusY - eye), v.name + ' ' + s)
    }
    const near = nearestRoad(v.center)
    assert.ok(near.error > v.radius + near.road.width * 0.5 + 19, v.name)
  }
})

test('the recommended landscape shot frames the driver below the landmark', () => {
  for (const { name, pose, center, camera, focusY } of panoramas) {
    const eye = offset(pose, bearing(pose, center), camera.side, -camera.back)
    const projected = new T.PerspectiveCamera(camera.fov, 16 / 9, 0.16, 3000)
    const y = ground(pose.x, pose.z)
    projected.position.set(eye.x, y + camera.height, eye.z)
    projected.lookAt(center.x, focusY - dist(eye, center) * camera.bias, center.z)
    projected.updateMatrixWorld()
    const car = new T.Vector3(pose.x, y + 1, pose.z).project(projected)
    const scene = new T.Vector3(center.x, focusY, center.z).project(projected)
    assert.ok(car.y < -0.12 && car.y > -0.84 && Math.abs(car.x) < 0.44, name)
    assert.ok(scene.y > 0.11 && scene.y < 0.63, name)
    assert.ok(scene.y - car.y > 0.56, name)
  }
})

test('panoramas fit their offshore footprint, clear existing craft and stay within the scene budget', () => {
  const boats = [
    [-586, 241],
    [-604, 205],
    [-747, 84],
    [-664, -217],
    [689, 242],
    [15, 692],
    [-467, 554],
    [358, 657],
    [-2076, 86],
    [-2106, 31],
    [-2136, -71],
    [-1845, 7],
    [1808, 273],
    [1832, 291],
    [1939, 240],
    [1979, 294],
  ]
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0xc4e2ed, 0.0038)
  const view = panorama(scene),
    point = new T.Vector3()
  for (const v of panoramas) {
    for (const [t, night] of [
      [0, 0],
      [7, 1],
      [27, 0.53],
    ]) {
      view.update(v.pose, t, night)
      scene.updateMatrixWorld(true)
      const group = scene.getObjectByName(v.name)!
      assert.ok(group.visible && group.children.length <= 4)
      let triangles = 0
      for (const child of group.children) {
        const mesh = child as T.Mesh
        assert.equal(mesh.castShadow, false)
        const pos = mesh.geometry.getAttribute('position')
        triangles += pos.count / 3
        for (let j = 0; j < pos.count; j++) {
          point.fromBufferAttribute(pos, j).applyMatrix4(mesh.matrixWorld)
          assert.ok(dist(point, v.center) <= v.radius, v.name)
          assert.ok(terrainY(point.x, point.z) < -1.7, v.name)
        }
      }
      assert.ok(triangles > 0 && triangles < 8000, v.name)
    }
    for (const [x, z] of boats) assert.ok(dist(v.center, { x, z }) > v.radius + 8, v.name)
  }
  view.update({ x: 4600, z: -4600 }, 180, 0)
  assert.ok(scene.children.every(o => !o.visible))
})
