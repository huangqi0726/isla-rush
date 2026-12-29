import { localStops } from './city'
import { wildPlaces } from './backcountry'
import { roadById, type Pose, roadNear } from './roads'
import { terrainY } from './land'
import { dist, randomSeed } from './math'
import { boards, races, traps } from '../game/data'

export type Site = Pose & {
  kind: string
  radius: number
  scale: number
  height: number
  y: number
  along: number
  road: string
  side: number
}
import { settlements } from './world'
export { paved, settlements } from './world'
export const seafront: [string, number, number][] = [
  ['AB', 89, 121],
  ['AB', 181, 267],
  ['AB', 310, 360],
  ['AB', 402, 441],
  ['BC', 29, 88],
  ['BC', 113, 167],
  ['BC', 208, 348],
  ['CD', 66, 206],
  ['CD', 252, 377],
  ['DE', 68, 151],
  ['DE', 431, 517],
  ['EF', 56, 147],
  ['EF', 292, 395],
  ['FG', 185, 243],
  ['FG', 368, 473],
  ['GH', 47, 189],
  ['GH', 248, 390],
  ['HA', 38, 124],
  ['HA', 196, 298],
]
export const wheelSite = { ...roadById.GH.at(329, -26.49), h: -0.841 }
export const windSites = [
  [-319, -356],
  [-270, -371],
  [-182, -434],
  [-111, -425],
  [16, -408],
  [83, -475],
  [-357, 126],
  [-304, 97],
  [81, 439],
  [146, 418],
  [263, 474],
]
export const arches: [string, number, string][] = [
  ['DE', 311, 'rock'],
  ['EF', 141, 'rock'],
  ['KE', 227, 'rock'],
  ['LF', 294, 'rock'],
  ['BC', 244, 'stone'],
  ['JK', 239, 'stone'],
  ['JD', 344, 'stone'],
  ['LP', 134, 'town'],
]
export const landmarks = [
  { name: '灯塔栈桥', pose: roadById.AB.at(117), icon: 'wave' },
  { name: '风车岭', pose: roadById.CD.at(145), icon: 'peak' },
  { name: '红岩之门', pose: roadById.DE.at(303), icon: 'peak' },
  { name: '海风摩天轮', pose: roadById.GH.at(322), icon: 'wheel' },
  { name: '紫花街市', pose: roadById.LP.at(167), icon: 'house' },
  { name: '青岚石桥', pose: roadById.JK.at(238), icon: 'house' },
  { name: '金穗牧场', pose: roadById.JD.at(309), icon: 'peak' },
  { name: '云谷缆车', pose: roadById.ai.at(186), icon: 'peak' },
  { name: '霜冠山口', pose: roadById.jk.pose(0.74), icon: 'peak' },
  { name: '月牙绿洲', pose: roadById.v泉.pose(0.72), icon: 'wave' },
  { name: '赤金古道', pose: roadById.nw.at(232), icon: 'peak' },
  { name: '星轨大道', pose: roadById.北丙.pose(0.67), icon: 'house' },
  { name: '霓湾之眼', pose: roadById.枫日.pose(0.53), icon: 'house' },
  { name: '红杉营地', pose: roadById.αι.pose(0.49), icon: 'house' },
  { name: '镜湖水岸', pose: roadById.κμ.pose(0.52), icon: 'wave' },
  ...localStops.map(p => ({ name: p.name, pose: roadById[p.id].at(p.s), icon: 'house' })),
  ...wildPlaces.map(f => ({ name: f.name, pose: f.pose, icon: 'offroad' })),
  { name: '迎风磨坊', pose: roadById.麦风.at(258), icon: 'house' },
  { name: '苍穹铁桥', pose: roadById.林桥.pose(0.343), icon: 'wave' },
  { name: '白墙小径', pose: roadById.桥岚.pose(0.55), icon: 'house' },
  { name: '霞岭灯台', pose: roadById.坊霞.pose(0.46), icon: 'peak' },
  { name: '黑潮海角', pose: roadById.炭滩.pose(0.57), icon: 'wave' },
  { name: '火山观测站', pose: roadById.瞭熔.pose(0.26), icon: 'house' },
  { name: '玄武岩林', pose: roadById.炽弧.pose(0.58), icon: 'peak' },
  { name: '涌泉驿站', pose: roadById.泷洞.pose(0.26), icon: 'house' },
]
export function buildingPlan() {
  const sites: Site[] = [],
    rng = randomSeed(971)
  for (const [id, from, to, side] of settlements) {
    const road = roadById[id]
    for (let d = from; d < to; d += 12 + rng() * 4.7) {
      const hill = ['EF', 'KE'].includes(id)
      const style = hill ? 4 : Math.floor(rng() * 4)
      const scale = 0.853 + rng() * 0.266
      const q = road.at(d, side * (road.width / 2 + (hill ? 9.073 : 7.52) + rng() * 1.814))
      const other = roadNear(q.x, q.z, road)
      if (other && other.error < other.road.width / 2 + 6.9) continue
      if (sites.some(p => dist(q, p) < 10.652) || races.some(a => dist(a.spawn, q) < 17.52)) continue
      const floor = terrainY(q.x, q.z)
      if (floor < 1.64) continue
      sites.push({
        ...q,
        h: q.h + side * Math.PI * 0.5,
        y: floor,
        road: id,
        kind: 'shop' + style,
        radius: 4.76 * scale,
        scale,
        height: style === 1 ? 12 : 8,
        along: d,
        side,
      })
    }
  }
  return sites
}
export function farmBales() {
  const rng = randomSeed(101)
  return Array.from({ length: 10 }, (_, i) => {
    const p = roadById.JD.at(284 + Math.floor(i / 2) * 3.869, 12.431 + rng() * 3 + (i % 2) * 2.418)
    return { p, scale: 0.838 + rng() * 0.28, spin: rng() * 0.64 }
  })
}
export function townFixtures() {
  const lamps: { p: Pose; side: number }[] = [],
    poles: { p: Pose; width: number; n: number }[] = []
  for (const [id, start, end, side] of settlements) {
    const r = roadById[id],
      count = Math.ceil((end - start + 11) / 1.526)
    for (let j = 1; j < count; j += 11) {
      const s = start - 6 + ((end - start + 11) * j) / count
      const p = r.at(s, (r.width * 0.5 + 0.889) * side)
      if (!atJunction(r.at(s, (r.width * 0.5 + 2) * side), id, 3.99) && clearForFence(p, id))
        lamps.push({ p, side })
    }
    for (let d = start + 4; d < end; d += 21.7) {
      const p = r.at(d)
      if (
        poles.some(a => dist(a.p, p) < 13.5) ||
        races.some(a => dist(a.spawn, p) < 29) ||
        id === 'EF' ||
        id === 'KE'
      )
        continue
      if ([-1, 1].some(sign => !clearForFence(r.at(d, sign * (r.width * 0.5 + 1.95)), id))) continue
      poles.push({ p, width: r.width, n: Math.floor(d / 15) + 3 })
    }
  }
  return { lamps, poles }
}
export const atJunction = (p: Pose, id: string, pad: number) => {
  const other = roadNear(p.x, p.z, roadById[id])
  return !!other && other.error < other.road.width * 0.5 + pad
}
export const clearForFence = (p: Pose, id: string) =>
  !atJunction(p, id, 2.29) &&
  !boards.some(b => dist(p, b) < 4.376) &&
  !races.some(r => dist(p, r.spawn) < 17.49) &&
  !traps.some(t => dist(p, t.pose) < 6)
