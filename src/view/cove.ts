import * as T from 'three/webgpu'
import { type V3, randomSeed, mix, TAU, clamp } from '../core/math'
import { spawn } from '../core/roads'
import { Kit, glow, shade, unlit, blend, type Paint, contact } from './kit'
import { asphaltMaterial, grassMaterial } from './surfaces'

const dark = '#39283c',
  ink = '#271c32',
  steel = '#433c51',
  gold = '#e9a045',
  cream = '#ffe6aa',
  red = '#ef4636',
  mint = '#42c5b6'
const plank = ['#bc6945', '#c57051', '#b9684a', '#c4764c', '#ae6048']
const axis: V3 = [0, 0, Math.PI / 2]
const rng = randomSeed(114)

/** Individual leaves catch the light independently. The lower crown is cool and denser. */
export function crown(k: Kit, p: V3, width: number, high: Paint, low: Paint, count = 680) {
  const [x, y, z] = p
  k.ball(low, p, [width * 0.796, width * 0.659, width * 0.84], [0, rng() * TAU, 0], 1, 0.4)
  for (let i = 0; i < count; i++) {
    const t = rng() * TAU,
      h = rng() * 2 - 1,
      rad = (0.784 + 0.238 * rng()) * width
    const r = rad * Math.sqrt(1 - h * h)
    const dx = x + Math.sin(t) * r,
      dy = y + h * rad * 0.805,
      dz = z + Math.cos(t) * r
    const f = clamp(0.376 + h * 0.509 + rng() * 0.28 - Math.sin(t) * 0.131)
    const c = shade(blend(low, high, f), 0.698 + rng() * 0.544)
    const s = (0.035 + rng() * 0.052) * width
    const a = rng() * TAU,
      u = Math.sin(a) * s,
      v = Math.cos(a) * s
    const tilt = rng() * 1.1 - 0.42
    const A: V3 = [dx - u, dy + s * tilt, dz - v],
      B: V3 = [dx - v, dy - s * 0.623, dz + u]
    const C: V3 = [dx + u * 1.2, dy - s * tilt, dz + v * 1.2],
      D: V3 = [dx + v * 0.877, dy + s * 0.783, dz - u * 0.877]
    k.quad(A, B, C, D, c, c, shade(c, 1.094), c)
  }
}

function lamp(k: Kit, hot: Kit, group: T.Group, x: number, z: number, h: number) {
  const beam = '#573950',
    copper = '#ad6550'
  k.tube(steel, [x, 0.165, z], 0.237, 0.302, 0.368, 8)
  k.tube(copper, [x, 0.374, z], 0.27, 0.246, 0.095, 8)
  k.tube(dark, [x, 0.537, z], 0.145, 0.251, 0.28, 8)
  k.tube(beam, [x, h * 0.5, z], 0.086, 0.139, h, 8)
  for (const v of [0.704, h - 0.289, h - 0.161]) k.tube(copper, [x, v, z], 0.144, 0.145, 0.082, 8)
  k.tube(steel, [x, h, z], 0.389, 0.177, 0.266, 8)
  k.tube(ink, [x, h + 0.163, z], 0.429, 0.396, 0.099, 8)
  k.tube(gold, [x, h + 0.223, z], 0.393, 0.399, 0.04, 8)
  const base = h + 0.237,
    top = h + 0.929
  hot.tube('#ffaf32', [x, base + 0.333, z], 0.347, 0.346, 0.671, 8)
  hot.tube('#fff1ac', [x, base + 0.338, z], 0.349, 0.349, 0.447, 8)
  const bar = (v: number, y: number, r = 0.368): V3 => [x + Math.cos(v) * r, y, z + Math.sin(v) * r]
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      b = ((i + 1) * TAU) / 6
    k.beam(steel, bar(a, base), bar(a, top), 0.064)
    k.beam(dark, bar(a, base + 0.03, 0.402), bar(b, top - 0.032, 0.402), 0.04)
    k.beam(dark, bar(b, base + 0.03, 0.406), bar(a, top - 0.032, 0.406), 0.04)
  }
  k.tube(ink, [x, top, z], 0.436, 0.421, 0.078, 8)
  k.tube(copper, [x, top + 0.059, z], 0.443, 0.445, 0.065, 8)
  k.tube(steel, [x, top + 0.208, z], 0.146, 0.506, 0.259, 8)
  k.tube(copper, [x, top + 0.345, z], 0.13, 0.157, 0.062, 8)
  k.ball(gold, [x, top + 0.449, z], [0.084, 0.126, 0.084])
  const flare = glow('#ff8722', 2.441, 0.83)
  flare.position.set(x + 0.319, base + 0.345, z - 0.207)
  group.add(flare)
  const wash = glow('#ff9a42', 4.442, 0.287)
  wash.position.set(x + 0.38, base + 0.192, z - 0.237)
  group.add(wash)
}

