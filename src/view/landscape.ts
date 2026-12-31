import { volcano, crater, springs, saltRadius, tidalBasin } from '../core/outer-islands'
import { asphaltMaterial, earthMaterial } from './surfaces'
import * as T from 'three/webgpu'
import { grid, buildLand, pavementY, terrainY } from '../core/land'
import { alley, sidewalkWidth, stationLine } from '../core/city'
import { blueIce, trailDistance } from '../core/backcountry'
import { regionAt, waterfront, basinRadius } from '../core/world'
import { roadNear, roads, type Road } from '../core/roads'
import { angle, type V3, type Point, randomSeed, smooth, mix } from '../core/math'
import { color, type Paint } from './kit'
import { dash, expansionJoints } from './road-markings'

// Tiles are built synchronously. Reuse the temporary colour palette and
// vertex arrays, copying only the finished Float32 ranges into each mesh.
const palette: T.Color[] = []
let cursor = 0
function paint(c: Paint) {
  const i = cursor++
  return (palette[i] ??= new T.Color()).copy(color(c))
}
const shade = (c: Paint, scale: number) => paint(c).multiplyScalar(scale)
const blend = (a: Paint, b: Paint, f: number) => paint(a).lerp(color(b), f)

class TileBuffer {
  private position = new Float32Array(49152)
  private normal = new Float32Array(49152)
  private tint = new Float32Array(49152)
  private i = 0
  private a = new T.Vector3()
  private b = new T.Vector3()
  begin() {
    cursor = this.i = 0
    return this
  }
  private vertex(p: V3, c: Paint) {
    const col = color(c),
      i = this.i
    this.position[i] = p[0]
    this.position[i + 1] = p[1]
    this.position[i + 2] = p[2]
    this.normal[i] = this.a.x
    this.normal[i + 1] = this.a.y
    this.normal[i + 2] = this.a.z
    this.tint[i] = col.r
    this.tint[i + 1] = col.g
    this.tint[i + 2] = col.b
    this.i += 3
  }
  tri(p: V3, q: V3, r: V3, c: Paint, d: Paint = c, e: Paint = c) {
    if (this.i + 9 > this.position.length) {
      for (const name of ['position', 'normal', 'tint'] as const) {
        const larger = new Float32Array(this[name].length * 2)
        larger.set(this[name])
        this[name] = larger
      }
    }
    this.a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2])
    this.b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])
    this.a.cross(this.b).normalize()
    this.vertex(p, c)
    this.vertex(q, d)
    this.vertex(r, e)
  }
  quad(p: V3, q: V3, r: V3, s: V3, c: Paint, d: Paint = c, e: Paint = c, f: Paint = c) {
    this.tri(p, q, r, c, d, e)
    this.tri(p, r, s, c, e, f)
  }
  mesh(material: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(this.position.slice(0, this.i), 3))
    g.setAttribute('normal', new T.BufferAttribute(this.normal.slice(0, this.i), 3))
    g.setAttribute('color', new T.BufferAttribute(this.tint.slice(0, this.i), 3))
    g.computeBoundingSphere()
    const mesh = new T.Mesh(g, material)
    mesh.matrixAutoUpdate = false
    mesh.receiveShadow = true
    return mesh
  }
}
const tileBuffer = new TileBuffer()

