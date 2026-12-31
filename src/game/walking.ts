import { hulls, boxAt, signedDistance, type Body } from '../core/collision'
import { runSpeed, runWeight, stepLength, walkSpeed } from '../core/gait'
import { angle, clamp, damp, dist, mix, offset, smooth, type Point } from '../core/math'
import { ground, surface } from '../core/land'
import type { ObjectMap } from '../core/objects'
import { crater, tideHere } from '../core/outer-islands'
import { roadNear, spawn, type Pose } from '../core/roads'
import { citizens } from '../core/residents'
import { EDGE } from '../core/world'
import { RAMP, ramps } from './data'
import { deckHeight, driver, toLocal, type Driver, type Input } from './drive'
import { civilHull, type LocalCar } from './explore'

const radius = 0.32,
  height = 1.77,
  stepHeight = 0.23

// The hosts stand next to their own equipment. Leave the conversation
// side open; these bounds only apply on foot, never to road traffic.
const workstations = citizens.flatMap(({ pose, region }) => [
  { ...pose, radius: 0.55 },
  { ...offset(pose, pose.h, region ? -0.936 : -0.75, region ? -0.236 : -0.25), radius: 0.4 },
])

export interface Walker extends Driver {
  /** Ground distance in metres, used for gait animation. */
  stride: number
  /** Continuous foot contacts. Each whole step alternates the planted foot. */
  steps?: number
  vx: number
  vz: number
  grounded: boolean
  jumpHeld: boolean
}

export interface WalkingOptions {
  hour?: number
  traffic?: readonly LocalCar[]
  knocked?: ReadonlyMap<number, unknown>
}

export function canBoard(d: Walker, parked: Driver, model: number) {
  if (!d.grounded || Math.abs(d.y - parked.y) > 1.25) return false
  const { side, along } = toLocal(parked, d)
  const body = hulls[model]
  return Math.hypot(Math.max(0, Math.abs(side) - body.width), Math.max(0, Math.abs(along) - body.length)) < 1.69
}

/** Desired speed in m/s for a car approaching a person. A vehicle already
 * clear of the crossing can continue. Never send a pedestrian through the
 * vehicle contact-response or scoring paths. */
export function pedestrianLimit(car: LocalCar, d: Walker) {
  if (Math.abs(car.x - d.x) > 42 || Math.abs(car.z - d.z) > 42) return Infinity
  const body = civilHull(car.id)
  const { side, along } = toLocal(car, d)
  if (along < -body.length - radius) return Infinity
  const sn = Math.sin(car.h),
    cs = Math.cos(car.h)
  const forward = d.vx * sn - d.vz * cs
  const across = d.vx * cs + d.vz * sn
  const gap = along - body.length - radius
  const until = clamp(gap / Math.max(2, (car.speed ?? car.v) - forward), 0, 1.43)
  const clearance = body.width + radius + 0.52
  const predicted = side + across * until
  if (side * predicted > 0 && Math.abs(side) > clearance && Math.abs(predicted) > clearance) return Infinity
  if (gap < 1.42) return 0
  return Math.max(0, Math.sqrt(2 * 4.27 * (gap - 1.42)) + Math.min(0, forward))
}

type Footprint = Pick<Body, 'x' | 'z' | 'box' | 'radius'>

// Closest-point separation of a standing capsule against a disc or oriented
// box. Resolve only the inward component, preserving travel along a wall.
function separate(p: Point, o: Footprint) {
  const x = p.x - o.x,
    z = p.z - o.z
  const box = o.box
  let nx = x,
    nz = z,
    target = radius + o.radius
  if (box) {
    const { sn, cs, w, l } = box
    const u = x * cs + z * sn,
      v = x * sn - z * cs
    const du = u - clamp(u, -w, w),
      dv = v - clamp(v, -l, l)
    if (!du && !dv) {
      // A moving vehicle can overlap a stationary walker between steps.
      // Leave by the nearest face, never by treating the person as a car.
      const side = w - Math.abs(u) < l - Math.abs(v)
      const sign = side ? (u >= 0 ? 1 : -1) : v >= 0 ? 1 : -1
      const push = ((side ? w - Math.abs(u) : l - Math.abs(v)) + radius + 0.0001) * sign
      p.x += (side ? cs : sn) * push
      p.z += (side ? sn : -cs) * push
      return true
    }
    nx = du * cs + dv * sn
    nz = du * sn - dv * cs
    target = radius
  }
  const len2 = nx * nx + nz * nz
  if (len2 >= target * target) return false
  if (!len2) p.x += target + 0.0001
  else {
    const d = (target + 0.0001) / Math.sqrt(len2) - 1
    p.x += nx * d
    p.z += nz * d
  }
  return true
}

