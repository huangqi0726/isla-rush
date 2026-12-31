import type { ObjectMap, Prop } from './objects'
import { gridKey, randomSeed, offset, dist, TAU, type Point } from './math'
import { roads, roadNear, spawn, type Pose } from './roads'
import { REGIONS, regionAt } from './world'
import { coastDistance, district, terrainY } from './land'
import { preserve } from './backcountry'
import { signedDistance } from './collision'
import { landmarks } from './places'
import { crater, springs, volcano, saltRadius, tidalBasin } from './outer-islands'
import { races, boards, ramps, traps, gateways } from '../game/data'
import { adventures } from '../game/journeys'
import { waystops } from './living-sites'
export { livingThemes } from './living-sites'

export type LivingSite = Pose & {
  region: number
  name: string
  y: number
  road: string | null
  variant: number
}

// All items are portable. Radii in metres at unit scale, before prop scaling.
// A stall is a collection of separate objects, not one solid footprint.
const size = {
  livingSurf: 1.34,
  livingSail: 1.62,
  livingSled: 1.53,
  livingCanvas: 1.67,
  livingKoi: 0.58,
  livingCanoe: 1.72,
  livingHive: 0.93,
  livingLab: 1.24,
  livingPennant: 0.48,
  livingCooler: 0.65,
  livingSki: 0.88,
  livingWater: 0.81,
  livingLantern: 0.83,
  livingCamp: 1.62,
  livingFruit: 1.23,
  livingPanel: 1.44,
  livingParasol: 1.44,
  livingScope: 0.97,
  livingTea: 1.34,
  livingWindsock: 0.42,
}
type Kind = keyof typeof size
export const livingRadii: Record<string, number> = size
export const livingKinds = Object.keys(size)
const localKits: Kind[][] = [
  ['livingSurf', 'livingParasol', 'livingCooler', 'livingWindsock', 'livingFruit'],
  ['livingSled', 'livingSki', 'livingCamp', 'livingWindsock', 'livingScope'],
  ['livingCanvas', 'livingWater', 'livingTea', 'livingWindsock', 'livingPanel'],
  ['livingKoi', 'livingLantern', 'livingTea', 'livingFruit', 'livingParasol'],
  ['livingCanoe', 'livingCamp', 'livingCooler', 'livingScope', 'livingWindsock'],
  ['livingHive', 'livingFruit', 'livingParasol', 'livingWindsock', 'livingTea'],
  ['livingLab', 'livingPanel', 'livingScope', 'livingWater', 'livingCamp'],
]
const sandYachts: Kind[] = ['livingSail', 'livingParasol', 'livingCooler', 'livingWindsock', 'livingWater']
function equipment(p: Point, region: number) {
  // One island has two distinct sailing traditions: beach clubs along the
  // west coast and land yachts on hard sand in the canyon and uplands.
  if (region === 0 && [1, 2, 4].includes(district(p.x, p.z))) return sandYachts
  return localKits[region]
}

// Keep a 10 m lane between the two rows, flaring towards the entrance. Alternate
// left and right layouts to leave a clear line of sight to the main display.
function furnishSite(map: ObjectMap, p: LivingSite, index: number) {
  const rng = randomSeed(index * 9137 + 167)
  const [main, support, small, backup, accent] = equipment(p, p.region)
  const reverse = p.variant % 2 === 1 ? -1 : 1
  function add(kind: Kind, x: number, z: number, s: number, turn = 0) {
    const q = offset(p, p.h, x * reverse, z)
    map.props.push({ ...q, h: p.h + turn * reverse, s, kind, y: terrainY(q.x, q.z) })
  }
  const variation = p.variant % 3
  // The tallest pieces signal the entrance in peripheral vision.
  add('livingPennant', -6.67, -6.75, 0.96 + rng() * 0.14, 0.19)
  add('livingPennant', 6.67, -6.75, 0.96 + rng() * 0.14, -0.21)
  add(main, -7.46 - rng() * 1.59, 0.09, 1.16, -0.86)
  add(variation === 1 ? main : support, 7.59 + rng() * 1.13, 0.12, 1.12, 1.28)
  add(variation === 2 ? accent : main, 6.94 + rng() * 1.31, 4.14, 0.96, 0.57)
  add(variation === 2 ? main : support, -6.9 - rng() * 1.21, 4.24, 0.99, -0.64)
  add(small, 6.91, -3.48, 0.75, 0.75 + rng() * 0.4)
  add(variation === 0 ? small : backup, -7.04, -3.65, 0.85, -1.26)
  add(variation === 1 ? accent : backup, -6.53, 7.68, 0.91, -0.32)
  add(variation === 2 ? small : accent, 6.59, 7.61, 0.9, 0.38)
}

