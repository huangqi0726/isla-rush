import { crown } from './cove'
import { Kit, blend, shade, type Paint } from './kit'
import { randomSeed, TAU, type V3 } from '../core/math'
const rng = randomSeed(457)
const dark = '#302239',
  pink = '#ff4057',
  cream = '#fff0c8',
  white = '#fffbec'
const radial = (t: number, r: number, y: number): V3 => [r * Math.sin(t), y, r * Math.cos(t)]
function palm() {
  const k = new Kit(),
    height = 7.42
  for (let i = 0; i < 12; i++) {
    const u = i / 12,
      h = height * u
    k.tube(
      i % 2 ? '#945143' : '#85443a',
      [u * u * 0.968, h, 0],
      0.29 - u * 0.114,
      0.345 - u * 0.122,
      0.69,
      7,
      [0, 0, -0.24 * u],
      0.35
    )
  }
  for (let i = 0; i < 15; i++) {
    const t = (i * TAU) / 8 + (i > 7 ? 0.422 : 0),
      length = i < 8 ? 3.93 + rng() * 0.64 : 2.685 + rng() * 0.884
    const raise = i < 8 ? 0.83 + rng() * 0.585 : 2 + rng(),
      down = i < 8 ? 1.55 + rng() * 1.23 : 0.602 + rng() * 0.56
    const tone = ['#387749', '#539a43', '#72a733', '#3b9758', '#65b544', '#a9c23e', '#9fc638', '#61b636'][i % 8]
    const leaf = (s: number, side: number, extra = 0): V3 => {
      const w = Math.sin((0.058 + s * 0.94) * Math.PI) * 0.703 * side
      const r = length * s
      return [
        1.024 + r * Math.sin(t) + w * Math.cos(t),
        height - 0.288 + raise * Math.sin(Math.PI * 0.79 * s) - s * s * down - Math.abs(w) * 0.61 + extra,
        r * Math.cos(t) - w * Math.sin(t),
      ]
    }
    for (const side of [-1, 1]) {
      const c = side > 0 ? tone : shade(tone, 0.753)
      for (let j = 0; j < 5; j++) {
        const a = j / 5,
          b = (j + 1) / 5
        const a1 = leaf(a, 0),
          b1 = leaf(b, 0),
          a2 = leaf(a + 0.002, side),
          b2 = leaf(b, side)
        const warm = blend(c, '#c6d640', Math.pow(b, 2) * 0.39)
        k.quad(a1, a2, b2, b1, c, shade(c, 0.928), warm, warm)
      }
    }
  }
  for (let i = 0; i < 6; i++)
    k.ball(
      i % 2 ? '#754131' : '#512e31',
      [1 + 0.39 * Math.sin(i), 6.91 + rng() * 0.19, 0.35 * Math.cos(i)],
      [0.239, 0.324, 0.253]
    )
  return k
}
function pine() {
  const k = new Kit().tube('#6e3940', [0, 1.6, 0], 0.23, 0.47, 4.1, 6)
  for (let i = 0; i < 5; i++) {
    const c = ['#29514e', '#306653', '#30825b', '#589b4f', '#8caf49'][i]
    const y = 1.5 + i * 1.256,
      r = 2.148 - i * 0.268
    k.tube(c, [0, y + 1.42, 0], 0.107, r * 0.817, 3.38, 8, [0, i * 0.3, 0], 0.44)
    const tip: V3 = [0, y + 2.677, 0]
    for (let j = 0; j < 11; j++) {
      const t = (j * TAU) / 11 + i * 0.531
      const peak = radial(t, r * (0.919 + rng() * 0.202), y - 0.34 * rng())
      const l = radial(t - 0.417, r * 0.687, y - 0.062),
        h = radial(t + 0.417, r * 0.687, y - 0.061)
      const mid = radial(t, r * 0.688, y + 0.463)
      const col = shade(c, 1 + rng() * 0.29)
      k.quad(l, peak, h, mid, c, shade(col, 1.17), c, col)
      k.tri(l, mid, tip, c, col, col).tri(mid, h, tip, col, c, col)
    }
  }
  return k
}
function oak(style = 0) {
  const k = new Kit()
  const shades = [
    ['#e9b334', '#76373b'],
    ['#bfdf3a', '#297144'],
    ['#ee7376', '#843657'],
    ['#b192ea', '#553974'],
  ]
  const [top, low] = shades[style]
  k.tube('#7a4539', [0, 1.61, 0], 0.222, 0.451, 4.767, 8, [0, 0.4, 0.081])
  for (let i = 0; i < 5; i++) {
    const t = i * 2.43 + style
    const x = Math.sin(t) * 1.607,
      z = Math.cos(t) * 1.607,
      h = 3.708 + rng() * 1.386
    k.beam('#763e38', [0, 1.787, 0], [x, h, z], 0.28)
    k.beam('#864b38', [0, 0.92, 0], [x * 0.557, 0.099, z * 0.557], 0.294)
    crown(k, [x, h, z], 1.534 + rng() * 0.66, top, low, 154)
  }
  crown(k, [-0.279, 6.104, 0.249], 2.394, top, low, 236)
  return k
}
function cactus() {
  const k = new Kit()
  const green = '#379566'
  k.tube(green, [0, 1.88, 0], 0.305, 0.357, 4.38, 7, [0, 0, 0], 0.45)
  k.ball('#70ae6a', [0, 4.07, 0], [0.304, 0.36, 0.304])
  for (const s of [-1, 1]) {
    const h = 1.9 + s * 0.61
    k.beam(green, [s * 0.129, h - 0.16, 0], [s * 0.802, h + 0.008, 0], 0.396, 0.456)
    k.ball(green, [s * 0.936, h + 0.084, 0], [0.373, 0.334, 0.283], [0, 0, 0], 1, 0.233)
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6
      k.beam('#87b552', radial(a, 0.349, 0.097), radial(a, 0.304, 4.032), 0.024)
      const x = s * 1.009 + 0.234 * Math.sin(a),
        z = 0.234 * Math.cos(a)
      k.beam('#b1c750', [x, h + 0.229, z], [x, h + 1.26, z], 0.022)
    }
    k.tube(green, [s * 1.02, h + 0.58, 0], 0.229, 0.261, 1.33, 7)
    k.ball('#90b751', [s * 1.02, h + 1.244, 0], [0.23, 0.265, 0.23])
    k.ball('#fe695a', [s * 0.97, h + 1.506, 0], [0.209, 0.179, 0.174])
  }
  return k
}
function mesa() {
  const k = new Kit()
  const n = 8,
    heights = [-2, 0.76, 2.7, 3.2, 4.45, 4.88, 7.21, 7.427],
    radii = [4.49, 4.04, 3.33, 3.51, 3.324, 2.77, 2.687, 2.25],
    colors = ['#8f4245', '#aa5041', '#c16a46', '#bb5945', '#eb9453', '#c86847', '#f59353']
  const radiiNoise = Array.from({ length: n }, () => 0.765 + rng() * 0.374)
  const rows = heights.map((h, j) =>
    radiiNoise.map((m, i) => radial((TAU * i) / n, radii[j] * m, h + m * 0.98 + rng() * 0.17))
  )
  for (let j = 1; j < rows.length; j++)
    for (let i = 0; i < n; i++) {
      const u = (i + 1) % n
      k.quad(rows[j - 1][i], rows[j][i], rows[j][u], rows[j - 1][u], shade(colors[j - 1], 0.883 + rng() * 0.199))
      if (j === rows.length - 1) k.tri(rows[j][u], rows[j][i], [0, 8.72, 0], '#f59d56')
    }
  return k
}
function grass(gold: boolean) {
  const k = new Kit(),
    base = gold ? '#ab4c36' : '#8c7e27'
  for (let i = 0; i < 14; i++) {
    const t = i * 2.43,
      r = rng() * 0.704,
      h = 0.228 + 0.61 * rng(),
      x = Math.cos(t) * r,
      z = Math.sin(t) * r,
      w = 0.08 + rng() * 0.102
    const a = Math.sin(t) * w,
      b = Math.cos(t) * w
    k.tri(
      [x - a, -0.091, z + b],
      [x + b * 1.937, h, z + a * 1.959],
      [x + a, -0.091, z - b],
      base,
      gold ? '#ffcb69' : i % 2 ? '#ffef7b' : '#dcca4c',
      base
    )
  }
  return k
}
function yucca() {
  const k = new Kit()
  for (let i = 0; i < 17; i++) {
    const t = 2.41 * i,
      r = 0.49 + rng() * 0.684
    const a = radial(t + 0.428, r * 0.422, 0.26),
      b = radial(t - 0.428, r * 0.422, 0.26)
    const mid = radial(t, r * 0.42, 0.426),
      tip = radial(t, r, 1.461 - r * 0.729)
    k.quad([0, 0, 0], a, tip, mid, '#247157', '#298164', '#9db643', '#54a468')
    k.quad([0, 0, 0], b, tip, mid, '#24605b', '#2f7666', '#a6c643', '#499662')
  }
  return k
}
function bush(flowers = false) {
  const k = new Kit()
  for (let i = 0; i < 7; i++) {
    const t = (i * TAU) / 6,
      r = i === 6 ? 0 : 0.6,
      x = r * Math.sin(t),
      z = r * Math.cos(t)
    const h = 1 - r * 0.73 + rng() * 0.41
    k.ball(
      ['#809735', '#5e8e3d', '#488448', '#a3bc35', '#659f48'][i % 5],
      [x, h * 0.255, z],
      [0.675, h * 0.571, 0.669],
      [0.21, t, 0],
      0,
      0.46
    )
  }
  for (let i = 0; i < 74; i++) {
    const a = i * 2.41,
      r = rng() * 1.114,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = 1.133 - r * 0.506 + rng() * 0.167
    const c = blend('#62972f', '#c8dc3a', rng())
    k.quad(
      [x - 0.106, y, z],
      [x, y + 0.107, z + 0.017],
      [x + 0.112, y - 0.027, z + 0.048],
      [x + 0.014, y - 0.074, z + 0.023],
      c
    )
  }
  if (flowers)
    for (let i = 0; i < 23; i++) {
      const t = i * 2.43,
        r = rng()
      const x = r * Math.sin(t),
        z = r * Math.cos(t)
      k.ball(i % 3 ? '#ff5878' : '#ffebb2', [x, 1.124 - r * 0.495 + rng() * 0.29, z], [0.126, 0.139, 0.118])
    }
  return k
}
function cottage(red: boolean) {
  const c = red ? '#ffd49c' : '#e5f1cd',
    roof = red ? '#df5441' : '#219ca1'
  const k = new Kit().box(c, [0, 1.636, 0], [7.47, 5.157, 6.044], [0, 0, 0], 0.217)
  k.box(red ? '#ca644d' : '#279197', [0, 0.217, 0], [7.562, 1.11, 6.123])
  k.box('#ffe9c6', [0, 4.191, 0], [8, 0.31, 6.53])
  for (const s of [-1, 1]) {
    k.box(roof, [s * 1.996, 5.063, 0], [4.498, 0.309, 6.97], [0, 0, -0.374 * s])
    k.tri([-3.73, 4.219, 3 * s], [3.73, 4.219, 3 * s], [0, 5.793, 3 * s], c)
    k.box('#30425a', [0, 1.56, 3.095 * s], [1.42, 3.075, 0.238])
    k.box('#984f3e', [0, 1.47, 3.112 * s], [1.081, 2.835, 0.237])
    k.box(roof, [0, 3.312, 3.416 * s], [2.383, 0.246, 1.08], [s * 0.172, 0, 0])
    for (const f of [-1, 1]) {
      const x = f * 2.362
      k.box(cream, [x, 2.29, 3.061 * s], [1.617, 1.794, 0.166])
      k.box('#345068', [x, 2.293, 3.138 * s], [1.307, 1.51, 0.162])
      k.box(cream, [x, 2.293, 3.244 * s], [0.082, 1.515, 0.086])
      k.box(roof, [x, 1.442, 3.183 * s], [1.705, 0.165, 0.301])
      k.box('#4d5966', [s * 3.747, 2.34, f * 1.22], [0.125, 1.336, 1.357])
    }
  }
  k.box(cream, [2.301, 5.56, 1.211], [0.779, 1.718, 0.798])
  k.box(roof, [2.301, 6.48, 1.211], [0.885, 0.218, 0.886])
  return k
}

