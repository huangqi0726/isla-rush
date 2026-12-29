import { crater } from '../core/outer-islands'
import * as T from 'three/webgpu'
import {
  attribute,
  cameraPosition,
  cameraWorldMatrix,
  distance,
  fract,
  max,
  mix,
  positionGeometry,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { clamp, dist, mod, randomSeed, smooth, TAU, type Point, type V3 } from '../core/math'
import { Kit, blend, matrix, shade } from './kit'
import { airLight, grain, nightLight, windStrength } from './surfaces'

const polar = (x: number, z: number, angle: number, radius: number, y: number): V3 => [
  x + Math.sin(angle) * radius,
  y,
  z + Math.cos(angle) * radius,
]

// Two close-packed rings of cooling columns with individual fracture planes.
function basaltCrown() {
  const k = new Kit(),
    r = randomSeed(9734)
  for (let q = -2; q <= 2; q++)
    for (let s = -2; s <= 2; s++) {
      const ring = Math.max(Math.abs(q), Math.abs(s), Math.abs(q + s))
      if (ring > 2) continue
      const x = (q + s * 0.5) * 2.59,
        z = s * 2.244
      const height = ring === 0 ? 13.92 : 13.68 - ring * 4.47 + r() * 3.61 - z * 0.37
      const radius = 1.435 + r() * 0.046,
        tilt = r() * 0.22 - 0.11
      const top = blend('#534d60', '#8c8594', r())
      const side = blend('#282538', '#444153', r())
      const vertex = (j: number, y: number, size: number) => {
        const a = (j * TAU) / 6
        return polar(x, z, a, radius * size, y + tilt * Math.sin(a) + Math.cos(a) * 0.08)
      }
      for (let i = 0; i < 6; i++) {
        const edge = (j: number) => vertex(j, height - 0.26, 1)
        const cap = (j: number) => vertex(j, height, 0.842)
        const base = (j: number) => vertex(j, -0.48, 1.016)
        const face = shade(side, 0.79 + 0.36 * r())
        k.quad(base(i), base(i + 1), edge(i + 1), edge(i), shade(face, 0.55), shade(face, 0.55), face, face)
        k.quad(edge(i), edge(i + 1), cap(i + 1), cap(i), shade(top, 0.7))
        k.tri(cap(i), cap(i + 1), [x, height + 0.028, z], top)
      }
    }
  return k
}

function cinderRock() {
  const k = new Kit()
  k.ball('#34313e', [0.06, 0.55, -0.18], [1.45, 1.26, 1.38], [0.16, 0.74, -0.28], 1, 0.34)
  k.ball('#514453', [-0.68, 0.19, 0.78], [0.87, 0.68, 0.84], [0.32, 1.47, 0], 0, 0.37)
  k.ball('#302938', [0.85, 0.22, 0.8], [0.68, 0.65, 0.79], [0, 0.34, -0.5])
  k.ball('#6a4850', [0.32, 1.61, -0.07], [0.43, 0.142, 0.36], [-0.18, 1.1, 0])
  return k
}

function sulphur() {
  const k = new Kit(),
    r = randomSeed(831)
  k.ball('#927845', [0, 0.08, 0], [1, 0.37, 0.93], [0, 0.62, 0], 0, 0.33)
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4,
      d = j ? 0.44 + r() * 0.22 : 0
    const h = j ? 0.66 + 0.57 * r() : 1.47
    const x = Math.sin(a) * d,
      z = Math.cos(a) * d
    const radius = 0.16 + r() * 0.16
    const base = (i: number) => polar(x * 0.64, z * 0.64, (i * TAU) / 5, radius * 1.18, 0.075)
    const facet = (i: number) => polar(x * 1.24, z * 1.24, (i * TAU) / 5, radius, h * 0.72)
    const tip: V3 = [x * 1.58, h, z * 1.58]
    for (let i = 0; i < 5; i++) {
      const tint = blend('#ffd521', '#fff891', r())
      k.quad(base(i), base(i + 1), facet(i + 1), facet(i), '#e58212', '#f7a91e', tint, tint)
      k.tri(facet(i), facet(i + 1), tip, tint, tint, '#fffee9')
    }
  }
  return k
}

