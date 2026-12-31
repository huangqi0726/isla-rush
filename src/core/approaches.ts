import { routeAcrossTerrain, wildPlaces, type WildPlace } from './backcountry'
import { signedDistance } from './collision'
import { ground, terrainY } from './land'
import { dist, gridKey, mix, TAU, type Point } from './math'
import type { ObjectMap } from './objects'
import { crater } from './outer-islands'
import { Path, roadNear, roads, subpath } from './roads'
import { EDGE, regionAt } from './world'

/** Match a map click to the real trailhead data, even when the click is a new object. */
export function snapField(p: Point): WildPlace | undefined {
  if (dist(p, crater) < 194) return wildPlaces.find(f => f.kind === 'crater')
  return wildPlaces.find(site => {
    const radius = site.kind === 'tide' ? 65 : 24
    return (p.x - site.pose.x) ** 2 + (p.z - site.pose.z) ** 2 <= radius * radius
  })
}

const step = 4
const maxSlope = 0.69
const maxRange = 512
const maxSteps = 950
const maxSamples = 9000

const between = (a: Point, b: Point, t: number) => ({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) })
type Node = Point & { y: number; cost: number; priority: number; previous?: Node }

/** A local search lives only for the duration of a click or reroute. Neither the
 * road graph nor the world heightfield needs another full-resolution grid. */
class Approach {
  private remaining = maxSamples
  constructor(private readonly map: ObjectMap) {}

  private height(p: Point, clearance = 3.05) {
    if (--this.remaining < 0 || Math.max(Math.abs(p.x), Math.abs(p.z)) > EDGE - 11) return NaN
    const near = roadNear(p.x, p.z)
    const y = ground(p.x, p.z, near)
    // Exclude deep water, but keep the exposed and submerged tidal causeways.
    if (y < -0.18) return NaN
    // A line traced along the side of a cliff can have almost no longitudinal
    // grade. Test the terrain across a wheelbase as well, away from bridge decks.
    if (!near || near.error > near.road.width * 0.5 + 2) {
      const dx = terrainY(p.x + 1.36, p.z) - terrainY(p.x - 1.36, p.z)
      const dz = terrainY(p.x, p.z + 1.36) - terrainY(p.x, p.z - 1.36)
      if (dx * dx + dz * dz > (maxSlope * 2.72) ** 2) return NaN
    }
    let free = true
    this.map.around(p.x, p.z, o => {
      if (!free || o.from > y + 3.72) return
      // A row of roadside furniture does not seal off a city block. Keep
      // routing around rough ground and woods when drawing a cross-country line.
      if (o.looseId !== undefined) {
        const { motion } = this.map.loose.items[o.looseId]
        if (o.kind === 'cityTree' || (motion !== 'roll' && motion !== 'bend')) return
      }
      // A turning pickup fits inside a 2.95 m disc, including both bumpers.
      if (signedDistance(o, p.x, p.z) < clearance) free = false
    })
    return free ? y : NaN
  }

  clear(a: Point, b: Point) {
    const length = dist(a, b)
    if (length > maxRange) return false
    const n = Math.max(1, Math.ceil(length / 1.8))
    let last = this.height(a)
    if (!Number.isFinite(last)) return false
    for (let i = 1; i <= n; i++) {
      const y = this.height(between(a, b, i / n))
      if (!Number.isFinite(y) || Math.abs(y - last) > (maxSlope * length) / n + 0.005) return false
      last = y
    }
    return true
  }

