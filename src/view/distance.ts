import * as T from 'three/webgpu'
import {
  attribute,
  cameraPosition,
  densityFogFactor,
  distance,
  fog,
  mix as nodeMix,
  positionLocal,
  positionGeometry,
  positionWorld,
  smoothstep,
  texture,
  vec2,
  vec3,
  uniform,
} from 'three/tsl'
import { Kit, blend, matrix, shade, type Paint } from './kit'
import { grid, terrainY } from '../core/land'
import type { ObjectMap, Prop } from '../core/objects'
import { roads } from '../core/roads'
import { regionAt, REGIONS } from '../core/world'
import { volcano, saltRadius, tidalBasin, springs, crater } from '../core/outer-islands'
import { scenicWeight } from '../core/backcountry'
import { randomSeed, smooth, TAU, type Point, type V3 } from '../core/math'
import { grain, wetness } from './surfaces'

export const vistaDistance = uniform(0)
const palette = [
  ['#739542', '#dda062'],
  ['#7294bd', '#eefbff'],
  ['#d97736', '#ffbf60'],
  ['#417966', '#898392'],
  ['#387454', '#8bbb47'],
  ['#779849', '#cfd974'],
  ['#583f55', '#b36152'],
]
const fogStart = uniform(412)
function material(mid = false) {
  const m = new T.MeshLambertNodeMaterial({ side: T.DoubleSide, vertexColors: true })
  // Lower the far silhouette under the full-resolution tiles at the seam.
  const len = distance(positionGeometry.xz, cameraPosition.xz)
  const start = mid ? 188 : fogStart
  const end = mid ? 241 : fogStart.add(46)
  m.positionNode = positionLocal.sub(
    vec3(
      0,
      smoothstep(start, end, len)
        .oneMinus()
        .mul(mid ? 39 : 36),
      0
    )
  )
  return m
}
function overview(region: number, map: ObjectMap) {
  const origin = REGIONS[region],
    land = new Kit(),
    trees = new Kit(),
    rng = randomSeed(7051 + region)
  const extent = region ? 1216 : 800,
    step = 16
  const pt = (x: number, z: number): V3 => [x, terrainY(x, z) - 2.18, z]
  for (let z = origin.z - extent; z < origin.z + extent; z += step)
    for (let x = origin.x - extent; x < origin.x + extent; x += step) {
      const p = pt(x, z),
        q = pt(x + step, z),
        s = pt(x, z + step),
        r = pt(x + step, z + step)
      if (Math.max(p[1], q[1], s[1], r[1]) < -0.5) continue
      const [a, b] = palette[regionAt(x, z)]
      const tint = blend(a, b, region === 1 ? 0.771 + rng() * 0.113 : 0.19 + rng() * 0.48)
      land.quad(p, s, r, q, tint, shade(tint, 0.932), tint, tint)
    }
  for (const road of roads) {
    if (road.region !== region || road.bridge) continue
    const v = (s: number, dir: number): V3 => {
      const p = road.at(s, dir * road.width * 0.47)
      return [p.x, terrainY(p.x, p.z) - 0.491, p.z]
    }
    for (let s = 0; s < road.length; s += 8) {
      const t = s + 8
      land.quad(v(s, -1), v(s, 1), v(t, 1), v(t, -1), road.dirt ? '#ba895a' : '#535165')
    }
  }
  const types = /^(redwood|cedar|fir|frostPine|frostFir|birch|aspen|oak|jacaranda|limeTree|pine)$/
  for (const p of map.props) {
    if (!types.test(p.kind) || regionAt(p.x, p.z) !== region || rng() > 0.651) continue
    const h = p.s * (p.kind === 'redwood' ? 18 : region === 1 ? 11 : 9),
      r = p.s * (region === 1 ? 3.3 : 3.67)
    const tint = region === 1 ? '#7696aa' : p.kind === 'aspen' ? '#b7b033' : '#205c4a'
    const peak: V3 = [p.x, p.y + h, p.z],
      base = (a: number): V3 => [p.x + Math.sin(a) * r, p.y - 1.491, p.z + Math.cos(a) * r]
    for (let j = 0; j < 4; j++)
      trees.tri(base(j * 1.571), base((j + 1) * 1.571), peak, tint, tint, region === 1 ? '#ffffff' : '#6c9046')
  }
  const group = new T.Group()
  group.add(land.mesh(material(), false))
  if (trees.p.length) group.add(trees.mesh(material(true), false))
  return group
}

