import { preserve } from './backcountry'
import { alley, sidewalkWidth } from './city'
import { signedDistance } from './collision'
import { coastDistance, ground } from './land'
import { livingRadii } from './living'
import { dist, gridKey, offset, randomSeed, TAU, type Point } from './math'
import type { ObjectMap, Prop } from './objects'
import { panoramas } from './panorama'
import { citizens } from './residents'
import { nearestRoad, roadById, roadNear, roads, spawn, type Road } from './roads'
import { regionAt, REGIONS } from './world'
import { boards, ramps, traps } from '../game/data'

// Portable clusters share the existing skid and rewind machinery. Flowers,
// petals and small ground textures have no physical response.
export const waysideRadii: Record<string, number> = {
  wayHarbour: 1.17,
  wayAlpine: 1.14,
  wayCaravan: 1.08,
  wayRecords: 1.06,
  wayNursery: 1.1,
  wayHoney: 1.13,
  wayMinerals: 1.08,
  wayCamera: 1.09,
  wayRepairs: 1.15,
  wayPicnic: 1.11,
}
const themes = ['wayHarbour', 'wayAlpine', 'wayCaravan', 'wayRecords', 'wayNursery', 'wayHoney', 'wayMinerals']
const fringes = ['wayDaisies', 'wayHeather', 'waySucculent', 'wayPetals', 'wayFern', 'wayDaisies', 'waySucculent']
const opposing = [-1, 1]
const decoration = 0.665
const smallProps = new Set([
  'marker',
  'cone',
  'flagTeal',
  'flagCoral',
  'left',
  'right',
  'snowPole',
  'bush',
  'flower',
  'fern',
  'lupine',
  'daleFlowers',
  'snowShrub',
  'rock',
  'snowRock',
])

// Keep the foreground between each recommended camera and the landmark
// clear. Other viewing angles can frame the props against the scenery.
function inView(p: Point, region: number, radius: number) {
  const { pose, center, camera } = panoramas[region]
  const dx = p.x - pose.x,
    dz = p.z - pose.z
  if (dx * dx + dz * dz > 42 * 42) return false
  const length = dist(pose, center),
    x = (center.x - pose.x) / length,
    z = (center.z - pose.z) / length
  return dx * x + dz * z > -camera.back - 3 && Math.abs(dx * z - dz * x) < 3.41 + radius
}

