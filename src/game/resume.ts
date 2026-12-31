import { wildAt, wildPlaces } from '../core/backcountry'
import { signedDistance } from '../core/collision'
import { ground } from '../core/land'
import { dist, type Point } from '../core/math'
import { crater } from '../core/outer-islands'
import { landmarks } from '../core/places'
import { nearestRoad, roadNear, roads, Road, type Path, type Sample } from '../core/roads'
import { EDGE, REGIONS, regionAt } from '../core/world'
import { boards, gateways, races, ramps } from './data'
import type { SectionGoal } from './guidance'
import { journeyNames, outposts } from './journeys'
import type { Simulation } from './sim'
import { waystops } from '../core/living-sites'
import { stopByPoint } from './stops'
import { panoramas } from '../core/panorama'
import { citizens } from '../core/residents'

type Goal = { point: Point; label: string; section?: SectionGoal; cruise?: boolean }
type Direction = 1 | -1
export type Trip = Goal & { pose: Sample; region: number; path: Path; direction: Direction }

// Never read display text, world geometry or a vehicle transform from storage.
// Retain object identity for wildAt() and the race / outpost priority rules.
const targets = [
  ...citizens.map(person => ({ id: 'friend:' + person.region, point: person.stop, label: person.name })),
  ...panoramas.map(v => ({ id: 'camera:' + v.region, point: v.pose, label: v.name })),
  ...waystops.map(stop => ({ id: 'stop:' + stop.key, point: stop.pose, label: stop.name })),
  ...wildPlaces.map(f => ({ id: 'wild:' + f.kind, point: f.pose, label: f.name })),
  ...landmarks.filter(l => !wildAt(l.pose)).map(l => ({ id: 'place:' + l.name, point: l.pose, label: l.name })),
  ...races.map(r => ({ id: 'race:' + r.id, point: r.spawn, label: r.name })),
  ...outposts.map((point, i) => ({ id: 'post:' + i, point, label: journeyNames[i] })),
  ...gateways.map((point, i) => ({ id: 'island:' + i, point, label: REGIONS[i].name })),
]

function readGoal(raw: unknown): Goal | undefined {
  if (typeof raw === 'string') return targets.find(t => t.id === raw)
  if (!Array.isArray(raw)) return
  if (raw.length === 2 && raw[0] === 'cruise') {
    const stop = waystops.find(s => s.key === raw[1])
    if (stop) return { point: stop.pose, label: stop.name, cruise: true }
    return
  }
  if (raw[0] === 'pin' && raw.length === 3) {
    const [, x, z] = raw
    if ([x, z].every(n => Number.isFinite(n) && Math.abs(n) < EDGE)) return { point: { x, z }, label: '地图路标' }
    return
  }
  if (raw[0] !== 'section' || raw.length !== 4) return
  const [, id, index, s] = raw
  const road = roads.find(r => r.id === id)
  if (!road || !Number.isInteger(index) || index < 0 || index * 50 >= road.length || !Number.isFinite(s)) return
  if (s < index * 50 || s >= (index + 1) * 50 || s > road.length) return
  return {
    section: { id: road.id, index },
    point: road.at(s),
    label: '未探索' + (road.bridge ? '桥梁' : road.dirt ? '越野路' : '公路'),
  }
}

function position(path: Path, s: number, direction: Direction) {
  if (!(path instanceof Road)) return path.at(s)
  const side = (path.region === 3 ? -1 : 1) * direction * Math.min(2.65, path.width * 0.18)
  const p = path.at(s, side)
  if (direction === -1) p.h += Math.PI
  return p
}

// Keep the stopped pickup clear even if the player changed cars. Ramps have
// their own collision logic and high tide can submerge a previously dry trail.
function clear(sim: Simulation, p: Point) {
  const y = ground(p.x, p.z)
  if (!(y >= 0.82) || dist(p, crater) < 194 || ramps.some(([r]) => dist(p, r) < 9)) return false
  if (boards.some(b => dist(b, p) < 3.1)) return false
  let free = true
  sim.map.around(p.x, p.z, o => {
    if (o.from <= y + 3 && signedDistance(o, p.x, p.z) < 3.02) free = false
  })
  return free
}