// The two outer islands are visible from the whole road network. At that scale
// vertex sharing matters more than on the small lookout meshes above.
function ridgeTone(region: number, x: number, z: number, y: number, shore: number, grade: number) {
  const field = 0.48 + 0.23 * Math.cos(x * 0.074 + z * 0.025) + 0.21 * Math.sin(z * 0.125 + x * 0.033)
  const steep = smooth(0.46, 1.03, grade)
  if (region === 5) {
    const barley = smooth(0.08, 0.83, Math.sin(x * 0.018 + z * 0.011 + 1.77 * Math.sin(z * 0.034)))
    const meadow = blend('#70af53', '#a8c84b', 0.21 + 0.63 * field)
    const grass = blend(meadow, blend('#dda345', '#f6ce5b', 0.26 + field * 0.59), barley * smooth(33, 110, y))
    const bank = blend('#508177', grass, smooth(0, 38, shore))
    return blend(blend('#ffda96', bank, smooth(1.4, 11, shore)), blend('#53646a', '#a3967f', field), steep)
  }
  const radius = Math.hypot(x - crater.x, z - crater.z)
  const salt = saltRadius(x - volcano.x, z - volcano.z)
  const stripe = Math.sin(y * 0.18 + Math.cos(x * 0.024 + z * 0.011) + x * 0.016 - z * 0.009)
  const basalt = blend('#4e3b55', '#85505a', field * 0.68 + 0.33 * smooth(-0.4, 0.9, stripe))
  const cinder = blend('#ad5945', '#dc8153', 0.28 + field * 0.64)
  const cone = blend(basalt, cinder, smooth(374, 1216, radius) * 0.92)
  const beach = blend(blend('#4a455b', '#926967', field), '#f6bc7e', tidalBasin(x, z))
  const coast = blend(beach, cone, smooth(7, 61, shore))
  if (salt < 324) return blend(blend('#bce4df', '#fcf8ee', 0.27 + 0.77 * field), coast, smooth(224, 324, salt))
  const spring = Math.hypot(x - springs.x, z - springs.z)
  if (spring < 171) return blend(blend('#e9b66e', '#efd5a8', field), coast, smooth(74, 171, spring))
  return blend(coast, blend('#51384f', '#97555b', field), steep)
}

const extent = 1792

