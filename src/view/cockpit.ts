import * as T from 'three/webgpu'
import { clamp, offset } from '../core/math'
import { ground } from '../core/land'
import type { Driver } from '../game/drive'
import type { Simulation } from '../game/sim'
import { paintFor } from '../game/gallery'
import { makeCockpit } from './cockpit-model'

// Metres from the vehicle's centre. Positive forward follows the driver's
// heading, positive side is right. Only the electric prototype seats centrally.
const eyes = [
  { side: -0.326, forward: -0.062, height: 1.388 },
  { side: -0.289, forward: 0.032, height: 1.566 },
  { side: -0.394, forward: 0.128, height: 1.881 },
  { side: -0.329, forward: -0.092, height: 1.231 },
  { side: -0.364, forward: -0.078, height: 1.413 },
  { side: -0.341, forward: -0.014, height: 1.641 },
  { side: -0.352, forward: -0.086, height: 1.632 },
  { side: 0, forward: -0.17, height: 1.126 },
] as const
export const cockpitEye = (model: number) => eyes[model]
const yawLimit = (angle: number) => clamp(angle, -1.152, 1.152)
const pitchLimit = (angle: number) => clamp(angle, -0.344, 0.32)

export function cockpitPose(
  camera: T.PerspectiveCamera,
  d: Driver,
  model: number,
  lookYaw = 0,
  lookPitch = 0,
  smoothedPitch = d.pitch
) {
  const seat = cockpitEye(model)
  const eye = offset(d, d.h, seat.side, seat.forward)
  const height = d.y + seat.height + seat.side * Math.sin(d.roll) + seat.forward * Math.sin(smoothedPitch)
  camera.position.set(eye.x, Math.max(height, ground(eye.x, eye.z) + 0.44), eye.z)
  camera.rotation.set(
    smoothedPitch * 0.88 - 0.065 + d.bouncePitch * 0.031,
    -d.h,
    d.roll * 0.34 + d.bounceRoll * 0.082,
    'YXZ'
  )
  camera.rotateY(-yawLimit(lookYaw))
  camera.rotateX(pitchLimit(lookPitch))
  camera.near = 0.045
  camera.fov = 66 + clamp(Math.abs(d.speed) / 77) * 4
  camera.updateProjectionMatrix()
}

/** The camera looks down local -Z. The caller applies a rightward look with
 * rotateY(-lookYaw), then rotateX(lookPitch). Remove those additions in reverse
 * order so looking around reveals the fixed cabin and keeps the wheel still. */
export function cockpit(scene: T.Scene, camera: T.PerspectiveCamera) {
  let rig: ReturnType<typeof makeCockpit> | undefined
  const dispose = () => {
    if (!rig) return
    rig.dispose()
    rig = undefined
  }
  return {
    update(sim: Simulation, dt: number, enabled: boolean, lookYaw = 0, lookPitch = 0, doorway = 0) {
      if (!enabled) {
        if (rig) rig.root.visible = false
        return
      }
      const model = sim.save.model,
        paint = paintFor(sim.save, model),
        wrap = sim.save.wraps[model]
      if (!rig || rig.model !== model || rig.paint !== paint || rig.wrap !== wrap) {
        dispose()
        rig = makeCockpit(model, paint, wrap, -cockpitEye(model).side)
        scene.add(rig.root)
      }
      const { root } = rig
      root.visible = true
      root.position.copy(camera.position)
      root.quaternion.copy(camera.quaternion)
      root.rotateX(-pitchLimit(lookPitch))
      root.rotateY(yawLimit(lookYaw))
      if (doorway) {
        root.translateX(doorway * 2.27)
        root.translateY(-Math.abs(doorway) * 0.442)
      }
      rig.animate(sim, dt, camera.aspect)
    },
    dispose,
  }
}
