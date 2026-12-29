import { clamp, dist, bearing, smooth, type Point } from '../core/math'
import { roadById, subpath, nearestRoad, following, Path, type Pose } from '../core/roads'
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
  { name: '雾谷蛇行', id: '林井', from: 153, to: 523, targets: [245, 745, 1630] },
  { name: '火山回廊', id: '烬渣', from: 112, to: 515, targets: [244, 756, 1690] },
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
export interface StuntPlan {
  stunt: Stunt
  direction: 1 | -1
  spawn: Pose
  approachPath: Path
  entry: Pose
  finish: Pose
}

export function planStunt(stunt: Stunt, direction: 1 | -1 = 1): StuntPlan {
  const target = nearestRoad(stunt.pose)
  if (stunt.group === 'ramps') {
    // Always aim at the low end. The physics of the jump determine the landing point.
    const [lead, lane] = [
      [44, -3.4],
      [51, 1.1],
      [44, -1.8],
      [44, -3],
      [48, 1],
      [51, -1],
      [70, -4.8],
      [46, 1],
    ][stunt.i]
    const start = target.road.at(target.s - lead, lane)
    const spawn = { ...start, h: bearing(start, stunt.pose) }
    const approachPath = new Path([spawn, stunt.pose])
    return { stunt, direction: 1, spawn, approachPath, entry: stunt.pose, finish: stunt.pose }
  }
  const zone = stunt.group === 'drifts' ? zones[stunt.i] : undefined
  const road = zone ? roadById[zone.id] : target.road
  const reverse = direction === -1
  const gate = zone ? (reverse ? zone.to : zone.from) : target.s
  // The reverse approach on Central Avenue continues across the junction onto the next block.
  const avenue = road.id === '秋枫'
  const route = avenue && reverse ? following('秋枫日') : road
  const lead = Math.min(zone ? 35 : avenue ? 125 : 121, reverse ? route.length - gate : gate)
  const start = gate - direction * lead
  // Leave room beside the launch decks on Central Avenue and the reverse Desert Straight.
  const side = avenue
    ? reverse
      ? -6.4
      : -1.1
    : road.id === 'wx' && reverse
      ? 0
      : road.region === 3
        ? -1.394
        : 1.394
  const lane = direction * side
  const oriented = (p: Pose) => (reverse ? { ...p, h: p.h + Math.PI } : p)
  const spawn = oriented(route.at(start, lane))
  const points: Point[] = [spawn]
  const steps = Math.ceil(lead / 2.5)
  for (let i = 1; i < steps; i++) {
    const distance = (lead * i) / steps
    points.push(route.at(start + direction * distance, lane * smooth(0, 32, lead - distance)))
  }
  const segment = zone ? zone.path.points.slice() : [stunt.pose]
  if (reverse) segment.reverse()
  const entry = oriented(segment[0])
  const finish = oriented(segment[segment.length - 1])
  const approachPath = new Path([...points, ...segment])
  return { stunt, direction, spawn, approachPath, entry, finish }
}

export function approach(t: Stunt) {
  return planStunt(t).spawn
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