function observatory(lit: Kit) {
  const k = new Kit()
  const red = '#de382d',
    white = '#fff4d9',
    ink = '#313044',
    glass = '#225266',
    brass = '#ffae22'
  // The entrance and enamel volcano crest face local +Z.
  k.box('#51465a', [0, 0.09, 0], [12.09, 1.14, 7.94])
  k.box(white, [0, 2.41, 0], [11.86, 3.57, 7.65])
  k.box(red, [0, 1.31, 0], [11.94, 0.81, 7.76])
  k.box(ink, [0, 4.22, 0], [12.43, 0.25, 8.36])
  k.box(red, [0, 4.45, 0], [12.86, 0.33, 8.52])
  k.box(white, [0, 4.65, 0], [12.44, 0.12, 8.24])
  for (let i = 0; i < 3; i++) k.box('#b5b6bc', [1.31, 0.11 + i * 0.21, 4.89 - 0.37 * i], [3.26, 0.236, 0.43])
  k.box(ink, [1.31, 2.11, 3.918], [2.68, 2.94, 0.19])
  k.box(brass, [1.31, 3.78, 4.45], [3.58, 0.16, 1.44])
  lit.box('#fff9b2', [1.31, 3.665, 4.68], [1.97, 0.077, 0.21])
  k.box(ink, [1.31, 4.436, 4.323], [2.056, 1.132, 0.164])
  k.quad([0.44, 4.031, 4.425], [2.184, 4.031, 4.425], [1.59, 4.587, 4.425], [1.031, 4.587, 4.425], red)
  lit.tri([1.096, 4.612, 4.444], [1.313, 4.264, 4.444], [1.543, 4.612, 4.444], '#ffe252')
  for (const i of [-1, 0, 1])
    k.beam(white, [1.31 + i * 0.171, 4.712, 4.447], [1.31 + i * 0.314, 4.906, 4.447], 0.076)
  for (const dir of [-1, 1]) {
    k.box(glass, [1.31 + dir * 0.628, 2.17, 4.033], [1.124, 2.51, 0.065])
    k.beam(white, [1.31 + dir * 0.234, 1.75, 4.13], [1.31 + dir * 0.234, 2.44, 4.13], 0.069)
    k.box(ink, [dir * 5.967, 2.89, 0], [0.088, 1.66, 6.46])
    for (let i = -2; i <= 2; i++) {
      k.box(glass, [dir * 6.024, 2.89, i * 1.241], [0.073, 1.47, 1.089])
      lit.box('#ffba50', [dir * 6.07, 2.29, i * 1.241], [0.043, 0.15, 1.084])
    }
    for (const x of [-3.94, -2.16, 4.23]) {
      k.box(ink, [x, 2.79, dir * 3.856], [1.68, 1.718, 0.103])
      k.box(glass, [x, 2.8, dir * 3.924], [1.48, 1.53, 0.058])
      lit.box('#ffcc7a', [x, 2.21, dir * 3.965], [1.47, 0.21, 0.047])
    }
    k.box(red, [dir * 5.66, 2.38, 3.906], [0.37, 3.41, 0.24])
  }
  // Panoramic lookout drum. Oversailing guard rail and alternating enamel stripes.
  const x = -2.59,
    z = -0.17
  const drum = (y: number, h: number, radius: number, paint: string) =>
    k.tube(paint, [x, y, z], radius, radius, h, 12)
  drum(5.24, 1.09, 2.42, red)
  drum(5.54, 0.42, 2.46, white)
  drum(5.97, 0.32, 3.22, ink)
  drum(6.146, 0.14, 3.24, brass)
  drum(7.11, 1.84, 2.368, glass)
  drum(8.13, 0.247, 2.82, white)
  drum(8.42, 0.368, 2.86, red)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    const post = (u: number, y: number) => polar(x, z, u, 3.097, y)
    k.box(white, polar(x, z, a, 2.357, 7.11), [0.116, 1.841, 0.132], [0, a, 0])
    k.beam(ink, post(a, 6.197), post(a, 7.04), 0.062)
    k.beam(red, post(a, 7.04), post(a + TAU / 12, 7.04), 0.08)
    lit.box('#ffc564', polar(x, z, a + TAU / 24, 2.3, 6.446), [1.096, 0.331, 0.083], [0, a + TAU / 24, 0])
  }
  k.ball('#eef2ef', [x, 8.62, z], [2.245, 1.931, 2.245], [0, 0.2, 0], 1, 0.135)
  drum(10.496, 0.21, 0.466, ink)
  lit.tube('#ff6535', [x, 10.759, z], 0.252, 0.252, 0.327, 8)

  // A faceted parabolic dish and feed horn on the annex roof.
  const axis = new T.Vector3(0.671, 0.621, 0.421).normalize()
  const rot = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis)
  const dishPoint = (a: number, r: number, y: number): V3 => {
    const p = new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r).applyQuaternion(rot)
    return [p.x + 2.88, p.y + 6.261, p.z - 0.421]
  }
  k.tube(ink, [2.88, 5.52, -0.421], 0.203, 0.458, 1.72)
  const horn = dishPoint(0, 0, 1.619)
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12,
      b = ((j + 1) * TAU) / 12
    const p = (angle: number, r: number) => dishPoint(angle, r, r * r * 0.191)
    const paint = j % 2 ? '#f5f0db' : '#d2dae1'
    k.tri(p(a, 0), p(a, 0.93), p(b, 0.93), paint)
    k.quad(p(a, 0.93), p(a, 1.76), p(b, 1.76), p(b, 0.93), paint)
    k.beam(red, p(a, 1.76), p(b, 1.76), 0.097)
    if (j % 4 === 0) k.beam(ink, p(a, 1.27), horn, 0.064)
  }
  k.ball(red, horn, [0.216, 0.216, 0.216])
  k.tube(ink, [5.284, 7.29, -2.85], 0.049, 0.116, 5.45)
  for (let i = 0; i < 5; i++) {
    k.tube(
      i % 2 ? white : red,
      [5.06 - i * 0.395, 9.631 - i * 0.073, -2.85],
      0.25 - 0.024 * i,
      0.274 - 0.024 * i,
      0.417,
      8,
      [0, 0, 1.752]
    )
  }
  return k
}

