import { outerCoast, outerElevation, outerRoughness, shapeForeshore, saltRadius, tidalBasin } from './outer-islands'
import { sidewalkWidth, alley } from './city'
import { uplift, blueIce, softenSlopes } from './backcountry'
import { clamp, mix, mod, smooth, TAU, type Point } from './math'
import { bridges, coastPath, roadNear, roadById, roads, spawn, type Hit } from './roads'
import { EDGE, REGIONS, regionAt, paved, waterfront, basinRadius } from './world'

export const REGION = [
  '风帆海岸',
  '琥珀高地',
  '绯岩峡谷',
  '椰林小镇',
  '青岚山谷',
  '白沙港',
  '霜冠雪山',
  '赤金沙漠',
  '霓湾市',
  '杉海森林',
  '岚川高原',
  '烬潮火山',
] as const
export function district(x: number, z: number) {
  const region = regionAt(x, z)
  if (region) return 5 + region
  if (x < -385 && z > -285) return 0
  if (z < -285 && x < 156) return 1
  if (x > 285 || (z < -206 && x > 154)) return 2
  if (z > 408) return 5
  if (z > 117 && x < 235) return 3
  return 4
}
const polarSize = 4096
const radius = new Float32Array(polarSize)
for (const p of coastPath.points) {
  const i = mod(Math.round((Math.atan2(p.z, p.x) / TAU) * polarSize), polarSize)
  const r = Math.hypot(p.x, p.z)
  radius[i] = Math.max(radius[i], r)
}
for (let i = 0; i < polarSize; i++) {
  if (radius[i]) continue
  let l = i - 1,
    h = i + 1
  while (!radius[mod(l, polarSize)]) l--
  while (!radius[mod(h, polarSize)]) h++
  radius[i] = mix(radius[mod(l, polarSize)], radius[mod(h, polarSize)], (i - l) / (h - l))
}
// A lower waterfront follows the coast expressway closely on the bay side.
const bayRadius = new Float32Array(1331)
for (const id of ['樱东', '东湾', '湾南', '南港']) {
  const path = roadById[id]
  for (let i = 0.0; i < path.length; i += 0.58) {
    const p = path.at(i),
      phi = Math.atan2(p.z - 1940, p.x),
      j = Math.round((phi + 0.663) * 379)
    if (j >= 0 && j < bayRadius.length) bayRadius[j] = Math.hypot(p.x, p.z - 1940)
  }
}
for (let i = 1; i < bayRadius.length; i++) if (!bayRadius[i]) bayRadius[i] = bayRadius[i - 1]
// An irregular coastline just beyond the ring road, with short beaches and a rocky cape.
export const campWeight = (x: number, z: number) =>
  smooth(33, 11, Math.abs(z - 296)) * smooth(-505, -516, x) * smooth(-543, -536, x)