function toneOfGround(x: number, z: number, y: number, d: number, verge: number) {
  const dry = smooth(92, 395, x) + 0.34 * smooth(-155, -430, z)
  const hills = smooth(6, 32, y)
  const meadow =
    0.4 +
    0.23 * Math.cos(x * 0.074 + z * 0.025) +
    0.21 * Math.sin(z * 0.125 + 0.033 * x) +
    0.11 * Math.sin(z * 0.41 + 0.23 * x)
  const region = regionAt(x, z)
  if (region === 5) {
    const crop = Math.sin(x * 0.018 + z * 0.011 + 1.77 * Math.sin(z * 0.034))
    const backs = blend('#70af53', '#a8c84b', 0.21 + 0.63 * meadow)
    const barley = blend('#dda345', '#f6ce5b', 0.26 + meadow * 0.59)
    const field = blend(backs, barley, smooth(0.08, 0.83, crop) * smooth(33, 110, y))
    const hillside = blend('#508177', field, smooth(0, 38, d))
    const shoulder = blend('#a27755', hillside, smooth(0.4, 4.9, verge))
    return blend('#ffda96', shoulder, smooth(1.4, 11, d))
  }
  if (region === 6) {
    const radius = Math.hypot(x - crater.x, z - crater.z)
    const salt = saltRadius(x - volcano.x, z - volcano.z),
      hot = Math.hypot(x - springs.x, z - springs.z)
    const stripe = Math.sin(y * 0.18 + Math.cos(0.024 * x + 0.011 * z) + 0.016 * x - 0.009 * z)
    const slag = blend('#4e3b55', '#85505a', meadow * 0.68 + 0.33 * smooth(-0.4, 0.9, stripe))
    const pumice = blend('#ad5945', '#dc8153', 0.28 + meadow * 0.64)
    const molten = blend('#fb662d', slag, smooth(125, 195, radius))
    const cone = blend(molten, pumice, smooth(374, 1216, radius) * 0.92)
    const black = blend('#4a455b', '#926967', meadow + 0.09)
    const beach = blend(black, '#f6bc7e', tidalBasin(x, z))
    const coast = blend(beach, cone, smooth(7, 61, d))
    if (salt < 324) return blend(blend('#bce4df', '#fcf8ee', 0.27 + 0.77 * meadow), coast, smooth(224, 324, salt))
    if (hot < 171) return blend(blend('#e9b66e', '#efd5a8', meadow), coast, smooth(74, 171, hot))
    return blend('#795459', coast, smooth(0.2, 4.2, verge))
  }
  if (region === 1) {
    const ice = blueIce(x, z)
    if (ice < 63) return blend('#529ac3', '#bbebfc', meadow * 0.71 + 0.228)
    const snow = blend('#aac7e2', '#f7ffff', meadow * 0.55 + 0.45)
    return blend('#96afca', snow, smooth(-1.1, 4, verge))
  }
  if (region === 2) {
    const dune = 0.5 + 0.5 * Math.sin(0.078 * x + 0.024 * z + 0.9 * Math.cos(z * 0.053))
    const sand = blend('#e49148', '#ffd57c', meadow * 0.6 + dune * 0.39)
    const r = basinRadius(x, z)
    if (r < 157) {
      const trail = Math.abs(r - 133)
      return blend(sand, blend('#efad56', '#ffdf8a', 0.54 + dune * 0.36), smooth(157, 144, r) * smooth(0, 4, trail))
    }
    const green = (1 - smooth(9, 32, waterfront(region, x, z))) * smooth(2, 9, d)
    return blend(
      '#c47242',
      blend(blend('#ffd79d', sand, smooth(2, 21, d)), blend('#568054', '#b9bd4e', meadow), green),
      smooth(-1, 4, verge)
    )
  }
  if (region === 3) {
    if (Math.max(Math.abs(x), Math.abs(z - 1940)) < 132) {
      const r = Math.hypot(x, z - 1940),
        trail = Math.min(Math.abs(x), Math.abs(z - 1940), Math.abs(r - 70), Math.abs(r - 101))
      return blend('#d7b896', blend('#54994d', '#bec956', meadow), smooth(3.26, 6.37, trail) * smooth(31, 38, r))
    }
    const city = Math.max(
      smooth(510, 700, Math.max(Math.abs(x), Math.abs(z - 1940))),
      smooth(159, 104, Math.hypot(x - 315, z - 1331))
    )
    return blend('#8c8792', blend('#879853', '#c2c26e', meadow), city)
  }
  if (region === 4) {
    if (d < 23 && Math.hypot(x + 1954, z + 225) < 97) return blend('#9d8265', '#f2da94', smooth(0.12, 9, d))
    const moss = blend('#326c46', '#9bc348', meadow * 0.8 + 0.1)
    return blend('#936844', blend('#ddb674', moss, smooth(2, 15, d)), smooth(0, 4, verge))
  }
  const grass = blend(blend('#bab944', '#f9bb56', meadow), blend('#609846', '#b5c34f', meadow), hills * 0.89)
  const sand = blend('#ffbc70', '#ffdf9c', meadow)
  const dryEarth = blend('#de7243', '#ffb464', meadow)
  let c = blend(grass, dryEarth, Math.min(1, dry))
  c = blend(c, sand, 1 - smooth(1.4, 13, d))
  c = blend(c, blend('#d4955f', '#d37159', dry), 1 - smooth(-1, 3.7, verge))
  return c
}
type Chunk = { x: number; z: number; r: number; obj?: T.Mesh; distance: number; make: () => T.Mesh }
export class Landscape {
  chunks: Chunk[] = []
  private now = 0
  private previousX = Infinity
  private previousZ = Infinity
  private pending: Chunk[] = []
  private scheduled = false
  // Prepare at most one approaching tile per idle slice. A cut replaces
  // the queue, and visible geometry never waits for an idle callback.
  private warm = (deadline: IdleDeadline) => {
    this.scheduled = false
    if (deadline.timeRemaining() < 4) return
    const it = this.pending.pop()
    if (!it) return
    if (!it.obj) {
      it.obj = it.make()
      it.distance = this.now
      it.obj.visible = false
    }
    this.schedule()
  }
  private schedule() {
    if (!this.scheduled && this.pending.length && typeof requestIdleCallback === 'function') {
      this.scheduled = true
      requestIdleCallback(this.warm)
    }
  }
  private earth = earthMaterial()
  private asphalt = asphaltMaterial()
  constructor(private scene: T.Scene) {
    buildLand()
    const { edge, step, res, heights, shore, verge } = grid
    const sz = 32
    // Flat tile descriptors at startup, GPU buffers only for the visible neighbourhood.
    for (let sy = 0; sy < res - 1; sy += sz)
      for (let sx = 0; sx < res - 1; sx += sz) {
        let water = true
        for (let z = sy; z <= sy + sz && water; z++)
          for (let x = sx; x <= sx + sz; x++)
            if (heights[x + z * res] > -0.12) {
              water = false
              break
            }
        if (water) continue
        this.chunks.push({
          x: (sx + sz * 0.5) * step - edge,
          z: (sy + sz * 0.5) * step - edge,
          r: sz * step * 0.71,
          distance: 0,
          make: () => {
            const rng = randomSeed(133 + sy * res + sx)
            const k = tileBuffer.begin()
            const cols: T.Color[] = []
            for (let j = sy; j <= sy + sz; j++)
              for (let i = sx; i <= sx + sz; i++) {
                const f = i + j * res
                const x = i * step - edge,
                  z = j * step - edge,
                  area = regionAt(x, z)
                const c = toneOfGround(x, z, heights[f], shore[f], verge[f])
                if (verge[f] > 2.5 && !(area === 1 && blueIce(x, z) < 66)) {
                  const delta = trailDistance(x, z)
                  if (delta < 11)
                    c.lerp(
                      color(['#d79b54', '#bdd6eb', '#f7b964', '#bcc873', '#d8bb69', '#f8da8d', '#ffb686'][area]),
                      smooth(10, 2, delta) * 0.393
                    )
                }
                if (area >= 5 && heights[f] > 0.13) {
                  // Continuous slope masks and coloured strata prevent grid-shaped
                  // patches along the rim and the river cliffs.
                  const slope =
                    Math.hypot(heights[f - 1] - heights[f + 1], heights[f - res] - heights[f + res]) / (step * 2)
                  if (slope > 0.38) {
                    const layer = Math.sin(
                      heights[f] * 0.25 + 0.014 * x + 0.017 * z + 1.6 * Math.cos(z * 0.031 + x * 0.017)
                    )
                    const grain = 0.39 + 0.21 * layer + 0.167 * Math.sin(x * 0.081 - z * 0.052)
                    const stone =
                      area === 5 ? blend('#585b68', '#a0856a', grain) : blend('#472f48', '#914957', grain)
                    c.lerp(stone, smooth(0.38, 1.24, slope))
                  }
                }
                cols.push(c)
              }
            for (let j = sy; j < sy + sz; j++)
              for (let i = sx; i < sx + sz; i++) {
                const f = i + j * res,
                  x = i * step - edge,
                  z = j * step - edge
                const y = heights[f],
                  y1 = heights[f + 1],
                  y2 = heights[f + res],
                  y3 = heights[f + res + 1]
                if (Math.max(y, y1, y2, y3) < -0.12) continue
                const a: V3 = [x, y, z],
                  b: V3 = [x + step, y1, z],
                  c: V3 = [x, y2, z + step],
                  d: V3 = [x + step, y3, z + step]
                const t = i - sx + (j - sy) * (sz + 1)
                const cliff = (y1: number, y2: number, y3: number) =>
                  Math.max(Math.abs(y1 - y2), Math.abs(y3 - y1), Math.abs(y2 - y3)) > 2.98
                const region = regionAt(x, z)
                const rock =
                  region === 5
                    ? blend('#53646a', '#a3967f', rng())
                    : region === 6
                      ? blend('#51384f', '#97555b', rng())
                      : region === 1
                        ? blend('#556485', '#a6bbd2', rng())
                        : region === 4
                          ? blend('#494758', '#797168', rng())
                          : region === 3
                            ? blend('#615463', '#968986', rng())
                            : blend('#a55052', '#d37950', rng())
                if (region < 5 && cliff(y, y1, y2)) k.tri(a, c, b, rock)
                else k.tri(a, c, b, cols[t], cols[t + sz + 1], cols[t + 1])
                const light = 0.973 + 0.058 * rng()
                if (region < 5 && cliff(y1, y2, y3)) k.tri(b, c, d, shade(rock, light))
                else
                  k.tri(
                    b,
                    c,
                    d,
                    shade(cols[t + 1], light),
                    shade(cols[t + sz + 1], light),
                    shade(cols[t + sz + 2], light)
                  )
              }
            return k.mesh(this.earth)
          },
        })
      }
    roads.forEach((r, idx) => {
      const w = r.width / 2,
        priority = r.bridge
          ? 0.032
          : r.region === 0
            ? (23 - idx) * 0.00131
            : r.dirt
              ? 0.003
              : 0.006 + (idx % 11) * 0.002
      const joint = (p: Point) => {
        const other = roadNear(p.x, p.z, r)
        return other && other.error < other.road.width * 0.5 + 1.43
      }
      const mark = (
        kit: TileBuffer,
        s0: number,
        s1: number,
        left: number,
        right: number,
        c: Paint,
        lift = 0.024
      ) => {
        const a = vert(r, s0, left, lift + priority),
          b = vert(r, s0, right, lift + priority),
          d = vert(r, s1, left, lift + priority),
          e = vert(r, s1, right, lift + priority)
        kit.quad(a, b, e, d, c)
      }
      const tiles = Math.ceil(r.length / 117)
      const joints = r.bridge ? expansionJoints(r.length) : undefined
      for (let tile = 0; tile < tiles; tile++) {
        const s0 = (r.length / tiles) * tile,
          s1 = (r.length / tiles) * (tile + 1),
          n = Math.ceil((s1 - s0) / 2.2)
        const center = r.at((s0 + s1) / 2)
        this.chunks.push({
          x: center.x,
          z: center.z,
          r: 78,
          distance: 0,
          make: () => {
            const k = tileBuffer.begin()
            const rng = randomSeed(2349 + idx * 673 + tile)
            let previousRow: V3[] | undefined
            for (let j = 0; j < n; j++) {
              const a = mix(s0, s1, j / n),
                b = mix(s0, s1, (j + 1) / n),
                mid = (a + b) * 0.5
              const p = r.at(mid)
              const base = r.bridge
                ? '#555565'
                : r.dirt
                  ? ['#c37553', '#b5d1ea', '#d6894c', '#776477', '#ae7755', '#bd8457', '#a66855'][r.region]
                  : ['#554c63', '#626d82', '#73565b', '#414159', '#4b4a56', '#555364', '#484355'][r.region]
              const tone = shade(base, 0.997 + 0.006 * Math.sin(p.x * 0.64 + p.z * 0.097))
              const widths = [
                -w,
                -w * 0.89,
                -w * 0.7,
                -w * 0.45,
                -w * 0.28,
                0,
                w * 0.28,
                w * 0.45,
                w * 0.7,
                w * 0.89,
                w,
              ]
              const gradient = r.dirt
                ? [0.79, 0.89, 1, 0.93, 1, 0.93, 1, 0.93, 1, 0.89, 0.79]
                : [0.78, 0.96, 1, 0.95, 1, 1.025, 1, 0.95, 1, 0.96, 0.78]
              const aa = previousRow ?? widths.map(e => vert(r, a, e, priority)),
                bb = widths.map(e => vert(r, b, e, priority))
              previousRow = bb
              for (let kx = 1; kx < widths.length; kx++) {
                const c0 = shade(tone, gradient[kx - 1]),
                  c1 = shade(tone, gradient[kx])
                k.quad(aa[kx - 1], aa[kx], bb[kx], bb[kx - 1], c0, c1, c1, c0)
              }
              for (const side of [-1, 1]) {
                const outer = w * side,
                  inJoint = joint(r.at(mid, outer))
                if (inJoint) continue
                if (r.region === 1) {
                  const cover = (s: number) =>
                    0.35 + Math.sin(s * 0.17 + side * 1.2) * 0.15 + Math.cos(s * 0.62 + side) * 0.058
                  const edge = (s: number, v: number, h: number) => vert(r, s, outer + v * side, h)
                  const drift = (s: number) => edge(s, 0.97 + cover(s) * 0.82, cover(s))
                  const e = (s: number) => edge(s, 0.34 + cover(s) * 0.63, 0.008)
                  const end = (s: number) => {
                    const v = r.at(s, outer + side * (1.86 + cover(s) * 1.25))
                    return [v.x, terrainY(v.x, v.z) - 0.08, v.z] as V3
                  }
                  k.quad(e(a), e(b), drift(b), drift(a), '#a5bfde', '#c5e1f7', '#f3ffff', '#ebf6ff')
                  k.quad(drift(a), drift(b), end(b), end(a), '#f8ffff', '#f1faff', '#cedfec', '#cbdae8')
                  if (!r.dirt) {
                    const line = (s: number, h: number) =>
                      edge(s, -0.1 - 0.153 * Math.sin(s * 0.47) + h, priority + 0.012)
                    k.quad(
                      line(a, 0),
                      line(b, 0),
                      line(b, 0.66),
                      line(a, 0.66),
                      '#99aac3',
                      '#8196a8',
                      '#d8ebfa',
                      '#c6d7ec'
                    )
                  }
                }
                if (r.region === 3) {
                  const narrow = alley(r),
                    width = sidewalkWidth(r),
                    level = narrow ? 0.083 : 0.182
                  const v = (s: number, x: number, h: number) => vert(r, s, outer + side * x, h)
                  const walkway = (from: number, to: number, y: number, tone: Paint) =>
                    k.quad(v(a, from, y), v(a, to, y), v(b, to, y), v(b, from, y), tone)
                  walkway(0.13, width + 0.515, level, narrow ? '#827c7f' : j % 4 ? '#ac9e9e' : '#aea2a1')
                  walkway(0.134, 0.376, level + 0.013, narrow ? '#b6ae9b' : '#dcdbcd')
                  k.quad(v(a, 0.132, -0.35), v(b, 0.132, -0.35), v(b, 0.132, level), v(a, 0.132, level), '#665a6c')
                  k.quad(v(a, width, -0.68), v(b, width, -0.68), v(b, width, level), v(a, width, level), '#7f7280')
                  if (!narrow) {
                    walkway(0.849, 1.181, level + 0.016, '#e2b339')
                    for (let u = 0; u < 3; u++)
                      walkway(0.874 + u * 0.104, 0.911 + u * 0.104, level + 0.019, '#ffe687')
                  } else {
                    walkway(0.386, 0.752, level + 0.012, '#5b6569')
                    walkway(0.401, 0.696, level + 0.014, '#82888a')
                    if (r.width < 10.5) mark(k, a, b, outer - side * 1.498, outer - side * 0.713, '#668a77', 0.014)
                  }
                  k.quad(
                    v(a, 0.419, level + 0.013),
                    v(a, width, level + 0.013),
                    v(a + 0.023, width, level + 0.013),
                    v(a + 0.023, 0.419, level + 0.013),
                    '#716e72'
                  )
                  if (j % 7 === 1)
                    for (let slot = 0; slot < 6; slot++) {
                      const d = a + 0.198 * slot
                      k.quad(
                        v(d, 0.393, level + 0.023),
                        v(d, 0.736, level + 0.023),
                        v(d + 0.081, 0.736, level + 0.023),
                        v(d + 0.081, 0.393, level + 0.023),
                        '#494959'
                      )
                    }
                }
                if (r.region === 3 && !alley(r)) {
                  const rail = stationLine(r)
                  const left = (s: number, o: number) => vert(r, s, outer - side * o, priority + 0.026)
                  const toJunction = side < 0 ? r.length - mid : mid
                  const braking = toJunction < 105 && toJunction > 28
                  const edgeStrip = rail || r.width >= 20
                  if (edgeStrip && mid > 23 && mid < r.length - 23) {
                    const accented = Math.floor(mid / 65) % 3 === 1
                    if (accented) {
                      k.quad(left(a, 0.679), left(b, 0.679), left(b, 2.724), left(a, 2.724), '#994a48')
                      if (j % 3 === 0)
                        k.quad(left(a, 2.618), left(b, 2.618), left(b, 2.694), left(a, 2.694), '#f9e5bd')
                    }
                    if (Math.floor(a / 17) !== Math.floor(b / 17)) {
                      mark(k, a, a + 0.097, outer - side * 0.92, outer - side * 2.448, '#f8efcd', 0.041)
                      for (const q of [0.946, 2.327])
                        mark(k, a, a + 0.53, outer - side * q, outer - side * (q + 0.117), '#f8efcd', 0.043)
                    }
                  }
                  if (braking && Math.floor(a / 38) !== Math.floor(b / 38)) {
                    const p = (across: number, along: number) =>
                      vert(r, mid - side * along, side * across, priority + 0.052)
                    const tone = '#ecefeb'
                    const v = w * 0.291
                    if (w > 8.31) {
                      k.quad(p(v - 0.124, -2.6), p(v - 0.124, 0.765), p(v + 0.124, 0.765), p(v + 0.124, -2.6), tone)
                      k.tri(p(v - 0.697, 0.451), p(v, 2.354), p(v + 0.697, 0.451), tone)
                      const u = w * 0.69
                      k.quad(p(u - 0.113, -2.6), p(u - 0.113, 0.61), p(u + 0.113, 0.61), p(u + 0.113, -2.6), tone)
                      k.quad(p(u, 0.63), p(u + 0.773, 1.663), p(u + 0.992, 1.535), p(u + 0.117, 0.322), tone)
                      k.tri(p(u + 0.335, 1.91), p(u + 1.631, 2.255), p(u + 1.004, 0.829), tone)
                    } else {
                      for (const f of [-1, 1]) {
                        k.quad(p(3.17, -2.15), p(3.17 + f * 0.94, 0), p(3.17 + f * 0.719, 0), p(3.17, -1.687), tone)
                        k.quad(p(3.17, 2.15), p(3.17 + f * 0.94, 0), p(3.17 + f * 0.719, 0), p(3.17, 1.687), tone)
                      }
                    }
                  }
                }
                const curve = angle(r.at(mid - 15).h - r.at(mid + 15).h)
                const curb = !r.dirt && Math.abs(curve) > 0.235
                const edge = r.bridge
                  ? '#716879'
                  : r.region === 1
                    ? '#dcecfb'
                    : r.region === 3
                      ? '#9e99a1'
                      : curb
                        ? Math.floor(mid / 3.8) % 2
                          ? '#fff2ce'
                          : '#fc604f'
                        : r.dirt
                          ? '#db9161'
                          : '#c78662'
                k.quad(
                  vert(r, a, outer, priority),
                  vert(r, b, outer, priority),
                  vert(r, b, outer + side * 0.78, -0.028),
                  vert(r, a, outer + side * 0.78, -0.028),
                  edge
                )
                const shoulder = (s: number, v: number): V3 => {
                  const p = r.at(s, v)
                  return [p.x, terrainY(p.x, p.z) - 0.097, p.z]
                }
                if (!r.bridge)
                  k.quad(
                    vert(r, a, outer + side * 0.78, -0.028),
                    vert(r, b, outer + side * 0.78, -0.028),
                    shoulder(b, outer + side * 1.9),
                    shoulder(a, outer + side * 1.9),
                    r.region === 1
                      ? '#c4dbed'
                      : r.region === 3
                        ? '#807789'
                        : r.region === 4
                          ? '#895942'
                          : r.dirt
                            ? '#da8856'
                            : '#c58358'
                  )
                if (!r.dirt) {
                  mark(k, a, b, outer - side * 0.62, outer - side * 0.45, '#fff4d8')
                  const reflector = dash(a, b, 11.9, 0.168)
                  if (reflector) {
                    mark(
                      k,
                      reflector[0],
                      reflector[1],
                      outer - side * 0.307,
                      outer - side * 0.154,
                      '#f8c374',
                      0.031
                    )
                  }
                  if (r.id === 'AB' && mid > 32 && mid < 217) {
                    // A narrow sea-green shoulder and ivory approach bars echo
                    // the marine paint on the pier, outside the travel lanes.
                    const band = (s: number, offset: number) =>
                      vert(r, s, outer + offset * side, mix(priority, -0.028, offset / 0.78) + 0.012)
                    k.quad(
                      band(a, 0.039),
                      band(b, 0.039),
                      band(b, 0.719),
                      band(a, 0.719),
                      '#498c8a',
                      '#498c8a',
                      '#306266',
                      '#306266'
                    )
                    const stripe = dash(a, b, 5.6, 0.36)
                    if (stripe)
                      mark(k, stripe[0], stripe[1], outer - side * 0.045, outer - side * 0.349, '#ffedbe', 0.022)
                  }
                  if (curb && r.region !== 1 && r.region !== 3) {
                    mark(k, a, a + 0.041, outer + 0.019 * side, outer + 0.712 * side, '#b66556', 0.016)
                    mark(k, a, b, outer + side * 0.07, outer + side * 0.103, '#fbedcc', 0.02)
                  }
                  if (Math.abs(curve) > 0.16) {
                    const offset = (s: number) => outer * 0.552 + 0.318 * Math.sin(s * 0.091) + 0.621 * curve
                    for (const dx of [-0.9, 0.9]) {
                      const q = offset(a) + dx,
                        t = offset(b) + dx
                      k.quad(
                        vert(r, a, q - 0.135, 0.013 + priority),
                        vert(r, a, q + 0.135, 0.013 + priority),
                        vert(r, b, t + 0.135, 0.013 + priority),
                        vert(r, b, t - 0.135, 0.013 + priority),
                        shade(tone, 0.887)
                      )
                    }
                  }
                } else {
                  const track = (s: number) =>
                    side * (2.671 + Math.sin(s * 0.13) * 0.251 + Math.cos(s * 0.052) * 0.573)
                  for (const dx of [-0.921, 0.921]) {
                    const q = track(a) + dx,
                      t = track(b) + dx,
                      c = shade(tone, 0.824 + 0.031 * rng())
                    k.quad(
                      vert(r, a, q - 0.239, 0.017 + priority),
                      vert(r, a, q + 0.239, 0.017 + priority),
                      vert(r, b, t + 0.241, 0.017 + priority),
                      vert(r, b, t - 0.241, 0.017 + priority),
                      c
                    )
                    if (rng() > 0.42)
                      mark(
                        k,
                        a + 0.27,
                        a + 0.731,
                        q - 0.086,
                        q + 0.073,
                        r.region === 1 ? '#92adc8' : '#96553d',
                        0.029
                      )
                  }
                }
              }
              if (joint(p)) continue
              if (joints) {
                for (const s of joints) {
                  if (s < a || s >= b) continue
                  mark(k, s - 0.129, s + 0.129, -w, w, '#272838', 0.032)
                  for (const d of [-0.095, 0.095]) mark(k, s + d - 0.027, s + d + 0.027, -w, w, '#a6abb0', 0.038)
                }
              }
              if (r.region === 3 && !r.bridge && r.width < 17) {
                if (!alley(r)) mark(k, a, b, -0.093, 0.093, '#ffab28')
              } else if (r.region === 3 || r.bridge) {
                const lane = dash(a, b, 8.6, 4.3)
                for (const f of [-1, 1]) {
                  mark(k, a, b, 0.089 * f, 0.199 * f, r.region === 3 ? '#f6eacb' : '#ffbe50')
                  if (lane) mark(k, lane[0], lane[1], f * w * 0.495, f * w * 0.512, '#efecdc')
                }
                if (r.region === 3 && (Math.abs(mid - 17) < 1.98 || Math.abs(r.length - mid - 17) < 1.98)) {
                  for (let dx = -w + 0.94; dx < w - 0.76; dx += 1.26)
                    mark(k, a, b, dx, dx + 0.638, '#ece8d9', 0.036)
                }
              } else if (!r.dirt) {
                const center = dash(a, b, 10.7, 4.28)
                if (center) mark(k, center[0], center[1], -0.091, 0.091, '#ffdb8b')
              }
              if (!r.dirt) continue
              for (let i = 0; i < 9; i++) {
                const s = a + rng() * (b - a),
                  v = (rng() - 0.5) * w * 1.94
                const size = rng() * 0.093
                mark(
                  k,
                  s,
                  s + size * (1.2 + 3 * rng()),
                  v,
                  v + size,
                  r.region === 1 ? '#d9e7fb' : i % 2 ? '#de915e' : '#b6654a',
                  0.013
                )
              }
            }
            return k.mesh(this.asphalt)
          },
        })
      }
    })
  }
  update(center: Point, factor: number) {
    this.now++
    const extent = 451 * factor
    const dx = center.x - this.previousX,
      dz = center.z - this.previousZ
    this.previousX = center.x
    this.previousZ = center.z
    this.pending.length = 0
    const moving = dx * dx + dz * dz < 48 * 48 && typeof requestIdleCallback === 'function'
    for (const it of this.chunks) {
      const distance2 = (center.x - it.x) ** 2 + (center.z - it.z) ** 2
      if (distance2 < (extent + it.r) ** 2) {
        it.obj ??= it.make()
        if (!it.obj.parent) this.scene.add(it.obj)
        it.distance = this.now
        it.obj.visible = true
      } else if (it.obj) {
        it.obj.visible = false
        if (distance2 > (extent + it.r + 170) ** 2 || this.now - it.distance > 42) {
          it.obj.removeFromParent()
          it.obj.geometry.dispose()
          it.obj = undefined
        }
      } else if (
        moving &&
        distance2 < (extent + it.r + 24) ** 2 &&
        (it.x - center.x) * dx + (it.z - center.z) * dz > 0
      ) {
        this.pending.push(it)
      }
    }
    this.schedule()
  }
}
function vert(r: Road, s: number, side: number, h: number): V3 {
  const p = r.at(s, side)
  return [p.x, pavementY(p.x, p.z) + h, p.z]
}