function emberPalm() {
  const k = new Kit(),
    r = randomSeed(158)
  const trunk = (u: number): V3 => [0.76 * Math.sin(u * 2.86), -0.28 + u * 7.46, u * 0.217]
  for (let i = 0; i < 12; i++) {
    const p = trunk(i / 12),
      q = trunk((i + 1) / 12)
    const size = 0.368 - i * 0.013
    k.tube(
      i % 3 ? '#975337' : '#b86b39',
      [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, p[2]],
      size * 0.91,
      size * 1.056,
      0.716,
      7,
      [0.027, 0, Math.atan2(p[0] - q[0], q[1] - p[1])],
      0.21
    )
  }
  const [x, y, z] = trunk(1)
  // Pleat and split each fan into individual leaf tips.
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      low = i < 8
    const h = low ? 0.35 + r() * 0.36 : 0.89 + r() * 0.24
    const leaf = blend(low ? '#126658' : '#3f9357', low ? '#398a46' : '#a5cc49', r())
    const stem = polar(x, z, a, low ? 1.104 : 0.81, y + h)
    k.beam('#66853d', [x, y - 0.22, z], stem, 0.114)
    const fan = (f: number, length: number, dh: number) =>
      polar(
        stem[0],
        stem[2],
        a + 0.819 * f,
        length * (1 - 0.251 * f * f) * (low ? 2.046 : 1.636),
        stem[1] + dh - 0.3 * f * f
      )
    for (let j = 0; j < 8; j++) {
      const t = j / 4 - 1
      const l = fan(t, 0.66, 0.19),
        u = fan(t + 0.125, 0.759, 0.376),
        b = fan(t + 0.25, 0.66, 0.19)
      const tip = fan(t + 0.125, 0.92 + 0.153 * r(), (low ? -0.72 : 0.861) + r() * 0.23)
      const edge = shade(leaf, 1.251)
      k.tri(stem, l, u, leaf, edge, leaf)
      k.tri(stem, u, b, shade(leaf, 0.73))
      k.tri(l, tip, u, edge, leaf, leaf)
      k.tri(u, tip, b, shade(leaf, 0.82))
    }
    if (i < 5) k.ball('#ec8b32', polar(x, z, a, 0.367, y - 0.21), [0.23, 0.31, 0.24])
  }
  return k
}

function pumiceGrass() {
  const k = new Kit()
  for (let j = 0; j < 11; j++) {
    const a = j * 2.4,
      tip = j >= 8
    const leaf = tip ? '#fb762d' : j % 2 ? '#5c9881' : '#87a573'
    const point = (t: number, side = 0): V3 => {
      const p = polar(0, 0, a, (tip ? 0.47 : 1.053) * t, -0.072 + t * (tip ? 1.45 - 0.34 * t : 2.09 - 1.59 * t))
      return [p[0] + Math.cos(a) * side, p[1], p[2] - Math.sin(a) * side]
    }
    k.tri(point(0), point(0.2, -0.04), point(0.2, 0.04), '#3e6559', leaf, leaf)
    k.tri(point(0.8, -0.04), point(1), point(0.8, 0.04), leaf, tip ? '#ffe672' : '#bfcd83', leaf)
    for (let i = 1; i < 5; i++) {
      const t = i / 5
      if (i < 4) k.quad(point(t, -0.04), point(t + 0.2, -0.04), point(t + 0.2, 0.04), point(t, 0.04), leaf)
      for (const s of [-1, 1]) {
        k.tri(
          point(t, s * 0.04),
          point(t + 0.183, s * (0.261 - t * 0.174)),
          point(t + 0.2, i < 4 ? s * 0.04 : 0),
          leaf,
          tip ? '#ffca40' : '#abd5a0',
          shade(leaf, 0.78)
        )
      }
    }
  }
  return k
}