export function coastDistance(x: number, z: number) {
  return coastline(x, z, regionAt(x, z), false)
}
function coastline(x: number, z: number, region: number, gridPoint: boolean) {
  if (region) {
    const c = REGIONS[region],
      u = x - c.x,
      v = z - c.z
    if (region >= 5) return outerCoast(region, u, v)
    // Grid coordinates are small integers: both squares and their sum are exact.
    const r = gridPoint ? Math.sqrt(u * u + v * v) : Math.hypot(u, v)
    if (r > 1445) return 1030 - r
    const a = Math.atan2(v, u)
    const edge =
      1008 +
      43 * Math.sin(a * 5 + region) +
      29 * Math.cos(a * 11) +
      16 * Math.sin(u * 0.048 + v * 0.012) +
      6 * Math.cos(v * 0.083 - u * 0.07)
    const highland = region === 1 ? 367 * (1 - Math.hypot((u - 284) / 531, (z + 2768) / 372)) : -1e5
    const shore = Math.max(edge - r, highland)
    // Two inland bodies of water use the same water shader and out-of-bounds recovery as the sea.
    if (region === 3 && a > -0.53 && a < 2.29) {
      const k = (a + 0.663) * 379,
        j = Math.floor(k)
      const dock = mix(bayRadius[j], bayRadius[j + 1], k - j) - r + 34.43 + 4.39 * Math.sin(a * 23)
      return mix(shore, Math.min(shore, dock), smooth(-0.53, -0.17, a) * smooth(2.29, 1.89, a))
    }
    if (region === 4) return Math.min(shore, Math.hypot((u + 50) * 0.88, v + 18) - 184 + 11 * Math.sin(a * 5))
    if (region === 2) return Math.min(shore, Math.hypot((u + 48) * 0.61, v - 266) - 79 + 4 * Math.cos(u * 0.07))
    return shore
  }
  const k = mod((Math.atan2(z, x) / TAU) * polarSize, polarSize),
    i = Math.floor(k)
  const r = mix(radius[i], radius[(i + 1) % polarSize], k - i)
  const nearSpawn = smooth(-370, -480, x) * smooth(-140, 180, z)
  const shoreline =
    48 +
    11 * Math.sin(0.037 * x + 0.018 * z) +
    6 * Math.cos(0.073 * z - 0.031 * x) +
    3 * Math.sin(0.097 * x + 0.124 * z)
  return mix(
    r + mix(shoreline, 22 + 3 * Math.sin(0.085 * z), nearSpawn) - Math.hypot(x, z),
    x + 534,
    campWeight(x, z)
  )
}
const hill = (x: number, z: number, a: number, b: number, sx: number, sz: number) =>
  Math.exp(-(((x - a) / sx) ** 2 + ((z - b) / sz) ** 2))