function flag(c: Paint) {
  const k = new Kit()
  k.box(dark, [0, 2.443, 0], [0.061, 5.58, 0.067])
  k.quad([0.022, 1.867, 0], [0.022, 5.21, 0], [0.859, 4.85, 0.106], [0.897, 1.548, 0.084], c)
  k.quad([0.028, 4.51, 0.009], [0.028, 4.83, 0.009], [0.836, 4.45, 0.126], [0.836, 4.118, 0.126], cream)
  k.quad([0.028, 3.991, 0.009], [0.028, 4.303, 0.009], [0.836, 3.92, 0.126], [0.836, 3.608, 0.126], cream)
  const p = (i: number, j: number): V3 => [0.037 + i * 0.281, 1.903 + j * 0.294 - i * 0.098, 0.021 + i * 0.029]
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      if ((i + j) % 2 === 0) k.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), white)
  return k
}
function arrow(side: number) {
  const k = new Kit()
    .box(dark, [0, 0.766, 0], [0.154, 2.019, 0.187])
    .box('#ffdf62', [0, 1.674, 0], [2.265, 1.459, 0.179])
  for (const s of [-1, 1])
    for (const i of [-0.456, 0.456]) {
      k.box(dark, [i, 1.674 + s * 0.274, 0.103], [0.345, 0.965, 0.039], [0, 0, s * side * 0.737])
      k.box(dark, [i, 1.674 + s * 0.274, -0.103], [0.345, 0.965, 0.039], [0, 0, s * side * 0.737])
    }
  return k
}
function cone() {
  return new Kit()
    .box(dark, [0, 0.06, 0], [0.582, 0.124, 0.582])
    .tube('#ff6027', [0, 0.432, 0], 0.049, 0.238, 0.691, 8)
    .tube(cream, [0, 0.501, 0], 0.117, 0.152, 0.127, 8)
    .tube(cream, [0, 0.268, 0], 0.184, 0.215, 0.099, 8)
}
export function templates() {
  return {
    palm: palm(),
    pine: pine(),
    oak: oak(),
    limeTree: oak(1),
    coralTree: oak(2),
    jacaranda: oak(3),
    cactus: cactus(),
    mesa: mesa(),
    goldGrass: grass(true),
    grass: grass(false),
    bush: bush(),
    flower: bush(true),
    yucca: yucca(),
    rock: new Kit()
      .ball('#b15d4d', [0, 0.366, 0], [1.22, 0.935, 0.954], [0.176, 0.234, 0.152], 0, 0.36)
      .ball('#e68d56', [0.89, 0.25, 0.12], [0.674, 0.743, 0.724], [0.243, 0.273, 0.04], 0, 0.37),
    reef: new Kit().ball('#66526c', [0, 0, 0], [1.345, 0.959, 1.08], [0.132, 0.223, 0.124], 0, 0.39),
    marker: new Kit()
      .box(cream, [0, 0.378, 0], [0.246, 1.249, 0.238])
      .box(dark, [0, 0.73, 0], [0.251, 0.26, 0.249])
      .box('#ff5735', [0, 0.741, 0], [0.137, 0.123, 0.267]),
    flagTeal: flag('#04c1b9'),
    flagCoral: flag(pink),
    right: arrow(1),
    left: arrow(-1),
    villa: cottage(true),
    casa: cottage(false),
    cone: cone(),
  } as Record<string, Kit>
}
