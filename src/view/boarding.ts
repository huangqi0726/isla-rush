import * as T from 'three/webgpu'
import { angle, clamp, dist, mix, offset, smooth, type V3 } from '../core/math'
import { ground } from '../core/land'
import { toLocal, type Input } from '../game/drive'
import type { Walker } from '../game/walking'
import type { Simulation } from '../game/sim'
import { doorLayout, doorHandleAt, vehicleDimensions } from './car'
import { drivingPosition } from './cabin'
import { soleHeight } from './jiyao-body'
import { hipHeight } from './jiyao-shape'

type Side = -1 | 1
type Limb = { foot: V3; hand: V3; pitch: number; ankleTurn: number; plant: number; grasp: number }
export type DoorPose = {
  x: number
  y: number
  z: number
  h: number
  scale: number
  weight: number
  hip: number
  lean: number
  tilt: number
  look: number
  left: Limb
  right: Limb
}

// Each pass can play in either direction. The walker and car retain their
// normal physics immediately: the actor crosses the sill in presentation space.
export class Boarding {
  readonly layout
  readonly side: Side
  readonly outside
  readonly model
  readonly cut
  readonly cabin
  readonly duration
  private startPosition: T.Vector3
  private startRotation: T.Quaternion
  private startLens: number
  private startClip: number
  private startingPhase: number
  private clock = 0
  private fromSeat: boolean
  cabinOffset = 0
  private rate = 1
  private eye = new T.Vector3()
  private target = new T.Vector3()
  private rotation = new T.Quaternion()
  private basis = new T.Matrix4()
  constructor(
    sim: Simulation,
    public exiting: boolean,
    outside: Walker,
    camera: T.PerspectiveCamera,
    previous?: Boarding
  ) {
    this.model = sim.save.model
    this.cut = sim.cameraCut
    this.outside = { x: outside.x, y: outside.y, z: outside.z, h: outside.h }
    this.side = toLocal(sim.parked ?? sim.car, this.outside).side < 0 ? -1 : 1
    this.layout = doorLayout(this.model)
    this.cabin = drivingPosition(this.model, vehicleDimensions[this.model])
    this.startPosition = camera.position.clone()
    this.fromSeat = exiting && dist(camera.position, sim.parked ?? sim.car) < 1.85 && sim.save.prefs.camera >= 3
    this.startRotation = camera.quaternion.clone()
    this.startLens = camera.fov
    this.startClip = camera.near
    this.startingPhase =
      previous && previous.side === this.side && previous.model === this.model ? previous.progress : exiting ? 0 : 1
    this.duration =
      (this.layout.kind === 'hinge' ? 1.01 : 1.178) *
      Math.max(0.2, Math.abs(this.startingPhase - (exiting ? 1 : 0)))
  }
  get progress() {
    return mix(this.startingPhase, this.exiting ? 1 : 0, clamp(this.clock / this.duration))
  }
  get open() {
    const t = this.progress
    return this.layout.kind === 'climb' ? 0 : smooth(0.036, 0.337, t) * smooth(0.943, 0.648, t)
  }
  advance(
    dt: number,
    input: Input,
    sim: Simulation,
    sound?: (kind: 'climb' | 'hinge' | 'canopy', cue: 'release' | 'plant' | 'close') => void
  ) {
    if (
      this.cut !== sim.cameraCut ||
      !sim.driving ||
      this.model !== sim.save.model ||
      this.exiting !== !!sim.walker
    )
      return false
    // Accelerate the gesture under input, without holding the player or
    // delaying control until a fixed-length animation finishes.
    const urgent = input.handbrake || input.rewind
    const moving = Math.abs(input.steer) > 0.05 || input.throttle > 0.05 || input.brake > 0.05
    const pace = urgent ? 5.8 : moving ? (this.exiting ? 2.18 : 2.93) : 1
    this.rate = Math.max(this.rate, mix(this.rate, pace, 1 - Math.exp(-dt * 27)))
    const before = this.progress
    this.clock += Math.max(0, dt) * this.rate
    if (sound) {
      const kind = this.layout.kind
      const crossed = (v: number) =>
        this.exiting ? before < v && this.progress >= v : before > v && this.progress <= v
      if (kind !== 'climb' && crossed(this.exiting ? 0.038 : 0.936)) sound(kind, 'release')
      if (crossed(this.exiting ? 0.639 : 0.584)) sound(kind, 'plant')
      if (kind !== 'climb' && crossed(this.exiting ? 0.94 : 0.037)) sound(kind, 'close')
    }
    return this.clock < this.duration
  }

