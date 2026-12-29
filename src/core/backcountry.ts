import { springs } from './outer-islands'
import { clamp, smooth, mix, dist, gridKey, type Pair, type Point } from './math'
import { curve, roadById, Path, navigate, subpath, nearestRoad, type Pose } from './roads'
import { regionAt, REGIONS } from './world'

export type WildKind =
  | 'cliff'
  | 'summit'
  | 'ice'
  | 'dune'
  | 'oasis'
  | 'city'
  | 'lake'
  | 'meadow'
  | 'pasture'
  | 'dolmen'
  | 'gorge'
  | 'orchard'
  | 'crater'
  | 'tide'
  | 'spring'
  | 'salt'
export type WildPlace = {
  kind: WildKind
  region: number
  name: string
  description: string
  pose: Pose
  paths: Path[]
  elevation: number
  radius: number
}
type Approach = [id: string, s: number, ...points: Pair[]]
function location(
  kind: WildKind,
  name: string,
  description: string,
  x: number,
  z: number,
  h: number,
  elevation: number,
  radius: number,
  ...leads: Approach[]
): WildPlace {
  const pose = { x, z, h }
  const paths = leads.map(
    ([id, s, ...controls]) => new Path(curve([roadById[id].at(s), ...controls.map(([x, z]) => ({ x, z })), pose]))
  )
  return { kind, name, description, region: regionAt(x, z), pose, paths, elevation, radius }
}
// These broad slopes and coves are part of the heightfield, not extra pieces
// of road. Two independent approaches leave room for a driver to improvise.
export const wildPlaces = [
  location(
    'cliff',
    '绯岩瞭望台',
    '沿砂岩之间的草坡登上高台，回头看红峡和远海。',
    293,
    -301,
    2.18,
    84,
    152,
    ['JK', 195, [169, -185], [212, -203], [257, -226], [272, -272]],
    ['JK', 316, [278, -161], [322, -221], [329, -269]]
  ),
  location(
    'summit',
    '霜冠之巅',
    '从北坡雪松间上行，在风向袋旁俯瞰雪山公路。',
    317,
    -2884,
    2.91,
    284,
    268,
    ['ef', 119, [91, -2726], [121, -2778], [138, -2836], [168, -2865], [226, -2863], [263, -2893], [293, -2894]],
    ['ef', 527, [470, -2647], [460, -2701], [411, -2752], [401, -2807], [369, -2849]]
  ),
  location(
    'ice',
    '冰镜湖',
    '驶上蓝冰，在冰面练习长距离滑行。出冰面时收油。',
    -146,
    -2589,
    -1.18,
    155.6,
    124,
    ['de', 464, [-197, -2684], [-182, -2647], [-149, -2624]],
    ['de', 575, [-103, -2691], [-91, -2648], [-116, -2612]]
  ),
  location(
    'dune',
    '金浪沙脊',
    '两侧都能登顶。贴着沙脊顺风下坡，越过起伏的沙浪。',
    2211,
    513,
    1.51,
    58,
    151,
    ['zy', 341, [2162, 394], [2200, 427], [2231, 470]],
    ['zy', 428, [2276, 389], [2281, 443], [2255, 499]]
  ),
  location(
    'oasis',
    '棕榈浅滩',
    '沿着棕榈树下到水边，在沙洲和木舟间停一停。',
    2010,
    332,
    -1.067,
    1.22,
    71,
    ['zy', 242, [2056, 361], [2027, 351]],
    ['zy', 163, [2011, 398], [1998, 365]]
  ),
  location(
    'city',
    '灯火山公园',
    '离开城市外环，从草坡爬到风筝山，夜间能看到高架列车。',
    315,
    1331,
    -2.52,
    66,
    162,
    ['北樱', 155, [302, 1176], [275, 1215], [289, 1262], [327, 1296]],
    ['北樱', 295, [423, 1228], [370, 1247], [347, 1296]]
  ),
  location(
    'lake',
    '镜湖营地',
    '从林间空地驶入浅滩，湖畔有帐篷、木舟和篝火。',
    -1954,
    -225,
    -2.484,
    1.43,
    124,
    ['μν', 248, [-2108, -342], [-2062, -301], [-1996, -273], [-1959, -247]],
    ['νι', 107, [-1842, -387], [-1895, -342], [-1916, -286], [-1941, -261]]
  ),
  location(
    'meadow',
    '云杉花甸',
    '穿过杉林来到山顶草甸，沿山背自由下坡。',
    -2051,
    562,
    0.34,
    88,
    209,
    ['κγ', 444, [-1888, 639], [-1951, 662], [-2000, 627], [-2039, 599]],
    ['γδ', 271, [-2070, 724], [-2106, 669], [-2094, 613]]
  ),
  location(
    'pasture',
    '云梢牧场',
    '沿风车下的小径爬上山脊，经过柏树和羊群，在花田最上方回望河谷。',
    -3800,
    -3150,
    1.26,
    190.48,
    125,
    ['丘牧', 218, [-3827, -3224], [-3820, -3193]],
    ['风丘', 696, [-3705, -3067], [-3760, -3101]]
  ),
  location(
    'dolmen',
    '雾隐石阵',
    '顺着石柱的阴影驶入高原腹地。山风把雾吹开时，北侧可以望见海岸。',
    -3590,
    -3600,
    0.726,
    138.59,
    146,
    ['丘瀑', 253, [-3751, -3480], [-3680, -3520], [-3637, -3584]],
    ['鹿瀑', 523, [-3666, -3844], [-3614, -3771], [-3638, -3674]]
  ),
  location(
    'gorge',
    '青溪断崖',
    '沿峡谷西缘绕下草坡，从下方望向三座谷桥。靠近水边时记得提前收油。',
    -2930,
    -2300,
    0.61,
    24.68,
    93,
    ['井坪', 474, [-2994, -2371], [-2959, -2350]],
    ['井坪', 643, [-3006, -2240], [-2960, -2255]]
  ),
  location(
    'orchard',
    '长风花台',
    '沿着成排的紫花下到河谷东岸。傍晚来这里看桥拱间的落日。',
    -2340,
    -2420,
    -1.89,
    28.16,
    106,
    ['涧虹', 92, [-2355, -2503], [-2369, -2463]],
    ['涧虹', 319, [-2230, -2372], [-2292, -2388]]
  ),
  location(
    'crater',
    '熔光之巅',
    '离开火山环道，在黑曜石之间驶向南缘。停在观景架旁，俯看熔岩湖。',
    3092,
    2622,
    0,
    348.76,
    87,
    ['渣焰', 162, [2982, 2626], [3030, 2612]],
    ['熔渣', 321, [3196, 2640], [3138, 2612]]
  ),
  location(
    'spring',
    '琥珀涌泉',
    '循白色蒸汽驶入地热谷，碧蓝泉眼藏在金黄的矿物环中。',
    2042,
    2893,
    0.03,
    29.72,
    94,
    ['泷炽', 371, [2099, 2917], [2065, 2894]],
    ['泷炽', 553, [1974, 2950], [1996, 2908]]
  ),
  location(
    'salt',
    '白镜盐湖',
    '下到平坦的盐壳上，在一望无际的白色湖床拉开直线，回头就能看到火山。',
    2084,
    3601,
    0.671,
    7.41,
    251,
    ['泷洞', 445, [2011, 3268], [2000, 3389], [2044, 3482]],
    ['洞屿', 434, [1843, 3756], [1924, 3697], [2025, 3673]]
  ),
  location(
    'tide',
    '双潮沙洲',
    '循两条潮道之一驶入海湾中央。退潮时沙脊露出，涨潮时涉水会减速。',
    3227,
    3598,
    -2.73,
    3.86,
    82,
    ['烬珠', 670, [2836, 3534], [2904, 3571], [2962, 3557], [3022, 3546], [3072, 3557], [3127, 3578], [3182, 3590]],
    ['沼滩', 68, [3589, 3601], [3552, 3583], [3492, 3583], [3446, 3567], [3392, 3549], [3340, 3548], [3283, 3565]]
  ),
]
export const wilderness = Array.from({ length: REGIONS.length }, (_, i) => wildPlaces.filter(a => a.region === i))
export const wildAt = (p: Point) => wildPlaces.find(f => f.pose === p)
// The spring parking area and the four geothermal pools form one destination.
export function nearVista(p: Point, distance: number) {
  const region = regionAt(p.x, p.z)
  return wilderness[region].find(f => dist(p, f.pose) < distance || (f.kind === 'spring' && dist(p, springs) < 55))
}
export function scenicWeight(p: Point) {
  let f = 0
  for (const site of wilderness[regionAt(p.x, p.z)])
    f = Math.max(f, smooth(Math.min(178, site.radius * 0.923), 26, dist(p, site.pose)))
  return f
}
export const wildRoutes = wildPlaces.flatMap(f => f.paths)
export const iceLake = wildPlaces[2]
export const blueIce = (x: number, z: number) =>
  Math.hypot((x + 146) * 0.872, z + 2589) + Math.sin(x * 0.068) * 4.2 + Math.cos(z * 0.073) * 4.1
