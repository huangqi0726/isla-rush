import { angle, bearing, clamp, mod, randomSeed, smooth } from '../core/math'
import { ramps } from './data'
import { REGIONS, regionAt } from '../core/world'
import { coastPath, following, Path, type Pose } from '../core/roads'
import { neutral, toLocal, type Driver, carContact } from './drive'

import { carPair, hulls } from '../core/collision'
import { extraCircuits, schedule, limitAt, cityLinks, markCityLink, laneSide } from './commute'
import { markJunctions, RightOfWay } from './junctions'
import { pedestrianLimit, type Walker } from './walking'
export const ring = coastPath
export const inner = following('IJKLPI')
export const tours = REGIONS.map((area, id) => (id ? following(area.route) : ring))
function rounded(path: Path) {
  const n = Math.ceil(path.length / 2.5),
    points = []
  for (let i = 0; i <= n; i++) {
    let x = 0,
      z = 0
    for (let k = -4; k <= 4; k++) {
      const q = path.at(mod(((i + k) * path.length) / n, path.length))
      x += q.x
      z += q.z
    }
    points.push({ x: x / 9, z: z / 9 })
  }
  const route = new Path(points)
  // A closed path shares its tangent at the seam. Otherwise a vehicle in an
  // outer lane jumps sideways when the path distance wraps through zero.
  const direction = bearing(points[n - 1], points[1])
  route.points[0].h = route.points[n].h = direction
  return route
}
const circuits: [Path, number][] = [
  [ring, 23],
  [inner, 10],
  ...tours.slice(1, 5).map((p, i): [Path, number] => [p, i === 2 ? 46 : 26]),
  [following('aijklmha'), 23],
  [following('nwxyzvn'), 18],
  [following('甲乙丙丁冬杉月日星辰松春甲'), 34],
  [following('北丙秋枫日南星柏夏乙甲岸北'), 52],
  [following('ιξκλμνι'), 21],
  [following('北丙秋枫日南港西岸北'), 58],
  [following('西松柏枫杉东冬秋夏春甲岸西'), 54],
  [following('松柏枫杉月日星辰松'), 42],
  [tours[5], 37],
  [tours[6], 36],
  [following('井林桥岚虹谷花坪井'), 12],
  [following('汀帆弧炉曜烬泷洞礁汀'), 15],
  ...extraCircuits.map(([ids, n]): [Path, number] => [following(ids), n]),
]
const expressStart = circuits.length - 5
const loops = circuits.map(([p, n]): [Path, number] => [rounded(p), n])
for (const [ids, count, entry, exit] of cityLinks) {
  const link = rounded(following(ids))
  markCityLink(link, entry, exit)
  loops.push([link, count])
}
for (const [path] of loops) {
  schedule(path)
  markJunctions(path)
}
const obstacles = loops
  .map(([path]) => path)
  .map(path => [path, ramps.map(([p]) => path.closest(p)).filter(hit => hit.error < 9)] as const)
