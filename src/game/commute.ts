import { angle, mod, smooth } from '../core/math'
import { stations } from '../core/city'
import { nodes, type Path } from '../core/roads'

// Append-only commuter loops preserve the old vehicle ids, including the
// long city buses. All paths close through real road junctions.
export const extraCircuits: [string, number][] = [
  ['北樱东湾南港西岸北', 20],
  ['东杉冬东', 8],
  ['松里辰港竹梅松', 12],
  ['星柏松梅辰星', 16],
  ['乙甲春夏乙', 13],
  ['南湾堤杉枫柏星南', 15],
  ['AHGLJCBIA', 14],
  ['ABJDEKLPHA', 20],
  ['AHGFLJIA', 13],
  ['CDEKJC', 12],
  ['fglmkf', 22],
  ['abcjima', 15],
  ['dekjd', 12],
  ['ahmia', 16],
  ['rsyvwxr', 22],
  ['opqry泉vwo', 17],
  ['stuvys', 22],
  ['nuzyxwn', 17],
  ['γδεμκγ', 17],
  ['ελκιθηζμε', 18],
  ['αθηνια', 16],
  ['ιξκι', 16],
  ['ιξκλμνι', 14],
  ['丘林坊霞榛岚桥涧虹溪坪风井丘', 41],
  ['井林桥岚虹谷花坪井', 33],
  ['岚雾岬谷溪涧岚', 24],
  ['丘风坪麦牧瀑丘', 29],
  ['丘林坊鹿瀑丘', 21],
  ['井风坪溪涧井', 25],
  ['岬谷溪虹岬', 24],
  ['帆弧炉曜炭滩珠烬渣熔瞭焰泷炽帆', 43],
  ['帆汀礁洞泷烬炭灼曜熔渣焰弧帆', 36],
  ['弧炽泷珠盐滩沼烬曜炉弧', 32],
  ['弧炉瞭焰弧', 12],
  ['帆汀礁炽帆', 12],
  ['渣熔瞭焰渣', 13],
  ['滩炭烬珠滩', 16],
  ['屿盐滩沼炭曜烟炀砾帆炽洞屿', 36],
  ['泷焰瞭熔渣烬泷', 14],
  ['BαθbaDCB', 51],
  ['DEnohaD', 47],
  ['c岬雾dc', 33],
  ['ζ花谷ηζ', 30],
  ['t砾炀st', 32],
]

// Start on a right-driving island, cross the city, then come back by a
// different bridge. Both ends of the left-driving section are junctions.
// There is no lane crossover out in the middle of a bridge.
export const cityLinks: [string, number, string, string][] = [
  ['G北樱unEFG', 30, '北', '樱'],
  ['G北岸βαBIJLG', 34, '北', '岸'],
  ['汀礁湾月杉东汀', 24, '湾', '东'],
]
const citySection = new WeakMap<Path, { start: number; end: number }>()
export function markCityLink(path: Path, entry: string, exit: string) {
  const station = (node: string) => {
    const [x, z] = nodes[node]
    return path.closest({ x, z }).s
  }
  citySection.set(path, { start: station(entry), end: station(exit) })
}
export function changesSide(path: Path, s: number) {
  const urban = citySection.get(path)
  return !!urban && Math.min(Math.abs(s - urban.start), Math.abs(s - urban.end)) < 18
}
export function laneSide(path: Path, s: number, normal: number) {
  const urban = citySection.get(path)
  if (!urban) return normal
  const inside = Math.min(s - urban.start, urban.end - s)
  return 1 - 2 * smooth(-13, 13, inside)
}

export type SignalState = 0 | 1 | 2 // green, red, amber
export function signalPhase(id: number, clock: number, across = false): SignalState {
  const t = mod(clock + id * 9 + (across ? 9 : 0), 18)
  return t < 7.12 ? 0 : t < 8.48 ? 2 : 1
}
type Junction = { index: number; s: number; across: boolean; limit: number }
type Plan = { speed: Float32Array; spacing: number; signals: Junction[] }
const plans = new WeakMap<Path, Plan>()
function planTraffic(path: Path): Plan {
  const signals: Junction[] = []
  // A ring can cross the same station twice. Detect every local crossing
  // rather than storing only the globally closest point.
  const n = Math.ceil(path.length / 4),
    spacing = path.length / n
  const speed = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const s = i * spacing,
      q = path.at(s)
    const change = Math.abs(angle(path.at(mod(s + 8, path.length)).h - path.at(mod(s - 8, path.length)).h))
    speed[i] = Math.sqrt((16 * 6.55) / Math.max(0.015, change))
    if (changesSide(path, s)) speed[i] = Math.min(speed[i], 7.83)
    for (let j = 0; j < stations.length; j++) {
      const p = stations[j],
        dx = p.x - q.x,
        dz = p.z - q.z
      if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue
      const crossing = s + dx * Math.sin(q.h) - dz * Math.cos(q.h)
      if (signals.some(k => k.index === j && Math.abs(k.s - crossing) < 10)) continue
      const across = Math.abs(Math.sin(q.h)) > 0.707
      signals.push({ index: j, s: crossing, across, limit: across ? 16.8 : [13.9, 15.5, 17.2, 13.9][j] })
    }
  }
  // Brake ahead of the corner in either direction, then accelerate out.
  for (const direction of [-1, 1]) {
    for (let i = 1; i <= n + 18; i++) {
      const here = mod(i * direction, n)
      const previous = mod(here - direction, n)
      speed[here] = Math.min(speed[here], Math.sqrt(speed[previous] ** 2 + 2 * 3.65 * spacing))
    }
  }
  const plan = { speed, spacing, signals }
  plans.set(path, plan)
  return plan
}
export function schedule(path: Path) {
  return plans.get(path) ?? planTraffic(path)
}
export function limitAt(path: Path, s: number, direction: number, clock: number, length: number, v: number) {
  const plan = plans.get(path)
  if (!plan) return v
  const cap = Math.min(v, plan.speed[Math.min(plan.speed.length - 1, Math.floor(s / plan.spacing))])
  if (!plan.signals.length) return cap
  for (const crossing of plan.signals) {
    const delta = (crossing.s - s) * direction
    if (delta < crossing.limit + length - 0.17 || delta > 63) continue
    const room = Math.max(0, delta - crossing.limit - length)
    const phase = signalPhase(crossing.index, clock, crossing.across)
    if (phase === 0 || (phase === 2 && room < (v * v) / 10.6)) continue
    if (room < 0.12) return 0
    return Math.min(cap, Math.sqrt(2 * 4.12 * room), room * 1.94)
  }
  return cap
}