export function calderaModels(): { kit: Record<string, Kit>; emission: Record<string, Kit> } {
  const lit = new Kit()
  return {
    kit: {
      basaltCrown: basaltCrown(),
      cinderRock: cinderRock(),
      sulphur: sulphur(),
      emberLodge: observatory(lit),
      emberPalm: emberPalm(),
      pumiceGrass: pumiceGrass(),
    },
    emission: { emberLodge: lit },
  }
}

const vents = [
  { x: -7, z: -9, size: 1 },
  { x: 58, z: 43, size: 0.64 },
  { x: -72, z: 28, size: 0.46 },
  { x: 33, z: -81, size: 0.42 },
]

// Bake a seamless field of fractured plates. Red measures proximity to a seam,
// green is constant within a plate, and blue softens the hot rims.
function crustMap() {
  const count = 9,
    size = 256,
    r = randomSeed(1907)
  const cells = Array.from({ length: count * count }, () => [0.12 + 0.76 * r(), 0.12 + 0.76 * r(), r()])
  const bytes = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i * count) / size,
        z = (j * count) / size
      const u = Math.floor(x),
        v = Math.floor(z)
      let first = 9,
        next = 9,
        tint = 0
      for (let a = u - 1; a <= u + 1; a++)
        for (let b = v - 1; b <= v + 1; b++) {
          const seed = cells[mod(a, count) + count * mod(b, count)]
          const d2 = (a + seed[0] - x) ** 2 + (b + seed[1] - z) ** 2
          if (d2 < first) {
            next = first
            first = d2
            tint = seed[2]
          } else if (d2 < next) next = d2
        }
      const idx = 4 * (i + j * size)
      bytes[idx] = clamp(next - first) * 255
      bytes[idx + 1] = tint * 255
      bytes[idx + 2] = clamp(first * 1.61) * 255
      bytes[idx + 3] = 255
    }
  const map = new T.DataTexture(bytes, size, size)
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.needsUpdate = true
  return map
}

function lavaLake() {
  const clock = uniform(0)
  const material = new T.MeshBasicNodeMaterial({ fog: false })
  const q = positionGeometry.xz
  const ripple = sin(q.x.mul(0.117).add(q.y.mul(0.147)).add(clock.mul(0.851))).add(
    sin(q.y.mul(0.14).sub(clock.mul(1.023)))
  )
  material.positionNode = positionLocal.add(vec3(0, ripple.mul(0.122), 0))

  // Two currents advect the cooled crust past the brighter, slower mantle below.
  const uv = positionLocal.xz.mul(0.0063)
  const flow = texture(grain(), uv.mul(0.53).add(vec2(clock.mul(0.0036), clock.mul(-0.0028))))
  const warp = flow.rb.sub(0.5).mul(0.084)
  const drift = vec2(clock.mul(-0.0032), clock.mul(0.0022))
  const plate = texture(crustMap(), uv.add(warp).add(drift))
  const hot = texture(grain(), uv.mul(1.83).sub(warp).sub(drift.mul(0.26)))
  const pools = smoothstep(0.471, 0.701, flow.b.mul(0.63).add(hot.r.mul(0.37)))
  const fissure = smoothstep(0.024, 0.228, plate.r).oneMinus()
  const crack = smoothstep(0.016, 0.071, plate.r).oneMinus()
  const scoria = mix(
    vec3(0.052, 0.012, 0.036),
    vec3(0.374, 0.032, 0.027),
    plate.g.mul(0.58).add(plate.b.mul(0.24)).add(hot.r.mul(0.18))
  )
  const glowing = mix(vec3(0.946, 0.045, 0.009), vec3(1.638, 0.364, 0.012), hot.b)
  const crust = mix(scoria, glowing, max(fissure, pools))
  const core = crack.mul(flow.r.mul(0.75).add(0.22)).add(pools.mul(0.28)).clamp(0, 1)
  const lava = mix(crust, vec3(2.28, 0.908, 0.142), core)
  material.colorNode = mix(lava, airLight, smoothstep(150, 541, distance(cameraPosition, positionWorld)).mul(0.82))
  const surface = new T.RingGeometry(0, 132, 88, 19).rotateX(-Math.PI / 2)
  const mesh = new T.Mesh(surface, material)
  return { clock, mesh }
}

