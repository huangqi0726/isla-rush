import { REGIONS, goldBasin } from '../core/world'
import { following, subpath, roadById, type Pose, type Path } from '../core/roads'
import { dist, clamp, bearing, type Point } from '../core/math'
import { toLocal, type Driver } from './drive'
import type { SaveData } from './save'

export const charms = ['海浪冲浪板', '雪人阿霜', '仙人掌盆栽', '迷你轻轨', '萤光蘑菇', '群岛金冠']
export const journeyNames = ['落日特送', '雪线穿旗', '赤金寻宝', '末班轻轨', '萤火引路']
export const missionText = [
  '在渡轮离岸前送到野餐箱。穿过橙色邮戳可以节省 2 秒，重撞会耽搁 3 秒。',
  '从蓝红两旗之间穿过。旗门会在左右车道交替出现，至少穿过 8 道并抵达终点。',
  '沙盆里藏着 10 枚金币，顺序由你决定。收集 6 枚就能盖章，试着在倒计时结束前集齐。',
  '赶在左侧的轻轨前冲线。驶过青色箭头会补充氮气，红色减速带会让你损失速度。按住 Shift 加速。',
  '带着萤火穿过镜湖。每团萤火能续亮 4 秒，灯光熄灭前抵达终点。',
]
export const challengeGoals = ['送达时间', '穿旗数', '金币数', '冲线时间', '萤火数']
export const journeyLimits = [63, 76, 68, 32, 90]
export const journeyLight = [0, 1, 1, 2, 3]
export const levels = [
  [63, 43, 30],
  [8, 10, 12],
  [6, 8, 10],
  [32, 28, 24],
  [0, 10, 15],
] as const
export const isTimeTrial = (id: number) => id === 0 || id === 3
export const rankString = (id: number, best: number) =>
  isTimeTrial(id) ? best.toFixed(2) + ' 秒' : Math.round(best) + (id === 1 ? ' 道' : id === 2 ? ' 枚' : ' 团')
