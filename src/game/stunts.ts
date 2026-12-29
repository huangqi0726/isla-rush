import { clamp, dist, bearing, type Point } from '../core/math'
import { roadById, subpath, nearestRoad } from '../core/roads'
import { traps, ramps } from './data'
import { toLocal, type Driver } from './drive'
import type { SaveData } from './save'

export const zones = [
  { name: '发夹山路', id: 'IJ', from: 114, to: 305, targets: [180, 510, 950] },
  { name: '珊瑚弯', id: 'HA', from: 143, to: 307, targets: [165, 422, 790] },
  { name: '沙丘回旋', id: 'LF', from: 77, to: 326, targets: [225, 605, 1190] },
  { name: '雪松回旋', id: 'kl', from: 151, to: 437, targets: [210, 630, 1310] },
  { name: '金沙滑道', id: 'rs', from: 92, to: 427, targets: [230, 710, 1540] },
  { name: '外滩甩尾', id: '港西', from: 140, to: 424, targets: [220, 600, 1090] },
  { name: '红杉回头弯', id: 'εμ', from: 52, to: 368, targets: [200, 656, 1510] },
].map(z => ({ ...z, path: subpath(roadById[z.id], z.from, z.to) }))
export const stunts = [
  ...traps.map((t, i) => ({ ...t, kind: '测速', group: 'traps' as const, i, unit: 'km/h', color: '#74d6ff' })),
  ...ramps.map(([pose, name], i) => ({
    name,
    pose,
    kind: '飞跃',
    group: 'ramps' as const,
    i,
    unit: 'm',
    color: '#ff9b59',
    targets: [14, 29, 45],
  })),
  ...zones.map((z, i) => ({
    name: z.name,
    pose: z.path.at(0),
    kind: '漂移',
    group: 'drifts' as const,
    i,
    unit: '分',
    color: '#d08eff',
    targets: z.targets,
  })),
]
export type Stunt = (typeof stunts)[number]
export function approach(t: Stunt) {
  const target = nearestRoad(t.pose)
  if (t.group === 'ramps') {
    const [lead, lane] = [
      [44, -3.4],
      [51, 1.1],
      [44, -1.8],
      [44, -3],
      [48, 1],
      [51, -1],
      [70, -4.8],
      [46, 1],
    ][t.i]
    const start = target.road.at(target.s - lead, lane)
    return { ...start, h: bearing(start, t.pose) }
  }
  return target.road.at(Math.max(0, target.s - (t.group === 'traps' ? 121 : 35)), 1.394)
}
export function rating(t: Stunt, save: SaveData) {
  const best = save[t.group][t.i]
  return t.targets.filter(n => best >= n).length
}
export const totalStuntStars = (s: SaveData) => stunts.reduce((n, t) => n + rating(t, s), 0)
export interface DriftRun {
  zone: number
  direction: 1 | -1
  high: number
  points: number
  clock: number
}
export function enterDrift(d: Driver, prev: Point): DriftRun | null {
  if (d.speed < 4 || d.air > 1) return null
  for (let i = 0; i < zones.length; i++) {
    const p = zones[i].path
    for (const direction of [1, -1] as const) {
      const q = p.at(direction === 1 ? 0 : p.length)
      if (dist(q, d) > 12.7) continue
      const now = toLocal(q, d)
      if (Math.abs(now.side) < 9.9 && now.along * direction >= 0 && toLocal(q, prev).along * direction < 0)
        return { zone: i, direction, points: 0, high: 0, clock: 0 }
    }
  }
  return null
}
export function slideScore(state: DriftRun, d: Driver, dt: number) {
  const path = zones[state.zone].path
  const q = path.closest(d)
  state.clock += dt
  const s = state.direction === 1 ? q.s : path.length - q.s
  const progress = clamp(s - state.high, 0, Math.abs(d.speed) * dt * 1.5)
  if (q.error > 16.03 || s < state.high - 25 || state.clock > 44) return 'abort'
  if (q.error < 10.4 && d.drift) state.points += progress * clamp(Math.abs(d.slip), 0.17, 0.88) * 42
  state.high = Math.max(state.high, s)
  if (state.high >= path.length - 0.32 && q.error < 10.08) return 'done'
  return 'active'
}