function safeStop(sim: Simulation, path: Path, s: number, direction: Direction) {
  if (path instanceof Road) {
    for (const offset of [0, -8, 8, -18, 18, -32, 32]) {
      const p = position(path, s + offset * direction, direction)
      if (clear(sim, p)) return p
    }
  } else {
    // Don't skip the crossing or advance the player to a vista on reload.
    for (let at = s; at > -6; at -= 6) {
      const p = path.at(at)
      if (clear(sim, p)) return p
    }
  }
}

export function captureTrip(sim: Simulation): string | null {
  const { nav } = sim
  // Continue a drive from the parked car, even after a lengthy detour on foot.
  const car = sim.parked ?? sim.car
  if (!nav || nav.plan || sim.intro || sim.inEvent || sim.tour || sim.rewind) return null
  if (![car.x, car.z, car.h, nav.point.x, nav.point.z].every(Number.isFinite)) return null
  const { point, section } = nav
  const site = wildAt(point)
  if (!section && dist(car, point) < (site ? 11 : 17)) return null
  let goal: unknown = targets.find(t => t.point === point)?.id ?? ['pin', point.x, point.z]
  const stop = stopByPoint.get(point)
  if (stop && nav.cruise) goal = ['cruise', stop.key]
  if (section) {
    const road = roads.find(r => r.id === section.id)
    if (!road || sim.save.explored[section.id]?.includes(section.index)) return null
    const s = Math.max(section.index * 50, road.closest(point).s)
    goal = ['section', section.id, section.index, s]
  }
  const near = roadNear(car.x, car.z)
  if (site && (site.paths.includes(nav.route) || !near || near.error > near.road.width / 2)) {
    const options = site.paths.map((path, i) => ({ path, i, q: path.closest(car) }))
    const entry = options.find(o => o.path === nav.route) ?? options.sort((a, b) => a.q.error - b.q.error)[0]
    if (entry.q.error < 26) {
      const p = safeStop(sim, entry.path, Math.min(entry.q.s, entry.path.length - 16), 1)
      if (p) return JSON.stringify([1, entry.i, p.s, 1, goal])
    }
  }
  const hit = near ?? nearestRoad(car)
  const direction = Math.cos(car.h - hit.h) < 0 ? -1 : 1
  const p = safeStop(sim, hit.road, hit.s, direction)
  return p ? JSON.stringify([1, hit.road.id, p.s, direction, goal]) : null
}

export function resolveTrip(serialized: string | null): Trip | null {
  if (typeof serialized !== 'string' || serialized.length > 512) return null
  try {
    // [version, road id or the destination's A/B trail index, metres, direction, goal]
    const raw = JSON.parse(serialized)
    if (!Array.isArray(raw) || raw.length !== 5 || raw[0] !== 1) return null
    const [, source, s, direction, target] = raw
    const goal = readGoal(target)
    if (!goal || (direction !== 1 && direction !== -1)) return null
    const path =
      direction === 1 && (source === 0 || source === 1)
        ? wildAt(goal.point)?.paths[source]
        : roads.find(r => r.id === source)
    if (!path || !Number.isFinite(s) || s < 0 || s > path.length) return null
    if (!(path instanceof Road) && s > path.length - 16) return null
    const pose = position(path, s, direction)
    return { ...goal, path, direction, pose, region: regionAt(pose.x, pose.z) }
  } catch {
    return null
  }
}

export function availableTrip(sim: Simulation): Trip | null {
  const trip = resolveTrip(sim.save.trip)
  if (!trip) return null
  const { section, path, pose, direction } = trip
  if (section && sim.save.explored[section.id]?.includes(section.index)) return null
  const stop = safeStop(sim, path, pose.s, direction)
  return stop ? { ...trip, pose: stop } : null
}

export function resumeTrip(sim: Simulation, trip: Trip): void {
  if (sim.inEvent || sim.tour || sim.rewind) return
  const { point, label, section, path, direction } = trip
  if (section && sim.save.explored[section.id]?.includes(section.index)) return
  const p = safeStop(sim, path, trip.pose.s, direction)
  if (!p) return
  sim.teleport(p)
  if (path instanceof Road) {
    sim.setWaypoint(point, label, section)
    if (trip.cruise && sim.nav && sim.nav.point === point) sim.nav.cruise = true
  } else {
    // Keep the authored path, including its identity. A second save while
    // still at the road junction must not lose the player's choice of A/B.
    sim.nav = { point, label, route: path, distance: path.length - p.s }
    sim.navCooldown = 0
  }
}
