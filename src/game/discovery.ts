import { dist, type Point } from '../core/math'
import { roadNear, roads, navigate, type Road } from '../core/roads'
import { regionAt } from '../core/world'
import type { Driver } from './drive'

export type Explored = Record<string, number[]>
const cell = 50
const count = (road: Road) => Math.ceil(road.length / cell)
const network = roads.map(road =>
  Array.from({ length: count(road) }, (_, index) => {
    const len = Math.min(cell, road.length - cell * index)
    const mid = road.at(cell * index + len / 2)
    const region = road.bridge ? regionAt(mid.x, mid.z) : road.region
    return { road, index, len, mid, region }
  })
)

export function parseExplored(raw: unknown): Explored {
  const clean: Explored = {}
  if (!raw || typeof raw !== 'object') return clean
  for (const road of roads) {
    const values = (raw as Record<string, unknown>)[road.id]
    if (!Array.isArray(values)) continue
    const n = count(road)
    const valid = values.filter((q): q is number => Number.isInteger(q) && q >= 0 && q < n)
    if (valid.length) clean[road.id] = [...new Set(valid)].sort((a, b) => a - b)
  }
  return clean
}
export function explore(explored: Explored, d: Driver) {
  if (Math.abs(d.speed) < 1.6 || d.air > 1.45) return
  const hit = roadNear(d.x, d.z)
  if (!hit || hit.error > hit.road.width * 0.5 + 0.58) return
  const { road, s } = hit
  const bucket = explored[road.id] ?? (explored[road.id] = [])
  const last = count(road) - 1,
    index = Math.min(last, Math.floor(s / cell))
  if (!bucket.includes(index)) bucket.push(index)
  // Short remainders at junctions would otherwise be hard to register when turning.
  if (index === last - 1 && last * cell - s < 9 && road.length - last * cell < 16 && !bucket.includes(last))
    bucket.push(last)
}
export function surveyed(explored: Explored, area?: number) {
  let total = 0,
    driven = 0
  for (const road of network)
    for (const section of road) {
      if (area !== undefined && area !== section.region) continue
      total += section.len
      if (explored[section.road.id]?.includes(section.index)) driven += section.len
    }
  return { total, driven, percent: driven >= total - 0.001 ? 100 : Math.floor((driven / total) * 100) }
}

// Aim well into a continuous unvisited stretch. Shortlist by distance, then
// check the actual network so a nearby road across a ravine isn't preferred.
export function discoverNext(explored: Explored, from: Point, region: number) {
  const candidates: { point: Point; length: number; cost: number; road: Road; index: number }[] = []
  for (const sections of network) {
    const road = sections[0].road
    const seen = explored[road.id]
    const fresh = (i: number) => sections[i]?.region === region && !seen?.includes(i)
    for (let i = 0; i < sections.length; i++) {
      if (!fresh(i)) continue
      const start = i
      while (fresh(i + 1)) i++
      const len = (i - start) * cell + sections[i].len,
        mid = road.at(start * cell + len * 0.5)
      candidates.push({
        point: mid,
        index: Math.min(i, Math.floor(mid.s / cell)),
        length: len,
        cost: Math.max(100, dist(from, mid)) - Math.min(len, 475) * 0.46,
        road,
      })
    }
  }
  const shortlist = candidates.sort((a, b) => a.cost - b.cost).slice(0, 8)
  for (const item of shortlist) {
    const distance = navigate(from, item.point).length
    item.cost += distance * 0.84 + (distance < 45 ? 375 : 0)
  }
  return shortlist.sort((a, b) => a.cost - b.cost)[0]
}
