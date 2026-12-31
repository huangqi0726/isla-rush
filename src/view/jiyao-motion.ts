import * as T from 'three/webgpu'
import { stepLength } from '../core/gait'
import { TAU, clamp, mix, mod, smooth } from '../core/math'
import { foreLength, shinLength, soleHeight, soleSamples, thighLength, upperLength } from './jiyao-body'
import { hipHeight, shoulder } from './jiyao-shape'
import type { JiYaoPose } from './jiyao'
import type { JiYaoRig } from './jiyao-rig'

type Side = JiYaoRig['sides'][number]
const down = new T.Vector3(0, -1, 0)
const ankleReach = 0.434 + 0.421
const wheelTilt = -0.376 // physical mounting angle in cabin.ts

// Camera mode can be paused. Use authored poses rather than sampling an
// idle frame. Offsets are in metres and the shoulder and head angles are
// relative to the hips and the normal gaze compensation, respectively.
const portraits = [
  {
    span: 0.139,
    step: 0.112,
    drop: 0.009,
    shift: 0.064,
    yaw: 0.164,
    tilt: 0.071,
    chest: [0.012, 0.218, -0.054],
    pitch: 0.032,
    roll: -0.031,
    smile: 1,
  },
  {
    span: 0.121,
    step: -0.144,
    drop: 0.019,
    shift: -0.041,
    yaw: -0.102,
    tilt: -0.048,
    chest: [-0.052, -0.162, 0.079],
    pitch: 0.011,
    roll: 0.078,
    smile: 1.023,
  },
  {
    span: 0.165,
    step: 0.071,
    drop: 0.013,
    shift: -0.027,
    yaw: -0.193,
    tilt: -0.032,
    chest: [-0.036, -0.264, 0.027],
    pitch: -0.015,
    roll: -0.022,
    smile: 0.846,
  },
] as const

// The height just beyond a boardwalk can be the bottom of the sea. Only
// sample walkable changes in grade over the actual length of the stride.
function floorAt(ground: (x: number, z: number) => number, x: number, z: number) {
  const y = ground(x, z)
  return Math.abs(y) < 0.118 + 1.28 * Math.hypot(x, z) ? y : 0
}

// Integrate the distance travelled rather than assuming a fixed animation
// frame rate. The same step length also drives the two footstep events.
export class JiYaoMotion {
  private phase = 0
  private lastDistance?: number
  private move = 0
  private running = 0
  private raise = 0
  private lean = 0
  private sway = 0
  private initialized = false
  private portrait = -1
  private a = new T.Vector3()
  private b = new T.Vector3()
  private c = new T.Vector3()
  private target = new T.Vector3()
  private first = new T.Vector3()
  private dir = new T.Vector3()
  private bend = new T.Vector3()
  private mid = new T.Vector3()
  private axis = new T.Vector3()
  private eye = new T.Vector3()
  private rotation = new T.Quaternion()
  private handRotation = new T.Quaternion()
  private local = new T.Quaternion()
  private euler = new T.Euler()
  constructor(private rig: JiYaoRig) {}

  private segment(mesh: T.Mesh, from: T.Vector3, to: T.Vector3, length: number) {
    const vector = this.axis.subVectors(to, from)
    mesh.scale.y = vector.length() / length
    mesh.position.copy(from)
    mesh.quaternion.setFromUnitVectors(down, vector.normalize())
  }

  /** Analytic two-bone solve. Elbows fold down and out, knees point in the
   * travel direction. Projecting the pole onto the plane avoids twisting. */
  private solve(a: T.Mesh, b: T.Mesh, start: T.Vector3, end: T.Vector3, arm: boolean, f: number) {
    const first = arm ? upperLength : 0.434,
      second = arm ? foreLength : 0.421
    const axis = this.dir.subVectors(end, start)
    const d = clamp(axis.length(), Math.abs(first - second) + 0.0001, first + second - 0.0001)
    axis.normalize()
    const reach = (d * d + first * first - second * second) / (2 * d)
    const projection = Math.sqrt(Math.max(0, first * first - reach * reach))
    const pole = this.bend.set(f * (arm ? 0.327 : 0.056), arm ? -1 : 0, arm ? 0.879 : -1)
    if (arm && f > 0 && this.portrait === 0) pole.set(1, -0.26, 0.27)
    if (arm && f > 0 && this.portrait === 1) pole.set(0.611, -1, 0.24)
    if (arm && this.portrait === 2) pole.set(0.39 * f, -1, 0.119)
    pole.addScaledVector(axis, -pole.dot(axis)).normalize()
    const middle = this.mid.copy(start).addScaledVector(axis, reach).addScaledVector(pole, projection)
    this.segment(a, start, middle, arm ? upperLength : thighLength)
    this.segment(b, middle, end, arm ? foreLength : shinLength)
  }

