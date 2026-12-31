import * as T from 'three/webgpu'
import { bearing, clamp, dist, offset, smooth } from '../core/math'
import { ground } from '../core/land'
import type { Driver } from '../game/drive'
import type { Panorama } from '../core/panorama'

const mark = new T.Vector3()
export function inFrame(camera: T.PerspectiveCamera, scene: Panorama) {
  camera.updateMatrixWorld()
  mark.set(scene.center.x, scene.focusY, scene.center.z).project(camera)
  return Math.abs(mark.x) < 0.91 && Math.abs(mark.y) < 0.88 && mark.z >= -1 && mark.z <= 1
}

// A driver can stop anywhere within the marked pull-off. Keep the landmark
// on the far third with the car in the foreground, including tall screens.
export function panoramaCamera(
  c: T.PerspectiveCamera,
  d: Driver,
  v: Panorama,
  orbit: number,
  tilt: number,
  zoom: number
) {
  const h = bearing(d, v.center) + orbit
  const { back, height, fov, bias, side } = v.camera
  const portrait = smooth(1.27, 0.56, c.aspect)
  const radius = back * (1 + portrait * 0.32) * zoom
  const lens = offset(d, h, side * (1 - 0.47 * portrait), -radius)
  const focus = offset(d, h, 0, dist(d, v.center))
  const eyeY = Math.max(ground(lens.x, lens.z) + 1.18, d.y + Math.max(1.36, (height + tilt * back) * zoom))
  c.position.set(lens.x, eyeY, lens.z)
  c.lookAt(focus.x, v.focusY - (bias + tilt * 0.69) * dist(lens, focus), focus.z)
  c.fov = clamp(fov + portrait * 14 + Math.max(0, 0.6 / c.aspect - 1) * 26, 30, 81)
  c.near = 0.24
  c.updateProjectionMatrix()
}