function nativeHeight(x: number, z: number, r = regionAt(x, z)) {
  const u = x - REGIONS[r].x,
    v = z - REGIONS[r].z
  if (r >= 5) return outerElevation(r, u, v)
  if (r === 1)
    return (
      20 +
      (845 - v) * 0.091 +
      45 * hill(u, v, 115, -284, 455, 363) +
      18 * hill(u, v, -510, 250, 310, 286) +
      4.2 * Math.sin(u * 0.014 + v * 0.009) +
      2.6 * Math.cos(v * 0.017)
    )
  if (r === 2)
    return (
      13 +
      20 * hill(u, v, 185, -372, 261, 412) +
      12 * hill(u, v, -348, 402, 343, 285) +
      2.37 * Math.sin(0.016 * u - 0.022 * v) +
      1.6 * Math.cos(0.019 * u + 0.023 * v)
    )
  if (r === 3) {
    const hills = smooth(492, 760, Math.max(Math.abs(u), Math.abs(v)))
    return 7.3 + hills * (3.6 + 3.1 * Math.sin(0.015 * u - 0.008 * v) + 2.1 * Math.sin(0.021 * v))
  }
  if (r === 4)
    return (
      14 +
      26 * hill(u, v, -389, -345, 367, 310) +
      22 * hill(u, v, 374, 370, 256, 288) +
      2.8 * Math.sin(u * 0.024 + v * 0.018) +
      1.71 * Math.cos(v * 0.025)
    )
  const y =
    7.5 +
    1.85 * Math.sin(x * 0.021 + z * 0.009) +
    1.3 * Math.cos(z * 0.029 + x * 0.013) +
    42 * hill(x, z, -122, -319, 244, 235) +
    31 * hill(x, z, 279, -233, 230, 222) +
    19 * hill(x, z, 21, 71, 161, 141) +
    17 * hill(x, z, -298, 116, 148, 149) +
    13 * hill(x, z, 417, 334, 136, 98) +
    11 * hill(x, z, -110, 439, 119, 126)
  return mix(y, 4.3, campWeight(x, z))
}
const bridgeSpans = bridges.map(road => {
  const from = road.points[0],
    to = road.points.at(-1)!
  const margin = regionAt(to.x, to.z) >= 5 ? 60 : 18
  return {
    from,
    to,
    road,
    margin,
    h0: nativeHeight(from.x, from.z),
    h1: nativeHeight(to.x, to.z),
    lowX: Math.min(from.x, to.x) - margin,
    highX: Math.max(from.x, to.x) + margin,
    lowZ: Math.min(from.z, to.z) - margin,
    highZ: Math.max(from.z, to.z) + margin,
    sn: Math.sin(from.h),
    cs: Math.cos(from.h),
  }
})
export function pavementY(x: number, z: number) {
  return roadHeight(x, z, regionAt(x, z), bridgeSpans)
}
function roadHeight(x: number, z: number, region: number, spans: typeof bridgeSpans) {
  for (const b of spans) {
    if (x < b.lowX || x > b.highX || z < b.lowZ || z > b.highZ) continue
    const dx = x - b.from.x,
      dz = z - b.from.z,
      s = dx * b.sn - dz * b.cs,
      len = b.road.length
    const lateral = Math.abs(dx * b.cs + dz * b.sn)
    if (s < 13 || len - s < 13 || lateral >= b.margin - 1) continue
    const t = s / len
    const deck = mix(b.h0, b.h1, t) + Math.sin(t * Math.PI) * (len > 900 ? 26 : 12)
    const end = Math.min(s, len - s)
    if (b.margin === 18) return end > 93 ? deck : mix(nativeHeight(x, z, region), deck, smooth(13, 93, end))
    if (lateral < 10 && end > 93) return deck
    return mix(nativeHeight(x, z, region), deck, smooth(13, 93, end) * smooth(b.margin - 1, 10, lateral))
  }
  return nativeHeight(x, z, region)
}
function outerRelief(region: number, x: number, z: number) {
  const q = REGIONS[region],
    u = x - q.x,
    v = z - q.z
  if (region >= 5) return outerRoughness(region, u, v)
  if (region === 1)
    return (
      4.2 * Math.sin(u * 0.035) +
      3.1 * Math.cos(v * 0.044) +
      1.33 * Math.sin(u * 0.134 + v * 0.019) +
      23 * hill(u, v, -517, -262, 71, 142) +
      29 * hill(u, v, 312, -262, 122, 124) +
      30 * hill(u, v, 59, 277, 108, 126)
    )
  if (region === 2)
    return (
      4.3 * Math.sin(0.06 * u + Math.sin(v * 0.038) * 1.57) +
      2.42 * Math.sin(u * 0.026 + v * 0.077) +
      1.16 * Math.sin(u * 0.103 - v * 0.026) +
      3.74 * Math.cos(0.018 * u + 0.011 * v)
    )
  if (region === 3)
    return smooth(492, 619, Math.max(Math.abs(u), Math.abs(v))) * 2.59 * Math.sin(u * 0.042 - v * 0.013)
  return (
    2.43 * Math.sin(u * 0.045 + v * 0.021) +
    2.15 * Math.sin(v * 0.066 - u * 0.041) +
    1.18 * Math.sin(v * 0.094 + u * 0.107) +
    0.381 * Math.cos(u * 0.332 + v * 0.289)
  )
}
// Regular terrain triangulation is also used by wheel and ground collision sampling.
const STEP = 4,
  RES = (EDGE * 2) / STEP + 1
export const grid = {
  step: STEP,
  edge: EDGE,
  res: RES,
  heights: new Float32Array(RES * RES),
  shore: new Float32Array(RES * RES),
  verge: new Float32Array(RES * RES),
}

// Work one 64 metre strip at a time. Project only grid points within the
// same search radius as roadNear. Heights still use the exact double-precision
// distance, so the Float32 verge texture never feeds back into the terrain.
const reach = 32,
  rowsPerStrip = 16
