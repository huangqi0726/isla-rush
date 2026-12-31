import { waystops } from '../core/living-sites'
import { gridKey, type Point } from '../core/math'

export type Stop = (typeof waystops)[number]
export const stopKeys = new Set(waystops.map(stop => stop.key))
export const stopByPoint = new Map<Point, Stop>(waystops.map(stop => [stop.pose, stop]))
const nearby = new Map<number, Stop[]>()
const radius = 18
for (const stop of waystops) {
  const { x, z } = stop.pose
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) {
      const k = gridKey(x, z, 64) + i * 4096 + j
      const list = nearby.get(k)
      if (list) list.push(stop)
      else nearby.set(k, [stop])
    }
}
export function stopAt(p: Point) {
  const list = nearby.get(gridKey(p.x, p.z, 64))
  if (list)
    for (const stop of list) if ((stop.pose.x - p.x) ** 2 + (stop.pose.z - p.z) ** 2 < radius ** 2) return stop
}
export function nextStop(region: number, from: Point, seen: string[]) {
  let best: Stop | undefined,
    d = Infinity
  for (const stop of waystops) {
    if (stop.region !== region || seen.includes(stop.key)) continue
    const sq = (stop.pose.x - from.x) ** 2 + (stop.pose.z - from.z) ** 2
    if (sq < d) {
      d = sq
      best = stop
    }
  }
  return best
}
export function stopProgress(region: number, seen: string[]) {
  let count = 0,
    total = 0
  for (const stop of waystops)
    if (stop.region === region) {
      total++
      if (seen.includes(stop.key)) count++
    }
  return { count, total }
}
