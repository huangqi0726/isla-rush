import { clamp, damp, angle, mix, smooth, offset, type Point } from '../core/math'
import { boxAt, hulls, contact, type CollisionWorld } from '../core/collision'
import { regionAt } from '../core/world'
import { ground, surface } from '../core/land'
import { type Pose, roadNear } from '../core/roads'
import type { ObjectMap } from '../core/objects'
import { ramps, RAMP, carSpecs, type CarSpec } from './data'

export type Input = {
  throttle: number
  brake: number
  steer: number
  handbrake: boolean
  boost: boolean
  rewind: boolean
}
export const neutral = (): Input => ({
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
  boost: false,
  rewind: false,
})
export interface Driver extends Pose {
  speed: number
  vel: number
  y: number
  vy: number
  pitch: number
  roll: number
  lean: number
  dive: number
  air: number
  flight: number
  airtime: number
  ramp: number
  wheel: number
  steer: number
  yaw: number
  slide: number
  slip: number
  drift: boolean
  braking: boolean
  boosting: boolean
  nitro: number
  crash: number
  shift: number
  rpm: number
  gear: number
  surface: ReturnType<typeof surface>
  impact: number
  cargo: number
  lastRamp: number
  rampClock: number
  launchSpeed: number
  launchDistance: number
  landing: number
  climbRate: number
  shallow: boolean
}
export function toLocal(q: Pose, p: Point) {
  const x = p.x - q.x,
    z = p.z - q.z
  return { side: x * Math.cos(q.h) + z * Math.sin(q.h), along: x * Math.sin(q.h) - z * Math.cos(q.h) }
}
export function grade(p: Pose) {
  const f = offset(p, p.h, 0, 1.36),
    b = offset(p, p.h, 0, -1.36)
  const l = offset(p, p.h, -0.975),
    r = offset(p, p.h, 0.975)
  return {
    pitch: Math.atan((ground(f.x, f.z) - ground(b.x, b.z)) / 2.72),
    roll: Math.atan((ground(r.x, r.z) - ground(l.x, l.z)) / 1.95),
  }
}
export function driver(p: Pose): Driver {
  const r = roadNear(p.x, p.z)
  return {
    x: p.x,
    z: p.z,
    h: p.h,
    y: ground(p.x, p.z, r),
    ...grade(p),
    speed: 0,
    vel: p.h,
    vy: 0,
    lean: 0,
    dive: 0,
    air: 0,
    flight: 0,
    airtime: 0,
    ramp: -1,
    wheel: 0,
    steer: 0,
    yaw: 0,
    slide: 0,
    slip: 0,
    drift: false,
    braking: false,
    boosting: false,
    nitro: 1,
    crash: 0,
    shift: 0,
    rpm: 0.13,
    gear: 0,
    surface: surface(r, p.x, p.z),
    impact: 0,
    cargo: 0,
    lastRamp: -1,
    rampClock: 0,
    launchSpeed: 0,
    launchDistance: 0,
    landing: 0,
    climbRate: 0,
    shallow: false,
  }
}
export function hit(d: Driver, nx: number, nz: number, penetration: number, elastic = 0.18) {
  d.x += nx * penetration
  d.z += nz * penetration
  const vx = Math.sin(d.vel) * d.speed,
    vz = -Math.cos(d.vel) * d.speed
  const closing = -nx * vx - nz * vz
  if (closing <= 0) return
  const reflectedX = vx + (1 + elastic) * nx * closing,
    reflectedZ = vz + (1 + elastic) * nz * closing
  const fwd = reflectedX * Math.sin(d.h) - reflectedZ * Math.cos(d.h)
  const theta = Math.atan2(reflectedX, -reflectedZ) + (fwd < 0 ? Math.PI : 0)
  const deflect = angle(theta - d.h)
  if (closing > 1.2) {
    d.h += clamp(deflect * 0.32, -0.327, 0.327)
    d.vel = d.h + clamp(deflect * 0.617, -0.871, 0.871)
  }
  const energy = 1 - 0.103 * clamp(closing / 18)
  d.speed = Math.sign(fwd) * Math.hypot(reflectedX, reflectedZ) * energy
  if (d.crash < 0.14) d.impact = Math.max(d.impact, closing)
  d.crash = clamp(closing / 30, 0.073, 1)
  d.slide = 0
}
/** Apply a contact impulse in the other car's moving frame. Returning the impulse
 * lets the AI keep its lane follower and still react to a hit from behind. */