// Bake the two kinds of road into a coverage map once. Painting the actual
// facets avoids dark strips floating over a ridge or disappearing into a hill.
function roadCoverage(region: number, x0: number, z0: number) {
  const size = 1024,
    pixel = size / (2 * extent)
  const data = new Uint8Array(size * size * 2)
  for (const road of roads) {
    if (road.region !== region || road.bridge) continue
    const radius = road.width * 0.478 * pixel
    for (const p of road.points) {
      const u = (p.x - x0) * pixel - 0.5,
        v = (p.z - z0) * pixel - 0.5
      for (let j = Math.floor(v - radius); j <= v + radius + 1; j++)
        for (let i = Math.floor(u - radius); i <= u + radius + 1; i++) {
          const alpha = smooth(radius + 0.58, radius - 0.58, Math.sqrt((u - i) ** 2 + (v - j) ** 2))
          const k = 2 * (i + j * size) + Number(road.dirt)
          data[k] = Math.max(data[k], Math.round(255 * alpha))
        }
    }
  }
  const map = new T.DataTexture(data, size, size, T.RGFormat)
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

function ridgeMaterial(scene: T.Scene, region: number, x0: number, z0: number) {
  const m = new T.MeshLambertNodeMaterial()
  const range = distance(positionGeometry.xz, cameraPosition.xz)
  const lowered = smoothstep(fogStart.mul(0.78), fogStart.mul(0.967), range).oneMinus()
  m.positionNode = positionLocal.sub(vec3(0, lowered.mul(89), 0))
  const w = texture(grain(), positionWorld.xz.mul(0.0078))
  const patina = w.r.mul(0.221).add(w.b.mul(0.131)).add(0.815)
  const road = texture(roadCoverage(region, x0, z0), positionWorld.xz.sub(vec2(x0, z0)).div(2 * extent))
  const dirt = region === 5 ? vec3(0.38, 0.224, 0.136) : vec3(0.41, 0.119, 0.079)
  const base = nodeMix(attribute('color', 'vec3'), dirt, smoothstep(0.18, 0.8, road.g))
  m.colorNode = nodeMix(base, vec3(0.093, 0.082, 0.112), smoothstep(0.17, 0.83, road.r))
    .mul(patina)
    .mul(wetness.mul(-0.185).add(1))
  // The upper slopes sit above much of the coastal haze. Keep the same live
  // weather density as the near terrain through the transition.
  const mist = scene.fog
  if (mist instanceof T.FogExp2) {
    m.fog = false
    const density = uniform(mist.density).onRenderUpdate(() => mist.density)
    const high = smoothstep(45, 265, positionWorld.y)
    const far = smoothstep(570, 1310, distance(cameraPosition, positionWorld))
    m.outputNode = fog(uniform(mist.color), densityFogFactor(density.mul(high.mul(far).mul(0.317).oneMinus())))
  }
  return m
}

function ridgeMesh(scene: T.Scene, region: number) {
  const centre = REGIONS[region],
    step = 8
  const n = (2 * extent) / step + 1,
    x0 = centre.x - extent,
    z0 = centre.z - extent
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const heights = new Float32Array(n * n),
    ids = new Int32Array(n * n).fill(-1)
  const cell0 = (x0 + grid.edge) / grid.step + ((z0 + grid.edge) / grid.step) * grid.res
  const stride = step / grid.step
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const y = grid.heights[cell0 + (i + j * grid.res) * stride]
      heights[i + j * n] = y - 0.11 - smooth(2, 21, y) * 0.64
    }
  const vertex = (id: number) => {
    if (ids[id] !== -1) return ids[id]
    const i = id % n,
      j = Math.floor(id / n)
    const x = x0 + i * step,
      z = z0 + j * step
    const cell = cell0 + (i + j * grid.res) * stride,
      y = grid.heights[cell]
    const grade =
      Math.max(
        Math.abs(grid.heights[cell + 1] - grid.heights[cell - 1]),
        Math.abs(grid.heights[cell + grid.res] - grid.heights[cell - grid.res])
      ) /
      (2 * grid.step)
    const area = regionAt(x, z)
    const c =
      area === region
        ? ridgeTone(region, x, z, y, grid.shore[cell], grade)
        : blend(palette[area][0], palette[area][1], 0.37)
    ids[id] = pos.length / 3
    pos.push(x, heights[id], z)
    colors.push(c.r, c.g, c.b)
    return ids[id]
  }
  // Keep the broad 16 m cells on level plains. Only introduce an 8 m
  // midpoint when a ridge or bank bends away from the chord. Both adjoining
  // cells make the same edge decision, so no T-junction opens at the seam.
  const split = (a: number, b: number) => {
    const mid = (a + b) / 2,
      line = (heights[a] + heights[b]) * 0.5
    if (Math.abs(heights[mid] - line) > 1.41) return true
    heights[mid] = line
    return false
  }
  const fan = (mid: number, a: number, b: number, divide: boolean) => {
    if (divide) {
      const m = vertex((a + b) / 2)
      indices.push(mid, vertex(a), m, mid, m, vertex(b))
    } else indices.push(mid, vertex(a), vertex(b))
  }
  for (let j = 0; j < n - 1; j += 2)
    for (let i = 0; i < n - 1; i += 2) {
      const a = j * n + i,
        b = a + 2,
        c = a + 2 * n,
        d = c + 2,
        centre = a + n + 1
      if (
        Math.max(
          heights[a],
          heights[b],
          heights[c],
          heights[d],
          heights[centre],
          heights[a + 1],
          heights[c + 1],
          heights[a + n],
          heights[b + n]
        ) < -0.33
      )
        continue
      const left = split(a, c),
        bottom = split(c, d),
        right = split(d, b),
        top = split(b, a)
      if (!left && !bottom && !right && !top && !split(b, c)) {
        indices.push(vertex(a), vertex(c), vertex(b), vertex(b), vertex(c), vertex(d))
      } else {
        const mid = vertex(centre)
        fan(mid, a, c, left)
        fan(mid, c, d, bottom)
        fan(mid, d, b, right)
        fan(mid, b, a, top)
      }
    }
  // The four subcells of a fan alternate diagonals. Anchor the props on
  // these exact triangles, including the interpolated unsplit edges.
  const elevation = (x: number, z: number) => {
    const u = (x - x0) / step,
      v = (z - z0) / step,
      i = Math.floor(u),
      j = Math.floor(v)
    if (i < 0 || j < 0 || i + 1 >= n || j + 1 >= n) return terrainY(x, z)
    const a = u - i,
      b = v - j,
      k = i + j * n
    if ((i + j) % 2 === 0)
      return a > b
        ? heights[k] * (1 - a) + heights[k + 1] * (a - b) + heights[k + n + 1] * b
        : heights[k] * (1 - b) + heights[k + n] * (b - a) + heights[k + n + 1] * a
    return a + b < 1
      ? heights[k] * (1 - a - b) + heights[k + 1] * a + heights[k + n] * b
      : heights[k + n + 1] * (a + b - 1) + heights[k + 1] * (1 - b) + heights[k + n] * (1 - a)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return { mesh: new T.Mesh(g, ridgeMaterial(scene, region, x0, z0)), elevation }
}

// A few folded rings are enough to retain the outline and the main bands of
// colour of each near model. They are shared by every instance of that kind.
type Course = [y: number, radius: number, colour: Paint, shift?: number]
function stack(k: Kit, x: number, z: number, sides: number, rings: Course[]) {
  let previous: V3[] = []
  for (const [j, [y, radius, tint, shift = 0]] of rings.entries()) {
    const current = Array.from({ length: sides }, (_, i): V3 => {
      const a = (TAU * i) / sides
      return [x + shift + radius * Math.sin(a), y, z + radius * Math.cos(a)]
    })
    if (j)
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides
        k.quad(previous[i], previous[next], current[next], current[i], rings[j - 1][2], rings[j - 1][2], tint, tint)
      }
    if (j === rings.length - 1)
      for (let i = 1; i < sides - 1; i++) k.tri(current[0], current[i], current[i + 1], tint)
    previous = current
  }
}