function blackReef() {
  const k = new Kit(),
    r = randomSeed(776)
  // The rough skirts are submerged. Orange light catches their fractured lower edges.
  function shelf(x: number, z: number, width: number, height: number, spin: number) {
    const point = (i: number) => {
      const a = spin + (i * TAU) / 6
      const radius = width * (0.79 + 0.26 * r())
      const y = height * (0.71 + 0.32 * r())
      return {
        base: polar(x, z, a, radius * 1.14, -0.81),
        lip: polar(x, z, a, radius, 0.47 + height * 0.062 * r()),
        cap: polar(x, z, a, radius * 0.78, y),
      }
    }
    const ring = Array.from({ length: 6 }, (_, i) => point(i))
    const top = blend('#312235', '#724043', r())
    for (let i = 0; i < 6; i++) {
      const a = ring[i],
        b = ring[(i + 1) % 6]
      k.quad(a.base, b.base, b.lip, a.lip, '#ffcd30', '#ff8d20', '#fd4213', '#ea3214')
      const side = shade(top, 0.43 + 0.12 * r())
      k.quad(a.lip, b.lip, b.cap, a.cap, '#b62823', '#962735', side, side)
      k.tri(a.cap, b.cap, [x, height * 1.157, z], shade(top, 0.76 + r() * 0.33))
    }
  }
  for (let i = 0; i < 94; i++) {
    const a = i * 2.3999,
      outer = i < 62
    const rad = outer ? 118 + 9 * r() : 26 + 77 * r()
    shelf(Math.sin(a) * rad, Math.cos(a) * rad, 2.3 + 5.8 * r(), 1.32 + (outer ? 7.4 : 2.7) * r(), a)
  }
  for (const v of vents) {
    for (let i = 0; i < 11; i++) {
      const a = ((i + r() * 0.32) * TAU) / 11,
        rad = (8 + r() * 5) * v.size
      shelf(v.x + Math.sin(a) * rad, v.z + Math.cos(a) * rad, (4 + r() * 3) * v.size, (4 + 14 * r()) * v.size, a)
    }
  }
  const material = new T.MeshBasicNodeMaterial({ fog: false })
  const stone = attribute('color', 'vec3').mul(nightLight.mul(-0.21).add(1))
  material.colorNode = mix(stone, airLight, smoothstep(150, 541, distance(cameraPosition, positionWorld)).mul(0.82))
  return k.mesh(material, false)
}