const freeCells = new Map<number, Point[]>()
for (const r of wildRoutes)
  for (let i = 0; i < r.points.length; i += 2) {
    const p = r.points[i],
      key = gridKey(p.x, p.z, 56)
    if (!freeCells.has(key)) freeCells.set(key, [])
    freeCells.get(key)!.push(p)
  }
export function trailDistance(x: number, z: number, pad = 0) {
  const key = gridKey(x, z, 56),
    n = pad > 38 ? 2 : 1
  let near = 1e6
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const cell = freeCells.get(key + 4096 * i + j)
      if (cell) for (const p of cell) near = Math.min(near, (x - p.x) ** 2 + (z - p.z) ** 2)
    }
  return Math.sqrt(near)
}
export function preserve(p: Point, pad = 0) {
  if (trailDistance(p.x, p.z, pad) < 11.8 + pad) return true
  for (const field of wilderness[regionAt(p.x, p.z)]) {
    const r = dist(p, field.pose)
    if (r > field.radius + pad + 21) continue
    if (field.kind === 'ice' || field.kind === 'lake' || field.kind === 'oasis') {
      if (r < field.radius * 0.73 + pad) return true
    } else if (r < field.radius * 0.375 + pad || (pad > 3.7 && r < field.radius + pad + 3)) return true
  }
  return false
}
export function uplift(
  region: number,
  x: number,
  z: number,
  road: number,
  base: number,
  original: number,
  coast: number
) {
  if (road < 2.13) return original
  if (region >= 5) return original
  for (const site of wilderness[region]) {
    const dx = x - site.pose.x,
      dz = z - site.pose.z,
      r = site.radius
    if (Math.abs(dx) > r + 27 || Math.abs(dz) > r + 27) continue
    const d = Math.hypot(dx, dz)
    if (d >= r + 26) continue
    const blend = smooth(2.13, 17, road) * smooth(r + 23, r - 24, d)
    if (site.kind === 'ice') {
      const edge = blueIce(x, z)
      const h = mix(site.elevation, base + 0.679 * Math.sin(x * 0.131 + z * 0.032), smooth(64, 119, edge))
      return mix(original, h, blend)
    }
    if (site.kind === 'oasis' || site.kind === 'lake') {
      const beach = mix(-1.73, 0, smooth(-13, 0, coast)) + 1.433 * smooth(0, 16, coast)
      const floor = mix(beach, base + 0.33 * Math.sin(x * 0.09), smooth(29, site.kind === 'lake' ? 104 : 74, coast))
      return mix(original, floor, blend)
    }
    const t = clamp((r - d) / (r - 23)),
      h = mix(base - 0.172, site.elevation, 0.58 * t + 0.42 * t * t * (3 - 2 * t))
    const slope = smooth(19, 56, d) * smooth(r + 13, r - 31, d)
    const ridge =
      site.kind === 'dune'
        ? 3.316 * Math.sin(dx * 0.069 + dz * 0.046) + 2.073 * Math.cos(dz * 0.119 + Math.sin(dx * 0.053) * 0.96)
        : site.kind === 'summit'
          ? 5.26 * Math.sin(0.034 * dx + 0.019 * dz) + 2.352 * Math.cos(dx * 0.078 - dz * 0.032)
          : 1.829 * Math.sin(dx * 0.053 + dz * 0.021) + 1.275 * Math.cos(dz * 0.084)
    return mix(original, h + slope * ridge, blend)
  }
  return original
}
// Regrade only the steepest cross-slopes along the natural approaches.
// A broad feather into the unmodified terrain leaves the terrain continuous.
export function softenSlopes(grid: {
  heights: Float32Array
  verge: Float32Array
  res: number
  edge: number
  step: number
  shore: Float32Array
}) {
  const { heights, verge, res, edge, step, shore } = grid
  const byKey = new Map<number, { h: number; w: number; d: number }>()
  for (const place of wildPlaces) {
    if (place.region >= 5 || place.kind === 'ice' || place.kind === 'lake' || place.kind === 'oasis') continue
    for (const path of place.paths) {
      const start = path.at(0),
        a = Math.round((start.x + edge) / step),
        b = Math.round((start.z + edge) / step),
        base = heights[a + b * res]
      const hills = place.kind === 'summit',
        width = hills ? 46 : 31
      for (let s = 0; s < path.length; s += 1.9) {
        const p = path.at(s),
          cx = (p.x + edge) / step,
          cz = (p.z + edge) / step
        const t = clamp((s - 8) / (path.length - 27)),
          ease = t < 0.092 ? (t * t) / 0.184 : t > 0.908 ? 0.908 - (1 - t) ** 2 / 0.184 : t - 0.046
        const height = mix(base, place.elevation, ease / 0.908)
        const n = Math.ceil(width / step)
        for (let j = Math.floor(cz) - n; j <= cz + n; j++)
          for (let i = Math.floor(cx) - n; i <= cx + n; i++) {
            const k = i + j * res
            if (verge[k] < 2.51 || shore[k] < 36) continue
            const d = Math.sqrt((cx - i) ** 2 + (cz - j) ** 2) * step
            if (d > width) continue
            const w = smooth(width, 10.56, d) * smooth(2.51, 9.6, verge[k])
            const old = byKey.get(k)
            if (!old || d < old.d) byKey.set(k, { h: height, w, d })
          }
      }
    }
  }
  for (const [k, v] of byKey) heights[k] = mix(heights[k], v.h, v.w * 0.887)
  const smoothed = new Map<number, number>()
  for (let pass = 0; pass < 3; pass++) {
    for (const [k, v] of byKey) {
      const mean = (heights[k - 1] + heights[k + 1] + heights[k - res] + heights[k + res]) * 0.25
      smoothed.set(k, mix(heights[k], mean, 0.742 * v.w))
    }
    for (const [k, h] of smoothed) heights[k] = h
  }
}
// Join a return leg from the nearest open slope to each possible road exit.
// A destination off the network may itself offer multiple approaches.
export function routeAcrossTerrain(from: Point, to: Point) {
  const source = nearestRoad(from),
    destination = nearestRoad(to)
  const fromField = wildPlaces.find(f => dist(f.pose, from) < 28)
  const target = wildAt(to)
  const exitOptions: { source: Point; head: Point[] }[] = []
  if (source.error > 12) {
    for (const p of fromField?.paths ?? wildRoutes) {
      const q = p.closest(from)
      if (q.error > 26) continue
      if (target?.paths.includes(p)) {
        return new Path([from, ...subpath(p, q.s, p.length).points])
      }
      exitOptions.push({ source: p.points[0], head: [from, ...subpath(p, 0, q.s).points.reverse()] })
    }
  }
  if (!exitOptions.length) exitOptions.push({ source: from, head: source.error > 12 ? [from] : [] })
  let length = Infinity,
    choice: Path | undefined
  for (const { source: exit, head } of exitOptions) {
    for (const trail of target?.paths ?? [undefined]) {
      const road = navigate(exit, trail?.points[0] ?? to)
      const whole = [...head, ...road.points, ...(trail ? trail.points : destination.error > 0.081 ? [to] : [])]
      const distinct = whole.filter((p, i) => i === 0 || dist(p, whole[i - 1]) > 0.035)
      const joined = new Path(distinct.length > 1 ? distinct : [from, to])
      if (joined.length < length) {
        length = joined.length
        choice = joined
      }
    }
  }
  return choice!
}
