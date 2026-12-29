import { REGIONS, goldBasin } from '../core/world'
import { following, subpath, roadById, type Pose, type Path } from '../core/roads'
import { dist, clamp, bearing, type Point } from '../core/math'
import { toLocal, type Driver } from './drive'
import type { SaveData } from './save'

export const charms = [
  '海浪冲浪板',
  '雪人阿霜',
  '仙人掌盆栽',
  '迷你轻轨',
  '萤光蘑菇',
  '群岛金冠',
  '四叶风车',
  '熔岩小火山',
]
// Keep the original five stamp IDs and the five-island crown in old save files.
export const crownCharm = 6
export function stampCharm(id: number) {
  return id < 5 ? id + 1 : id + 2
}
export const journeyNames = ['落日特送', '雪线穿旗', '赤金寻宝', '末班轻轨', '萤火引路', '顺风花道', '熔岩冲刺']
export const missionText = [
  '在渡轮离岸前送到野餐箱。穿过橙色邮戳可以节省 2 秒，重撞会耽搁 3 秒。',
  '从蓝红两旗之间穿过。旗门会在左右车道交替出现，至少穿过 8 道并抵达终点。',
  '沙盆里藏着 10 枚金币，顺序由你决定。收集 6 枚就能盖章，试着在倒计时结束前集齐。',
  '赶在左侧的轻轨前冲线。驶过青色箭头会补充氮气，红色减速带会让你损失速度。按住 Shift 加速。',
  '带着萤火穿过镜湖。每团萤火能续亮 4 秒，灯光熄灭前抵达终点。',
  '在 74 秒内抵达花田，途中至少连续穿过 4 道风环。连穿越多，顺风加速越强。漏环会中断连穿，保留最长纪录。',
  '在 68 秒内冲出火山。高速和氮气会升温，热量到 100 就会熄火。刹车可降温，通过蓝色冷却站可降 30 点。',
]
export const challengeGoals = ['送达时间', '穿旗数', '金币数', '冲线时间', '萤火数', '风环纪录', '冲线时间']
export const journeyLimits = [63, 76, 68, 32, 90, 74, 68]
export const journeyLight = [0, 1, 1, 2, 3, 4, 2]
export const windRadius = 2.56
export const coolantRadius = 2.76
export const levels = [
  [63, 43, 30],
  [8, 10, 12],
  [6, 8, 10],
  [32, 28, 24],
  [0, 10, 15],
  [4, 7, 10],
  [68, 46, 32],
] as const
export const isTimeTrial = (id: number) => id === 0 || id === 3 || id === 6
const units = [' 秒', ' 道', ' 枚', ' 秒', ' 团', ' 连', ' 秒']
export const rankString = (id: number, best: number) =>
  (isTimeTrial(id) ? best.toFixed(2) : Math.round(best)) + units[id]
