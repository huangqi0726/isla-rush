import { angle, mod } from '../core/math'
import { roads, type Path } from '../core/roads'
import { stations } from '../core/city'
import type { LocalCar } from './explore'

// Right of way at unsignalled junctions. Use only station, lane and priority
// from the start of the tick, so the result survives rewinds and frame cuts.
const junctions = new Map<string, { x: number; z: number; roads: number }>()
for (const r of roads)
  for (const end of [0, 1]) {
    const name = r.id[end]
    const j = junctions.get(name)
    if (j) j.roads++
    else junctions.set(name, { ...r.at(end * r.length), roads: 1 })
  }
const sites = [...junctions.values()].filter(
  p => p.roads >= 3 && !stations.some(q => Math.abs(q.x - p.x) < 5 && Math.abs(q.z - p.z) < 5)
)
type Approach = { id: number; station: number; change: number }
const crossings = new WeakMap<Path, Approach[]>()
export function markJunctions(path: Path) {
  const choices: Approach[] = []
  for (const [id, j] of sites.entries()) {
    const q = path.closest(j)
    if (q.error > 8.7) continue
    const change = angle(path.at(mod(q.s + 14, path.length)).h - path.at(mod(q.s - 14, path.length)).h)
    choices.push({ id, station: q.s, change })
  }
  crossings.set(path, choices)
}
type Request = {
  station: number
  distance: number
  change: number
  car: LocalCar
  arrival: number
  tick: number
  order: number
}
function ahead(s: number, car: LocalCar) {
  let d = (s - car.s) * car.direction
  if (d > car.path.length / 2) d -= car.path.length
  if (d < -car.path.length / 2) d += car.path.length
  return d
}
export class RightOfWay {
  private priority = new Map<number, Request>()
  private requests = new Map<LocalCar, Request>()
  private readonly scratch = new WeakMap<LocalCar, Request>()
  private tick = 0
  private clock = 0
  plan(cars: LocalCar[], dt: number) {
    this.clock += dt
    this.tick++
    this.priority.clear()
    this.requests.clear()
    for (const car of cars) {
      const list = crossings.get(car.path)
      if (!list) continue
      for (const j of list) {
        const distance = ahead(j.station, car)
        if (distance < -8.5 || distance > 62) continue
        let request = this.scratch.get(car)
        if (!request) {
          request = { car, distance, station: j.id, change: j.change, arrival: 0, tick: -1, order: 0 }
          this.scratch.set(car, request)
        }
        // Take a ticket on approach. Without a stable queue a long vehicle
        // that waits further back always loses to the next compact car.
        if (request.tick !== this.tick - 1 || request.station !== j.id)
          request.arrival = this.clock + distance / Math.max(5, car.v)
        request.tick = this.tick
        request.order = distance < 18 ? distance - 100 : request.arrival
        request.distance = distance
        request.station = j.id
        request.change = j.change
        this.requests.set(car, request)
        const first = this.priority.get(j.id)
        if (
          !first ||
          distance < first.distance - 4 ||
          (Math.abs(distance - first.distance) <= 4 &&
            (first.order > request.order || (first.order === request.order && first.car.id > car.id)))
        )
          this.priority.set(j.id, request)
        break
      }
    }
  }
  speed(car: LocalCar, length: number) {
    const req = this.requests.get(car)
    if (!req || req.distance < 17.1 + length) return Infinity
    const winner = this.priority.get(req.station)!
    if (winner === req) return Infinity
    const straight = Math.abs(req.change) < 0.27 && Math.abs(winner.change) < 0.27
    if (straight && Math.abs(Math.cos(car.h - winner.car.h)) > 0.91) return Infinity
    const space = req.distance - 18.22 - length
    return space < 0.14 ? 0 : Math.min(Math.sqrt(space * 8.9), space * 1.91)
  }
  directs(a: LocalCar, b: LocalCar) {
    const request = this.requests.get(a)
    return request !== undefined && request.station === this.requests.get(b)?.station
  }
  indicator(car: LocalCar) {
    const req = this.requests.get(car)
    return req && req.distance < 35 && req.distance > -3 && Math.abs(req.change) > 0.45
      ? Math.sign(req.change) * car.direction
      : 0
  }
}
