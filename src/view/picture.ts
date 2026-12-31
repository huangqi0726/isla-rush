import * as T from 'three/webgpu'
import { bearing, clamp, dist, offset, smooth } from '../core/math'
import { ground } from '../core/land'
import { toLocal, type Driver } from '../game/drive'
import type { Simulation } from '../game/sim'
import { hulls } from '../core/collision'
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

// Pick the smallest change from the desired backdrop that clears the
// adjacent shop walls and the parked car. The subject stands still while
// the photographer orbits. No rotatable view state is written to a save.
export function portraitDirection(sim: Simulation, diary = false) {
  const d = sim.car
  const base = diary ? d.h + 0.91 : (sim.exposure ? bearing(d, sim.exposure.view.center) : sim.walkYaw) + Math.PI
  const parked = diary ? null : sim.parked
  const hull = hulls[sim.save.model]
  let best = base,
    score = -Infinity
  for (const turn of [0, 0.48, -0.48, 0.94, -0.94, 1.52, -1.52, 2.17, -2.17, Math.PI]) {
    const h = base + turn,
      eye = offset(d, h, 0, diary ? 3.15 : 3.83)
    let free = sim.map.sightline(d, d.y + 1.36, eye, d.y + 1.56, 0.33, sim.knocked)
    if (parked && parked.y + hull.height > d.y + 1.1) {
      for (let i = 1; i <= 10; i++) {
        const test = toLocal(parked, offset(d, h, 0, i * 0.39))
        if (Math.abs(test.side) < hull.width + 0.28 && Math.abs(test.along) < hull.length + 0.29) {
          free = Math.min(free, (i - 1) * 0.1)
          break
        }
      }
    }
    const weight = free - Math.abs(turn) * 0.076
    if (weight > score) {
      best = h
      score = weight
    }
    if (free === 1) break
  }
  return best
}

export function portraitCamera(c: T.PerspectiveCamera, sim: Simulation, orbit: number, tilt: number, zoom: number) {
  const d = sim.car
  const h = portraitDirection(sim) + orbit
  const wide = smooth(0.72, 1.68, c.aspect)
  const arm = (3.88 - 0.35 * wide) * zoom
  const center = d.y + 1.008 + clamp((1 - zoom) * 0.97) * 0.97
  const framing = offset(d, h, -0.35 * wide * Math.min(1, zoom))
  const eye = offset(d, h, 0, arm * Math.cos(tilt))
  const y = Math.max(ground(eye.x, eye.z) + 0.35, d.y + 1.443 + arm * Math.sin(tilt))
  c.position.set(eye.x, y, eye.z)
  c.lookAt(framing.x, center, framing.z)
  const range = Math.hypot(eye.x - d.x, y - center, eye.z - d.z)
  const clear = sim.map.sightline(d, center, eye, y, 0.17, sim.knocked)
  c.near = clamp(Math.max(range - 2.24, range * (1 - clear)), 0.063, range - 0.56)
  c.fov = 34.3
  c.updateProjectionMatrix()
}