const trafficRamps = new Map(obstacles)
export const cityBus = (id: number) => ((id >= 300 && id < 459) || (id >= 559 && id < 579)) && id % 12 === 7
const busHull = { width: 1.314, length: 4.364, height: 3.06 }
const civilHulls = Array.from({ length: 6 }, (_, i) => ({
  width: 1.165,
  length: i === 2 ? 2.432 : i === 0 ? 2.331 : 2.073,
  height: i === 0 ? 2.319 : 2.094,
}))
export const civilHull = (i: number) => (cityBus(i) ? busHull : civilHulls[i % 6])
type TrafficClock = { elapsed: number; invalid: boolean }
export interface LocalCar extends Pose {
  id: number
  lane: number
  v: number
  s: number
  turn: number
  path: Path
  avoid: number
  lastPass: number
  direction: number
  hand: number
  wide: number
  impulse?: number
  speed?: number
  braking?: boolean
  indicator?: number
  clock?: TrafficClock
  updatedAt?: number
}
export function traffic() {
  const rand = randomSeed(52)
  const pool: LocalCar[] = []
  for (const [index, [path, number]] of loops.entries()) {
    const home = regionAt(path.points[0].x, path.points[0].z) === 3 ? -1 : 1
    const wide = index === 11 ? 1 : index === 13 ? 2 : 0
    const express = index >= expressStart && index < circuits.length
    const speed = wide ? 9.431 : home < 0 && index >= 18 ? 8.36 : express ? 16.93 : 12.19
    for (let i = 0; i < number; i++) {
      const dir = i % 2 === 1 ? -1 : 1,
        s = mod((path.length / number) * (i + 0.68) + (rand() - 0.5) * 34, path.length)
      const side = laneSide(path, s, home)
      const hand = side < 0 ? -1 : 1
      const lane = dir * side * laneCentre(wide, path.at(s))
      const p = path.at(s, lane)
      pool.push({
        x: p.x,
        z: p.z,
        h: p.h + (dir < 0 ? Math.PI : 0),
        id: pool.length,
        v: speed + rand() * 4.931,
        turn: 0,
        direction: dir,
        hand,
        wide,
        s,
        lane,
        path,
        avoid: 0,
        impulse: 0,
        clock: undefined,
        updatedAt: undefined,
        lastPass: -20,
      })
    }
  }
  return pool
}
type Fleet = {
  junctions: RightOfWay
  clock: TrafficClock
  active: LocalCar[]
  size: number
  batch: number
  scan: number
  x: number
  z: number
  heads: Int32Array
  next: Int32Array
  observers: LocalCar[]
}
const fleets = new WeakMap<LocalCar[], Fleet>()
function advance(s: number, length: number) {
  if (s < 0 || s >= length) return mod(s, length)
  return s
}
// Distant cars share a simulation clock. Snapshots always get the actual
// distance along the route, even between staggered pose updates.
export function trafficProgress(car: LocalCar) {
  if (!car.clock || car.updatedAt === undefined) return car.s
  const elapsed = car.clock.elapsed - car.updatedAt
  return advance(car.s + elapsed * car.direction * car.v, car.path.length)
}
// A rewind has already restored the saved distances. Discard the previous
// clock without applying its pending motion to the restored frame.
export function invalidateTraffic(pool: LocalCar[]) {
  fleets.delete(pool)
  for (const car of pool) {
    if (car.clock) car.clock.invalid = true
    car.clock = undefined
    car.updatedAt = undefined
  }
}
function crowding(a: LocalCar, b: LocalCar) {
  if (b === a || Math.abs(a.x - b.x) > 9.318 || Math.abs(a.z - b.z) > 9.318) return false
  return !!carPair(a, civilHull(a.id), b, civilHull(b.id))
}
function retreat(a: LocalCar, distance: number) {
  a.s = advance(a.s - distance * a.direction, a.path.length)
  const q = a.path.at(a.s, a.lane)
  a.x = q.x
  a.z = q.z
  a.h = q.h + (a.direction < 0 ? Math.PI : 0)
}
export function clearTraffic(pool: LocalCar[], point: Pose, corridor?: Path) {
  const reach = ((corridor?.length ?? 0) + 352) ** 2
  const blocked = (car: LocalCar) =>
    (point.x - car.x) ** 2 + (point.z - car.z) ** 2 < 13 ** 2 || (!!corridor && corridor.closest(car).error < 8.9)
  // Teleports can change the visible island in one frame. Synchronise delayed
  // poses before checking footprint clearance and avoid reusing stale positions.
  for (const car of pool) {
    syncPose(car)
    car.avoid = 0
    car.impulse = 0
    car.speed = car.v
    car.turn = 0
    car.braking = false
    car.indicator = 0
  }
  invalidateTraffic(pool)
  for (const car of pool) {
    if ((point.x - car.x) ** 2 + (point.z - car.z) ** 2 > reach) continue
    if (!blocked(car) && !crowded(car, pool)) continue
    // Relocate traffic only when the scene is cut, never while the car is visible.
    for (let i = 0; i < 12; i++) {
      car.s = advance(car.s + 91 * car.direction, car.path.length)
      syncPose(car)
      if (!blocked(car) && !pool.some(b => b !== car && (b.x - car.x) ** 2 + (b.z - car.z) ** 2 < 12 ** 2)) break
    }
  }
}
function laneCentre(wide: number, p: { x: number; z: number }) {
  if (!wide) return 2.765
  return (
    2.765 +
    4.623 *
      (wide === 1
        ? smooth(157, 57, Math.abs(p.x - 140)) * smooth(778, 546, Math.abs(p.z - 1940))
        : smooth(97, 47, Math.abs(p.z - 2080)) * smooth(726, 464, Math.abs(p.x)))
  )
}
// Refresh distant poses in staggered batches. The 380 m admission radius
// leaves over 150 m to resolve merges before a car can be rendered at 226 m.
function syncPose(car: LocalCar) {
  car.s = trafficProgress(car)
  const q = car.path.at(car.s)
  const side = laneSide(car.path, car.s, car.hand)
  car.hand = side < 0 ? -1 : 1
  car.lane = laneCentre(car.wide, q) * side * car.direction
  car.x = q.x + Math.cos(q.h) * car.lane
  car.z = q.z + Math.sin(q.h) * car.lane
  car.h = q.h + (car.direction < 0 ? Math.PI : 0)
  car.speed = car.v
  car.turn = 0
  car.braking = false
  car.indicator = 0
  car.updatedAt = car.clock?.elapsed
}
function selectTraffic(pool: LocalCar[], d: Driver, dt: number) {
  let f = fleets.get(pool)
  if (!f || f.size !== pool.length) {
    f = {
      junctions: new RightOfWay(),
      clock: { elapsed: 0, invalid: false },
      active: [],
      size: pool.length,
      batch: 0,
      scan: 0,
      x: d.x,
      z: d.z,
      heads: new Int32Array(32 * 32),
      next: new Int32Array(pool.length),
      observers: [],
    }
    fleets.set(pool, f)
  }
  const { active, clock } = f
  if (f.scan <= 0 || clock.invalid || Math.abs(d.x - f.x) > 18 || Math.abs(d.z - f.z) > 18) {
    active.length = 0
    for (const a of pool) {
      // A filtered vehicle list can share cars with another simulation list.
      if (a.clock !== clock) {
        if (a.clock) {
          if (a.updatedAt !== undefined) syncPose(a)
          a.clock.invalid = true
        }
        a.clock = clock
        a.updatedAt = undefined
      }
      const distance2 = (a.x - d.x) ** 2 + (a.z - d.z) ** 2
      if (distance2 < 380 ** 2) {
        if (a.updatedAt !== undefined) syncPose(a)
        a.updatedAt = undefined
        active.push(a)
      } else if (a.updatedAt === undefined) {
        a.updatedAt = clock.elapsed
        a.impulse = 0
        a.avoid = 0
      }
    }
    f.scan = 0.2
    f.x = d.x
    f.z = d.z
    clock.invalid = false
  }
  f.scan -= dt
  clock.elapsed += dt
  const stride = clamp(Math.floor(0.6 / dt), 1, 64)
  for (let i = f.batch; i < pool.length; i += stride) {
    const a = pool[i]
    if (a.clock === clock && a.updatedAt !== undefined) syncPose(a)
  }
  f.batch = (f.batch + 1) % stride
  return f
}