function fanPalm() {
  const k = new Kit()
  stack(k, 0, 0, 3, [
    [-1.8, 0.421, '#7b4230'],
    [3.12, 0.349, '#ab6842', 0.74],
    [7.29, 0.226, '#845636', 0.233],
  ])
  const root: V3 = [0.233, 7.23, 0]
  for (let i = 0; i < 10; i++) {
    const upper = i >= 6,
      a = i * 2.4
    const reach = upper ? 2.43 : 3.14
    const c = upper ? '#70a742' : i % 2 ? '#216f59' : '#498541'
    const vertex = (da: number, r: number, y: number): V3 => [
      root[0] + Math.sin(a + da) * r,
      y,
      Math.cos(a + da) * r,
    ]
    const left = vertex(-0.412, reach * 0.786, upper ? 8.58 : 7.86)
    const right = vertex(0.412, reach * 0.786, upper ? 8.63 : 7.71)
    const tip = vertex(0, reach, upper ? 9.13 : 6.754)
    const ridge = vertex(0, reach * 0.65, upper ? 8.914 : 8.243)
    k.tri(root, left, ridge, c, c, shade(c, 1.22))
    k.tri(root, ridge, right, shade(c, 0.87))
    k.tri(left, tip, ridge, c, shade(c, 0.63), c)
    k.tri(ridge, tip, right, c, shade(c, 0.63), c)
  }
  return k
}
function beech() {
  const k = new Kit()
  stack(k, 0, 0, 3, [
    [-1.8, 0.56, '#744631'],
    [5.87, 0.337, '#975d38', 0.31],
  ])
  k.ball('#8ba53e', [-0.23, 6.06, 0], [3.54, 2.73, 3.38], [0, 0.4, 0.13], 0, 0.33)
  k.ball('#f39a32', [0.57, 7.69, -0.42], [2.91, 2.37, 2.84], [0.268, 1.136, 0], 0, 0.36)
  return k
}
function cypress() {
  const k = new Kit()
  stack(k, 0, 0, 3, [
    [-1.62, 0.342, '#733d27'],
    [2.44, 0.212, '#8c5c3b'],
  ])
  stack(k, 0, 0, 5, [
    [1.49, 0.791, '#245142'],
    [3.09, 1.59, '#255a45'],
    [7.12, 1.18, '#457847', -0.13],
    [9.58, 0.637, '#74983e', -0.34],
    [10.95, 0.14, '#98b343', -0.396],
  ])
  return k
}
function columns() {
  const k = new Kit()
  for (const [x, z, h, r] of [
    [0, 0, 13.78, 3.16],
    [-3.47, 1.08, 9.68, 2.47],
    [3.76, 1.3, 7.17, 2.3],
    [1.65, -3.49, 11.7, 2.5],
    [-1, 3.827, 5.93, 2.26],
  ]) {
    stack(k, x, z, 5, [
      [-2.337, r, '#272135'],
      [h - 0.31, r * 0.96, '#474155'],
      [h, r * 0.802, '#847989'],
    ])
  }
  return k
}
function crags() {
  const k = new Kit()
  stack(k, 0, 0, 6, [
    [-2.28, 6.41, '#594f5b'],
    [3.62, 6.17, '#858169'],
    [4.31, 4.47, '#9ca84b'],
    [12.77, 4.22, '#918578', -0.37],
    [13.72, 3.86, '#92ae48', -0.45],
  ])
  stack(k, -3.58, 2.9, 4, [
    [-1.52, 2.48, '#565562'],
    [8.36, 2.27, '#a29674'],
    [8.72, 2.09, '#92af42'],
  ])
  return k
}