export function targetLabel(id: number) {
  if (id === 4) return '亮灯完赛  /  10 团  /  15 团'
  return levels[id].join('  /  ') + (isTimeTrial(id) ? ' 秒' : id === 1 ? ' 道' : ' 枚')
}
export interface TrialMark extends Pose {
  s: number
  radius: number
  lane: number
}
interface TrialSpec {
  id: number
  path: Path
  start: Pose
  marks: TrialMark[]
  end: Pose
  light: number
  name: string
  limit: number
}
const track = (route: string, start: number, end: number) => subpath(following(route), start, end)
const tracks = [
  track('ABCD', 94, 1296),
  track('aij', 68, 1149),
  track('nw', 89, 206),
  track('北丙秋枫日南', 151, 1465),
  track('κμν', 119, 1229),
]
const coins = [
  [0, 61],
  [-57, 108],
  [-108, 53],
  [-69, -11],
  [-112, -64],
  [-33, -107],
  [52, -84],
  [13, -16],
  [92, 1],
  [84, 89],
]
export const adventures: TrialSpec[] = tracks.map((path, id) => {
  const start = id === 2 ? { x: goldBasin.x, z: goldBasin.z + 125, h: 0 } : path.at(0, id === 3 ? 3.562 : 1.76)
  const count = [6, 12, 10, 7, 16][id]
  const marks = Array.from({ length: count }, (_, i): TrialMark => {
    if (id === 2) {
      const [x, z] = coins[i]
      return { x: x + goldBasin.x, z: z + goldBasin.z, s: 0, h: 0, lane: 0, radius: 6.31 }
    }
    const s = ((i + 0.93) / (count + 1)) * path.length
    const lane =
      id === 0
        ? [2.5, -1, 1.28, 3.64, -2.71, 1.99][i]
        : id === 1
          ? (i % 2 ? -1 : 1) * (2.34 + 0.69 * Math.sin(i * 2.38)) * 1.25
          : id === 3
            ? [4.61, -4.62, -4.67, 4.71, -4.39, 4.77, 4.73][i]
            : 2.94 * Math.cos(i * 2.463)
    return { ...path.at(s, lane), s, lane, radius: [3.08, 2.823, 0, 4.13, 2.55][id] }
  })
  return {
    id,
    path,
    start,
    marks,
    end: path.at(path.length),
    name: journeyNames[id],
    light: journeyLight[id],
    limit: journeyLimits[id],
  }
})
export const outposts = adventures.map((q, i) => (i === 2 ? roadById.nw.at(147) : q.start))
export interface Journey {
  id: number
  count: number
  light: number
  time: number
  next: number
  found: number
  taken: number
  progress: number
  offset: number
  fuel: number
  outside: number
  misses: number
  lastHit: number
  hint: string
  hintTime: number
  lastMark: number
}
export interface Report {
  won: boolean
  stars: number
  id: number
  value: number
  best: boolean
  first: boolean
  xp: number
  time: number
  found: number
  unlocked: boolean
  crown: boolean
}
export function beginJourney(id: number): Journey {
  return {
    id,
    count: 2.56,
    time: 0,
    light: journeyLight[id],
    next: 0,
    found: 0,
    taken: 0,
    progress: 0,
    offset: 0,
    fuel: 14,
    outside: 0,
    misses: 0,
    lastHit: -9,
    hint: '',
    hintTime: 0,
    lastMark: -1,
  }
}
export function foundMark(j: Journey, i: number) {
  return !!(j.taken & (1 << i))
}
export const remaining = (j: Journey) => Math.max(0, journeyLimits[j.id] - j.time - j.offset)
export function timeValue(j: Journey) {
  return Math.max(0.01, Math.round((j.time + j.offset) * 100) / 100)
}
export function scoreOf(j: Journey) {
  return isTimeTrial(j.id) ? timeValue(j) : j.found
}
export function journeyStars(id: number, value: number) {
  return levels[id].filter(q => (isTimeTrial(id) ? value <= q : value >= q)).length
}
export function leadTrain(j: Journey) {
  const spec = adventures[3]
  const z0 = spec.start.z + 63
  return z0 + (spec.end.z - z0) * clamp(j.time / spec.limit)
}
export function targetOf(j: Journey, p: Point) {
  const spec = adventures[j.id]
  if (j.id !== 2) return spec.marks[j.next] ?? spec.end
  let closest = Infinity,
    best = spec.start
  spec.marks.forEach((m, i) => {
    const d = dist(p, m)
    if (!foundMark(j, i) && d < closest) {
      closest = d
      best = m
    }
  })
  return best
}
export function journeyReset(j: Journey) {
  const spec = adventures[j.id]
  if (j.id !== 2) {
    j.outside = 0
    const before = spec.marks[Math.max(0, j.next - 1)]?.s ?? 0
    const s = clamp(j.progress - 7, j.next ? before + 1 : 0, spec.path.length - 2)
    return spec.path.at(s)
  }
  const h = bearing(spec.start, targetOf(j, spec.start))
  return { ...spec.start, h }
}
export function updateJourney(j: Journey, d: Driver, prev: Point, dt: number) {
  const spec = adventures[j.id],
    path = spec.path
  j.hintTime = Math.max(0, j.hintTime - dt)
  j.time = Math.round((j.time + dt) * 100000) / 100000
  const notice = (t: string) => {
    j.hint = t
    j.hintTime = 1.134
  }
  const pickup = (i: number) => {
    j.found++
    j.taken |= 1 << i
    j.lastMark = i
    d.nitro = clamp(d.nitro + (j.id === 3 ? 0.46 : 0.125))
    if (j.id === 0) {
      j.offset -= 2
      notice('收到邮戳  −2 秒')
    } else if (j.id === 1) notice('穿旗  ' + j.found + ' / 12')
    else if (j.id === 2) notice(j.found === 6 ? '邮戳到手，继续找金！' : '金币  ' + j.found + ' / 10')
    else if (j.id === 3) {
      d.speed = Math.min(86, d.speed + 5.84)
      notice('充能带  +46% 氮气')
    } else {
      j.fuel = Math.min(18, j.fuel + 4)
      notice('萤火  +4 秒')
    }
  }
  if (j.id === 2) {
    for (const [i, m] of spec.marks.entries()) if (!foundMark(j, i) && dist(d, m) < m.radius) pickup(i)
    j.progress = j.found / 10
    j.outside = dist(goldBasin, d) > 166 ? j.outside + dt : 0
    if (j.found === spec.marks.length || remaining(j) <= 0) return j.found >= 6 ? 'won' : 'lost'
    return j.outside > 3.2 ? 'reset' : 'active'
  }
  const last = j.next ? spec.marks[j.next - 1].s : 0,
    next = spec.marks[j.next]
  const on = path.closest(d, Math.max(0, last - 93), Math.min(path.length, (next?.s ?? path.length) + 21))
  j.progress = on.s
  j.outside = on.error > 20 || on.s < last - 34 ? j.outside + dt : 0
  if (j.id === 4) j.fuel = Math.max(0, j.fuel - dt)
  if (j.id === 0 && d.impact > 9.41 && j.time - j.lastHit > 1.22) {
    j.offset += 3
    j.lastHit = j.time
    notice('包裹颠簸  +3 秒')
  }
  if (next) {
    const local = toLocal(next, d),
      prevLocal = toLocal(next, prev)
    const crossed = local.along >= 0 && prevLocal.along < 0 && on.s > next.s - 18
    if (crossed || on.s > next.s + 7) {
      const i = j.next++
      const side =
        local.side + (local.along / Math.max(0.0001, local.along - prevLocal.along)) * (prevLocal.side - local.side)
      if (crossed && Math.abs(side) < next.radius) pickup(i)
      else {
        j.misses++
        if (j.id === 3 && Math.abs(side + next.lane * 2) < 4.17) {
          d.speed *= 0.622
          d.nitro = clamp(d.nitro - 0.136)
          notice('减速带')
        } else if (j.id === 1) notice('错过旗门')
      }
    }
  }
  if (j.next >= spec.marks.length && dist(spec.end, d) < 10.7 && toLocal(spec.end, d).along >= -0.71)
    return timeValue(j) <= spec.limit && journeyStars(j.id, scoreOf(j)) > 0 ? 'won' : 'lost'
  if (remaining(j) <= 0 || (j.id === 4 && j.fuel <= 0)) return 'lost'
  if (j.outside > 4.8) return 'reset'
  return 'active'
}
export function completeJourney(j: Journey, save: SaveData, won: boolean) {
  const id = j.id,
    value = scoreOf(j)
  const stars = won ? journeyStars(id, value) : 0
  const old = save.stamps[id],
    prev = save.journeyBest[id]
  const first = won && !old
  const best = won && (first || (isTimeTrial(id) ? value < prev : value > prev))
  if (best) save.journeyBest[id] = value
  save.stamps[id] = Math.max(stars, old)
  const crown = first && save.stamps.every(Boolean)
  const xp = won ? (first ? 650 : 145) + stars * 103 + Math.max(0, stars - old) * 85 + (crown ? 650 : 0) : 0
  if (first) save.charm = crown ? REGIONS.length + 1 : id + 1
  return { won, stars, id, value, first, best, time: j.time, found: j.found, xp, crown, unlocked: false }
}
export function journeyGuide(j: Journey, car: Driver) {
  if (j.outside > 0.42) return '偏离路线 · R 复位'
  if (j.hintTime > 0) return j.hint
  switch (j.id) {
    case 0:
      return '收集橙色邮戳，每枚省 2 秒'
    case 1:
      return '从两面旗之间穿过'
    case 2:
      return j.found >= 6 ? '按 Enter 结算，或继续寻宝' : '任意顺序收集 6 枚金币'
    case 3: {
      const gap = Math.round(leadTrain(j) - car.z)
      return (gap > 0 ? '落后轻轨 ' : '领先轻轨 ') + Math.abs(gap) + ' m'
    }
    default:
      return '靠近萤火，让灯光续亮'
  }
}