// A 1024 m wrap is wider than the entire active window plus its neighbours.
// Linked cell lists avoid building a fresh map and one array per bin per tick.
function cellIndex(x: number, z: number) {
  return ((x & 31) << 5) | (z & 31)
}
function crowded(a: LocalCar, others: LocalCar[]) {
  for (const other of others) if (crowding(a, other)) return true
  return false
}
const aligned = Math.cos(0.8)
export function liveTraffic(
  vehicles: LocalCar[],
  d: Driver,
  time: number,
  dt: number,
  model = 2,
  signalClock = time,
  walker?: Walker
) {
  if (!vehicles.length || dt <= 0) return 0
  let close = 0
  const { active, heads, next, observers, junctions } = selectTraffic(vehicles, walker ?? d, dt)
  if (!active.length) return 0
  junctions.plan(active, dt)
  heads.fill(0)
  for (let i = active.length - 1; i >= 0; i--) {
    const a = active[i]
    const key = cellIndex(Math.floor(a.x / 32), Math.floor(a.z / 32))
    next[i] = heads[key]
    heads[key] = i + 1
  }
  const steer = 1 - Math.exp(-dt * 12)
  const decay = Math.exp(-1.91 * dt)
  for (const a of active) {
    const dx = a.x - d.x,
      dz = a.z - d.z
    const distance2 = dx * dx + dz * dz
    const local = distance2 < 36 ** 2 && d.air < 1.338 ? toLocal({ x: a.x, z: a.z, h: a.h - a.turn }, d) : null
    const roadSide = laneSide(a.path, a.s, a.hand)
    a.hand = roadSide < 0 ? -1 : 1
    const base = laneCentre(a.wide, a) * roadSide
    const momentum = a.v + (a.impulse ?? 0)
    const priorSpeed = a.speed ?? a.v
    const body = civilHull(a.id)
    let pace = a.impulse ? Math.max(0, momentum) : limitAt(a.path, a.s, a.direction, signalClock, body.length, a.v)
    if (!a.impulse) pace = Math.min(pace, junctions.speed(a, body.length))
    let emergency = Infinity
    if (walker) {
      const limit = pedestrianLimit(a, walker)
      pace = Math.min(pace, limit)
      if (!limit) emergency = 0
    }
    let yielding = false,
      rolling = false
    if (local && local.along > -29 && local.along < 29) {
      // Measure a stopped obstacle on the road centreline. Projecting it
      // from the bonnet would put it in a different lane through each bend.
      if (Math.abs(d.speed) < 4 && a.s > 37 && a.s < a.path.length - 37) {
        const closest = a.path.closest(d, a.s - 36, a.s + 36)
        if (closest.error < 10) {
          local.side = (closest.side - a.lane) * a.direction
          local.along = (closest.s - a.s) * a.direction
        }
      }
      const travel = d.speed * Math.cos(d.vel - a.h + a.turn)
      // During a U-turn the parked car's length, not just its track width,
      // projects across the commuter lane. Keep the same steering rate and
      // contact solver while planning clearance from that projected shape.
      const angleToRoad = d.h - a.h + a.turn
      const across = Math.abs(Math.sin(angleToRoad)),
        parallel = Math.abs(Math.cos(angleToRoad))
      const player = hulls[model]
      const width = body.width + player.width * parallel + player.length * across
      const clearance = width + 0.39
      const ahead = local.along > 0 && travel < pace + 0.05
      const passing =
        local.along > -13 &&
        local.along < body.length + player.length * parallel + player.width * across + 1 &&
        ((a.impulse ?? 0) > 0 || Math.abs(a.avoid) > 0.12)
      const playerLane = a.lane * a.direction + local.side
      const limit = Math.max(4.76, Math.abs(base) + 0.86)
      if ((ahead || passing) && Math.abs(local.side) < clearance + 0.44) {
        // On a direct approach leave room for both hulls. When the kerb
        // blocks the nearest side, use the other side before drawing level.
        let side = Math.abs(local.side) < 0.12 ? -a.hand : -Math.sign(local.side)
        if (playerLane * side + width + 0.12 > limit && (Math.abs(local.along) > 6 || Math.abs(local.side) < 1.25))
          side = -side
        a.avoid = clamp(playerLane + side * clearance, -limit, limit) - base
        yielding = true
        if (Math.abs(local.side) < width + 0.12) {
          if (ahead) pace = Math.min(pace, Math.max(0, travel) + (local.along - 7) * 0.578)
          rolling = momentum < 0 || (local.along < 0 && (a.impulse ?? 0) > 0)
        }
      } else if (Math.abs(d.speed) < 3 && playerLane * a.hand < -1.3) {
        // A stopped car in the oncoming lane needs a passing corridor. Leave
        // enough room for the long bus to clear the obstruction as well.
        const room = width + 2 * busHull.width + 1.28 + playerLane * a.hand
        a.avoid = a.hand * clamp(room - Math.abs(base), 0, limit - Math.abs(base))
        yielding = true
      }
    }
    if (!yielding) a.avoid *= decay
    if (a.impulse) {
      // Reach a clear lane before slowing down after a rear hit. A frontal
      // impact instead leaves a short pause while the other car pulls away.
      const change = Math.min(rolling ? 0.35 : momentum < 0 ? 20 : 8, Math.abs(a.impulse) * 3.2) * dt
      a.impulse += clamp(-a.impulse, -change, change)
      if (Math.abs(a.impulse) < 0.01) a.impulse = 0
    }
    const bx = Math.floor(a.x / 32),
      bz = Math.floor(a.z / 32)
    const sn = Math.sin(a.h),
      cs = Math.cos(a.h)
    observers.length = 0
    for (let x = bx - 1; x <= bx + 1; x++)
      for (let z = bz - 1; z <= bz + 1; z++) {
        for (let i = heads[cellIndex(x, z)] - 1; i >= 0; i = next[i] - 1) {
          const b = active[i]
          if (b === a) continue
          const u = b.x - a.x,
            v = b.z - a.z
          if (Math.abs(u) > 26 || Math.abs(v) > 26) continue
          if (Math.abs(u) < 11 && Math.abs(v) < 11) observers.push(b)
          const along = u * sn - v * cs
          if (along < 0.25 || along > 24) continue
          const side = u * cs + v * sn
          const inside = Math.abs(side) < 2.69
          if (junctions.directs(a, b) && Math.cos(a.h - b.h) < 0.92) continue
          if (inside && Math.cos(b.h - a.h) > aligned) {
            const leading = Math.max(0, b.speed ?? b.v + Math.min(0, b.impulse ?? 0))
            const gap = along - body.length - civilHull(b.id).length - 1.59
            // Match the actual pace of the queue, including a red light.
            // Use time headway in motion, body lengths at a standstill.
            pace = Math.min(
              pace,
              Math.sqrt(leading ** 2 + 8.6 * Math.max(0, gap)),
              leading + (gap - priorSpeed * 0.81) * 1.14
            )
            emergency = Math.min(emergency, Math.max(0, gap + 0.75) * 3 + leading)
          } else if (along < 18 && Math.abs(side) < 14) {
            const cross = Math.sin(b.h - a.h)
            if (Math.abs(cross) > 0.5 && (inside || (side * cross < 0 && b.id < a.id && (b.speed ?? b.v) > 1.2))) {
              const room = along - body.length - civilHull(b.id).width - 1.91
              pace = Math.min(pace, Math.sqrt(10.8 * Math.max(0, room)))
              emergency = Math.min(emergency, Math.max(0, room + 0.84) * 3)
            }
          }
        }
      }
    const priorX = a.x,
      priorZ = a.z,
      priorLane = a.lane,
      priorH = a.h,
      priorS = a.s
    // Only a transferred impulse can roll the car back. Following-distance
    // limits can bring it to rest, but must not reverse a queue.
    pace = momentum < 0 ? momentum : Math.max(0, pace)
    if (!a.impulse) {
      const response = cityBus(a.id) ? 2.08 : 2.99 + (a.id % 7) * 0.143
      pace = Math.min(emergency, Math.max(0, priorSpeed + clamp(pace - priorSpeed, -6.25 * dt, response * dt)))
    }
    a.s = advance(a.s + dt * pace * a.direction, a.path.length)
    let lane = clamp(base + a.avoid, -8.31, 8.31) * a.direction
    const ramps = trafficRamps.get(a.path)
    if (ramps)
      for (const obstacle of ramps) {
        const delta = (obstacle.s - a.s) * a.direction
        if (delta > 40 || delta < -15) continue
        const target =
          (obstacle.side * a.direction * a.hand > 0 ? Math.abs(obstacle.side) - 3.98 : 3.962) * a.direction * a.hand
        lane += clamp((40 - delta) / 21) * (target - lane)
      }
    const difference = lane - a.lane
    const sideLimit = dt * Math.min(cityBus(a.id) ? 3.18 : 3.87, 0.78 + Math.abs(pace) * 0.5)
    a.lane += clamp(difference * dt * 3.26, -sideLimit, sideLimit)
    let q = a.path.at(a.s, a.lane)
    // Sharp turns magnify centreline speed on wide outside lanes. Limit the
    // offset path's actual displacement while leaving straight roads alone.
    const budget = Math.abs(a.lane - priorLane) + dt * (Math.abs(pace) * 1.25 + 2.2)
    const step2 = (q.x - priorX) ** 2 + (q.z - priorZ) ** 2
    if (step2 > budget * budget && step2 < 25) {
      a.s = advance(priorS + (dt * pace * a.direction * budget) / Math.sqrt(step2), a.path.length)
      q = a.path.at(a.s, a.lane)
    }
    a.x = q.x
    a.z = q.z
    const yaw = q.h + (a.direction < 0 ? Math.PI : 0)
    const course = pace > 0.33 ? Math.atan2(a.x - priorX, priorZ - a.z) : yaw
    const yawLimit = cityBus(a.id) ? 0.161 : 0.346
    const slip = clamp(angle(course - yaw), -yawLimit, yawLimit)
    a.h += clamp(angle(yaw + slip - a.h) * steer, -dt * 2.36, dt * 2.36)
    a.turn = angle(a.h - yaw)
    a.indicator = Math.abs(difference) > 0.37 ? Math.sign(difference * a.direction) : junctions.indicator(a)
    if (crowded(a, observers) || (walker && local && carPair(a, body, d, hulls[model]))) {
      a.x = priorX
      a.z = priorZ
      const tangent = a.path.at(priorS).h + (a.direction < 0 ? Math.PI : 0)
      a.h = priorH + angle(tangent - priorH) * steer
      if (crowded(a, observers) || (walker && local && carPair(a, body, d, hulls[model]))) a.h = priorH
      a.turn = angle(a.h - tangent)
      a.indicator = 0
      a.lane = priorLane
      a.s = priorS
      pace = 0
      // All seven possible retreat steps must remain outside the visible ring.
      if (
        (walker ? (a.x - walker.x) ** 2 + (a.z - walker.z) ** 2 : distance2) > 330 ** 2 &&
        crowded(a, observers)
      ) {
        for (let n = 0; n < 7; n++) {
          retreat(a, 11.928)
          if (!crowded(a, active)) break
        }
      }
    }
    a.speed = pace
    a.braking = pace < 0.15 || priorSpeed - pace > dt * 1.98
    if (walker || !local || distance2 > 8.62 ** 2) continue
    if (
      Math.abs(local.side) > 2.374 &&
      Math.abs(local.side) < 4.27 &&
      Math.abs(local.along) < 1.047 &&
      Math.abs(d.speed) > 22.47 &&
      time - a.lastPass > 9
    ) {
      close++
      a.lastPass = time
    }
    const push = carPair(d, hulls[model], a, civilHull(a.id))
    if (push) {
      const delta = carContact(d, a.h, pace, push.nx, push.nz, push.depth + 0.001)
      if (Math.abs(delta) > 0.04) a.impulse = clamp(pace + delta - a.v, -a.v - 12, 18)
      const lateral = push.nx * cs + push.nz * sn
      if (Math.abs(lateral) > 0.15) a.avoid = -Math.sign(lateral) * 1.76
    }
  }
  return close
}