// Distant headlands beyond the playable coast. Low saddles between the
// separate peaks leave windows to the open sea from both bays.
function headlands(region: number) {
  const k = new Kit(),
    r = randomSeed(17401 + region),
    direction = region === 6 ? 1 : -1
  for (const [x, z, radius, height] of [
    [1874, 4784, 131, 107],
    [2056, 4729, 94, 67],
    [2876, 4821, 181, 79],
    [3256, 4788, 149, 123],
    [3403, 4745, 117, 71],
    [3856, 4824, 191, 124],
    [4857, 3295, 182, 163],
    [4789, 3044, 151, 96],
    [4828, 2031, 194, 107],
    [4728, 1836, 97, 69],
  ]) {
    const n = 17,
      spin = r() * TAU
    const cuts = Array.from({ length: n }, (_, i) => ({
      a: (TAU * i) / n + spin,
      r: 0.84 + r() * 0.24,
      y: r() * 0.3,
    }))
    let last: V3[] = []
    const tones =
      region === 6
        ? ['#432e43', '#744254', '#a26058', '#763e4d', '#724757']
        : ['#485467', '#566965', '#8ca859', '#809646', '#b0bd5b']
    for (const [i, [y, width]] of [
      [-0.23, 1.09],
      [0.25, 0.89],
      [0.32, 0.68],
      [0.74, 0.41],
      [0.96, 0.19],
    ].entries()) {
      const ring = cuts.map((p): V3 => [
        direction * x + Math.sin(p.a) * p.r * radius * width + y * radius * 0.216,
        height * (y + p.y * width * 0.51),
        direction * z + Math.cos(p.a) * p.r * radius * width * 0.774,
      ])
      if (i)
        for (let j = 0; j < n; j++) {
          const next = (j + 1) % n
          const tone = shade(tones[i - 1], 0.84 + r() * 0.31)
          k.quad(last[j], last[next], ring[next], ring[j], tone, tone, tones[i], tones[i])
        }
      last = ring
    }
    for (let j = 1; j < n - 1; j++) k.tri(last[0], last[j], last[j + 1], tones[4])
  }
  return k
}