function vehicle(p: Point, car: Pose, body: (typeof hulls)[number]) {
  if (Math.abs(car.x - p.x) > 5.36 || Math.abs(car.z - p.z) > 5.36) return false
  return separate(p, { x: car.x, z: car.z, box: boxAt(car, body.width, body.length), radius: 0 })
}

function contacts(p: Point, y: number, parked: Driver, model: number, map: ObjectMap, opts: WalkingOptions) {
  let moved = vehicle(p, parked, hulls[model])
  for (const work of workstations)
    if (Math.abs(work.x - p.x) < 1 && Math.abs(work.z - p.z) < 1 && separate(p, work)) moved = true
  for (const car of opts.traffic ?? []) {
    if (Math.abs(car.x - p.x) > 5.36 || Math.abs(car.z - p.z) > 5.36) continue
    if (vehicle(p, car, civilHull(car.id))) moved = true
  }
  map.around(p.x, p.z, o => {
    if (o.looseId !== undefined || o.top <= y + 0.015 || o.from >= y + height) return
    // The projecting shop window, ledge and door handles sit outside the
    // plinth used by driving physics. Keep the walker on the street side.
    const b = o.box
    if (
      b &&
      (o.kind.startsWith('shoten') || o.kind.startsWith('izakaya')) &&
      (p.x - o.x) * b.sn - (p.z - o.z) * b.cs < 0
    ) {
      const margin = o.kind.startsWith('shoten') ? b.l * 0.062 : 0.42
      if (separate(p, { ...o, box: { ...b, l: b.l + margin } })) moved = true
    } else if (separate(p, o)) moved = true
  })
  const loose = map.loose.near(p)
  if (loose)
    for (const item of loose) {
      if (item.shape.top <= y + 0.015 || opts.knocked?.has(item.id)) continue
      if (separate(p, item.shape)) moved = true
    }
  return moved
}

function floor(p: Point) {
  for (const [r] of ramps) {
    if (Math.abs(p.x - r.x) > 7 || Math.abs(p.z - r.z) > 7) continue
    const { side, along } = toLocal(r, p)
    if (Math.abs(side) <= RAMP.halfWidth && Math.abs(along) <= RAMP.halfLength) return deckHeight(r, p.x, p.z)
  }
  return ground(p.x, p.z)
}

function habitable(p: Point, y: number, hour: number) {
  if (Math.max(Math.abs(p.x), Math.abs(p.z)) > EDGE - 10 || dist(p, crater) < 185 + radius) return false
  if (y < -0.18 || tideHere(p, hour) - y > 0.637) return false
  // The jetty in the cove is an authored deck over the water. Keep both
  // feet between the rope posts, including at the end of the boards.
  const x = p.x - spawn.x,
    z = Math.abs(p.z - spawn.z - 2.26)
  if (x < -4.36 && x > -12.03 && z < 1.89) return x >= -11.696 + radius && z <= 1.47 - radius - 0.114
  return true
}

function slope(p: Point) {
  const step = 0.34
  return {
    x: (ground(p.x + step, p.z) - ground(p.x - step, p.z)) / (2 * step),
    z: (ground(p.x, p.z + step) - ground(p.x, p.z - step)) / (2 * step),
  }
}

/** Exit at the nearest unobstructed door or, if both are fenced in, behind
 * the vehicle. Test the gap itself so a thin fence cannot be stepped through. */