export function populateWaysides(map: ObjectMap) {
  const random = randomSeed(20312)
  const cells = new Map<number, (Point & { r: number })[]>()
  const placed: Point[] = []
  const mark = (p: Point, r: number) => {
    const id = gridKey(p.x, p.z, 24)
    const items = cells.get(id)
    const entry = { x: p.x, z: p.z, r }
    if (items) items.push(entry)
    else cells.set(id, [entry])
  }
  const occupied = ({ x, z }: Point, r: number) => {
    const key = gridKey(x, z, 24)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const row = cells.get(key + i * 4096 + j)
        if (row) for (const q of row) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r) ** 2) return true
      }
    return false
  }
  for (const p of map.props) {
    if (waysideRadii[p.kind]) return
    if (livingRadii[p.kind]) mark(p, livingRadii[p.kind] * p.s + 1.08)
    if (smallProps.has(p.kind)) mark(p, Math.min(1.1, p.s * 0.654))
    if (p.kind === 'grass' && p.s > 1.04 && dist(p, spawn) < 510) mark(p, 0.39 * p.s)
  }
  for (const p of map.living) mark(p, 17)
  for (const p of map.camps) mark(p, 3.3)
  for (const p of boards) mark(p, 2.4)
  for (const [p] of ramps) mark(p, 6.2)
  for (const p of traps) mark(p.pose, 4.1)
  for (const { pose, stop } of citizens) {
    mark(stop, 3.97)
    mark(pose, 1.7)
    mark(offset(pose, pose.h, -0.936, -0.236), 1.28)
    mark(offset(pose, pose.h, 1.87, -1.39), 1.25)
  }

  function site(road: Road, s: number, side: number, setback: number, r: number, soft = false) {
    if (s < 8 || s > road.length - 8) return
    const p = road.at(s, side * (road.width * 0.5 + setback))
    if (dist(p, spawn) < 47 || occupied(p, r) || regionAt(p.x, p.z) !== road.region || inView(p, road.region, r))
      return
    if (coastDistance(p.x, p.z) < r + 1.46 || preserve(p, r)) return
    const near = roadNear(p.x, p.z)
    if (!near || near.road !== road || near.error < road.width * 0.5 + r + 0.47) return
    const other = roadNear(p.x, p.z, road)
    if (other && other.error < other.road.width * 0.5 + r + 1.42) return
    let clear = true
    map.around(
      p.x,
      p.z,
      o => {
        if (signedDistance(o, p.x, p.z) < r + 0.384) clear = false
      },
      r + 0.384
    )
    if (!clear) return
    const y = ground(p.x, p.z, near)
    if (y < 0.74) return
    const step = r * 0.78
    for (const f of opposing) {
      const dy = Math.max(Math.abs(ground(p.x + step * f, p.z) - y), Math.abs(ground(p.x, p.z + step * f) - y))
      if (dy > (soft ? 0.067 : 0.172)) return
    }
    return { x: p.x, z: p.z, h: p.h + side * Math.PI * 0.5, y }
  }
  function add(prop: Prop, size: number) {
    map.props.push(prop)
    mark(prop, size)
  }
  function install(road: Road, at: number, side: number, kind: string, reach: number, quiet = false) {
    const scale = road.region === 3 ? 0.784 : 0.933 + random() * 0.107
    const r = waysideRadii[kind] * scale
    const sidewalk = road.region === 3
    const depth = sidewalk ? [Math.min(3.34, sidewalkWidth(road) * 0.536), 1.73, 3.7] : [3.64, 2.46, 5.81, 7.46]
    for (const sign of [side, -side])
      for (let i = 0; i <= reach; i++) {
        const s = at + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 2.51
        for (const setback of depth) {
          const p = site(road, s, sign, setback, r)
          if (!p || placed.some(q => dist(q, p) < (quiet ? (sidewalk ? 84 : 142) : 19))) continue
          add({ ...p, h: p.h + (random() - 0.5) * 0.33, kind, s: scale }, r)
          placed.push(p)
          // Low accents are snapped to their own patch of ground, not the
          // parent prop's height, so moving the prop never lifts the flowers.
          for (const dir of opposing) {
            for (const shift of [0, 0.82, -0.64]) {
              const fringe = site(road, s + dir * (r + 1.04), sign, setback + shift, decoration, true)
              if (!fringe) continue
              add(
                { ...fringe, h: random() * TAU, kind: fringes[road.region], s: 0.85 + random() * 0.14 },
                decoration
              )
              break
            }
          }
          return true
        }
      }
    return false
  }
  // A resident's existing workbench stays on the stage. The second cluster
  // dresses the approach to their parking bay, safely outside the retreat.
  for (const c of citizens.slice(1)) {
    const near = nearestRoad(c.pose)
    install(near.road, near.s, Math.sign(near.side) || 1, themes[c.region], 9)
  }
  for (const p of panoramas) install(roadById[p.road], p.s, 1, 'wayCamera', 14)
  for (const [i, area] of REGIONS.entries()) {
    if (i) install(roadById[area.entry], area.s + 21, -1, themes[i], 12)
  }
  // Leave the whole starting cove intact. Lifebuoys face the water's edge;
  // the repair kit stays on the dry side of the starting straight.
  for (const [s, side, kind] of [
    [84, 1, 'wayRepairs'],
    [161, -1, 'wayHarbour'],
    [205, -1, 'wayPicnic'],
    [261, -1, 'wayNursery'],
    [315, -1, 'wayHarbour'],
    [381, -1, 'wayRecords'],
    [443, -1, 'wayRepairs'],
  ] as const)
    install(roadById.AB, s, side, kind, 8)
  install(roadById.BC, 32, 1, 'wayPicnic', 8)

  // Prefer quiet bends, dirt connections and small streets, with at most
  // one addition on a given road. Central streets already have markets.
  const busy = [...map.living, ...map.spots, ...map.sites, ...placed]
  for (const [region, area] of REGIONS.entries()) {
    const candidates: { road: Road; s: number; score: number }[] = []
    for (const road of roads) {
      if (road.region !== region || road.bridge || road.id === 'AB' || road.id === area.entry) continue
      for (let s = 34 + random() * 29; s < road.length - 21; s += 89) {
        const p = road.at(s)
        let score = 161
        for (const q of busy) score = Math.min(score, Math.abs(p.x - q.x) + Math.abs(p.z - q.z))
        if (score < (region === 3 ? 18 : 39)) continue
        candidates.push({ road, s, score: score + random() * 28 + (road.dirt || alley(road) ? 64 : 0) })
      }
    }
    const installed = new Set<Road>()
    for (const { road, s } of candidates.sort((a, b) => b.score - a.score)) {
      if (installed.has(road)) continue
      const kind = [themes[region], 'wayPicnic', themes[region], 'wayRepairs'][installed.size % 4]
      if (install(road, s, random() > 0.5 ? 1 : -1, kind, 4, true)) installed.add(road)
      if (installed.size >= (region >= 5 ? 15 : 11)) break
    }
  }
}