  private foot(side: Side, p: JiYaoPose, step: number) {
    const { f, leg } = side
    if (!leg) return
    const run = this.running,
      w = this.move
    const phase = mod(this.phase + (f < 0 ? 0.5 : 0), 1)
    const stance = mix(0.557, 0.303, run)
    const swing = clamp((phase - stance) / (1 - stance))
    const push = clamp(phase / stance)
    // Relative motion is exactly opposite the travelled distance during
    // stance. A quick recovery and a raised heel follow toe-off.
    const span = step * stance
    const z = (phase < stance ? (2 * push - 1) * span : span * Math.cos(Math.PI * swing)) + 0.054
    const kick = Math.sin(swing * Math.PI)
    const lift = kick ** 1.46 * mix(0.108, 0.386, run) * (1.34 - 0.72 * swing)
    const pitch =
      phase < stance
        ? 0.151 * (1 - smooth(0, 0.231, push)) - (0.548 + 0.284 * run) * smooth(0.541, 1, push)
        : mix(-0.548 - 0.284 * run, 0.151, smooth(0.09, 0.848, swing)) - 0.329 * run * kick
    const air = p.action === 'jump'
    const tuck = air ? clamp(1 - ((p.vy ?? 0) / 4.28) ** 2) : 0
    const preset = portraits[this.portrait]
    const x = preset ? f * preset.span : f * mix(0.127, 0.102, w) + this.lean * 0.064
    const depth = preset ? f * preset.step : air ? f * 0.184 : mix(f * 0.082, z, w)
    const toe = air ? -0.5 + f * 0.22 : pitch * w
    const ground = p.ground
    const sample = ground && !air
    const incline = sample
      ? clamp(Math.atan2(floorAt(ground, x, depth - 0.165) - floorAt(ground, x, depth + 0.061), 0.226), -0.51, 0.51)
      : 0
    const bank = sample
      ? clamp(Math.atan2(floorAt(ground, x + 0.05, depth) - floorAt(ground, x - 0.05, depth), 0.1), -0.42, 0.42)
      : 0
    const boot = leg.boot
    const yaw =
      this.portrait === 0 && f < 0 ? 0.387 : this.portrait === 1 && f > 0 ? -0.263 : -f * (0.121 - 0.099 * w)
    boot.rotation.set(toe + incline, yaw, bank, 'YXZ')
    let y = soleHeight
    if (sample || toe !== 0) {
      y = -Infinity
      for (const point of soleSamples) {
        this.a.set(...point).applyQuaternion(boot.quaternion)
        const height = sample ? floorAt(ground, x + this.a.x, depth + this.a.z) : 0
        y = Math.max(y, height - this.a.y)
      }
    }
    boot.position.set(x, y + (air ? 0.032 + tuck * (f > 0 ? 0.297 : 0.134) : lift * w), depth)
  }