export function carContact(
  d: Driver,
  otherHeading: number,
  otherSpeed: number,
  nx: number,
  nz: number,
  depth: number
) {
  d.x += nx * depth
  d.z += nz * depth
  const vx = Math.sin(d.vel) * d.speed,
    vz = -Math.cos(d.vel) * d.speed
  const along = Math.sin(otherHeading) * nx - Math.cos(otherHeading) * nz
  const closing = otherSpeed * along - vx * nx - vz * nz
  if (closing <= 0) return 0
  const impulse = closing * 0.552
  const outX = vx + nx * impulse,
    outZ = vz + nz * impulse
  const fwd = outX * Math.sin(d.h) - outZ * Math.cos(d.h)
  const yaw = Math.atan2(outX, -outZ) + (fwd < 0 ? Math.PI : 0)
  d.vel = d.h + clamp(angle(yaw - d.h), -0.814, 0.814)
  d.speed = clamp(Math.sign(fwd) * Math.hypot(outX, outZ), -16, 90)
  if (closing > 3.5) {
    if (d.crash < 0.14) d.impact = Math.max(d.impact, closing * 0.63)
    d.crash = Math.max(d.crash, clamp(closing / 53))
  }
  return -impulse * along
}
export function resolveObstacles(d: Driver, map: CollisionWorld, model = 2) {
  const shape = hulls[model]
  for (let pass = 0; pass < 5; pass++) {
    let overlaps = 0
    map.around(d.x, d.z, o => {
      if (d.y + shape.height + d.cargo < o.from || (d.flight && d.y > o.top + 0.12)) return
      const push = contact(d, shape, o)
      if (!push) return
      overlaps++
      hit(d, push.nx, push.nz, push.depth + 0.002, o.kind.includes('rail') ? 0.041 : 0.168)
    })
    if (!overlaps) break
  }
}
const faces = ramps.map(([p]) => {
  const center = offset(p, p.h, 0, 0.886)
  return { ...center, radius: 5.16, box: boxAt(p, RAMP.halfWidth + 0.057, RAMP.halfLength - 0.886) }
})
export function rampPlane(p: Pose) {
  const base = ground(p.x, p.z),
    slope = grade(p)
  return { base, rise: Math.tan(slope.pitch), cross: Math.tan(slope.roll) }
}
export function deckHeight(p: Pose, x: number, z: number) {
  const a = toLocal(p, { x, z }),
    q = rampPlane(p)
  return (
    q.base + q.rise * a.along + q.cross * a.side + RAMP.rise * clamp(0.5 + a.along / (2 * RAMP.halfLength)) + 0.062
  )
}
// A low approach is drivable. The high back and vertical sides are solid from below.
function rampContact(d: Driver, model: number) {
  if (d.flight || d.ramp >= 0) return
  for (const [i, [p]] of ramps.entries()) {
    if (Math.abs(d.x - p.x) > 10 || Math.abs(d.z - p.z) > 10) continue
    const q = toLocal(p, d)
    if (q.along < -0.42 && Math.abs(q.side) < RAMP.halfWidth + 0.123) continue
    const push = contact(d, hulls[model], faces[i])
    if (push) hit(d, push.nx, push.nz, push.depth + 0.002, 0.061)
  }
}
function suspension(d: Driver, dt: number, openCourse: boolean, waterLevel: number) {
  const road = roadNear(d.x, d.z)
  d.surface = surface(road, d.x, d.z)
  const groundY = ground(d.x, d.z, road)
  let lift = 0,
    ramp = -1
  const prior = openCourse ? d.ramp : -1
  if (openCourse && !d.flight)
    for (let i = 0; i < ramps.length; i++) {
      const p = ramps[i][0]
      if (Math.abs(d.x - p.x) > 10 || Math.abs(d.z - p.z) > 10) continue
      const q = toLocal(p, d)
      if (q.along >= -RAMP.halfLength && q.along <= RAMP.halfLength && Math.abs(q.side) < RAMP.halfWidth + 0.123) {
        if (d.ramp !== i && q.along > 0) continue
        lift = Math.max(0, deckHeight(p, d.x, d.z) - groundY)
        ramp = i
        break
      }
    }
  d.ramp = ramp
  d.rampClock = Math.max(0, d.rampClock - dt)
  const exit = prior >= 0 && ramp < 0 && !d.flight && d.rampClock <= 0
  if (exit && (d.air > 0.415 || toLocal(ramps[prior][0], d).along > 5.32)) {
    const launch = d.speed > 7 && toLocal(ramps[prior][0], d).along > 5.32
    d.flight = 1
    d.rampClock = 1.4
    d.lastRamp = launch ? prior : -1
    d.launchSpeed = launch ? d.speed : 0
    d.launchDistance = 0
    d.vy = launch ? clamp(1.7 + d.speed * 0.255, 4, 16) : 0
  }
  // Off-road crests release the suspension when the ground falls away faster
  // than gravity. The heightfield remains the collision surface throughout flight.
  const free = (!road || road.error > road.road.width * 0.5 + 3.33) && groundY > 0.32
  if (
    openCourse &&
    free &&
    !d.flight &&
    ramp < 0 &&
    d.rampClock <= 0 &&
    Math.abs(d.speed) > 14 &&
    d.impact < 0.01 &&
    d.climbRate > 1.8 &&
    d.y + d.climbRate * dt > groundY + 0.032
  ) {
    d.flight = 1
    d.vy = clamp(d.climbRate, -3, 12.3)
    d.lastRamp = -1
    d.rampClock = 0.57
    d.launchDistance = 0
  }
  d.shallow = groundY - waterLevel < 0.168 && groundY > -0.44 && !d.flight
  d.landing = 0
  if (d.flight) {
    d.vy -= 18.45 * dt
    d.y += d.vy * dt
    d.airtime += dt
    d.launchDistance += dt * Math.abs(d.speed)
    if (d.y <= groundY + lift) {
      // Let the springs settle after a ramp before small terrain ridges can launch the car again.
      if (d.lastRamp >= 0) d.rampClock = Math.max(d.rampClock, 1.13)
      d.landing = d.launchDistance
      d.y = groundY + lift
      d.flight = 0
      d.airtime = 0
      d.vy = 0
      d.dive = -0.075
    }
  } else {
    d.climbRate = damp(d.climbRate, clamp((groundY + lift - d.y) / dt, -17, 16), 32, dt)
    d.y = groundY + lift
  }
  if (d.flight || d.landing > 0) d.climbRate = 0
  d.air = Math.max(0, d.y - groundY)
  const v = grade(d)
  if (ramp >= 0) {
    const p = ramps[ramp][0],
      slant = d.h - p.h
    const delta = Math.atan(RAMP.rise / (RAMP.halfLength * 2))
    v.pitch += delta * Math.cos(slant)
    v.roll -= delta * Math.sin(slant)
  }
  d.pitch = damp(
    d.pitch,
    d.flight ? Math.atan2(d.vy, Math.max(d.speed, 13)) * 0.503 : v.pitch,
    d.flight ? 4 : ramp >= 0 ? 54 : 23,
    dt
  )
  d.roll = damp(d.roll, d.flight ? 0 : v.roll, 23, dt)
  if (!d.flight) {
    d.pitch = clamp(d.pitch, v.pitch - 0.071, v.pitch + 0.083)
    d.roll = clamp(d.roll, v.roll - 0.097, v.roll + 0.097)
  }
}