export function stepOut(
  parked: Driver,
  model: number,
  map: ObjectMap,
  opts: WalkingOptions = {}
): Walker | undefined {
  const body = hulls[model]
  if (!body || parked.flight || parked.air > 0.28 || Math.abs(parked.speed) > 1.25) return
  const tryDoor = (x: number, z: number, dx: number, dz: number) => {
    const p = offset(parked, parked.h, x + dx, z + dz)
    const y = floor(p)
    if (!habitable(p, y, opts.hour ?? 12) || Math.abs(y - parked.y) > 0.863) return
    const grade = slope(p)
    if (grade.x ** 2 + grade.z ** 2 > 0.7 ** 2 || contacts(p, y, parked, model, map, opts)) return
    const gap = offset(
      parked,
      parked.h,
      x + Math.sign(dx) * (radius + 0.0001),
      z + Math.sign(dz) * (radius + 0.0001)
    )
    if (contacts(gap, y, parked, model, map, opts)) return
    const d = driver({ ...p, h: parked.h })
    return {
      ...d,
      y,
      pitch: 0,
      roll: 0,
      stride: 0,
      steps: 0,
      vx: 0,
      vz: 0,
      grounded: true,
      jumpHeld: false,
      shallow: y < tideHere(p, opts.hour ?? 12) + 0.135,
    }
  }
  const host = citizens.find(c => dist(parked, c.stop) < 4.62)
  const first = host && toLocal(parked, host.pose).side > 0 ? 1 : -1
  // The jetty opening is just behind the driver's door. Align with that
  // opening rather than spawning opposite the closed part of the fence.
  // Let the trailing foot land behind the swinging edge of a side door.
  const seats = host?.region === 0 ? [-1.189, -0.72, 0.31, 1.281] : [-0.584, 0.31, 1.281, -1.608]
  for (const side of [first, -first]) {
    for (const z of seats) {
      const d = tryDoor(body.width * side, z, side * 0.61, 0)
      if (d) return d
    }
  }
  for (const x of [0, -0.834, 0.834]) {
    const d = tryDoor(x, -body.length, 0, -0.618)
    if (d) return d
  }
  return undefined
}

// Let the shoulders lead the travelling direction by a few degrees. A
// reversal plants and turns at low speed before accelerating away again.
function faceTravel(d: Walker, wanted: number, moving: boolean, dt: number) {
  if (!moving && d.speed === 0) {
    d.yaw = 0
    return
  }
  const lead = mix(Math.PI, 0.16, smooth(0.21, walkSpeed, d.speed))
  const aim = moving ? d.vel + clamp(angle(wanted - d.vel), -lead, lead) : d.vel
  const error = angle(aim - d.h)
  const limit = mix(10.45, 5.66, runWeight(d.speed))
  const omega = damp(d.yaw, clamp(error * 17, -limit, limit), 35, dt)
  const turn = clamp(omega * dt, Math.min(0, error), Math.max(0, error))
  d.h += turn
  d.yaw = turn / dt
}

/** Camera-relative locomotion. Like driving, this runs at the 100 Hz
 * simulation step. Input never writes to the camera's yaw. */
