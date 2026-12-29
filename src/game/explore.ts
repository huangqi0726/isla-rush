import { angle, bearing, clamp, dist, gridKey, mod, randomSeed, smooth } from '../core/math'
import { ramps } from './data'
import { REGIONS, regionAt } from '../core/world'
import { coastPath, following, Path, type Pose } from '../core/roads'
import { neutral, toLocal, type Driver, carContact } from './drive'

import { carPair, hulls } from '../core/collision'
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
  return new Path(points)
}
const circuits: [Path, number][] = [
  [ring, 23],
  [inner, 10],
  ...tours.slice(1, 5).map((p, i): [Path, number] => [p, i === 2 ? 46 : 26]),
  [following('aijklmha'), 23],
  [following('nwxryzvun'), 18],
  [following('甲乙丙丁冬杉月日星辰松春甲'), 34],
  [following('北丙秋枫日南星柏夏乙岸北'), 52],
  [following('αικλμνιθα'), 21],
  [following('北丙秋枫日南港西岸北'), 58],
  [following('西松柏枫杉东冬秋夏春西'), 54],
  [following('松柏枫杉东湾月日星辰松'), 42],
  [tours[5], 37],
  [tours[6], 36],
  [following('风丘林桥涧井坪风'), 12],
  [following('帆弧炉曜烬泷洞炽帆'), 15],
]
const loops = circuits.map(([p, n]): [Path, number] => [rounded(p), n])
const obstacles = loops
  .map(([path]) => path)
  .map(path => [path, ramps.map(([p]) => path.closest(p)).filter(hit => hit.error < 9)] as const)