// Fixed step arcade bicycle model with a second, lagging velocity direction for controllable slides.
export function drive(
  d: Driver,
  input: Input,
  car: CarSpec,
  map: ObjectMap,
  dt: number,
  openCourse = true,
  wet = 0,
  waterLevel = 0
) {
  const before = d.speed,
    a = Math.abs(before),
    air = !!d.flight
  const road = d.surface === 'road',
    snow = d.surface === 'snow',
    sand = d.surface === 'sand'
  const ice = d.surface === 'ice'
  const dirt = d.surface === 'dirt' || snow || sand || ice || d.surface === 'loam'
  const cold = snow || (road && regionAt(d.x, d.z) === 1)
  const off = d.shallow
    ? 0.421
    : road
      ? 1
      : sand
        ? car.trail * 0.65 + 0.316
        : dirt
          ? car.trail * 0.48 + 0.52
          : car.trail * 0.81 + 0.064
  const traction =
    car.grip *
    (1 - (road ? 0.121 : 0.049) * wet) *
    (road ? (cold ? 0.884 : 1) : ice ? 0.348 : snow ? 0.658 : sand ? 0.795 : dirt ? 0.866 : 0.671)
  const brake = (input.brake > 0 && d.speed > 0) || (input.throttle > 0 && d.speed < 0)
  d.braking = brake || input.handbrake
  d.boosting = input.boost && input.throttle > 0.1 && d.speed >= 0 && d.nitro > 0.003 && !input.handbrake
  d.impact = 0
  d.crash = damp(d.crash, 0, 4, dt)
  d.steer = damp(d.steer, input.steer, input.steer === 0 ? 13 : 8.8, dt)
  d.slide = damp(d.slide, input.handbrake && a > 7 ? 1 : 0, input.handbrake ? 7.5 : 3.68, dt)
  const speedFactor = smooth(0, 8, a)
  const steerLimit = mix(1.83, 0.608, smooth(8, 60, a))
  const target = d.steer * speedFactor * steerLimit * (1 + d.slide * 0.77) * Math.sign(d.speed) * car.steer
  d.yaw = damp(d.yaw, air ? target * 0.27 : target, air ? 3.56 : 11.2 - d.slide * 6.18, dt)
  d.h += d.yaw * dt
  d.vel += angle(d.h - d.vel) * (1 - Math.exp(-dt * (air ? 0.414 : mix(11.7 * traction, 1.94, d.slide))))
  d.slip = clamp(angle(d.h - d.vel), -0.982, 0.982)
  d.vel = d.h - d.slip
  d.drift = !air && d.speed > 8.25 && Math.abs(d.slip) > 0.205
  const top = car.speed * off + (d.boosting ? 16 : 0)
  let power = 0
  if (!air) {
    if (brake) {
      const decel =
        (d.speed > 0 ? input.brake : input.throttle) *
        (road ? (cold ? 22.72 : 25.3) : ice ? 11.822 : snow ? 16.52 : 19.56) *
        (1 - 0.092 * wet)
      d.speed = Math.sign(before) * Math.max(0, a - decel * dt)
    } else {
      if (input.throttle > 0) power += input.throttle * car.power * off * (1 - 0.584 * clamp(a / top) ** 1.58)
      if (input.brake > 0) power -= input.brake * 8.1 * (1 - clamp(a / 16) ** 2)
      if (d.boosting) power += 10.5
      if (a > 1.66) power -= Math.sin(d.pitch) * 9.81
      if (d.shift > 0) power *= 0.39
      d.speed += power * dt
    }
    const coast = !input.throttle && !input.brake ? 1.74 : 0
    const friction =
      0.5 +
      coast +
      a * 0.014 +
      a * a * 0.000415 +
      (d.shallow ? 3.26 + Math.max(0, a - 8) * 3.612 : road ? 0 : ice ? 0.21 : sand ? 1.05 : dirt ? 0.56 : 1.42) +
      (input.handbrake ? 6.4 : 0) +
      Math.abs(d.slip) * a * 0.297 +
      Math.max(0, d.speed - top) * 1.306
    d.speed = Math.sign(d.speed) * Math.max(0, Math.abs(d.speed) - friction * dt)
    d.speed = clamp(d.speed, -16, Math.max(top, before))
    d.nitro = clamp(d.nitro + dt * (d.boosting ? -0.235 : input.boost ? 0 : d.drift ? 0.228 : 0.049))
  }
  d.x += Math.sin(d.vel) * d.speed * dt
  d.z -= Math.cos(d.vel) * d.speed * dt
  d.wheel += d.speed * dt
  const model = Math.max(0, carSpecs.indexOf(car))
  if (openCourse) rampContact(d, model)
  resolveObstacles(d, map, model)
  suspension(d, dt, openCourse, waterLevel)
  const rate = clamp((d.speed - before) / dt, -24, 14)
  d.dive = damp(d.dive, air ? 0 : rate * 0.00295, 9.2, dt)
  d.lean = damp(d.lean, clamp(d.yaw * d.speed * 0.00237, -0.092, 0.092), 7.8, dt)
  const bands = [0, 13.8, 24.2, 34.7, 44.3, 54.9, 65.8, 88]
  let gear = 1
  while (gear < 7 && a > bands[gear]) gear++
  if (gear > d.gear && d.gear > 0 && d.speed > 0) d.shift = 0.105
  d.shift = Math.max(0, d.shift - dt)
  d.gear = d.speed < -0.24 ? -1 : a < 0.23 ? 0 : gear
  const ratio = clamp((a - bands[gear - 1]) / (bands[gear] - bands[gear - 1]))
  const rev = gear === 1 ? 0.128 + ratio * 0.856 : 0.536 + ratio * 0.449
  d.rpm = damp(d.rpm, clamp(rev + (input.handbrake ? 0.1 : 0), 0.128, 1), 17, dt)
}