export function walk(
  d: Walker,
  input: Input,
  yaw: number,
  parked: Driver,
  model: number,
  map: ObjectMap,
  dt: number,
  opts: WalkingOptions = {}
) {
  if (dt <= 0) return
  const hour = opts.hour ?? 12
  const forward = input.throttle - input.brake,
    side = input.steer
  const strength = Math.hypot(forward, side)
  const top = (input.boost ? runSpeed : walkSpeed) * (d.shallow ? 0.62 : 1)
  const wanted = yaw + Math.atan2(side, forward)
  const alignment = Math.cos(wanted - d.h)
  const target = top * Math.min(1, strength)
  // From a standstill, pivot on the supporting foot before pushing off.
  // Already moving, carry momentum through a corner unless doubling back.
  const push = smooth(0.32, 0.93, alignment)
  const carry = smooth(0.76, 2.68, d.speed) * smooth(-0.96, 0.01, alignment)
  const pace = mix(Math.min(target, 0.137), target, Math.max(push, carry))
  const tx = Math.sin(wanted) * pace,
    tz = -Math.cos(wanted) * pace
  // Do not spend the acceleration budget pushing into a wall. Retain a
  // short inward probe so the constraint drops as soon as the corner ends.
  const inward = Math.min(0, (tx - d.vx) * d.normalX + (tz - d.vz) * d.normalZ + 0.52)
  const ax = tx - d.vx - inward * d.normalX,
    az = tz - d.vz - inward * d.normalZ
  const dv = Math.hypot(ax, az)
  const slowing = !strength || d.speed > pace + 0.01
  const acceleration = !d.grounded
    ? strength
      ? 4.5
      : 0.78
    : slowing
      ? 11.7 + 8.7 * runWeight(d.speed)
      : 8.64 + 4.86 * runWeight(target)
  const rate = dv > 0 ? Math.min(1, (dt * acceleration) / dv) : 0
  d.vx += ax * rate
  d.vz += az * rate
  if (input.handbrake && !d.jumpHeld && d.grounded) {
    d.grounded = false
    d.vy = 3.74
    d.airtime = 0
    d.landing = 0
  }
  d.jumpHeld = input.handbrake
  const current = floor(d)
  const dx = d.vx * dt,
    dz = d.vz * dt
  const travel = (u: number, v: number) => {
    const p = { x: d.x + u, z: d.z + v }
    for (let pass = 0; pass < 5; pass++) {
      const y = floor(p)
      if (!habitable(p, y, hour) || Math.abs(y - current) > stepHeight) return
      if (Math.abs(y - current) > Math.hypot(u, v) * 0.72 + 0.0001) {
        const grade = slope(p)
        if (grade.x * grade.x + grade.z * grade.z > 0.866 ** 2) return
      }
      if (!contacts(p, Math.max(d.y, y), parked, model, map, opts)) return { ...p, y }
    }
  }
  let next = travel(dx, dz)
  if (!next && (dx || dz)) {
    const grad = slope(d)
    const norm = grad.x ** 2 + grad.z ** 2
    if (norm > 0.02) {
      const along = (dx * grad.x + dz * grad.z) / norm
      next = travel(dx - along * grad.x, dz - along * grad.z)
    }
    if (!next) next = (dx ? travel(dx, 0) : undefined) ?? (dz ? travel(0, dz) : undefined)
  }
  const vx = next ? (next.x - d.x) / dt : 0,
    vz = next ? (next.z - d.z) / dt : 0
  const measured = Math.hypot(vx, vz)
  const nx = vx - d.vx,
    nz = vz - d.vz
  const normal = next ? Math.hypot(nx, nz) : 0
  d.normalX = normal > 0.0001 ? nx / normal : 0
  d.normalZ = normal > 0.0001 ? nz / normal : 0
  // Evading a closing vehicle is positional separation, not a burst of speed.
  const speed = measured < 0.00001 ? 0 : Math.min(measured, Math.hypot(d.vx, d.vz))
  d.vx = speed > 0 ? (vx * speed) / measured : 0
  d.vz = speed > 0 ? (vz * speed) / measured : 0
  d.speed = speed
  if (speed > 0.001) d.vel = Math.atan2(d.vx, -d.vz)
  faceTravel(d, wanted, strength > 0, dt)
  d.boosting = speed > walkSpeed + 0.25
  if (next) {
    d.x = next.x
    d.z = next.z
  }
  const y = next?.y ?? current
  d.landing = Math.max(0, d.landing - dt / 0.17)
  if (d.grounded) {
    d.y = y
    const metres = speed * dt
    d.stride += metres
    d.steps = (d.steps ?? 0) + metres / stepLength(speed)
  } else {
    d.airtime += dt
    const before = d.y
    d.y += d.vy * dt - 4.905 * dt * dt
    d.vy -= 9.81 * dt
    if (d.y > before)
      map.around(d.x, d.z, o => {
        if (o.from < before + height || o.from > d.y + height || signedDistance(o, d.x, d.z) >= radius) return
        d.y = o.from - height
        d.vy = 0
      })
    if (d.y <= y) {
      d.grounded = true
      d.y = y
      d.vy = 0
      d.airtime = 0
      d.landing = 1
    }
  }
  d.air = Math.max(0, d.y - y)
  d.flight = +!d.grounded
  d.shallow = d.grounded && y < tideHere(d, hour) + 0.135
  d.surface = surface(roadNear(d.x, d.z), d.x, d.z)
}