export function targetLabel(id: number) {
  if (id === 4) return '亮灯完赛  /  10 团  /  15 团'
  return levels[id].join('  /  ') + units[id]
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
const routes: [string, number, number][] = [
  ['ABCD', 94, 1296],
  ['aij', 68, 1149],
  ['nw', 89, 206],
  ['北丙秋枫日南', 151, 1465],
  ['κμν', 119, 1229],
  ['麦风丘', 120, 1290],
  ['炽弧炉', 120, 1290],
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
function markLane(id: number, i: number) {
  switch (id) {
    case 0:
      return [2.5, -1, 1.28, 3.64, -2.71, 1.99][i]
    case 1:
      return (i % 2 ? -1 : 1) * (2.34 + 0.69 * Math.sin(i * 2.38)) * 1.25
    case 3:
      return [4.61, -4.62, -4.67, 4.71, -4.39, 4.77, 4.73][i]
    case 5:
      return [1.55, -2.12, 2.86, -2.36, 3.11, -2.43, 2.98, -3.06, 2.09, -2.85, 2.68][i]
    case 6:
      return [2.21, -3.14, -2.93, 3.05, -3.18, 2.32, 3.03, -2.94][i]
    default:
      return 2.94 * Math.cos(i * 2.463)
  }
}
export const adventures: TrialSpec[] = REGIONS.map((_, id) => {
  const [route, from, to] = routes[id]
  const path = subpath(following(route), from, to)
  const start = id === 2 ? { x: goldBasin.x, z: goldBasin.z + 125, h: 0 } : path.at(0, id === 3 ? 3.562 : 1.76)
  const count = [6, 12, 10, 7, 16, 11, 8][id]
  const marks = Array.from({ length: count }, (_, i): TrialMark => {
    if (id === 2) {
      const [x, z] = coins[i]
      return { x: x + goldBasin.x, z: z + goldBasin.z, s: 0, h: 0, lane: 0, radius: 6.31 }
    }
    const s = ((i + 0.93) / (count + 1)) * path.length
    const lane = markLane(id, i)
    return { ...path.at(s, lane), s, lane, radius: [3.08, 2.823, 0, 4.13, 2.55, windRadius, coolantRadius][id] }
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
  streak: number
  bestStreak: number
  heat: number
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
    streak: 0,
    bestStreak: 0,
    heat: 0,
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
  if (j.id === 5) return j.bestStreak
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
    } else if (j.id === 5) {
      j.streak++
      j.bestStreak = Math.max(j.bestStreak, j.streak)
      const push = 2.1 + Math.min(j.streak, 5) * 0.57
      d.speed += Math.min(push, Math.max(0, 84 - d.speed))
      notice('顺风加速  ·  ' + j.streak + ' 连')
    } else if (j.id === 6) {
      const cooling = Math.min(j.heat, 30)
      j.heat -= cooling
      notice(cooling >= 0.5 ? '冷却站  ·  热量 −' + Math.round(cooling) : '冷却站  ·  温度正常')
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
  if (j.id === 6) {
    const speed = Math.abs(d.speed)
    // At racing pace an interval between two stations costs about 25 heat.
    // Braking or a slower line trades time for a recovery after a missed station.
    const rate =
      speed < 16 && !d.boosting
        ? -5
        : d.braking
          ? -3
          : 0.195 * speed + 0.102 * Math.max(0, speed - 34) + (d.boosting ? 5.5 : 0)
    j.heat = clamp(j.heat + rate * dt, 0, 100)
  }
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
        else if (j.id === 5) {
          notice(j.streak ? '连穿中断  ·  从下一环再来' : '漏过风环')
          j.streak = 0
        } else if (j.id === 6) notice('错过冷却站  ·  刹车降温')
      }
    }
  }
  // Crossing a cooling station on the final hot tick still saves the engine.
  if (j.id === 6 && j.heat >= 100) return 'lost'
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
  const crown = first && id < 5 && save.stamps.slice(0, 5).every(Boolean)
  const xp = won ? (first ? 650 : 145) + stars * 103 + Math.max(0, stars - old) * 85 + (crown ? 650 : 0) : 0
  if (first) save.charm = crown ? crownCharm : stampCharm(id)
  return { won, stars, id, value, first, best, time: j.time, found: j.found, xp, crown, unlocked: false }
}
export function journeyGuide(j: Journey, car: Driver) {
  if (j.outside > 0.42) return '偏离路线 · R 复位'
  if (j.id === 6 && j.heat >= 80) return '即将过热  ·  刹车降温'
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
    case 5: {
      const left = adventures[5].marks.length - j.next
      if (j.bestStreak < 4 && j.streak + left < 4) return '连穿不足  ·  Z 倒带补救'
      if (!left) return '最长 ' + j.bestStreak + ' 连  ·  冲过终点'
      return j.bestStreak >= 4 ? '保持连穿，争取更高星级' : '连续穿过至少 4 道风环'
    }
    case 6:
      return '蓝色冷却站降温 30 点，避免过热'
    default:
      return '靠近萤火，让灯光续亮'
  }
}