  // Only the destination may move. A player already beside a wall retains
  // their actual starting pose.
  private parkingPoint(p: Point, move: boolean) {
    if (Number.isFinite(this.height(p))) return p
    // A car can be parallel to a fence with less than a full turning disc
    // available. In that case allow the clearance to grow as it pulls away.
    const initial = move ? 0 : this.height(p, 1.18)
    if (!Number.isFinite(initial)) return
    for (const r of move ? [2, 4, 6, 8, 11, 15, 20, 26, 34, 46, 60] : [2, 4]) {
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16
        const q = { x: p.x + r * Math.sin(a), z: p.z + r * Math.cos(a) }
        const y = this.height(q)
        if (!Number.isFinite(y)) continue
        if (move) return q
        const mid = this.height(between(p, q, 0.5), 1.78)
        if (Number.isFinite(mid) && Math.max(Math.abs(mid - initial), Math.abs(mid - y)) <= r * 0.5 * maxSlope)
          return q
      }
    }
  }

  private trail(p: Point) {
    let best: Point[] | undefined,
      nearest = 84
    for (const place of wildPlaces) {
      if (place.region !== regionAt(p.x, p.z)) continue
      for (const path of place.paths) {
        if (dist(place.pose, p) > path.length + nearest) continue
        const q = path.closest(p)
        if (q.error >= nearest || !this.clear(p, q)) continue
        nearest = q.error
        best = [p, ...subpath(path, 0, q.s).points.reverse()]
      }
    }
    return best
  }

  // Work outwards from the field. Any reachable road centre is an acceptable
  // goal. The closest deck may be above a gorge and sealed off by guardrails.
  private search(start: Point, goal: Point) {
    const y = this.height(start)
    if (!Number.isFinite(y)) return
    const initial: Node = { ...start, y, cost: 0, priority: 0 }
    const open = [initial],
      seen = new Map<number, Node | null>()
    seen.set(gridKey(start.x, start.z, step), initial)
    for (let k = 0; k < maxSteps && open.length && this.remaining > 0; k++) {
      let at = 0
      for (let i = 1; i < open.length; i++) if (open[i].priority < open[at].priority) at = i
      const q = open[at]
      open[at] = open[open.length - 1]
      open.pop()
      if (seen.get(gridKey(q.x, q.z, step)) !== q) continue
      const road = roadNear(q.x, q.z)
      if (road && road.error <= 9 && this.clear(q, road)) {
        const path: Point[] = [road]
        for (let p: Node | undefined = q; p; p = p.previous) path.push(p)
        return this.simplify(path.reverse())
      }
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++) {
          if (!u && !v) continue
          const x = q.x + step * u,
            z = q.z + step * v,
            key = gridKey(x, z, step)
          const prior = seen.get(key)
          const length = u && v ? step * Math.SQRT2 : step
          if (prior === null || (prior && prior.cost <= q.cost + length)) continue
          const h = prior?.y ?? this.height({ x, z })
          if (!Number.isFinite(h)) {
            seen.set(key, null)
            continue
          }
          const rise = Math.abs(h - q.y)
          if (rise > maxSlope * length) continue
          const middle = this.height({ x: (x + q.x) / 2, z: (z + q.z) / 2 })
          if (
            !Number.isFinite(middle) ||
            Math.max(Math.abs(h - middle), Math.abs(q.y - middle)) > maxSlope * length * 0.5
          )
            continue
          const turn =
            q.previous &&
            (Math.abs(x + q.previous.x - 2 * q.x) > 0.01 || Math.abs(z + q.previous.z - 2 * q.z) > 0.01)
              ? 1.3
              : 0
          const cost = q.cost + length + rise * 0.6 + turn
          if (cost > maxRange || (prior && cost >= prior.cost)) continue
          const node = { x, z, y: h, cost, previous: q, priority: cost + dist({ x, z }, goal) * 1.35 }
          seen.set(key, node)
          open.push(node)
        }
    }
  }

  private simplify(path: Point[]) {
    const points = [path[0]]
    for (let i = 0; i < path.length - 1;) {
      let end = i + 1
      while (end + 1 < path.length && end - i < 12 && this.clear(path[i], path[end + 1])) end++
      points.push(path[end])
      i = end
    }
    return points
  }

  connect(request: Point, foot: Point, move: boolean): Point[] | undefined {
    if (this.clear(request, foot)) return
    const start = this.parkingPoint(request, move)
    if (!start) return move ? [foot] : undefined
    const prefix = !move && start !== request ? [request] : []
    const trail = this.trail(start)
    if (trail) return [...prefix, ...trail]
    const region = regionAt(start.x, start.z)
    const exits = roads
      .filter(r => r.region === region && !r.bridge)
      .map(road => ({ road, hit: road.closest(start) }))
      .filter(a => a.hit.error < maxRange)
      .sort((a, b) => a.hit.error - b.hit.error)
    // Check nearby gaps in the shoulder before resorting to grid search.
    for (const { road, hit } of exits.slice(0, 2)) {
      for (const delta of [0, 17, -17, 41, -41, 76, -76]) {
        const p = road.at(hit.s + delta)
        if (this.clear(start, p)) return [...prefix, start, p]
      }
    }
    const path = this.search(start, exits[0]?.hit ?? foot)
    // If the requested patch cannot be reached, stop at the roadside rather
    // than drawing a route through a solid wall or across open sea.
    return path ? [...prefix, ...path] : move ? [foot] : undefined
  }
}

/** Preserve normal road navigation and the authored trail routes. Validate
 * only the straight connectors that arbitrary off-road coordinates introduce. */
export function routeToPoint(from: Point, to: Point, map: ObjectMap): Path {
  const site = snapField(to)
  const target = site?.pose ?? to
  if (site && dist(from, target) < 72 && new Approach(map).clear(from, target)) return new Path([from, target])
  const raw = routeAcrossTerrain(from, target)
  const pts = raw.points
  const first = pts[0],
    second = pts[1],
    last = pts[pts.length - 1],
    penultimate = pts[pts.length - 2]
  const head =
    dist(first, from) < 0.01 && dist(first, second) > 3.1
      ? new Approach(map).connect(from, second, false)
      : undefined
  const tail =
    !site && dist(penultimate, last) > 12 ? new Approach(map).connect(target, penultimate, true) : undefined
  if (!head && !tail) return raw
  const road = routeAcrossTerrain(head?.at(-1) ?? from, tail?.at(-1) ?? target)
  const path = [...(head ?? []), ...road.points, ...(tail?.reverse() ?? [])].filter(
    (p, i, a) => !i || dist(p, a[i - 1]) > 0.035
  )
  return path.length > 1 ? new Path(path) : new Path([from, path[0]])
}