const trafficRamps = new Map(obstacles)
export const cityBus = (id: number) => id >= 300 && id < 459 && id % 12 === 7
export const civilHull = (i: number) =>
  cityBus(i)
    ? { width: 1.314, length: 4.364, height: 3.06 }
    : {
        width: 1.165,
        length: i % 6 === 2 ? 2.432 : i % 6 === 0 ? 2.331 : 2.073,
        height: i % 6 === 0 ? 2.319 : 2.094,
      }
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
}
export function traffic() {
  const rand = randomSeed(52)
  const pool: LocalCar[] = []
  for (const [index, [path, number]] of loops.entries()) {
    for (let i = 0; i < number; i++) {
      const dir = i % 2 === 1 ? -1 : 1,
        s = mod((path.length / number) * (i + 0.68) + (rand() - 0.5) * 34, path.length)
      const hand = regionAt(path.points[0].x, path.points[0].z) === 3 ? -1 : 1
      const wide = index === 11 ? 1 : index === 13 ? 2 : 0
      const lane = dir * hand * laneCentre(wide, path.at(s))
      const p = path.at(s, lane)
      pool.push({
        x: p.x,
        z: p.z,
        h: p.h + (dir < 0 ? Math.PI : 0),
        id: pool.length,
        v: (wide ? 9.431 : 12.19) + rand() * 4.931,
        turn: 0,
        direction: dir,
        hand,
        wide,
        s,
        lane,
        path,
        avoid: 0,
        lastPass: -20,
      })
    }
  }
  return pool
}
function crowding(a: LocalCar, b: LocalCar) {
  if (b === a || Math.abs(a.x - b.x) > 9.318 || Math.abs(a.z - b.z) > 9.318) return false
  return !!carPair(a, civilHull(a.id), b, civilHull(b.id))
}
function retreat(a: LocalCar, distance: number) {
  a.s = mod(a.s - distance * a.direction, a.path.length)
  const q = a.path.at(a.s, a.lane)
  a.x = q.x
  a.z = q.z
  a.h = q.h + (a.direction < 0 ? Math.PI : 0)
}
export function clearTraffic(pool: LocalCar[], point: Pose, corridor?: Path) {
  const blocked = (car: LocalCar) => dist(point, car) < 13 || (!!corridor && corridor.closest(car).error < 8.9)
  // Teleports can change the visible island in one frame. Synchronise delayed
  // poses before checking footprint clearance and avoid reusing stale positions.
  for (const car of pool) {
    car.lane = laneCentre(car.wide, car.path.at(car.s)) * car.direction * car.hand
    car.avoid = 0
    retreat(car, 0)
  }
  for (const car of pool) {
    if (dist(point, car) > (corridor?.length ?? 0) + 352) continue
    if (!blocked(car) && !pool.some(b => crowding(car, b))) continue
    // Relocate traffic only when the scene is cut, never while the car is visible.
    for (let i = 0; i < 12; i++) {
      car.s = mod(car.s + 91 * car.direction, car.path.length)
      const q = car.path.at(car.s, car.lane)
      car.x = q.x
      car.z = q.z
      car.h = q.h + (car.direction < 0 ? Math.PI : 0)
      if (!blocked(car) && !pool.some(b => b !== car && dist(car, b) < 12)) break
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
const localBins = new Map<number, LocalCar[]>()
const empty: LocalCar[][] = []
export function liveTraffic(vehicles: LocalCar[], d: Driver, time: number, dt: number, model = 2) {
  let close = 0
  const observers: LocalCar[] = []
  for (const slot of localBins.values()) {
    slot.length = 0
    empty.push(slot)
  }
  localBins.clear()
  for (const car of vehicles) {
    if (Math.abs(car.x - d.x) > 381 || Math.abs(car.z - d.z) > 381) continue
    const key = gridKey(car.x, car.z, 32)
    if (!localBins.has(key)) localBins.set(key, empty.pop() ?? [])
    localBins.get(key)!.push(car)
  }
  for (const a of vehicles) {
    const dx = a.x - d.x,
      dz = a.z - d.z
    if (dx * dx + dz * dz > 345 * 345) {
      // Far away cars still progress around their island, without running local avoidance.
      a.s = mod(a.s + dt * a.v * a.direction, a.path.length)
      // Resolve positions intermittently outside the visible ring.
      if ((Math.round(time / dt) + a.id) % 25 === 0) {
        const p = a.path.at(a.s, a.lane)
        a.x = p.x
        a.z = p.z
        a.h = p.h + (a.direction < 0 ? Math.PI : 0)
      }
      continue
    }
    const distance = Math.sqrt(dx * dx + dz * dz)
    const local = distance < 36 ? toLocal(a, d) : null
    let pace = a.v
    if (local && local.along > 0 && Math.abs(local.side) < 2.95) {
      const travel = d.speed * Math.cos(d.vel - a.h)
      if (travel < pace && local.along < 26) {
        const side = Math.sign(-local.side || 1)
        a.avoid = side * (Math.abs(travel) < 3 ? 2.56 : 1.516)
        pace = Math.min(a.v, Math.max(0, travel) + (local.along - 7) * 0.578)
      }
    } else a.avoid *= Math.exp(-1.91 * dt)
    // Keep civilian cars in separate lanes and yield to a slower vehicle ahead.
    const key = gridKey(a.x, a.z, 32)
    observers.length = 0
    for (let gx = -1; gx <= 1; gx++)
      for (let gz = -1; gz <= 1; gz++) {
        const slot = localBins.get(key + 4096 * gx + gz)
        if (!slot) continue
        for (const b of slot) {
          if (b === a || Math.abs(b.x - a.x) > 26 || Math.abs(b.z - a.z) > 26) continue
          if (Math.abs(b.x - a.x) < 11 && Math.abs(b.z - a.z) < 11) observers.push(b)
          const front = toLocal(a, b)
          if (front.along < 0.25 || front.along > 24) continue
          const cross = angle(b.h - a.h)
          const inside = Math.abs(front.side) < 2.69
          const gap = cityBus(a.id) || cityBus(b.id) ? 9.56 : 5.56
          if (Math.abs(cross) < 0.8 && inside)
            pace = Math.min(pace, b.v + (front.along - 10) * 2.715, (front.along - gap) * 2.74)
          else if (Math.abs(Math.sin(cross)) > 0.5 && front.along < 18 && Math.abs(front.side) < 14) {
            const approaching = front.side * Math.sin(cross) < 0
            if (inside || (approaching && b.id < a.id)) pace = Math.min(pace, (front.along - 6.7) * 2.8)
          }
        }
      }
    const priorX = a.x,
      priorZ = a.z,
      priorLane = a.lane,
      priorH = a.h,
      priorS = a.s
    a.s = mod(a.s + dt * Math.max(0, pace) * a.direction, a.path.length)
    let lane = clamp(laneCentre(a.wide, a) * a.hand + a.avoid, -8.31, 8.31) * a.direction
    for (const obstacle of trafficRamps.get(a.path) ?? []) {
      const delta = (obstacle.s - a.s) * a.direction
      if (delta > 40 || delta < -15) continue
      const target =
        (obstacle.side * a.direction * a.hand > 0 ? Math.abs(obstacle.side) - 3.98 : 3.962) * a.direction * a.hand
      lane += clamp((40 - delta) / 21) * (target - lane)
    }
    a.lane += (lane - a.lane) * dt * 3.72
    const q = a.path.at(a.s, a.lane)
    a.x = q.x
    a.z = q.z
    const yaw = q.h + (a.direction < 0 ? Math.PI : 0)
    a.h += angle(yaw - a.h) * (1 - Math.exp(-dt * 18))
    // A final footprint check catches crossing movements and merging lanes.
    // Re-space overlapping cars outside the visible ring before they enter it.
    if (observers.some(b => crowding(a, b))) {
      a.x = priorX
      a.z = priorZ
      a.h = priorH
      a.lane = priorLane
      a.s = priorS
      pace = 0
      if (distance > 234 && observers.some(b => crowding(a, b))) {
        for (let n = 0; n < 7; n++) {
          retreat(a, 11.928)
          if (!vehicles.some(b => crowding(a, b))) break
        }
      }
    }
    if (!local || distance > 8.62 || d.air > 1.338) continue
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
      nudge(a, local.side)
      carContact(d, a.h, Math.max(0, pace), push.nx, push.nz, push.depth + 0.001)
    }
  }
  return close
}
function nudge(car: LocalCar, side: number) {
  car.avoid = side > 0 ? -1.76 : 1.76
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