// Each island tour uses the normal vehicle model with a pure pursuit controller.
// Driver input cancels it immediately. It is never available in timed events.
export interface Tour {
  path: Path
  region: number
  distance: number
  start: number
  done: boolean
}
export function tourInput(tour: Tour, d: Driver) {
  const input = neutral(),
    ring = tour.path
  let pos = mod(tour.start + tour.distance, ring.length)
  const near = ring.closest(d, pos - 10, pos + 14)
  if (pos > ring.length - 19) {
    const wrap = ring.closest(d, 0, 21)
    if (wrap.error < near.error) pos = wrap.s + ring.length
    else pos = near.s
  } else pos = near.s
  const delta = mod(pos - tour.start, ring.length)
  if (delta >= tour.distance - 3 && delta < tour.distance + 25) tour.distance = delta
  const look = clamp(7 + d.speed * 0.64, 9.5, 30)
  const q = ring.at(mod(pos + look, ring.length), tour.region === 3 ? -1.571 : 1.571)
  input.steer = clamp((angle(bearing(d, q) - d.h) - 0.671 * d.slip - 0.057 * d.yaw) * 2.762, -1, 1)
  let speed = 25.5 + Math.cos(pos * 0.0138) * 3.119
  for (let n = 0; n < 58; n += 9) {
    const a = ring.at(mod(pos + n - 10, ring.length)).h,
      b = ring.at(mod(pos + n + 10, ring.length)).h
    speed = Math.min(speed, clamp(Math.sqrt(286 / Math.max(0.1, Math.abs(angle(a - b))) + n * 19), 14, 35))
  }
  if (tour.distance > ring.length - 47) {
    const rest = ring.length - tour.distance
    speed = Math.min(speed, Math.sqrt(Math.max(0, rest - 4) * 12.11))
    if (rest < 5.84 || d.speed < 0.3) tour.done = true
  }
  if (d.speed < speed) input.throttle = clamp(0.286 + (speed - d.speed) * 0.192)
  if (d.speed > speed + 1.01) input.brake = clamp((d.speed - speed) * 0.132)
  return input
}