// A single batch of soft, camera-facing puffs. Each billow is carried away by
// the prevailing wind only after rising clear of the crater wall.
function plume() {
  const time = uniform(0),
    r = randomSeed(3261)
  const positions: number[] = [],
    seeds: number[] = [],
    corners: number[] = [],
    indices: number[] = []
  const count = 54
  for (let i = 0; i < count + 22; i++) {
    const tall = i < count,
      v = tall ? vents[0] : vents[1 + (i % 3)]
    const phase = tall ? (i + r() * 0.54) / count : r()
    const rate = tall ? 0.0232 : 0.087 + r() * 0.043
    const seed = r(),
      z = v.z + r() * 11 - 5,
      x = v.x + r() * 13 - 6
    for (const [u, w] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(x, 0, z)
      seeds.push(phase, rate, seed, tall ? 1 : 0)
      corners.push(u, w)
    }
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('puff', new T.Float32BufferAttribute(seeds, 4))
  g.setAttribute('corner', new T.Float32BufferAttribute(corners, 2))
  g.setIndex(indices)
  g.boundingSphere = new T.Sphere(new T.Vector3(107, 226, 36), 456)
  const m = new T.MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: false })
  const seed = attribute('puff', 'vec4'),
    corner = attribute('corner', 'vec2')
  const age = fract(time.mul(seed.y).add(seed.x)),
    tower = seed.w
  const y = age.mul(tower.mul(335).add(46).add(seed.z.mul(27))).add(4)
  const size = age
    .mul(tower.mul(age.mul(55).add(26)).add(9))
    .add(10)
    .mul(seed.z.mul(0.39).add(0.83))
  const drift = age.mul(age).mul(tower.mul(145).add(12)).mul(windStrength.mul(0.76).add(0.72))
  const phase = age.mul(8).add(seed.z.mul(TAU))
  const x = drift.add(sin(phase).mul(size).mul(0.38))
  const z = drift.mul(0.34).add(sin(phase.mul(1.72)).mul(size).mul(0.39))
  const billboard = cameraWorldMatrix.mul(vec4(corner.mul(size), 0, 0)).xyz
  m.positionNode = positionGeometry.add(vec3(x, y, z)).add(billboard)

  const n = texture(grain(), corner.mul(0.237).add(vec2(seed.z, age.mul(-0.286))))
  const edge = corner.length().add(n.r.sub(0.5).mul(0.47)).add(n.b.sub(0.5).mul(0.28))
  const coverage = smoothstep(0.34, 0.91, edge)
    .oneMinus()
    .mul(smoothstep(0.85, 1, corner.length()).oneMinus())
  const light = n.b.mul(0.63).add(corner.y.mul(0.32)).add(0.18).clamp(0, 1)
  const ash = mix(vec3(0.054, 0.034, 0.069), vec3(0.537, 0.451, 0.512), light)
  const dusk = ash.mul(nightLight.mul(-0.69).add(1))
  const coal = mix(vec3(0.566, 0.067, 0.022), vec3(1.452, 0.293, 0.037), light)
  const range = distance(cameraPosition, positionWorld)
  const colour = mix(coal, dusk, smoothstep(6, 104, y))
  m.colorNode = mix(colour, airLight, smoothstep(293, 1160, range).mul(0.64))
  const life = smoothstep(0, 0.089, age).mul(smoothstep(0.69, 1, age).oneMinus())
  const alpha = life.mul(coverage).mul(tower.mul(0.278).add(0.208))
  const fade = smoothstep(736, 1280, range).oneMinus()
  m.opacityNode = alpha.mul(fade)
  const mesh = new T.Mesh(g, m)
  mesh.renderOrder = 1
  return { time, mesh }
}

function embers() {
  const r = randomSeed(2822)
  const drops = Array.from({ length: 112 }, (_, i) => {
    const v = vents[i % 2 ? 0 : 1 + (i % 3)]
    const h = (8 + r() ** 2 * 44) * v.size,
      angle = TAU * r()
    const length = 5 + r() * 22
    return {
      x: v.x + (r() - 0.5) * 6,
      z: v.z + (r() - 0.5) * 6,
      angle,
      length,
      dx: Math.sin(angle) * length,
      dz: Math.cos(angle) * length,
      h,
      phase: r(),
      duration: Math.sqrt((8 * h) / 9.81),
      size: 0.254 + 0.781 * r() ** 2,
    }
  })
  const material = new T.MeshBasicMaterial({ fog: false })
  const mesh = new T.InstancedMesh(new T.OctahedronGeometry(1), material, drops.length)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 20, 0), 131)
  for (let i = 0; i < drops.length; i++) {
    mesh.setColorAt(i, blend('#ff4723', '#fff288', r()).multiplyScalar(1.93))
  }
  let previous = -1
  return {
    mesh,
    update(t: number) {
      if (t === previous) return
      previous = t
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i],
          age = mod(t / d.duration + d.phase, 1)
        const width = d.size * smooth(0, 0.08, age) * smooth(1, 0.68, age)
        const point: V3 = [d.x + d.dx * age, 4 * d.h * age * (1 - age), d.z + d.dz * age]
        const tilt = Math.atan2(d.length, 4 * d.h * (1 - 2 * age))
        mesh.setMatrixAt(i, matrix(point, d.angle, [width, width * 1.84, width], tilt))
      }
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}

export function calderaScene(): { objects: T.Object3D[]; update(t: number, p: Point): void } {
  const root = new T.Group()
  root.position.set(crater.x, 271, crater.z)
  const pool = lavaLake(),
    smoke = plume(),
    debris = blackReef(),
    sparks = embers()
  root.add(pool.mesh, debris, smoke.mesh, sparks.mesh)
  return {
    objects: [root],
    update(t, p) {
      const range = dist(p, crater)
      root.visible = range < 1550
      if (!root.visible) return
      smoke.time.value = t
      pool.mesh.visible = debris.visible = range < 458
      pool.clock.value = t
      sparks.mesh.visible = range < 384
      if (sparks.mesh.visible) sparks.update(t)
    },
  }
}
