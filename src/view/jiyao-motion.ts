import * as T from 'three/webgpu'
import { runWeight, stepLength, walkSpeed, runSpeed } from '../core/gait'
import { gaitFoot, kneeClearance } from './walking-cycle'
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
    span: 0.165,
    step: 0.086,
    drop: 0.009,
    shift: 0.021,
    yaw: 0.164,
    tilt: 0.016,
    chest: [-0.031, 0.256, -0.016],
    pitch: 0.032,
    roll: -0.031,
    smile: 1,
  },
  {
    span: 0.148,
    step: -0.096,
    drop: 0.019,
    shift: -0.018,
    yaw: -0.102,
    tilt: -0.019,
    chest: [-0.052, -0.162, 0.079],
    pitch: 0.011,
    roll: 0.054,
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
  private step = stepLength(0)
  private velocity = 0
  private drive = 0
  private flight = 0
  private land = 0
  private lead = 1
  private pivot = 0
  private pivotPhase = 0
  private elbow = new T.Vector3()
  private move = 0
  private running = 0
  private raise = 0
  private lean = 0
  private sway = 0
  private passing = 0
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
  private solve(a: T.Mesh, b: T.Mesh, start: T.Vector3, end: T.Vector3, arm: boolean, f: number, elbowWeight = 0) {
    const first = arm ? upperLength : 0.434,
      second = arm ? foreLength : 0.421
    const axis = this.dir.subVectors(end, start)
    const d = clamp(axis.length(), Math.abs(first - second) + 0.0001, first + second - 0.0001)
    axis.normalize()
    const reach = (d * d + first * first - second * second) / (2 * d)
    const projection = Math.sqrt(Math.max(0, first * first - reach * reach))
    const pole = this.bend.set(f * (arm ? 0.327 : 0.056), arm ? -1 : 0, arm ? 0.879 : -1)
    if (this.passing > 0) {
      // Inside the car a folded knee comes above the ankle. Aim upward
      // before projecting the pole onto a nearly horizontal limb.
      const hint = arm
        ? this.c.set(f * 0.444, -0.897, 0.724)
        : this.c.set(0.146 * f, -axis.z, Math.min(-0.116, axis.y))
      pole.lerp(hint, this.passing)
    }
    if (arm && f > 0 && this.portrait === 0) pole.set(1, -0.26, 0.27)
    if (arm && f > 0 && this.portrait === 1) pole.set(0.611, -1, 0.24)
    if (arm && this.portrait === 2) pole.set(0.39 * f, -1, 0.119)
    pole.addScaledVector(axis, -pole.dot(axis)).normalize()
    if (elbowWeight > 0) {
      const swing = this.a.copy(this.elbow).sub(start)
      swing.addScaledVector(axis, -swing.dot(axis)).normalize()
      pole.lerp(swing, elbowWeight).normalize()
    }
    const middle = this.mid.copy(start).addScaledVector(axis, reach).addScaledVector(pole, projection)
    this.segment(a, start, middle, arm ? upperLength : thighLength)
    this.segment(b, middle, end, arm ? foreLength : shinLength)
  }

  private foot(side: Side, p: JiYaoPose, step: number) {
    const { f, leg } = side
    if (!leg) return
    const run = this.running,
      w = this.move
    const phase = mod(this.phase * 2 + (f < 0 ? 1 : 0), 2)
    const foot = gaitFoot(phase, step, run)
    const tuck = p.action === 'jump' ? clamp(1 - ((p.vy ?? 0) / 4.02) ** 2) : 0
    const preset = portraits[this.portrait]
    // At a walking-speed reversal the body takes two short pivot steps
    // before driving off. Do not skate both planted boots around one axis.
    const pivotStep = mod(this.pivotPhase + (f < 0 ? 0.5 : 0), 1)
    const roll = Math.sin(pivotStep * TAU)
    const lifted = this.pivot * Math.max(0, roll) ** 2
    const mark = p.passage && (f < 0 ? p.passage.left : p.passage.right)
    const blend = p.passage?.weight ?? 0
    let x = preset ? f * preset.span : f * mix(0.152, 0.078 - 0.026 * run, w) + this.lean * 0.032
    const forward = f * this.lead > 0
    const jumpZ = forward ? -0.185 + 0.104 * tuck : 0.198 + 0.125 * tuck
    let depth = preset ? f * preset.step : mix(mix(f * 0.057, foot.depth, w), jumpZ, this.flight)
    depth += f * (p.turn ?? 0) * 0.051 * this.pivot * Math.cos(pivotStep * TAU)
    let toe = mix(foot.pitch * w, forward ? -0.21 : -0.81, this.flight) - lifted * 0.138
    if (mark) {
      x = mix(x, mark.foot[0], blend)
      depth = mix(depth, mark.foot[2], blend)
      toe = mix(toe, mark.pitch, blend)
    }
    const ground = p.ground
    const sample = ground && this.flight < 0.12
    const incline = sample
      ? clamp(Math.atan2(floorAt(ground, x, depth - 0.165) - floorAt(ground, x, depth + 0.061), 0.226), -0.51, 0.51)
      : 0
    const bank = sample
      ? clamp(Math.atan2(floorAt(ground, x + 0.05, depth) - floorAt(ground, x - 0.05, depth), 0.1), -0.42, 0.42)
      : 0
    const boot = leg.boot
    const yaw =
      this.portrait === 0 && f < 0 ? 0.387 : this.portrait === 1 && f > 0 ? -0.263 : -f * (0.121 - 0.099 * w)
    const footTurn = mark ? mix(yaw, mark.ankleTurn, blend) : yaw - 0.29 * lifted * (p.turn ?? 0)
    boot.rotation.set(toe + incline * (1 - blend), footTurn, bank * (1 - blend), 'YXZ')
    let y = soleHeight
    if (sample || toe !== 0) {
      y = -Infinity
      for (const point of soleSamples) {
        this.a.set(...point).applyQuaternion(boot.quaternion)
        const height = sample ? floorAt(ground, x + this.a.x, depth + this.a.z) : 0
        y = Math.max(y, height - this.a.y)
      }
    }
    const jumpLift = 0.019 + tuck * (forward ? 0.319 : 0.151)
    let height = y + mix(foot.lift * w, jumpLift, this.flight) + lifted * 0.062
    if (mark) height = mix(height, Math.max(mark.foot[1], mark.plant * y), blend)
    boot.position.set(x, height, depth)
  }

  private torso(p: JiYaoPose, t: number) {
    const { hips, chest, head, sides, driver, expression } = this.rig
    const preset = portraits[this.portrait]
    const w = this.move,
      r = this.running,
      a = this.phase * TAU
    const swing = Math.sin(a - 0.15),
      stride = Math.cos(a - 0.17)
    const rest = Math.sin(t * 1.677),
      talk = p.action === 'talk'
    // The pelvis is lowest just after a walking heel strike, but a runner
    // absorbs the weight at mid-stance and rises through the flight phase.
    const full = smooth(0.06, 0.8, this.step)
    const walkY = 0.9 - 0.027 * Math.cos(2 * a - 0.388)
    const runY = 0.857 - 0.052 * Math.cos(2 * a - 1.54)
    let y = driver ? 0 : mix(hipHeight, mix(walkY, runY, r), w * (0.34 + 0.66 * full))
    y = mix(y, hipHeight - 0.066, this.flight) - 0.089 * this.land
    if (preset) y = hipHeight - preset.drop
    const nominalShift =
      preset?.shift ??
      (driver ? 0 : mix(0.012 + 0.008 * Math.sin(t * 0.817), (0.038 - 0.015 * r) * swing, w) + this.lean * 0.024)
    const pass = p.passage?.weight ?? 0
    if (p.passage) y = mix(y, p.passage.hip, pass)
    const shift = (nominalShift - this.pivot * 0.034 * Math.sin(this.pivotPhase * TAU)) * (1 - pass)
    const yaw =
      preset?.yaw ?? stride * w * (0.159 + 0.043 * r) - 0.046 * (1 - w) + this.pivot * 0.106 * (p.turn ?? 0)
    hips.rotation.set(
      0,
      yaw * (1 - pass),
      (preset?.tilt ?? (driver ? 0 : (0.059 - 0.022 * r) * swing * w + 0.015 * (1 - w))) * (1 - pass),
      'YXZ'
    )
    // Lower the hips over a crest before solving either leg. An uphill
    // ankle can plant without pulling the downhill boot into the ground.
    for (const { f, leg } of sides) {
      if (!leg) continue
      const ankle = leg.boot.position
      const socket = this.a.set(f * 0.087, 0, 0).applyQuaternion(hips.quaternion)
      if (p.passage) {
        const delta = this.b.set(ankle.x - socket.x - shift, ankle.y - y - socket.y, ankle.z - socket.z)
        const limit = ankleReach - 0.009
        if (delta.length() > limit) {
          delta.setLength(limit)
          ankle.lerp(this.c.set(socket.x + shift + delta.x, y + socket.y + delta.y, socket.z + delta.z), pass)
        }
      }
      const span = (socket.x + shift - ankle.x) ** 2 + (socket.z - ankle.z) ** 2
      y = kneeClearance(y, ankle.y - socket.y + Math.sqrt(Math.max(0.14, (ankleReach - 0.004) ** 2 - span)))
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
    const swingBack = Math.cos(a - 0.218)
    const bob = mix(
      -0.033 - 0.054 * w - 0.235 * r - 0.085 * this.drive - 0.107 * this.land + 0.016 * w * Math.sin(2 * a - 0.8),
      -0.164,
      this.flight
    )
    chest.position.copy(hips.position)
    chest.position.y += rest * 0.003 + w * (0.002 + 0.006 * r) * Math.cos(2 * a - 0.64)
    // Low-slung cars have a much higher rim relative to the hips. Lean
    // from the waist before reaching, instead of lengthening the forearm.
    const lowSeat = driver ? smooth(0.486, 0.703, p.wheel?.y ?? 0.323) : 0
    chest.rotation.set(
      driver ? -0.054 - lowSeat * 0.219 : bob,
      driver
        ? -0.047 * turn
        : 0.092 * (1 - w) -
            (0.146 + 0.097 * r) * swingBack * w -
            this.lean * 0.109 +
            (talk ? 0.056 * Math.sin(t * 1.321) : 0),
      driver ? -0.056 * turn : -0.067 * swing * w - (0.121 + 0.142 * r) * this.lean + 0.01 * rest - 0.018 * (1 - w),
      'YXZ'
    )
    if (p.passage) {
      chest.rotation.x = mix(chest.rotation.x, p.passage.lean, pass)
      chest.rotation.z = mix(chest.rotation.z, p.passage.tilt, pass)
      chest.rotation.y *= 1 - pass
    }
    if (preset) chest.rotation.set(preset.chest[0], preset.chest[1], preset.chest[2], 'YXZ')
    if (p.action === 'ready') chest.rotation.y += 0.022 * Math.sin(1.42 * t)
    const nod = talk ? 0.061 * Math.sin(t * 3.937) : 0.013 * rest
    const yawGoal = -clamp((p.lookYaw ?? 0) + turn * (driver ? 0 : 0.276), -1.113, 1.113)
    const pitchGoal = clamp((p.lookPitch ?? -0.041) - 0.034 * this.land, -0.618, 0.673) + nod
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
      expression.eyes.scale.y =
        p.action === 'portrait' ? 1 : 0.061 + 0.939 * smooth(0.006, 0.093, Math.abs(blink - 1.449))
      expression.mouth.geometry = expression.smiles[this.portrait] ?? expression.neutral
      expression.strap.visible = this.portrait === 2
      expression.mouth.scale.y =
        preset?.smile ?? (talk ? 0.93 + 0.79 * Math.abs(Math.cos(t * 14.23) * Math.sin(t * 5.723)) : 0.852)
      expression.scarf.rotation.set(
        -0.067 - 0.546 * w - 0.407 * r + 0.073 * Math.sin(7 * t) + w * 0.16 * Math.sin(2 * a + 0.47),
        this.sway * 0.279,
        -0.14 + 0.18 * this.sway + 0.053 * Math.cos(t * 6.34),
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
    const w = this.move,
      a = this.phase * TAU
    const stow = this.a
      .set(-0.195 - 0.013 * w, -0.021 + w * 0.022 * Math.sin(2 * a - 1.56), -0.091 + 0.02 * w * Math.cos(a - 0.32))
      .applyQuaternion(chest.quaternion)
      .add(chest.position)
    const turn = this.rotation.multiplyQuaternions(chest.quaternion, head.quaternion)
    const origin = this.eye.copy(head.position).applyQuaternion(chest.quaternion).add(chest.position)
    const active = this.b.set(-0.015, -0.029, -0.171).applyQuaternion(turn).add(origin)
    camera.position.copy(stow).lerp(active, u)
    camera.position.z -= 0.291 * Math.sin(u * Math.PI)
    camera.quaternion
      .setFromEuler(
        this.euler.set(
          0.046 + 0.109 * w + 0.104 * w * Math.sin(2 * a - 0.59),
          0.746 - 0.084 * w * Math.cos(a),
          -0.139 + this.sway * 0.14,
          'YXZ'
        )
      )
      .slerp(turn, u)
  }

  private arm(side: Side, p: JiYaoPose, t: number) {
    const { f, upper, lower, hand, glove, grip } = side
    const { chest, camera, driver } = this.rig
    const swing = f * Math.cos(this.phase * TAU - 0.217),
      run = this.running
    const talk = p.action === 'talk',
      pumping =
        this.portrait < 0 &&
        (p.action === 'idle' || p.action === 'walk' || p.action === 'run' || p.action === 'jump')
          ? smooth(0.07, 0.92, this.move) * (1 - smooth(0.08, 0.9, this.raise))
          : 0
    const reach = talk ? (0.5 + 0.5 * Math.sin(t * 2.536 + f * 1.52)) ** 2 : 0
    const start = this.first
      .set(f * (driver ? 0.169 : 0.195), shoulder, 0)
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
        wrist.set(-0.267, -0.053, 0.031)
        hold.setFromEuler(this.euler.set(0.172, 1.21, 0.044, 'ZXY'))
      } else if (this.portrait === 0) {
        wrist.set(0.237, 0.116, -0.067)
        hold.setFromEuler(this.euler.set(0.676, -1.222, -0.843, 'ZXY'))
      } else {
        wrist.set(0.404, 0.661, -0.168)
        hold.setFromEuler(this.euler.set(Math.PI - 0.161, 0.139, -0.219, 'ZXY'))
      }
      wrist.applyQuaternion(chest.quaternion).add(chest.position)
      hold.premultiply(chest.quaternion)
    } else {
      const w = this.move
      const rest = 0.006 * Math.sin(t * 1.717 + f)
      // Start from a quiet, slightly bent arm. Solve the wrist on two arcs.
      // The shoulder opens as the opposite foot comes forward and the elbow
      // folds on its way past the sternum. Arm length remains constant.
      wrist.set(f * (0.251 + 0.007 * Math.cos(t * 0.887 + f)), -0.068 + rest, -0.052)
      if (f < 0) wrist.lerp(this.b.set(-0.263, -0.016, 0.043), 0.676 + 0.14 * Math.cos(t * 0.644))
      if (talk) wrist.lerp(this.b.set(f * 0.293, 0.306, -0.319), reach)
      if (p.action === 'fish')
        wrist.set(0.119 * f, 0.22 + 0.057 * f + 0.009 * Math.sin(t * 2.83), -0.379 - f * 0.036)
      wrist.applyQuaternion(chest.quaternion).add(chest.position)
      const rhythm = f * Math.cos(this.phase * TAU - 0.07)
      // Stay on the same elbow arc through takeoff and landing. A hand
      // target on the other side of the shoulder would flip the elbow.
      const lead = f * this.lead
      const airBlend = this.flight
      const armAngle = mix(
        mix(0.044 + 0.416 * swing, 0.403 + 0.959 * swing, run) - this.drive * 0.088,
        0.196 + 0.733 * lead + 0.053 * clamp(p.vy ?? 0, -3, 3),
        airBlend
      )
      const bend = mix(mix(0.353 - 0.114 * rhythm, 1.54 - 0.182 * rhythm, run), 1.254 - 0.156 * lead, airBlend)
      const foreAngle = armAngle - bend
      const outward = 0.057 + run * 0.028 + this.lean * f * 0.024 + this.flight * 0.061
      const cross = mix(-run * 0.076 * (1 - rhythm) - 0.01, 0.039, this.flight)
      const upperSpan = Math.sqrt(upperLength ** 2 - outward ** 2)
      const lowerSpan = Math.sqrt(foreLength ** 2 - cross ** 2)
      const elbow = this.elbow.copy(start)
      elbow.x += f * outward
      elbow.y -= upperSpan * Math.cos(armAngle)
      elbow.z += upperSpan * Math.sin(armAngle)
      this.a.set(
        elbow.x + f * cross,
        elbow.y - lowerSpan * Math.cos(foreAngle),
        elbow.z + lowerSpan * Math.sin(foreAngle)
      )
      const motion = Math.max(w, this.flight)
      wrist.lerp(this.a, motion)
      const handPitch = mix(0.211 + 0.97 * reach + (p.action === 'fish' ? 1.21 : 0), -foreAngle, motion)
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
    if (p.passage) {
      const limb = f < 0 ? p.passage.left : p.passage.right
      const lift = limb.grasp
      const q = this.rotation.setFromEuler(this.euler.set(1.188, -f * 1.016, -0.153 * f, 'ZXY'))
      const arm = this.b.set(...limb.hand).sub(this.a.copy(grip.position).applyQuaternion(q))
      const position = arm
        .sub(start)
        .clampLength(0.139, upperLength + foreLength - 0.015)
        .add(start)
      const rest = this.c
        .set(f * 0.258, 0.044, -0.112)
        .applyQuaternion(chest.quaternion)
        .add(chest.position)
      wrist.lerp(rest.lerp(position, lift), p.passage.weight)
      this.b.subVectors(wrist, start)
      if (this.b.length() > upperLength + foreLength - 0.004)
        wrist.copy(this.b.setLength(upperLength + foreLength - 0.004)).add(start)
      hold.slerp(q, p.passage.weight)
    }
    this.solve(upper, lower, start, wrist, true, f, pumping * (1 - (p.passage?.weight ?? 0)))
    hand.position.copy(wrist)
    hand.quaternion.copy(hold)
    glove.geometry =
      this.portrait === 1 && f > 0
        ? side.wave
        : driving || this.running > 0.5 || this.portrait === 2 || this.raise > 0.36 || p.action === 'fish'
          ? side.closed
          : side.open
  }
  update(p: JiYaoPose, dt: number) {
    // A frame saved twice must not depend on where a walk or blink stopped.
    this.passing = p.passage?.weight ?? 0
    const still = p.action === 'portrait' && !this.rig.driver
    this.portrait = still ? clamp(Math.trunc(p.portrait ?? 0), 0, 2) : p.action === 'ready' ? 0 : -1
    const t = still ? 1.31 : p.time
    const moving = p.action === 'walk' || p.action === 'run'
    const air = p.action === 'jump',
      speed = moving || air ? Math.abs(p.speed ?? (p.action === 'run' ? runSpeed : walkSpeed)) : 0
    const first = !this.initialized || dt <= 0 || still || this.portrait >= 0
    const blend = first ? 1 : 1 - Math.exp(-Math.min(0.125, dt) * 15)
    const pivoting =
      (moving || p.action === 'idle') && !this.passing
        ? smooth(0.19, 0.86, Math.abs(p.turn ?? 0)) * smooth(0.96, 0.2, speed)
        : 0
    this.pivot = mix(this.pivot, pivoting, blend)
    if (this.pivot > 0.01) this.pivotPhase = mod(this.pivotPhase + dt * (0.98 + 1.65 * Math.abs(p.turn ?? 0)), 1)
    else this.pivotPhase = 0
    const velocity = first ? speed : mix(this.velocity, speed, 1 - Math.exp(-dt * 17))
    const accel = first ? 0 : (velocity - this.velocity) / Math.max(dt, 0.003)
    this.drive = mix(this.drive, clamp(accel / 12, -1, 1), blend)
    this.velocity = velocity
    this.step = mix(this.step, stepLength(speed), blend)
    const step = this.step
    if (p.steps !== undefined) this.phase = mod(p.steps * 0.5, 1)
    else if (moving) {
      const delta =
        p.stride !== undefined && this.lastDistance !== undefined ? p.stride - this.lastDistance : speed * dt
      this.phase = mod(first ? (p.stride ?? 0) / (2 * step) : this.phase + delta / (2 * step), 1)
    }
    this.lastDistance = p.stride
    if (!air && this.flight < 0.01) this.lead = this.phase < 0.25 || this.phase > 0.75 ? 1 : -1
    this.flight = mix(
      this.flight,
      air ? smooth(-3.34, -0.696, p.vy ?? 0) : 0,
      first ? 1 : 1 - Math.exp(-dt * ((p.vy ?? 0) < 0 ? 25 : 13.8))
    )
    this.land = Math.sin(clamp(p.landing ?? 0) * Math.PI) ** 1.32
    this.move = mix(this.move, smooth(0.02, 0.694, speed), blend)
    this.running = mix(this.running, runWeight(speed), blend)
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
