import { angle, dist, mod, type Point } from '../core/math'
import { roads, type Path } from '../core/roads'
import { stations } from '../core/city'
import { cityLinks, laneSide } from './commute'
import type { LocalCar } from './explore'

// Right of way at unsignalled junctions. Use only station, lane and priority
// from the start of the tick, so the result survives rewinds and frame cuts.
const gates = new Set(cityLinks.flatMap(([, , into, out]) => [into, out]))
const junctions = new Map<string, { x: number; z: number; roads: number; gateway: boolean }>()
for (const r of roads)
  for (const end of [0, 1]) {
    const name = r.id[end]
    const j = junctions.get(name)
    if (j) j.roads++
    else junctions.set(name, { ...r.at(end * r.length), roads: 1, gateway: gates.has(name) })
  }
const sites = [...junctions.values()].filter(
  p => p.roads >= 3 && !stations.some(q => Math.abs(q.x - p.x) < 5 && Math.abs(q.z - p.z) < 5)
)
// A port can have five approaches. Survey the two actual lane trajectories
// once, rather than assuming every movement conflicts at the node centre.
type Passage = { points: Point[]; conflicts: Map<Passage, number>; line: number }
const channels = sites.map((): Passage[] => [])
function passage(id: number, path: Path, s: number, direction: number) {
  const points: Point[] = []
  for (let d = -32; d <= 32; d += 2) {
    const at = mod(s + d * direction, path.length)
    points.push(path.at(at, direction * 2.765 * laneSide(path, at, -1)))
  }
  const out: Passage = { points, conflicts: new Map(), line: 11 }
  for (const other of channels[id]) {
    // Longitudinal following already handles a common incoming lane.
    if (dist(points[0], other.points[0]) < 4.4) continue
    let start = Infinity,
      end = -Infinity,
      first = Infinity,
      last = -Infinity
    for (let i = 0; i < points.length; i++)
      for (let j = 0; j < other.points.length; j++) {
        const a = points[i],
          b = other.points[j]
        if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 4.25 ** 2) continue
        start = Math.min(start, i * 2 - 32)
        end = Math.max(end, i * 2 - 32)
        first = Math.min(first, j * 2 - 32)
        last = Math.max(last, j * 2 - 32)
      }
    if (!Number.isFinite(start)) continue
    out.line = Math.max(out.line, -start + 2.7)
    other.line = Math.max(other.line, -first + 2.7)
    const merging = dist(points.at(-1)!, other.points.at(-1)!) < 4.4
    out.conflicts.set(other, merging ? 6 : last + 5)
    other.conflicts.set(out, merging ? 6 : end + 5)
  }
  channels[id].push(out)
  return out
}
type Approach = { id: number; station: number; change: number; passages?: Passage[] }
const crossings = new WeakMap<Path, Approach[]>()
export function markJunctions(path: Path) {
  if (crossings.has(path)) return
  const choices: Approach[] = []
  for (const [id, j] of sites.entries()) {
    const q = path.closest(j)
    if (q.error > 8.7) continue
    const change = angle(path.at(mod(q.s + 14, path.length)).h - path.at(mod(q.s - 14, path.length)).h)
    const passages = j.gateway ? [passage(id, path, q.s, 1), passage(id, path, q.s, -1)] : undefined
    choices.push({ id, station: q.s, change, passages })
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
  passage?: Passage
  allowed: boolean
}
function ahead(s: number, car: LocalCar) {
  let d = (s - car.s) * car.direction
  if (d > car.path.length / 2) d -= car.path.length
  if (d < -car.path.length / 2) d += car.path.length
  return d
}
// Compare physical positions, not path station: two loops which share
// an incoming lane can place the junction a few metres apart on a bend.
function queued(entry: Request, list: Request[]) {
  if (entry.distance <= 9) return false
  const a = entry.car,
    sn = Math.sin(a.h),
    cs = Math.cos(a.h)
  for (const other of list) {
    if (other === entry || other.distance < 4) continue
    const b = other.car,
      dx = b.x - a.x,
      dz = b.z - a.z
    if (dx * sn - dz * cs > 2 && Math.abs(dx * cs + dz * sn) < 1.63 && Math.cos(a.h - b.h) > 0.96) return true
  }
  return false
}
function occupied(entry: Request, granted: Request[]) {
  if (entry.distance <= 0) return false
  const conflicts = entry.passage!.conflicts
  for (const other of granted) {
    const clear = conflicts.get(other.passage!)
    if (clear === undefined || other.distance < -clear) continue
    // A moving car on a short crossing can clear it in the time the
    // next car needs to pull away. Acute diagonals require a full exit.
    const speed = other.car.speed ?? 0
    if (clear < 14 && other.distance < 3 && speed > 4.2 && other.distance + clear < speed * 1.12) continue
    return true
  }
  return false
}
function gateOrder(a: Request, b: Request) {
  return a.order - b.order || (a.order < 2 ? a.distance - b.distance : a.arrival - b.arrival) || a.car.id - b.car.id
}
function approaching(space: number) {
  return space < 0.14 ? 0 : Math.min(Math.sqrt(space * 8.9), space * 1.91)
}
export class RightOfWay {
  private priority = new Map<number, Request>()
  private requests = new Map<LocalCar, Request>()
  private readonly scratch = new WeakMap<LocalCar, Request>()
  private queues = new Map<number, Request[]>()
  private granted: Request[] = []
  private tick = 0
  private clock = 0
  plan(cars: LocalCar[], dt: number) {
    this.clock += dt
    this.tick++
    this.priority.clear()
    this.requests.clear()
    for (const list of this.queues.values()) list.length = 0
    for (const car of cars) {
      const list = crossings.get(car.path)
      if (!list) continue
      for (const j of list) {
        const distance = ahead(j.station, car)
        if (distance < (j.passages ? -36 : -8.5) || distance > 62) continue
        let request = this.scratch.get(car)
        if (!request) {
          request = {
            car,
            distance,
            station: j.id,
            change: j.change,
            arrival: 0,
            tick: -1,
            order: 0,
            allowed: false,
          }
          this.scratch.set(car, request)
        }
        // Take a ticket on approach. Without a stable queue a long vehicle
        // that waits further back always loses to the next compact car.
        if (request.tick !== this.tick - 1 || request.station !== j.id) {
          request.allowed = false
          request.arrival = this.clock + distance / Math.max(5, car.v)
        }
        request.tick = this.tick
        request.order = distance < 18 ? distance - 100 : request.arrival
        request.distance = distance
        request.station = j.id
        request.change = j.change
        this.requests.set(car, request)
        if (j.passages) {
          request.passage = j.passages[car.direction === 1 ? 0 : 1]
          // Clear committed traffic first, honour a recent grant, then
          // serve waiting lanes in arrival order.
          const reserved = request.allowed && distance < request.passage.line + 9
          request.order = distance < request.passage.line ? 0 : reserved ? 1 : 2
          const queue = this.queues.get(j.id)
          if (!queue) this.queues.set(j.id, [request])
          else queue.push(request)
          break
        }
        request.passage = undefined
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
    for (const list of this.queues.values()) {
      if (!list.length) continue
      this.granted.length = 0
      list.sort(gateOrder)
      for (const entry of list) {
        entry.allowed = !queued(entry, list) && !occupied(entry, this.granted)
        // A car waiting behind a parked player well upstream must not
        // reserve the whole crossing while it searches for a way past.
        const reach = entry.passage!.line + Math.max(4.7, (entry.car.speed ?? entry.car.v) * 2.32)
        if (entry.allowed && entry.distance < reach) this.granted.push(entry)
      }
    }
  }
  speed(car: LocalCar, length: number) {
    const req = this.requests.get(car)
    if (!req) return Infinity
    if (req.passage) return req.allowed ? Infinity : approaching(req.distance - req.passage.line - length)
    if (req.distance < 17.1 + length) return Infinity
    const winner = this.priority.get(req.station)!
    if (winner === req) return Infinity
    const straight = Math.abs(req.change) < 0.27 && Math.abs(winner.change) < 0.27
    if (straight && Math.abs(Math.cos(car.h - winner.car.h)) > 0.91) return Infinity
    return approaching(req.distance - 18.22 - length)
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