function fence(k: Kit, start: number, end: number, x: number) {
  const n = Math.ceil((end - start) / 2.347)
  for (let i = 0; i <= n; i++) {
    const z = mix(start, end, i / n),
      h = 1.014 + rng() * 0.117
    k.box('#8e4a3d', [x, h * 0.5, z], [0.264, h, 0.264], [0, 0, 0], 0.369)
    k.box(steel, [x, 0.14, z], [0.285, 0.184, 0.281])
    k.box('#c97e53', [x, h + 0.014, z], [0.284, 0.078, 0.284])
    k.box('#8e5244', [x + 0.025, h + 0.054, z], [0.162, 0.012, 0.114])
    for (const v of [0.419, 0.839]) {
      k.box(steel, [x + 0.145, v, z], [0.047, 0.125, 0.245])
      k.tube(gold, [x + 0.181, v, z], 0.036, 0.041, 0.033, 6, axis)
    }
    if (i === n) continue
    const len = (end - start) / n
    for (let j = 0; j < 2; j++) {
      const y = 0.423 + j * 0.406 + rng() * 0.036
      k.box(
        plank[(i + j) % 5],
        [x - 0.054, y, z + len * 0.5],
        [0.106, 0.217, len - 0.086],
        [0.013 * rng(), 0, 0],
        0.18
      )
      k.box('#e29265', [x - 0.055, y + 0.11, z + len * 0.5], [0.11, 0.026, len - 0.196])
      for (let v = 0; v < 4; v++)
        k.box(
          '#915042',
          [x + 0.002, y + 0.17 * (rng() - 0.5), z + len * (0.267 + rng() * 0.49)],
          [0.012, 0.013, rng() * 0.384 + 0.132],
          [0.016 * rng(), 0, 0]
        )
    }
  }
}

function pier(k: Kit, z: number) {
  for (let i = 0; i < 21; i++) {
    const x = -3.775 - i * 0.386
    k.box(
      plank[i % 5],
      [x, 0.015 + rng() * 0.021, z],
      [0.369, 0.174, 3.138 + rng() * 0.164],
      [0, rng() * 0.007, 0],
      0.26
    )
    k.box('#d68659', [x - 0.151, 0.126, z], [0.024, 0.009, 2.976])
    for (const s of [-1, 1]) {
      k.tube('#644044', [x, 0.131, z + s * 1.331], 0.034, 0.037, 0.025, 6)
      k.box('#955342', [x + 0.055, 0.131, z + s * 0.695], [0.023, 0.013, 0.61 + rng() * 0.615])
    }
  }
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const x = -4.051 - i * 1.837,
        pz = z + s * 1.471
      k.tube('#744039', [x, -1.904, pz], 0.178, 0.201, 5.498, 8, [0, 0, 0], 0.464)
      k.tube('#c98351', [x, 0.874, pz], 0.184, 0.164, 0.066, 8)
      k.tube('#9e674c', [x, 0.913, pz], 0.109, 0.112, 0.024, 8)
      for (let j = 0; j < 3; j++) k.tube('#efb168', [x, 0.554 + j * 0.062, pz], 0.198, 0.199, 0.058, 8)
      if (i > 0) {
        let prev: V3 = [x, 0.596, pz]
        for (let j = 1; j <= 8; j++) {
          const q: V3 = [x + (j / 8) * 1.837, 0.596 - 0.214 * Math.sin((Math.PI * j) / 8), pz]
          k.beam('#e7ad70', prev, q, 0.044)
          prev = q
        }
      }
    }
}