  private torso(p: JiYaoPose, t: number) {
    const { hips, chest, head, sides, driver, expression } = this.rig
    const preset = portraits[this.portrait]
    const w = this.move,
      r = this.running,
      a = this.phase * TAU
    const air = p.action === 'jump',
      swing = Math.sin(a),
      stride = Math.cos(a)
    const rest = Math.sin(t * 1.677),
      talk = p.action === 'talk'
    let y = driver
      ? 0
      : hipHeight - 0.047 * w - 0.03 * r + 0.023 * w * Math.sin(2 * a - 1.317) - 0.121 * clamp(p.landing ?? 0)
    if (preset) y = hipHeight - preset.drop
    const shift = preset?.shift ?? (driver ? 0 : mix(0.028 + 0.009 * Math.sin(t * 0.817), 0.028 * swing, w))
    const yaw = preset?.yaw ?? -stride * w * 0.134 - 0.046 * (1 - w)
    hips.rotation.set(0, yaw, preset?.tilt ?? (driver ? 0 : 0.031 * swing * w + 0.041 * (1 - w)), 'YXZ')
    // Lower the hips over a crest before solving either leg. An uphill
    // ankle can plant without pulling the downhill boot into the ground.
    for (const { f, leg } of sides) {
      if (!leg) continue
      const ankle = leg.boot.position
      const socket = this.a.set(f * 0.087, 0, 0).applyQuaternion(hips.quaternion)
      const span = (socket.x + shift - ankle.x) ** 2 + (socket.z - ankle.z) ** 2
      y = Math.min(y, ankle.y - socket.y + Math.sqrt(Math.max(0.14, (ankleReach - 0.002) ** 2 - span)))
    }
    hips.position.set(shift, y, 0)
    for (const { f, leg } of sides) {
      if (!leg) continue
      const start = this.first
        .set(f * 0.087, 0, 0)
        .applyQuaternion(hips.quaternion)
        .add(hips.position)
      this.solve(leg.thigh, leg.shin, start, leg.boot.position, false, f)
    }
    const turn = clamp(p.turn ?? 0, -1, 1)
    const bob = air ? -0.141 : -0.033 - 0.063 * w - 0.166 * r
    chest.position.copy(hips.position)
    chest.position.y += rest * 0.003
    // Low-slung cars have a much higher rim relative to the hips. Lean
    // from the waist before reaching, instead of lengthening the forearm.
    const lowSeat = driver ? smooth(0.486, 0.703, p.wheel?.y ?? 0.323) : 0
    chest.rotation.set(
      driver ? -0.054 - lowSeat * 0.219 : bob,
      driver ? -0.047 * turn : 0.092 * (1 - w) + 0.137 * stride * w + (talk ? 0.056 * Math.sin(t * 1.321) : 0),
      driver ? -0.056 * turn : -0.049 * swing * w - 0.162 * this.lean + 0.01 * rest - 0.037 * (1 - w),
      'YXZ'
    )
    if (preset) chest.rotation.set(preset.chest[0], preset.chest[1], preset.chest[2], 'YXZ')
    const nod = talk ? 0.061 * Math.sin(t * 3.937) : 0.013 * rest
    const yawGoal = -clamp(p.lookYaw ?? turn * 0.271, -1.113, 1.113)
    const pitchGoal = clamp(p.lookPitch ?? -0.044, -0.618, 0.673) + nod
    head.rotation.set(
      pitchGoal - chest.rotation.x * 0.872,
      yawGoal - chest.rotation.y * 0.77,
      -chest.rotation.z * 0.71 + Math.sin(t * 1.113) * 0.021,
      'YXZ'
    )
    if (preset) {
      head.rotation.x += preset.pitch
      head.rotation.z += preset.roll
    }
    if (expression) {
      const blink = mod(t + 0.78, 4.139)
      expression.eyes.scale.y = preset ? 1 : 0.061 + 0.939 * smooth(0.006, 0.093, Math.abs(blink - 1.449))
      expression.mouth.geometry = expression.smiles[this.portrait] ?? expression.neutral
      expression.strap.visible = this.portrait === 2
      expression.mouth.scale.y =
        preset?.smile ?? (talk ? 0.93 + 0.79 * Math.abs(Math.cos(t * 14.23) * Math.sin(t * 5.723)) : 0.852)
      expression.scarf.rotation.set(
        -0.067 - 0.548 * w - 0.347 * r + 0.086 * Math.sin(8 * t),
        this.sway * 0.279,
        -0.14 + 0.18 * this.sway + 0.053 * Math.cos(t * 6.34),
        'YXZ'
      )
      expression.hair.rotation.set(
        head.rotation.x * -0.67 - 0.132 * w - 0.291 * r + 0.091 * Math.cos(2 * a) * w,
        -head.rotation.y * 0.493,
        this.sway * 0.363 + 0.028 * Math.sin(2.12 * t),
        'YXZ'
      )
    }
  }

