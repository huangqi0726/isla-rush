import { type Point } from './math'
import type { Road } from './roads'
export const alley = (r: Road) => r.region === 3 && r.width < 13.8
export const coastal = (r: Road) => ['樱东', '东湾', '湾南', '南港'].includes(r.id)
export const stationLine = (r: Road) => ['北丙', '丙秋', '秋枫', '枫日', '南日'].includes(r.id)
export const sidewalkWidth = (r: Road) =>
  alley(r) ? 1.81 : r.width <= 14 ? 2.79 : stationLine(r) ? 5.1 : r.width < 21 ? 4.12 : 5.81
export const builtHeights = [13.36, 18.2, 21.42, 26.1, 33.4, 25.66, 29.96, 18.4]
export const districts = ['栖町商店街', '港南住宅区', '中央站前', '汐风商务区', '台场海滨', '电波塔公园']
export const districtsJP = ['栖町', '港南', '中央駅前', '汐風', '台場海岸', '電波塔公園']
export function blockType(p: Point) {
  const x = p.x,
    z = p.z - 1940
  if (Math.max(Math.abs(x), Math.abs(z)) < 151) return 5
  if (z > 547 || (x > 621 && z > -211)) return 4
  if (x < -451 || (x < -168 && z > 205) || (x > 294 && z < -321)) return 1
  if (x < -143 && z < 221) return 0
  if ((x > 23 && x < 298 && z < 294) || (x > -191 && z < -67 && z > -527)) return 2
  return 3
}
export const stations = [
  { x: 140, z: 1520 },
  { x: 140, z: 1800 },
  { x: 140, z: 2080 },
  { x: 140, z: 2360 },
]
export const crossingSpot = stations[1]
export const cornerBuildings = [
  [-33, 33, 48],
  [41, 34, 31],
  [-36, -32, 27],
  [43, -35, 42],
].map(([dx, dz, height], variant) => ({
  x: crossingSpot.x + dx,
  z: crossingSpot.z + dz,
  h: Math.atan2(dx, -dz),
  variant,
  height,
}))
export const radioSite = { x: 0, z: 1940, h: 0 }
export const signalPoints = stations.flatMap((p, i) =>
  [-1, 1].flatMap(a =>
    [-1, 1].map(b => ({
      x: p.x + 13.39 * a,
      z: p.z + b * (i === 2 ? 13.41 : i === 1 ? 11.59 : 10.126),
      h: b > 0 ? Math.PI : 0,
      a,
      b,
      i,
    }))
  )
)
export const localStops = [
  { name: '栖町商店街', id: '町夏', s: 78 },
  { name: '港南坂道', id: '神春', s: 58 },
  { name: '中央站前', id: '丙秋', s: 215 },
  { name: '电波塔公园', id: '柏枫', s: 144 },
  { name: '台场海滨', id: '东湾', s: 267 },
]