// Trees, low foliage and repeaters such as road delineators deliberately do
// not count as activities. This also defines the coverage survey reference.
export function establishedPlaces(map: ObjectMap): Point[] {
  const settled =
    /^(villa|casa|shop|lodge|adobe|pitstop|cabin|lookout|home|tower|shoten|izakaya|milkVan|foodTruck|daleSheep|daleBarn|daleMill|daleCottage|emberLodge)/
  return [
    ...map.props.filter(p => settled.test(p.kind)),
    ...map.spots,
    ...map.camps,
    ...boards,
    ...ramps.map(r => r[0]),
    ...traps.map(t => t.pose),
    ...gateways,
    ...races.map(r => r.spawn),
    ...landmarks.map(l => l.pose),
    spawn,
    ...adventures.flatMap(a => a.marks),
  ]
}

// Fill gaps between the hand-authored scenes, giving priority to areas where
// no previous settlement or other activity is visible.
function populateWaysides(map: ObjectMap, sites: LivingSite[]) {
  const random = randomSeed(52154)
  const occupied = new Map<number, Point[]>()
  const cell = 112
  const mark = (p: Point) => {
    const key = gridKey(p.x, p.z, cell)
    const items = occupied.get(key)
    if (items) items.push(p)
    else occupied.set(key, [p])
  }
  establishedPlaces(map).forEach(mark)
  sites.forEach(mark)
  function crowded(p: Point, r: number) {
    const key = gridKey(p.x, p.z, cell)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const row = occupied.get(key + i * 4096 + j)
        if (row) for (const q of row) if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < r * r) return true
      }
    return false
  }
  function suitable(p: Point, r: number) {
    const { x, z } = p
    if (terrainY(x, z) < 1.27 || coastDistance(x, z) < r + 2 || preserve(p, r)) return false
    const route = roadNear(x, z)
    if (route && route.error < route.road.width * 0.5 + r + 2.2) return false
    if (
      x > 750 &&
      z > 1100 &&
      (dist(p, crater) < 211 ||
        dist(p, springs) < 88 ||
        tidalBasin(x, z) > 0.56 ||
        saltRadius(x - volcano.x, z - volcano.z) < 268)
    )
      return false
    let free = true
    map.around(
      x,
      z,
      o => {
        if (signedDistance(o, x, z) < r + 0.45) free = false
      },
      r + 0.45
    )
    if (!free) return false
    const a = terrainY(x + r, z) - terrainY(x - r, z)
    const b = terrainY(x, z + r) - terrainY(x, z - r)
    return a * a + b * b < (0.43 * r) ** 2
  }
  const arrangements = [
    [0, 2, 3],
    [1, 3, 0],
    [1, 2, 2],
    [3, 0, 4],
    [4, 1, 2],
    [0, 0, 1],
    [2, 4, 0],
  ]
  function visit(p: Pose, interior: boolean) {
    const region = regionAt(p.x, p.z)
    if (crowded(p, interior ? 111 : 88) || !suitable(p, 3.05)) return false
    const kit = equipment(p, region)
    const plan = arrangements[Math.floor(random() * arrangements.length)]
    const items: Prop[] = []
    const flip = random() > 0.5 ? 1 : -1
    for (let j = 0; j < 3; j++) {
      const k = kit[plan[j]]
      const a = offset(
        p,
        p.h,
        (j === 0 ? 0 : j === 1 ? 1 : -1) * (3.77 + random() * 1.2) * flip,
        j === 0 ? 0 : random() * 2.91 - 1.1
      )
      const s = 0.8 + random() * 0.26
      if (!suitable(a, size[k] * s)) continue
      items.push({
        ...a,
        kind: k,
        s,
        h: p.h + (j === 0 ? 0.23 : j === 1 ? 0.72 : -0.81) * flip + random() * 0.33,
        y: terrainY(a.x, a.z),
      })
    }
    if (items.length < 2) return false
    mark(p)
    map.props.push(...items)
    return true
  }
  for (const road of roads) {
    if (road.bridge) continue
    for (let d = 43 + random() * 33; d < road.length - 36; d += 46 + random() * 46) {
      const sign = random() > 0.5 ? -1 : 1
      for (const side of [sign, -sign]) {
        const q = road.at(d, side * (road.width * 0.5 + 10.5 + random() * 16))
        if (visit({ ...q, h: q.h + side * Math.PI * 0.5 }, false)) break
      }
    }
  }
  for (const [i, r] of REGIONS.entries()) {
    const range = r.span * 0.49
    for (let x = -range; x < range; x += 125)
      for (let z = -range; z < range; z += 125) {
        const p = { x: r.x + x + (random() - 0.5) * 109, z: r.z + z + (random() - 0.5) * 109, h: random() * TAU }
        if (regionAt(p.x, p.z) !== i || roadNear(p.x, p.z)) continue
        visit(p, true)
      }
  }
}

export function populateLiving(map: ObjectMap): LivingSite[] {
  const sites = waystops.map(({ name, pose, region, variant, road }) => ({
    ...pose,
    name,
    region,
    variant,
    road,
    y: terrainY(pose.x, pose.z),
  }))
  sites.forEach((p, i) => furnishSite(map, p, i))
  populateWaysides(map, sites)
  return sites
}