function toolbox(k: Kit, x: number, z: number) {
  k.box(ink, [x, 0.07, z], [0.756, 0.134, 0.591])
  k.box('#227c80', [x, 0.314, z], [0.737, 0.398, 0.572])
  k.box(mint, [x, 0.567, z], [0.792, 0.142, 0.615])
  k.box(cream, [x, 0.463, z], [0.761, 0.074, 0.583])
  k.box(steel, [x, 0.692, z], [0.298, 0.125, 0.091])
  k.box(gold, [x + 0.384, 0.45, z], [0.042, 0.157, 0.092])
  k.tube('#ad503b', [x - 0.207, 0.828, z + 0.081], 0.054, 0.069, 0.367, 8)
  k.tube(cream, [x - 0.207, 1.024, z + 0.081], 0.059, 0.059, 0.046, 8)
}
function wheels(k: Kit, x: number, z: number) {
  for (let j = 0; j < 2; j++) {
    const y = 0.151 + j * 0.298
    k.tube(ink, [x, y, z], 0.438, 0.446, 0.278, 16)
    k.tube(steel, [x, y + 0.143, z], 0.347, 0.338, 0.034, 16)
    k.tube('#1f1626', [x, y + 0.17, z], 0.273, 0.273, 0.038, 16)
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * TAU
      k.box('#332435', [x + 0.426 * Math.sin(a), y, z + 0.426 * Math.cos(a)], [0.132, 0.266, 0.067], [0, a, 0.233])
    }
  }
}
function bunting(k: Kit, hot: Kit, a: V3, b: V3, depth: number, n: number) {
  const p = (u: number): V3 => [
    mix(a[0], b[0], u),
    mix(a[1], b[1], u) - Math.sin(Math.PI * u) * depth,
    mix(a[2], b[2], u),
  ]
  for (let i = 0; i < n; i++) {
    const q = p(i / n),
      r = p((i + 1) / n)
    k.beam(ink, q, r, 0.022)
    const [x, y, z] = p((i + 0.5) / n)
    if (i % 2 === 0) {
      k.tri(
        p((i + 0.102) / n),
        p((i + 0.9) / n),
        [x + 0.125, y - 0.431, z + 0.03],
        [red, cream, mint, gold][(i / 2) % 4]
      )
    } else {
      k.tube(ink, [x, y - 0.054, z], 0.043, 0.046, 0.124, 6)
      hot.ball('#ffdfa0', [x, y - 0.166, z], [0.071, 0.098, 0.071], [0, 0, 0], 1)
    }
  }
}