  pose(sim: Simulation): DoorPose {
    const t = this.progress,
      side = this.side,
      car = sim.parked ?? sim.car
    const d = this.layout
    const climb = d.kind === 'climb',
      canopy = d.kind === 'canopy'
    const mark = sim.walker ?? this.outside
    const target = toLocal(car, mark)
    const seat = d.seatY
    const reach = smooth(climb ? 0.062 : 0.143, climb ? 0.529 : 0.588, t),
      stand = smooth(0.472, 0.874, t)
    const crossing = smooth(climb ? 0.028 : 0.08, climb ? 0.267 : 0.436, t) * smooth(0.79, 0.502, t)
    const weight = 1 - smooth(0.615, 0.981, t)
    const scale = mix(this.cabin.unit, 1, smooth(0.394, 0.81, t))
    const zFront = d.stepZ
    const zReach = mix(d.seatZ, zFront, reach)
    const through = side * (d.sillX + 0.28)
    // The first step is just outside the running board. A later side step
    // reaches the safe patch chosen by stepOut, even on the far door.
    const seatX = mix(-d.seatX, side * d.seatX, smooth(0.012, 0.398, t))
    const x = mix(mix(seatX, through, reach), target.side, stand)
    const safe = d.kind === 'hinge' ? Math.max(0.51, d.rearZ - 0.028) : zFront
    const ready = mix(zReach, safe, smooth(0.397, 0.682, t))
    // Moving immediately after the door opens should blend into the
    // first real stride, not teleport to wherever the walk has reached.
    const z = mix(ready, -target.along, smooth(0.609, 0.982, t))
    const turn = side * 1.336 * smooth(climb ? 0.029 : 0.083, climb ? 0.299 : 0.465, t) * smooth(0.937, 0.549, t)
    const yaw = turn + angle(mark.h - car.h) * smooth(0.462, 1, t)
    const point = offset(car, car.h, x, -z)
    const end = offset(car, car.h, side * d.stepX, -zFront)
    const deck = car.y + 0.05
    const drop = clamp(ground(end.x, end.z) - deck, -0.59, 0.59)
    const y = mix(deck, mark.y + 0.012, smooth(0.534, 0.956, t))
    const sillRise = climb ? d.sillY + 0.313 : canopy ? d.sillY + 0.309 : Math.max(d.sillY + 0.285, seat - 0.071)
    const pelvis = mix(
      mix(seat, sillRise, smooth(climb ? 0.191 : 0.174, climb ? 0.417 : 0.454, t)),
      drop + hipHeight - 0.076,
      smooth(climb ? 0.503 : 0.447, climb ? 0.716 : 0.691, t)
    )
    const hip = mix((deck + pelvis - y) / scale, hipHeight, smooth(0.702, 0.943, t))
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw)
    const local = (a: number, b: number, c: number): V3 => [
      ((a - x) * cs + (c - z) * sn) / scale,
      (b + deck - y) / scale,
      ((c - z) * cs - (a - x) * sn) / scale,
    ]
    const inside = doorHandleAt(this.model, side, this.open, true)
    const outside = doorHandleAt(this.model, side, this.open, false)
    const handle = inside.lerp(outside, smooth(0.293, 0.669, t))
    const limb = (f: Side): Limb => {
      const outer = f === side
      const lift = outer ? smooth(0.139, 0.374, t) : smooth(0.34, climb ? 0.484 : 0.549, t)
      const land = outer ? smooth(0.377, 0.647, t) : smooth(climb ? 0.506 : 0.536, 0.78, t)
      const pivot = outer ? smooth(0.18, 0.491, t) : smooth(0.391, 0.68, t)
      const sail = lift * (1 - land)
      const resting = seat - 0.402 * this.cabin.unit
      const raised = d.sillY + (climb ? 0.145 : 0.135)
      const high = mix(resting, Math.max(resting + 0.048, raised), lift)
      const footX = mix(seatX + f * 0.117, side * (d.stepX + (outer ? 0.068 : -0.152)), pivot)
      const footZ =
        mix(d.seatZ - 0.454 * this.cabin.unit, zFront + (outer ? 0.174 : -0.074), pivot) +
        (safe - zFront) * smooth(outer ? 0.45 : 0.518, outer ? 0.629 : 0.732, t)
      const baseY = Math.min(pelvis - 0.105, mix(high, drop + soleHeight, land))
      const foot = local(footX, baseY, footZ)
      const toe = mix(-0.236, -0.49, sail) + 0.236 * land
      // Hand off the moving edge as the torso pivots outwards. Retaining
      // the original hand throughout would pull it behind the shoulder.
      const steering = local(-d.seatX + f * 0.135, this.cabin.cy + 0.027, this.cabin.steering)
      const door = local(handle.x, handle.y, handle.z)
      if (climb || canopy) {
        // Once the canopy lifts out of reach both hands support the vault
        // at the sides of the seat. The outer hand releases first.
        const brace = climb ? smooth(0.07, 0.23, t) : smooth(0.02, 0.197, t)
        door[0] = mix(door[0], f * (0.266 + 0.053 * crossing), brace)
        door[1] = mix(door[1], hip + 0.178 - 0.214 * crossing, brace)
        door[2] = mix(door[2], -0.305 + 0.151 * crossing, brace)
      }
      const reachDoor = outer ? smooth(0.03, 0.226, t) : smooth(0.123, 0.427, t)
      const hand: V3 = [
        f * clamp(mix(steering[0], door[0], reachDoor) * f, 0.067, 0.558),
        clamp(mix(steering[1], door[1], reachDoor), hip - 0.103, hip + 0.311),
        Math.min(-0.158, mix(steering[2], door[2], reachDoor)),
      ]
      return {
        foot,
        hand,
        pitch: toe,
        ankleTurn: yaw - side * 1.142 * pivot,
        plant: land,
        grasp: outer ? smooth(0.421, 0.212, t) : smooth(0.816, 0.594, t),
      }
    }
    return {
      x: point.x,
      y,
      z: point.z,
      h: car.h + yaw,
      scale,
      weight,
      hip,
      lean: mix(-0.097, -0.033, stand) - (climb ? 0.572 : canopy ? 0.374 : 0.412) * crossing,
      tilt: -side * 0.143 * crossing,
      look: side * 0.432 * smooth(0, 0.215, t) * smooth(0.562, 0.34, t),
      left: limb(-1),
      right: limb(1),
    }
  }

  // Frame the door from the same side as the exit. The opening and closing
  // ends of the move exactly coincide with the normal chase/walking rigs.
  camera(camera: T.PerspectiveCamera, sim: Simulation, cockpit: boolean) {
    const car = sim.parked ?? sim.car
    const u = clamp(this.clock / this.duration),
      f = smooth(0, 1, u)
    const head = offset(car, car.h, this.side * 1.1, -0.08)
    const centerY = car.y + 1.181 + (this.model === 2 ? 0.227 : 0)
    const narrow = smooth(1.25, 0.46, camera.aspect)
    const shoulder = offset(car, car.h, this.side * (3.94 + narrow * 1.14), -3.38 - narrow * 0.9)
    const sideY = car.y + 2.191 + narrow * 0.746
    const gap = sim.map.sightline(head, centerY, shoulder, sideY, 0.229, sim.knocked)
    const endRange = dist(camera.position, car),
      startRange = dist(this.startPosition, car)
    // Reduce the lateral cut-in from a high aerial view. A short reversal
    // of a partly open door should not repeat an entire camera move.
    const overview = smooth(10.6, 16, Math.max(startRange, endRange))
    const hold =
      Math.sin(Math.PI * u) ** 2 *
      mix(0.888, 0.283, overview) *
      smooth(0.37, 1, gap) *
      smooth(0, 0.86, this.duration)
    const compact = this.fromSeat || (!this.exiting && (cockpit || sim.save.prefs.camera === 3))
    const a = f
    const focus = hold
    this.eye.set(shoulder.x, sideY, shoulder.z)
    this.target.set(head.x, centerY, head.z)
    this.rotation.setFromRotationMatrix(this.basis.lookAt(this.eye, this.target, camera.up))
    this.cabinOffset = 0
    if (compact) {
      // Leave through the side window before moving behind the seat.
      // Reversing the path brings the dashboard back into place smoothly.
      const t = this.exiting ? u : 1 - u
      const travel = smooth(0, 0.387, t),
        retreat = smooth(0.112, 0.538, t)
      const rotate = smooth(0.133, 0.521, t),
        settle = smooth(0.431, 1, t)
      const inside = this.exiting ? this.startPosition : camera.position
      const outside = this.exiting ? camera.position : this.startPosition
      const start = toLocal(car, inside),
        pivot = toLocal(car, shoulder)
      const spot = offset(car, car.h, mix(start.side, pivot.side, travel), mix(start.along, pivot.along, retreat))
      const height = mix(inside.y, sideY, smooth(0, 0.449, t))
      const cabin = this.exiting ? this.startClip < 0.09 : cockpit
      this.eye.set(spot.x, height, spot.z).lerp(outside, settle)
      const facing = this.exiting ? this.startRotation : camera.quaternion
      const after = this.exiting ? camera.quaternion : this.startRotation
      const rotation = this.rotation.slerp(facing, 1 - rotate).slerp(after, settle)
      const lens = this.exiting ? this.startLens : camera.fov
      const outLens = this.exiting ? camera.fov : this.startLens
      const clip = this.exiting ? this.startClip : camera.near,
        farClip = this.exiting ? camera.near : this.startClip
      camera.position.copy(this.eye)
      camera.quaternion.copy(rotation)
      camera.fov = mix(mix(lens, 45 + narrow * 7, smooth(0.136, 0.489, t)), outLens, settle)
      camera.near = mix(mix(clip, 1.37, smooth(0.191, 0.41, t)), farClip, settle)
      camera.updateProjectionMatrix()
      if (cabin && t < 0.185) {
        this.cabinOffset = -this.side * smooth(0, 0.192, t)
        return true
      }
      return false
    }
    camera.position.lerp(this.startPosition, 1 - a).lerp(this.eye, focus)
    // A fast dismount can begin during the title orbit or a manual rear
    // look. Never send the lens through the parked car along a chord.
    {
      const radius = dist(camera.position, car)
      const safe = Math.min(3.06, startRange, endRange)
      if (radius < safe) {
        const origin = Math.atan2(this.startPosition.x - car.x, this.startPosition.z - car.z)
        const toward = Math.atan2(this.eye.x - car.x, this.eye.z - car.z)
        const h = origin + angle(toward - origin) * smooth(0, 0.62, u)
        const adjust = smooth(safe, 0.53, radius)
        const heading = Math.atan2(camera.position.x - car.x, camera.position.z - car.z)
        const orbit = heading + angle(h - heading) * adjust
        camera.position.x = car.x + Math.sin(orbit) * safe
        camera.position.z = car.z + Math.cos(orbit) * safe
      }
    }
    camera.quaternion.slerp(this.startRotation, 1 - a).slerp(this.rotation, focus)
    camera.fov = mix(mix(this.startLens, camera.fov, a), 45 + narrow * 7, focus)
    camera.near = mix(mix(this.startClip, camera.near, a), 1.54, focus)
    camera.updateProjectionMatrix()
    return false
  }
}