type Layer = { group: T.Group; update?: (p: Point, factor: number) => void }
function outerOverview(scene: T.Scene, region: number, map: ObjectMap): Layer {
  const group = new T.Group(),
    ridge = ridgeMesh(scene, region)
  const islands = headlands(region).mesh(ridge.mesh.material, false)
  islands.receiveShadow = false
  group.add(ridge.mesh, islands)
  // Match the near batch ranges in scenery.ts. A small overlap hides the
  // handoff when the camera orbits between player-position updates.
  const prototypes: [string, Kit, number, number][] =
    region === 6
      ? [
          ['emberPalm', fanPalm(), 221, 987],
          ['basaltCrown', columns(), 499, 1220],
          [
            'cinderRock',
            new Kit().ball('#403344', [0, 0.504, 0], [1.45, 1.22, 1.46], [0.17, 0.63, 0.28], 0, 0.21),
            194,
            592,
          ],
        ]
      : [
          ['daleBeech', beech(), 241, 1058],
          ['daleCypress', cypress(), 217, 981],
          ['daleStones', crags(), 442, 1190],
        ]
  const leaves = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const rng = randomSeed(10106 + region)
  const batches = prototypes.map(([name, model, near, far]) => {
    const items: { p: Prop; drop: number; limit: number; tint: T.Color }[] = []
    for (const p of map.props) {
      if (p.kind !== name || regionAt(p.x, p.z) !== region || (name === 'cinderRock' && p.s < 1.05)) continue
      const warmth = rng() - 0.5,
        brightness = 0.807 + 0.312 * rng()
      const tint = new T.Color(1 + warmth * 0.41, 1 + warmth * 0.072, 1 - warmth * 0.336).multiplyScalar(brightness)
      items.push({ p, drop: ridge.elevation(p.x, p.z) - p.y, limit: far * (0.77 + 0.31 * rng()), tint })
    }
    const mesh = new T.InstancedMesh(model.geometry(), leaves, Math.max(1, items.length))
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, new T.Color())
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
    group.add(mesh)
    return { mesh, items, near }
  })
  return {
    group,
    update(centre, factor) {
      const seam = 451 * factor
      for (const { mesh, items, near } of batches) {
        const inside = (near * factor - 9) ** 2
        let count = 0
        for (const { p, drop, limit, tint } of items) {
          const sq = (p.x - centre.x) ** 2 + (p.z - centre.z) ** 2
          const reach = limit * (factor < 1 ? 0.81 : 1)
          if (sq < inside || sq > reach * reach) continue
          const range = Math.sqrt(sq),
            scale = smooth(reach, reach - 157, range) * p.s
          if (scale < 0.045) continue
          // Anchor to the lower of the two surfaces during the tile overlap.
          const weight = drop < 0 ? smooth(seam - 69, seam - 12, range) : smooth(seam, seam + 134, range)
          const y = p.y + drop * weight
          mesh.setMatrixAt(count, matrix([p.x, y, p.z], -p.h, [scale, scale * (p.vertical ?? 1), scale]))
          mesh.setColorAt(count++, tint)
        }
        mesh.visible = count > 0
        mesh.count = count
        if (!count) continue
        for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
          attr.clearUpdateRanges()
          attr.addUpdateRange(0, attr.itemSize * count)
          attr.needsUpdate = true
        }
      }
    },
  }
}

export class DistantLand {
  private layers = new Map<number, Layer>()
  constructor(
    private scene: T.Scene,
    private map: ObjectMap
  ) {}
  update(p: Point, factor: number) {
    const id = regionAt(p.x, p.z)
    const f = id >= 5 ? Math.max(0.61, scenicWeight(p)) : scenicWeight(p)
    vistaDistance.value = f
    fogStart.value = 427 * factor
    if (f > 0.015 && !this.layers.has(id)) {
      const m = id >= 5 ? outerOverview(this.scene, id, this.map) : { group: overview(id, this.map) }
      this.layers.set(id, m)
      this.scene.add(m.group)
    }
    for (const [i, m] of this.layers) {
      m.group.visible = id === i && f > 0.02
      if (m.group.visible) m.update?.(p, factor)
    }
  }
}
