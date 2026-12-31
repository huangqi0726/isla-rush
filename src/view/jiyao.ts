import * as T from 'three/webgpu'
import { buildJiYao, type JiYaoRig } from './jiyao-rig'
import type { DoorPose } from './boarding'
import { JiYaoMotion } from './jiyao-motion'

export type JiYaoPose = {
  action: 'idle' | 'ready' | 'walk' | 'run' | 'jump' | 'talk' | 'photo' | 'portrait' | 'drive' | 'fish'
  /** 0 hand on hip, 1 friendly wave, 2 holding the rangefinder. */
  portrait?: number
  /** Seconds, world metres per second and accumulated ground distance. */
  time: number
  speed?: number
  stride?: number
  /** Continuous count of steps. Use the simulation's phase through changes in pace. */
  steps?: number
  passage?: DoorPose
  /** Vertical velocity while airborne, in metres per second. */
  vy?: number
  landing?: number
  /** Both range from -1 to 1, positive towards the driver's right. */
  turn?: number
  steer?: number
  /** Radians. Positive yaw looks right, positive pitch looks up. */
  lookYaw?: number
  lookPitch?: number
  /** Foot samples in root-local XZ metres, height relative to the root. */
  ground?: (x: number, z: number) => number
  /** Steering wheel centre and rim radius relative to seated hips. */
  wheel?: { x: number; y: number; z: number; radius: number }
}

/** Forward -Z, up +Y. The caller owns the root transform. In full mode its
 * origin is on the ground between the boots. In driver mode it is the hip
 * pivot, with the eyes approximately 0.69 m above the seat pivot. */
export class JiYao {
  readonly root = new T.Group()
  private rig: JiYaoRig
  private motion: JiYaoMotion
  constructor(readonly mode: 'full' | 'driver' = 'full') {
    this.root.name = '季遥'
    this.rig = buildJiYao(this.root, mode === 'driver')
    this.motion = new JiYaoMotion(this.rig)
    this.update({ action: mode === 'driver' ? 'drive' : 'idle', time: 0 }, 0)
  }
  get rightHand(): T.Object3D {
    return this.rig.sides[1].grip
  }
  get cameraLens(): T.Object3D {
    return this.rig.cameraLens
  }
  update(pose: JiYaoPose, dt: number) {
    this.motion.update(pose, dt)
  }
  dispose() {
    this.rig.dispose()
  }
}