function roadBounds() {
  return roads.map(road => {
    let low = Infinity,
      high = -Infinity
    for (const p of road.points) {
      low = Math.min(low, p.z)
      high = Math.max(high, p.z)
    }
    return { road, low: low - reach, high: high + reach }
  })
}
function surveyStrip(start: number, spans: ReturnType<typeof roadBounds>, best: Float64Array, half: Float64Array) {
  best.fill(reach ** 2)
  half.fill(0)
  const z0 = start * STEP - EDGE
  const z1 = z0 + (rowsPerStrip - 1) * STEP
  for (const { road, low, high } of spans) {
    if (low > z1 || high < z0) continue
    const width = road.width / 2
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1],
        b = road.points[i]
      const first = Math.max(0, Math.ceil((Math.min(a.z, b.z) - reach - z0) / STEP))
      const last = Math.min(rowsPerStrip - 1, Math.floor((Math.max(a.z, b.z) + reach - z0) / STEP))
      if (first > last) continue
      const left = Math.max(0, Math.ceil((Math.min(a.x, b.x) + EDGE - reach) / STEP))
      const right = Math.min(RES - 1, Math.floor((Math.max(a.x, b.x) + EDGE + reach) / STEP))
      const dx = b.x - a.x,
        dz = b.z - a.z,
        lengthSq = dx * dx + dz * dz
      for (let row = first; row <= last; row++) {
        const v = z0 + row * STEP - a.z
        for (let col = left; col <= right; col++) {
          const k = row * RES + col,
            u = col * STEP - EDGE - a.x
          const t = clamp((u * dx + v * dz) / lengthSq)
          const d = (u - t * dx) ** 2 + (v - t * dz) ** 2
          if (d < best[k]) {
            best[k] = d
            half[k] = width
          } else if (d === best[k] && half[k] !== 0 && half[k] !== width) {
            // Only roadNear can decide an exact tie between different road widths.
            half[k] = -1
          }
        }
      }
    }
  }
}
let ready = false
export function buildLand() {
  if (ready) return
  const strips = roadBounds()
  const best = new Float64Array(RES * rowsPerStrip),
    half = new Float64Array(RES * rowsPerStrip)
  for (let j = 0; j < RES; j++) {
    const z = -EDGE + j * STEP
    const spans = bridgeSpans.filter(b => z >= b.lowZ && z <= b.highZ)
    if (j % rowsPerStrip === 0) surveyStrip(j, strips, best, half)
    const row = (j % rowsPerStrip) * RES
    for (let i = 0; i < RES; i++) {
      const x = -EDGE + i * STEP,
        k = i + j * RES
      const area = regionAt(x, z)
      const d = coastline(x, z, area, true)
      grid.shore[k] = d
      if (d < -15) {
        grid.heights[k] = -3
        continue
      }
      const base = roadHeight(x, z, area, spans)
      const verge = Math.sqrt(best[row + i]) - (half[row + i] < 0 ? roadNear(x, z)!.road.width / 2 : half[row + i])
      grid.verge[k] = verge
      const rough = smooth(area >= 5 ? 3.7 : 1, 24, verge)
      let y = base - (area >= 5 ? 0.236 : area ? 0.159 : 0.107)
      if (rough) {
        const relief = area
          ? outerRelief(area, x, z)
          : 2.1 * Math.sin(0.045 * x + 0.028 * z) +
            1.4 * Math.sin(0.066 * z - 0.039 * x) +
            0.65 * Math.sin(x * 0.136 + z * 0.11) +
            0.29 * Math.cos(z * 0.42 + x * 0.285) +
            44 * hill(x, z, 146, -320, 63, 84) +
            32 * hill(x, z, -289, -335, 90, 57) +
            30 * hill(x, z, -88, 124, 72, 83) +
            19 * hill(x, z, 405, 43, 61, 73)
        y += rough * (relief + (area === 3 ? 0 : 1.1))
      }
      if (d < 52) {
        const nearWater = 1 - smooth(24, 114, waterfront(area, x, z))
        y *= 1 - nearWater * (1 - smooth(-3, 52, d)) * smooth(3, 16, verge) * 0.883
      }
      if (area === 2)
        y = mix(
          15.759 + 0.699 * Math.sin(x * 0.073 + z * 0.016) + 0.574 * Math.cos(z * 0.091 - x * 0.032),
          y,
          smooth(143, 189, basinRadius(x, z))
        )
      const coast = smooth(
        -4,
        area
          ? Math.min(area === 1 ? 67 : 36, 13 + Math.max(0, verge) * 1.89)
          : Math.min(29, 10 + Math.abs(verge) * 0.42),
        d
      )
      y = mix(-3, y, coast)
      if (!area) y = mix(y, mix(-2, 4.197, smooth(-534, -531, x)), campWeight(x, z))
      if (area < 5) y = uplift(area, x, z, verge, base, y, d)
      else if (area === 6 && tidalBasin(x, z) > 0) y = shapeForeshore(area, x, z, y, verge, d)
      grid.heights[k] = y
    }
  }
  softenSlopes(grid)
  ready = true
}
export function terrainY(x: number, z: number) {
  const fx = (x + EDGE) / STEP,
    fz = (z + EDGE) / STEP
  const i = Math.floor(fx),
    j = Math.floor(fz)
  if (i < 0 || j < 0 || i >= RES - 1 || j >= RES - 1) return -3
  const a = fx - i,
    b = fz - j,
    k = i + j * RES,
    arr = grid.heights
  return a + b < 1
    ? arr[k] * (1 - a - b) + arr[k + 1] * a + arr[k + RES] * b
    : arr[k + RES + 1] * (a + b - 1) + arr[k + 1] * (1 - b) + arr[k + RES] * (1 - a)
}
export function ground(x: number, z: number, road: Hit | null = roadNear(x, z)) {
  if (x > spawn.x - 11.696 && x < spawn.x - 3.78 && Math.abs(z - spawn.z - 2.26) < 1.536) return 4.484
  if (Math.abs(z - spawn.z) < 9 && x > spawn.x - 5.4 && x < spawn.x + 2.72) return 4.369
  if (!road) return terrainY(x, z)
  const d = road.error - road.road.width * 0.5
  if (d <= 0 || (road.road.bridge && d < 1.1)) return pavementY(x, z)
  if (!road.road.region && !road.road.bridge && d < 5.84 && paved(road.road.id, road.s, road.side)) {
    const level = pavementY(x, z) + 0.156 * smooth(0.1, 0.39, d)
    return mix(level, terrainY(x, z), smooth(5.53, 5.84, d))
  }
  if (road.road.region === 3 && d < sidewalkWidth(road.road) + 0.184) {
    const w = sidewalkWidth(road.road)
    const level = pavementY(x, z) + (alley(road.road) ? 0.084 : 0.188) * smooth(0.03, 0.32, d)
    return mix(level, terrainY(x, z), smooth(w - 0.14, w + 0.18, d))
  }
  return mix(pavementY(x, z), terrainY(x, z), clamp(d / 1.2))
}
export const elevation = (p: Point) => ground(p.x, p.z)
export function surface(r: Hit | null, x = r?.x ?? 0, z = r?.z ?? 0) {
  const off = !r || r.error > r.road.width * 0.5 + 0.7
  if (r && !off && !r.road.dirt) return 'road'
  const id = r?.road.region ?? regionAt(x, z)
  if (id === 1) return blueIce(x, z) < 64 ? 'ice' : 'snow'
  if (id === 2) return 'sand'
  if (id === 4) return 'loam'
  if (id === 6) return saltRadius(x - REGIONS[6].x, z - REGIONS[6].z) < 265 ? 'dirt' : 'sand'
  return off ? 'grass' : 'dirt'
}