export function cove() {
  const g = new T.Group()
  g.position.set(spawn.x, 4.37, spawn.z)
  const k = new Kit(),
    hot = new Kit(),
    tiles = new Kit(),
    leaves = new Kit(),
    grasses = new Kit()
  // A small stone apron meets the tarmac. Very slight tone changes delineate each slab.
  k.box('#945441', [-1.432, -0.286, 0], [8.187, 0.491, 18.125])
  k.box('#c47c54', [-1.377, -0.043, 0], [8.021, 0.062, 18])
  for (let j = -12; j < 12; j++)
    for (let i = 0; i < 10; i++) {
      const x = -5.343 + i * 0.792,
        z = j * 0.75
      const col = blend('#d98664', '#ffbe86', rng() * 0.384 + 0.196)
      const x0 = x + 0.003,
        x1 = x + 0.789,
        z0 = z + 0.003,
        z1 = z + 0.747
      const c = shade(col, 0.951 + rng() * 0.07)
      tiles.quad([x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], c, c, col, col)
      if (rng() < 0.4) tiles.tri([x0, 0, z0], [x0, 0.003, z0 + 0.087], [x0 + 0.166, 0.003, z0], shade(c, 0.879))
    }
  for (let i = -13; i < 13; i++) {
    const z = (i + 0.5) * 0.694
    k.box(i % 4 ? '#fad291' : '#ecb57f', [2.583, -0.029, z], [0.239, 0.104, 0.679])
    if (i % 4 === 1) k.box(cream, [2.932, -0.047, z], [0.096, 0.03, 0.451])
  }

  // The foreground shoulder is planted in clumps with a path cut for the jetty.
  for (let i = 0; i < 2187; i++) {
    const x = -5.094 + rng() * 3.379,
      z = rng() * 17.682 - 8.841
    if (Math.abs(z - 2.26) < 1.539 + rng() * 0.18) continue
    const edge = -1.967 - 0.219 * Math.cos(z * 1.062) - rng() * 0.383
    if (x > edge) continue
    const h = (0.249 + rng() * 0.459) * clamp((edge - x) * 1.82, 0.346, 1.05)
    const t = rng() * TAU,
      w = 0.032 + rng() * 0.09
    const a = Math.cos(t) * w,
      b = Math.sin(t) * w
    const d = 0.17 * (rng() - 0.5)
    const c = blend('#98502c', '#ab7934', rng())
    const tip = blend('#e4973e', '#fff172', rng() * 0.815)
    grasses.tri([x - a, -0.028, z - b], [x + b + d, h, z - a + d], [x + a, -0.028, z + b], c, tip, c)
    if (i % 15 === 0) {
      const y = h + 0.155
      k.beam('#71913c', [x, 0, z], [x + d, y, z], 0.014)
      const f = i % 3 === 0 ? '#ffdc74' : '#ffe0ba'
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * TAU
        k.ball(
          i % 4 ? '#ffedc0' : '#ff7d8d',
          [x + d + Math.cos(a) * 0.049, y, Math.sin(a) * 0.049 + z],
          [0.051, 0.025, 0.034],
          [0, -a, 0]
        )
      }
      k.ball(f, [x + d, y + 0.021, z], [0.027, 0.022, 0.027])
    }
  }
  fence(k, -8.653, 0.549, -4.373)
  fence(k, 4.029, 8.597, -4.373)
  pier(k, 2.26)
  lamp(k, hot, g, -2.439, 4.954, 1.321)
  lamp(k, hot, g, -2.62, -4.53, 1.162)
  toolbox(k, -1.814, 6.478)
  wheels(k, -2.171, 7.492)
  for (const z of [-5.324, -2.536]) {
    const x = -3.688 + rng() * 0.182
    crown(leaves, [x, 0.529, z], 1.009, '#d6c546', '#557637', 308)
  }
  // Low stone breakwater built up from the water, with weathered cap stones.
  for (let i = 0; i < 58; i++) {
    const z = (rng() - 0.5) * 22
    if (Math.abs(z - 2.26) < 1.943) continue
    const x = -5.094 - rng() ** 1.352 * 2.964
    const y = -0.414 + rng() * 0.91 + (x + 5) * 0.657
    const c = blend('#45365b', '#7d5473', rng())
    const w = 0.41 + rng() * 0.877
    k.tube(c, [x, y - 2.416, z], w, w * 1.217, 4.754, 5, [0.032, rng() * 3, 0.04], 0.289)
    k.tube(blend(c, '#f6a06b', 0.127), [x, y - 0.051, z], w * 0.884, w, 0.142, 5)
  }
  // Dappled canopy frames the scene without covering the vehicle.
  for (const [x, z, h, s] of [
    [-3.757, 7.87, 3.36, 1],
    [-4.312, -8.15, 3.4, 1.04],
  ]) {
    const trunk = '#753d3e'
    k.tube(trunk, [x, 0.895, z], 0.242, 0.376, 2.673, 7, [-0.041, 0.19, 0.113], 0.439)
    for (let j = 0; j < 4; j++) {
      const t = (j * TAU) / 4 + 0.22,
        px = x + Math.sin(t) * 1.122,
        pz = z + Math.cos(t) * 1.132
      k.beam(trunk, [x - 0.127, 1.479, z], [px, h - 0.457, pz], 0.292)
      k.beam(trunk, [x, 0.673, z], [x + Math.sin(t) * 0.697, 0.089, z + Math.cos(t) * 0.698], 0.222)
      crown(
        leaves,
        [px, h - 0.162 + rng() * 0.465, pz],
        1.514 * s,
        j % 2 ? '#ffb242' : '#f8cc57',
        j % 2 ? '#af4d2d' : '#8e542d'
      )
    }
    crown(leaves, [x, h + 0.99, z], 1.891 * s, '#ffda60', '#ba4d29')
  }

  for (let i = 0; i < 102; i++) {
    const z = rng() * 17 - 8.5,
      x = -1.934 + rng() ** 2 * 3.937
    if (x > -0.33 && Math.abs(z) < 2.6) continue
    const w = 0.028 + rng() ** 3 * 0.105
    if (rng() < 0.474)
      k.ball(i % 2 ? '#ae6a50' : '#ffe0a8', [x, 0.003, z], [w, w * 0.37, w * 0.673], [0, rng() * TAU, 0])
    else
      k.box(
        ['#e5653b', '#ffa736', '#fdcf61', '#ffecaf'][i % 4],
        [x, 0.011, z],
        [w, 0.013, w * 1.69],
        [0.041, rng() * TAU, 0.026]
      )
  }
  const lightPost = (z: number) => {
    k.tube('#87413f', [-4.29, 1.57, z], 0.063, 0.079, 3.109, 7)
    k.ball(gold, [-4.29, 3.151, z], [0.112, 0.113, 0.112])
  }
  lightPost(6.76)
  lightPost(-7.821)
  bunting(k, hot, [-4.29, 3.042, 6.76], [-4.29, 3.071, -7.821], 0.627, 34)
  const shadow = contact(3.05, 2.76, 0.36)
  shadow.position.set(-2.544, 0.023, -4.539)
  g.add(
    k.mesh(),
    tiles.mesh(asphaltMaterial(), false),
    hot.mesh(unlit, false),
    leaves.mesh(),
    grasses.mesh(grassMaterial()),
    shadow
  )
  return g
}