  private camera() {
    const { camera, head, chest } = this.rig
    if (this.portrait === 2) {
      camera.position.set(-0.021, 0.233, -0.222).applyQuaternion(chest.quaternion).add(chest.position)
      camera.quaternion.copy(chest.quaternion)
      return
    }
    const u = this.raise
    const stow = this.a.set(-0.182, -0.021, -0.084).applyQuaternion(chest.quaternion).add(chest.position)
    const turn = this.rotation.multiplyQuaternions(chest.quaternion, head.quaternion)
    const origin = this.eye.copy(head.position).applyQuaternion(chest.quaternion).add(chest.position)
    const active = this.b.set(-0.015, -0.029, -0.157).applyQuaternion(turn).add(origin)
    camera.position.copy(stow).lerp(active, u)
    camera.position.z -= 0.291 * Math.sin(u * Math.PI)
    camera.quaternion
      .setFromEuler(this.euler.set(0.046 + 0.09 * this.move, 0.746, -0.139 + this.sway * 0.14, 'YXZ'))
      .slerp(turn, u)
  }

  private arm(side: Side, p: JiYaoPose, t: number) {
    const { f, upper, lower, hand, glove, grip } = side
    const { chest, camera, driver } = this.rig
    const swing = f * Math.cos(this.phase * TAU),
      run = this.running
    const talk = p.action === 'talk',
      idle = p.action === 'idle'
    const reach = talk ? (0.5 + 0.5 * Math.sin(t * 2.536 + f * 1.52)) ** 2 : 0
    const start = this.first
      .set(f * 0.169, shoulder, 0)
      .applyQuaternion(chest.quaternion)
      .add(chest.position)
    const wrist = this.target
    const hold = this.handRotation
    const driving = driver || p.action === 'drive'
    if (driving) {
      const wheel = p.wheel
      const steer = clamp(p.steer ?? 0, -1, 1) * 0.707
      const angle = f * 1.363 + steer
      const radius = wheel?.radius ?? 0.159
      const y = (wheel?.y ?? 0.323) + Math.cos(angle) * radius * Math.cos(wheelTilt)
      const hub = this.c.set(
        (wheel?.x ?? 0) + Math.sin(angle) * radius,
        y,
        (wheel?.z ?? -0.421) + Math.sin(wheelTilt) * radius * Math.cos(angle)
      )
      if (!driver) hub.add(chest.position)
      const lift = smooth(0.47, 0.846, y)
      start.y += lift * 0.038
      start.z -= lift * 0.012
      hold.setFromEuler(this.euler.set(1.329 + lift * 0.596, -f * 1.223, -steer, 'ZXY'))
      wrist.copy(hub).sub(this.a.copy(grip.position).applyQuaternion(hold))
    } else if (this.portrait === 2) {
      const handle = this.b.set(f > 0 ? 0.071 : 0.004, f > 0 ? 0.004 : -0.052, f > 0 ? -0.011 : -0.051)
      const contact = this.c.copy(handle).applyQuaternion(camera.quaternion).add(camera.position)
      hold
        .copy(camera.quaternion)
        .multiply(this.local.setFromEuler(this.euler.set(f > 0 ? 1.861 : 1.624, -f * 1.057, -f * 0.192, 'ZXY')))
      wrist.copy(contact).sub(this.a.copy(grip.position).applyQuaternion(hold))
    } else if (this.portrait >= 0) {
      if (f < 0) {
        wrist.set(-0.239, -0.065, 0.041)
        hold.setFromEuler(this.euler.set(0.172, 1.21, 0.044, 'ZXY'))
      } else if (this.portrait === 0) {
        wrist.set(0.218, 0.143, -0.062)
        hold.setFromEuler(this.euler.set(0.676, -1.222, -0.843, 'ZXY'))
      } else {
        wrist.set(0.374, 0.639, -0.172)
        hold.setFromEuler(this.euler.set(Math.PI - 0.161, 0.139, -0.219, 'ZXY'))
      }
      wrist.applyQuaternion(chest.quaternion).add(chest.position)
      hold.premultiply(chest.quaternion)
    } else {
      const w = this.move
      const rest = 0.006 * Math.sin(t * 1.717 + f)
      const bent = run * (0.198 - 0.114 * swing)
      const travel = swing * w * (0.216 + 0.018 * run)
      const lift = 0.067 * swing * swing * w + bent
      wrist.set(f * (0.229 + 0.016 * w), -0.071 + lift + rest, -0.049 + travel - 0.058 * run)
      if (talk) wrist.lerp(this.b.set(f * 0.293, 0.306, -0.319), reach)
      if (idle) {
        wrist.x += 0.012 * Math.cos(t * 0.887 + f)
        if (f < 0) wrist.lerp(this.b.set(-0.238, 0.012, 0.079), 0.676 + 0.14 * Math.cos(t * 0.644))
      }
      if (p.action === 'jump') wrist.set(0.377 * f, 0.258 + f * 0.137, 0.205 * f)
      if (p.action === 'fish')
        wrist.set(0.119 * f, 0.22 + 0.057 * f + 0.009 * Math.sin(t * 2.83), -0.379 - f * 0.036)
      wrist.applyQuaternion(chest.quaternion).add(chest.position)
      const handPitch = 0.211 + 1.31 * run + 0.97 * reach + (p.action === 'fish' ? 1.21 : 0)
      hold.setFromEuler(this.euler.set(handPitch, -f * 1.18, -f * 0.082, 'ZXY'))
      if (this.raise > 0.001) {
        const q = this.rotation.copy(camera.quaternion)
        const local = this.b.set(f > 0 ? 0.076 : 0.007, f > 0 ? -0.002 : -0.054, f > 0 ? -0.009 : -0.048)
        const gripGoal = this.c.copy(local).applyQuaternion(q).add(camera.position)
        q.multiply(this.local.setFromEuler(this.euler.set(2.514, -f * 0.887, f * 0.519, 'ZXY')))
        const amount = smooth(0.162, 0.916, this.raise)
        hold.slerp(q, amount)
        wrist.lerp(gripGoal.sub(this.a.copy(grip.position).applyQuaternion(hold)), amount)
      }
    }
    this.solve(upper, lower, start, wrist, true, f)
    hand.position.copy(wrist)
    hand.quaternion.copy(hold)
    glove.geometry =
      this.portrait === 1 && f > 0
        ? side.wave
        : driving || this.portrait === 2 || this.raise > 0.36 || p.action === 'fish'
          ? side.closed
          : side.open
  }
  update(p: JiYaoPose, dt: number) {
    // A frame saved twice must not depend on where a walk or blink stopped.
    this.portrait = p.action === 'portrait' && !this.rig.driver ? clamp(Math.trunc(p.portrait ?? 0), 0, 2) : -1
    const t = this.portrait >= 0 ? 1.31 : p.time
    const moving = p.action === 'walk' || p.action === 'run'
    const speed = moving ? Math.abs(p.speed ?? (p.action === 'run' ? 6.12 : 2.52)) : 0
    const step = stepLength(speed)
    const first = !this.initialized || dt <= 0 || this.portrait >= 0
    const blend = first ? 1 : 1 - Math.exp(-Math.min(0.125, dt) * 14)
    if (moving) {
      const delta =
        p.stride !== undefined && this.lastDistance !== undefined ? p.stride - this.lastDistance : speed * dt
      this.phase = mod(first ? (p.stride ?? 0) / (2 * step) : this.phase + delta / (2 * step), 1)
    }
    this.lastDistance = p.stride
    this.move = mix(this.move, smooth(0.03, 1.343, speed), blend)
    this.running = mix(this.running, smooth(2.5, 5.85, speed), blend)
    this.raise = mix(this.raise, p.action === 'photo' ? 1 : 0, blend)
    this.lean = mix(this.lean, clamp(p.turn ?? 0, -1, 1) * this.move, blend)
    this.sway = mix(this.sway, this.lean + Math.sin(this.phase * TAU) * this.move * 0.536, blend)
    this.initialized = true
    for (const side of this.rig.sides) this.foot(side, p, step)
    this.torso(p, t)
    this.camera()
    for (const side of this.rig.sides) this.arm(side, p, t)
  }
}
