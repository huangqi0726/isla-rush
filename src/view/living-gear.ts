import { TAU, type V3 } from '../core/math'
import { Kit, shade, type Paint } from './kit'

const cream = '#fff2ce',
  ink = '#242943',
  timber = '#7d493d',
  plank = '#ca7a42',
  oak = '#e8a85d'
const coral = '#f54e32',
  gold = '#ffc530',
  teal = '#00b7af',
  cyan = '#82eaeb',
  sky = '#457fca'
const moss = '#418256',
  navy = '#273d64',
  rust = '#b13e32',
  purple = '#9554bd',
  slate = '#697691'
const across: V3 = [0, 0, Math.PI * 0.5],
  towards: V3 = [Math.PI * 0.5, 0, 0]
const both = [-1, 1]

function turf(k: Kit, w: number, d: number, wood: Paint = timber) {
  k.box(wood, [0, -0.086, 0], [w, 0.39, d], [0, 0, 0], 0.41)
  k.box(plank, [0, 0.112, 0], [w + 0.018, 0.083, d + 0.017])
}
function campCase(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  body: Paint,
  cap: Paint = ink
) {
  k.box(body, [x, y + h * 0.47, z], [w, h * 0.9, d], [0, 0, 0], 0.21)
  k.box(cap, [x, y + h * 0.943, z], [w + 0.034, 0.16 * h, d + 0.029])
  for (const f of both) {
    k.box(ink, [x + f * 0.323 * w, y + h * 0.84, z + 0.5 * d], [0.082, 0.15, 0.044])
    k.box(cream, [x + f * 0.323 * w, y + h * 0.827, z + 0.5 * d + 0.023], [0.065, 0.056, 0.03])
  }
  k.box(ink, [x, y + h * 0.493, z + 0.501 * d], [w * 0.31, h * 0.126, 0.025])
  k.box(cream, [x, y + h * 0.49, z + 0.502 * d + 0.014], [w * 0.162, h * 0.083, 0.015])
}
function parasol() {
  const k = new Kit()
  k.tube(timber, [0, 0.078, 0], 0.205, 0.39, 0.45)
  k.tube(cream, [0, 1.35, 0], 0.043, 0.064, 2.74)
  const p = (t: number, r: number, y: number): V3 => [Math.cos(t) * r, y, Math.sin(t) * r]
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      b = ((i + 1) * TAU) / 12,
      c = i % 2 ? coral : cream
    k.tri([0, 2.873, 0], p(a, 0.72, 2.67), p(b, 0.72, 2.67), c)
    k.quad(p(a, 0.72, 2.67), p(b, 0.72, 2.67), p(b, 1.423, 2.312), p(a, 1.423, 2.312), shade(c, 0.85))
    k.tri(p(a, 1.423, 2.312), p(b, 1.423, 2.312), p((a + b) * 0.5, 1.375, 2.11), c)
    if (i % 3 === 0) k.beam(plank, [0, 1.99, 0], p(a, 1.211, 2.36), 0.042)
  }
  k.ball(gold, [0, 2.89, 0], [0.09, 0.101, 0.09])
  return k
}

// A laminated board is built out of cross-sections. The stripe is part of
// the profile: both sides stay legible from the two directions of travel.
function board(k: Kit, x: number, paint: string, tilt: number, y: number) {
  const at = (a: number, b: number, d: number): V3 => [x + a + b * tilt, y + b, d]
  const cuts = [
    [0, 0.185],
    [0.25, 0.33],
    [1.22, 0.417],
    [1.51, 0.432],
    [1.72, 0.429],
    [1.84, 0.427],
    [2.66, 0.365],
    [3.07, 0.23],
    [3.26, 0.04],
  ]
  const col = [ink, paint, cream, gold, cream, paint, paint, cream]
  for (let i = 1; i < cuts.length; i++) {
    const [a, w] = cuts[i - 1],
      [b, v] = cuts[i]
    for (const sign of both) {
      const z = sign * 0.105
      k.quad(at(-w, a, z), at(w, a, z), at(v, b, z), at(-v, b, z), col[i - 1])
      k.quad(at(sign * w, a, z), at(sign * v, b, z), at(sign * v, b, -z), at(sign * w, a, -z), shade(paint, 0.65))
    }
  }
  k.beam(cream, at(0, 0.04, 0.106), at(0, 3.25, 0.106), 0.036, 0.017)
  k.tri(at(0.08, 2, 0.11), at(0.285, 2.29, 0.11), at(0.08, 2.63, 0.11), cream)
  k.tri(at(-0.08, 2, 0.11), at(-0.285, 2.29, 0.11), at(-0.08, 2.63, 0.11), ink)
}
function surf() {
  const k = new Kit()
  turf(k, 2.29, 1.15)
  for (const f of both) {
    k.beam(timber, [f * 0.92, 0.08, 0.43], [f * 0.92, 1.295, -0.21], 0.095)
    k.beam(timber, [f * 0.92, 0.08, -0.54], [f * 0.92, 1.295, -0.21], 0.095)
  }
  k.box(oak, [0, 1.132, -0.23], [2.15, 0.176, 0.143])
  board(k, -0.461, teal, -0.075, 0.15)
  board(k, 0.41, coral, 0.117, 0.213)
  k.box(timber, [0, 0.58, 0.294], [2.21, 0.133, 0.111])
  for (const f of both) k.box(cream, [f * 0.834, 0.58, 0.31], [0.097, 0.205, 0.148])
  return k
}
function landYacht() {
  const k = new Kit()
  // Three pneumatic wheels and a low sling seat. The mast leans towards
  // the stern, so the silhouette reads quite differently from a surf rack.
  for (const [x, z] of [
    [1.232, 0],
    [-0.802, 0.826],
    [-0.802, -0.826],
  ]) {
    k.tube(ink, [x, 0.24, z], 0.292, 0.292, 0.179, 9, towards)
    k.tube(cream, [x, 0.24, z], 0.154, 0.154, 0.187, 9, towards)
    k.tube(coral, [x, 0.24, z], 0.08, 0.08, 0.207, 8, towards)
  }
  for (const f of both) {
    k.beam(cream, [-0.802, 0.24, f * 0.775], [0.72, 0.366, 0], 0.085)
    k.beam(teal, [-0.802, 0.24, f * 0.775], [-0.802, 0.392, 0], 0.121)
    k.beam(ink, [0.792, 0.39, 0], [1.232, 0.24, 0.111 * f], 0.066)
  }
  k.beam(coral, [-1.14, 0.33, 0], [0.99, 0.37, 0], 0.17)
  k.ball(coral, [-0.347, 0.502, 0], [0.835, 0.247, 0.359])
  k.box(ink, [-0.483, 0.711, 0], [0.624, 0.133, 0.511])
  k.box(teal, [-0.814, 0.786, 0], [0.133, 0.486, 0.545], [0, 0, 0.3])
  k.beam(cream, [0.628, 0.33, 0], [0.301, 4.16, 0], 0.087)
  k.beam(ink, [0.536, 1.24, 0], [-1.224, 1.407, 0], 0.066)
  const strips = [
    [1.253, -1.18],
    [1.67, -1.196],
    [2.26, -1.12],
    [2.413, -1.104],
    [2.66, -1.045],
    [2.828, -0.946],
    [3.512, -0.382],
    [4.139, 0.261],
  ]
  const stripe = [teal, coral, cream, navy, cream, gold, teal]
  for (let i = 1; i < strips.length; i++) {
    const [a, x] = strips[i - 1],
      [b, z] = strips[i]
    const p = (h: number, edge: number, f: number): V3 => [
      (0.66 - h * 0.086) * (1 - f) + edge * f,
      h + Math.max(0, 2 - h) * f * 0.204,
      f === 0.5 ? 0.175 : 0,
    ]
    for (const t of [0, 0.5]) k.quad(p(a, x, t), p(a, x, t + 0.5), p(b, z, t + 0.5), p(b, z, t), stripe[i - 1])
    k.beam(cream, p(a, x, 1), p(b, z, 1), 0.035)
  }
  k.tri([0.306, 4.175, 0], [-0.39, 4.056, 0.107], [0.307, 3.96, 0], coral)
  return k
}
function cooler() {
  const k = new Kit()
  turf(k, 0.935, 0.657)
  campCase(k, 0, 0.19, 0, 0.925, 0.62, 0.63, teal, cream)
  k.tube(coral, [0.23, 1.016, 0.02], 0.101, 0.122, 0.399)
  k.tube(cream, [0.23, 1.23, 0.02], 0.104, 0.104, 0.067)
  k.tube(gold, [-0.156, 0.925, 0.139], 0.079, 0.079, 0.202)
  return k
}
function sled() {
  const k = new Kit()
  for (const f of both) {
    const z = f * 0.515
    k.box(navy, [0, 0.028, z], [2.38, 0.26, 0.128])
    k.beam(navy, [1.137, 0.032, z], [1.371, 0.31, z], 0.128)
    k.beam(navy, [1.371, 0.31, z], [1.21, 0.48, z], 0.126)
    k.beam(coral, [1.21, 0.48, z], [0.66, 0.515, z], 0.097)
    for (const s of both) k.beam(rust, [s * 0.774, 0.091, z], [s * 0.704, 0.504, z], 0.092)
    k.beam(coral, [-0.88, 0.22, z], [-1.132, 1.25, z], 0.082)
    k.beam(gold, [-0.42, 0.5, z], [-1.05, 1.022, z], 0.062)
  }
  k.box(coral, [-1.132, 1.25, 0], [0.109, 0.109, 1.14])
  for (let i = 0; i < 7; i++) k.box(i % 2 ? oak : plank, [-0.869 + i * 0.294, 0.514, 0], [0.25, 0.091, 1.285])
  campCase(k, 0.15, 0.555, 0, 1.08, 0.727, 0.823, coral, cream)
  k.tube(sky, [-0.643, 0.765, 0], 0.22, 0.22, 0.962, 9, towards)
  for (const f of both) k.tube(cream, [-0.643, 0.765, f * 0.28], 0.23, 0.23, 0.065, 9, towards)
  return k
}
function skis() {
  const k = new Kit()
  k.box(navy, [0, 0.054, 0], [1.416, 0.394, 0.676])
  for (const f of both) {
    const c = f === 1 ? coral : sky
    for (let j = 0; j < 2; j++) {
      const x = f * (0.198 + j * 0.271),
        top = x + f * 0.143
      k.beam(c, [x, 0.222, 0], [top, 2.994, 0], 0.207, 0.111)
      k.beam(c, [top, 2.986, 0], [top + 0.01 * f, 3.183, 0.163], 0.2, 0.09)
      k.ball(cream, [top + 0.01 * f, 3.183, 0.159], [0.104, 0.088, 0.054])
      for (let i = 0; i < 2; i++)
        k.box(i ? cream : gold, [top - f * 0.015, 2.62 + i * 0.147, 0.051], [0.201, 0.102, 0.023])
      k.box(ink, [x + f * 0.064, 1.42, 0.068], [0.135, 0.367, 0.16])
      k.box(cream, [x + f * 0.067, 1.554, 0.163], [0.127, 0.08, 0.038])
    }
  }
  k.box(plank, [0, 0.84, 0.11], [1.51, 0.166, 0.114])
  return k
}

function canopy(k: Kit, roof: Paint, trim: Paint, w: number, base: number, depth: number) {
  for (const f of both) {
    k.box(timber, [f * w * 0.83, base * 0.46, 0], [0.098, base * 1.13, 0.106])
    k.beam(timber, [f * w * 0.83, base, 0], [0, base + 0.51, 0], 0.098)
    for (let i = 0; i < 4; i++) {
      const z = -depth * 0.5 + i * depth * 0.25
      const color = i % 2 === 0 ? roof : trim
      k.quad(
        [0, base + 0.544, z],
        [f * w, base, z],
        [f * w, base, z + 0.25 * depth],
        [0, base + 0.544, z + 0.25 * depth],
        color
      )
      k.tri(
        [f * w, base, z],
        [f * w, base, z + 0.25 * depth],
        [f * (w - 0.053), base - 0.233, z + 0.125 * depth],
        color
      )
    }
    for (let i = 0; i < 5; i++) {
      const point = (n: number): V3 => [
        (n * 0.4 - 1) * w,
        base + (1 - Math.abs(n * 0.4 - 1)) * 0.544,
        f * depth * 0.5,
      ]
      const a = point(i),
        b = point(i + 1)
      k.quad(a, b, [b[0], b[1] - 0.174, b[2]], [a[0], a[1] - 0.174, a[2]], i % 2 === 0 ? roof : trim)
    }
  }
}
function canvas() {
  const k = new Kit()
  canopy(k, '#eb953a', cream, 1.352, 2.26, 1.75)
  k.box(teal, [0, 0.037, 0], [2.49, 0.345, 1.64])
  for (const f of both) {
    k.box(rust, [f * 0.946, 0.23, 0], [0.334, 0.082, 1.64])
    k.beam(coral, [f * 1.31, 2.27, -0.875], [f * 0.94, 0.197, -0.65], 0.073)
    k.tube(gold, [f * 0.81, 1.995, 0.382], 0.128, 0.112, 0.356)
  }
  for (let i = 0; i < 4; i++)
    k.tube(i % 2 ? purple : coral, [-0.84 + i * 0.425, 0.43, -0.38], 0.217, 0.217, 0.736, 10, towards)
  k.box(coral, [0, 1.492, -0.82], [1.898, 0.58, 0.046])
  k.box(cream, [0, 1.492, -0.858], [1.467, 0.089, 0.038])
  return k
}
function water() {
  const k = new Kit()
  turf(k, 1.14, 0.862)
  for (const f of both) {
    const x = f * 0.35,
      h = f > 0 ? 1.13 : 0.77
    k.tube(f > 0 ? sky : teal, [x, 0.151 + 0.5 * h, 0], 0.289, 0.319, h, 9)
    for (const m of [0.18, 0.8]) k.tube(cream, [x, 0.147 + h * m, 0], 0.331, 0.331, 0.092, 9)
    k.tube(ink, [x, 0.14 + h, 0], 0.29, 0.29, 0.074, 9)
    k.tube(gold, [x, 0.227 + h, 0], 0.079, 0.079, 0.11)
  }
  return k
}
function tea() {
  const k = new Kit()
  turf(k, 2.1, 1.36)
  canopy(k, teal, cream, 1.105, 2.28, 1.31)
  k.box(timber, [0, 0.486, 0], [1.935, 0.912, 0.906])
  for (let n = 0; n < 9; n++) k.box(n % 2 ? plank : oak, [-0.82 + 0.207 * n, 0.536, 0.47], [0.191, 0.747, 0.052])
  k.box(cream, [0, 1.028, 0], [2.211, 0.12, 1.18])
  k.box(coral, [0, 1.961, -0.584], [1.782, 0.49, 0.07])
  for (const f of both) k.box(cream, [f * 0.34, 1.988, -0.626], [0.52, 0.106, 0.023])
  k.tube('#d7642d', [-0.56, 1.326, 0.022], 0.213, 0.287, 0.495)
  k.beam(cream, [-0.41, 1.317, 0.066], [-0.179, 1.659, 0.078], 0.086)
  k.tube(cream, [-0.56, 1.597, 0.022], 0.24, 0.21, 0.106)
  for (let i = 0; i < 3; i++) {
    const x = 0.16 + 0.268 * i
    k.tube(i === 0 ? teal : coral, [x, 1.232, 0.22], 0.118, 0.094, 0.298, 7)
    k.tube(cream, [x, 1.396, 0.22], 0.129, 0.129, 0.043, 7)
  }
  return k
}
function carp(k: Kit, x: number, y: number, size: number, c: Paint) {
  const p = (a: number, b: number, d = 0): V3 => [x + a * size, y + b * size, d * size]
  const head = p(0.02, 0)
  k.ball(c, head, [0.44 * size, 0.19 * size, 0.185 * size], [0, 0, -0.23])
  k.tri(p(0.35, -0.064), p(0.636, 0.064), p(0.592, -0.244), c)
  k.tri(p(0, 0.115), p(0.225, 0.206), p(0.234, 0.072), c)
  for (const f of both) {
    k.ball(cream, p(-0.142, 0.016, 0.15 * f), [0.087 * size, 0.083 * size, 0.038 * size])
    k.ball(ink, p(-0.149, 0.026, 0.184 * f), [0.044 * size, 0.046 * size, 0.019 * size])
  }
  for (const i of [0, 1])
    k.tube(i ? gold : cream, p(0.064 + i * 0.147, -0.037), 0.165 * size, 0.165 * size, 0.066 * size, 8, across)
}
function koi() {
  const k = new Kit()
  k.tube(ink, [0, -0.007, 0], 0.21, 0.31, 0.66)
  k.tube(timber, [0, 2.664, 0], 0.048, 0.084, 5.341)
  k.ball(gold, [0, 5.382, 0], [0.13, 0.148, 0.13])
  for (let i = 0; i < 3; i++) {
    const v = 2.14 - i * 0.407,
      y = 4.824 - i * 0.831
    k.beam(cream, [0, y + 0.23, 0], [v * 0.29, y, 0], 0.031)
    carp(k, v * 0.717, y, v, [coral, sky, teal][i])
  }
  return k
}
function lanterns() {
  const k = new Kit()
  k.tube(ink, [0, 0, 0], 0.232, 0.358, 0.624)
  k.tube(timber, [0, 1.782, 0], 0.064, 0.094, 3.692)
  k.box(ink, [0, 3.56, 0], [1.612, 0.104, 0.163])
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.547,
      y = 3.016 - (i % 2) * 0.412
    k.box(timber, [x, (3.6 + y) / 2, 0], [0.051, 3.6 - y, 0.051])
    k.tube(i % 2 ? gold : coral, [x, y, 0], 0.236, 0.236, 0.517, 8)
    for (const f of both) {
      k.tube(ink, [x, y + f * 0.279, 0], 0.204, 0.201, 0.065, 8)
      k.tube(cream, [x, y + f * 0.175, 0], 0.243, 0.243, 0.039, 8)
    }
    k.box(gold, [x, y - 0.392, 0], [0.062, 0.2, 0.063])
  }
  return k
}

function canoe() {
  const k = new Kit()
  for (const f of both) {
    k.box(timber, [f * 0.873, 0.139, 0], [0.185, 0.711, 1.23])
    k.box(oak, [f * 0.873, 0.487, 0], [0.248, 0.135, 1.263])
  }
  const hull: [number, number, number][] = [
    [-1.71, 0.022, 0.96],
    [-1.41, 0.294, 0.694],
    [-0.78, 0.481, 0.541],
    [0, 0.55, 0.496],
    [0.78, 0.481, 0.541],
    [1.41, 0.294, 0.694],
    [1.71, 0.022, 0.96],
  ]
  for (let i = 1; i < hull.length; i++) {
    const [x1, w1, y1] = hull[i - 1],
      [x2, w2, y2] = hull[i]
    const a = (scale: number, lift: number, f: number): V3 => [x1, y1 + lift, f * w1 * scale]
    const b = (scale: number, lift: number, f: number): V3 => [x2, y2 + lift, f * w2 * scale]
    for (const f of both) {
      k.quad(a(0.25, 0, f), b(0.25, 0, f), b(1, 0.445, f), a(1, 0.445, f), rust, rust, coral, coral)
      k.beam(cream, a(0.914, 0.349, f), b(0.914, 0.349, f), 0.067, 0.053)
      k.beam(oak, a(1, 0.448, f), b(1, 0.448, f), 0.054)
    }
    k.quad(a(0.68, 0.2, 1), b(0.68, 0.2, 1), b(0.68, 0.2, -1), a(0.68, 0.2, -1), timber)
  }
  for (const f of both) k.box(oak, [f * 0.59, 0.886, 0], [0.246, 0.067, 0.957])
  k.beam(cream, [-0.89, 1.093, 0.314], [0.995, 1.085, -0.441], 0.056)
  k.ball(gold, [0.925, 1.086, -0.426], [0.311, 0.061, 0.132], [0, 0.377, 0])
  return k
}
function tent() {
  const k = new Kit()
  const edge: V3 = [1.174, -0.204, 1.021]
  for (const f of both) {
    const x = edge[0] * f
    k.quad([0, 1.97, -1.04], [0, 1.97, 1.04], [x, -0.208, 1.04], [x, -0.208, -1.04], gold, gold, coral, coral)
    k.beam(cream, [0, 1.97, 1.049], [x, 0, 1.049], 0.054)
    k.beam(cream, [0, 1.97, -1.049], [x, 0, -1.049], 0.054)
    k.tri([-edge[0], -0.203, f * 1.041], [0, 1.97, f * 1.041], [edge[0], -0.203, f * 1.041], f === 1 ? navy : rust)
    k.tri([x, -0.211, 1.05], [0, 1.89, 1.05], [0.83 * f, 0.343, 1.087], gold)
    k.box(ink, [0, 0.024, 1.041 * f], [2.29, 0.164, 0.054])
    k.tube(timber, [0, 0.991, f * 1.068], 0.042, 0.043, 2.21, 6)
  }
  k.beam(timber, [0, 2.011, -1.114], [0, 2.011, 1.114], 0.072)
  k.tri([0, 2.333, 1.044], [0.649, 2.218, 1.053], [0, 2.018, 1.044], teal)
  return k
}
function hive() {
  const k = new Kit()
  turf(k, 1.258, 1.102)
  for (let i = 0; i < 3; i++) {
    const y = 0.236 + i * 0.455
    k.box([teal, gold, '#f19e37'][i], [0, y + 0.157, 0], [1.097, 0.413, 0.989], [0, 0, 0], 0.19)
    k.box(timber, [0, y + 0.383, 0], [1.131, 0.059, 1.025])
    k.box(ink, [0, y + 0.1, 0.513], [0.436, 0.083, 0.04])
    k.box(cream, [0, y + 0.27, 0.506], [0.276, 0.078, 0.03])
    if (!i) k.box(oak, [0, y + 0.044, 0.589], [0.63, 0.057, 0.287])
  }
  for (const f of both) {
    k.tri([-0.57, 1.53, f * 0.459], [0.57, 1.53, f * 0.459], [0, 1.928, f * 0.459], cream)
    k.box(coral, [f * 0.32, 1.712, 0], [0.812, 0.085, 1.227], [0, 0, -0.56 * f])
  }
  k.tube(ink, [0, 1.66, 0.477], 0.083, 0.083, 0.042, 8, towards)
  return k
}
function fruit() {
  const k = new Kit()
  turf(k, 2.043, 1.026)
  k.box(timber, [0, 0.433, 0], [1.975, 0.695, 0.952])
  for (const f of both) {
    k.beam(cream, [f * 0.936, -0.085, -0.327], [f * 0.936, 1.955, -0.327], 0.105)
    k.box(cream, [f * 0.936, 0.931, 0.079], [0.084, 0.37, 1.04])
  }
  k.box(plank, [0, 0.794, 0.521], [1.98, 0.252, 0.067])
  k.box(moss, [0, 1.84, -0.336], [2.11, 0.53, 0.121])
  k.box(cream, [0, 1.84, -0.265], [1.417, 0.076, 0.031])
  for (let j = 0; j < 8; j++)
    k.tri(
      [j * 0.25 - 1, 1.58, -0.29],
      [j * 0.25 - 0.75, 1.58, -0.29],
      [j * 0.25 - 0.875, 1.404, -0.275],
      j % 2 ? cream : gold
    )
  for (let i = 0; i < 6; i++) {
    const x = -0.75 + 0.3 * i
    k.ball([coral, redPeach, gold, gold, moss, moss][i], [x, 0.997, -0.016], [0.198, 0.212, 0.197])
    k.ball([redPeach, coral, gold, gold, moss, moss][i], [x, 0.96, 0.31], [0.148, 0.157, 0.147])
    k.ball('#81b654', [x + 0.05, 1.219, -0.021], [0.118, 0.045, 0.067], [0, 0.42, 0.24])
  }
  k.box(cream, [0, 0.521, 0.51], [1.527, 0.105, 0.057])
  return k
}
const redPeach = '#e6384a'
function instrument() {
  const k = new Kit()
  turf(k, 1.629, 1.406)
  campCase(k, 0, 0.134, 0, 1.23, 1.07, 1.077, cream, coral)
  for (let i = 0; i < 3; i++) k.box(teal, [i * 0.229 - 0.217, 0.807, 0.554], [0.12, 0.117, 0.043])
  k.tube(ink, [0, 1.731, 0], 0.106, 0.13, 1.082)
  k.tube(gold, [0, 2.31, 0], 0.279, 0.245, 0.157)
  const rot: V3 = [0.858, 0, 0]
  k.tube(slate, [0, 2.56, 0.078], 0.982, 0.223, 0.48, 12, rot)
  k.tube(cream, [0, 2.72, 0.267], 1.013, 1.006, 0.083, 12, rot)
  for (const f of both) k.beam(slate, [f * 0.71, 2.764, 0.29], [0, 3.327, 0.935], 0.047)
  k.ball(coral, [0, 3.327, 0.935], [0.109, 0.114, 0.104])
  k.tube(ink, [-0.598, 2, -0.382], 0.039, 0.068, 3.605)
  k.tube(gold, [-0.598, 3.788, -0.382], 0.095, 0.095, 0.366)
  return k
}
function panel() {
  const k = new Kit()
  turf(k, 2.219, 1.236)
  for (const f of both) {
    k.beam(timber, [f * 0.839, -0.07, -0.452], [f * 0.839, 1.677, -0.433], 0.128)
    k.beam(slate, [f * 0.839, 0.077, -0.47], [f * 0.839, 0.825, 0.622], 0.094)
  }
  const tilt: V3 = [-0.86, 0, 0]
  k.box(cream, [0, 1.213, 0], [2.267, 1.889, 0.138], tilt)
  for (let i = -2; i < 3; i++)
    for (let j = -1; j < 2; j++)
      k.box(
        (i + j) % 2 ? '#39639f' : '#455385',
        [i * 0.435, 1.3 - j * 0.37, j * 0.43 + 0.07],
        [0.407, 0.54, 0.083],
        tilt
      )
  k.box(ink, [0, 0.349, 0.131], [0.787, 0.373, 0.523])
  k.box(gold, [0.01, 0.38, 0.417], [0.267, 0.082, 0.042])
  return k
}
function scope() {
  const k = new Kit()
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3
    const at = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r]
    k.beam(ink, at(0.887, -0.22), at(0.184, 1.591), 0.079)
    k.beam(gold, at(0.694, 0.273), at(0.184, 1.591), 0.133)
    k.beam(ink, at(0, 0.794), at(0.475, 0.794), 0.043)
  }
  k.tube(ink, [0, 1.568, 0], 0.261, 0.275, 0.247)
  k.box(teal, [0, 1.896, 0], [0.63, 0.523, 0.436])
  k.tube(cream, [0, 1.937, 0.099], 0.202, 0.203, 0.847, 9, towards)
  k.tube(ink, [0, 1.937, 0.533], 0.172, 0.172, 0.082, 9, towards)
  k.tube(cyan, [0, 1.937, 0.59], 0.132, 0.132, 0.051, 9, towards)
  k.box(coral, [-0.166, 2.205, 0], [0.146, 0.129, 0.148])
  return k
}
function pennant() {
  const k = new Kit()
  k.tube(ink, [0, 0, 0], 0.183, 0.31, 0.366)
  k.tube(cream, [0, 2.364, 0], 0.044, 0.072, 4.785)
  k.ball(gold, [0, 4.758, 0], [0.132, 0.142, 0.136])
  k.quad([0, 4.68, 0], [0.826, 4.58, 0.06], [0.864, 2.51, 0.24], [0, 2.27, 0], teal)
  k.tri([0, 2.27, 0], [0.864, 2.51, 0.24], [0.87, 1.923, 0.27], coral)
  for (let j = 0; j < 2; j++) {
    const y = 3.09 + j * 0.58
    k.quad([0.167, y, -0.066], [0.17, y + 0.223, -0.066], [0.47, y + 0.441, 0.106], [0.47, y + 0.228, 0.106], cream)
    k.quad(
      [0.47, y + 0.441, 0.106],
      [0.779, y + 0.262, 0.25],
      [0.774, y + 0.043, 0.25],
      [0.47, y + 0.228, 0.106],
      cream
    )
  }
  return k
}

function windsock() {
  const k = new Kit()
  k.tube(ink, [0, 0.043, 0], 0.171, 0.289, 0.544)
  k.tube(cream, [0, 2.085, 0], 0.058, 0.091, 4.57)
  k.ball(coral, [0, 4.361, 0], [0.114, 0.127, 0.104])
  k.beam(ink, [0, 4.045, 0], [0.45, 4.045, 0], 0.068)
  for (let i = 0; i < 5; i++) {
    const x = 0.621 + 0.326 * i,
      y = 4.026 - 0.079 * i
    k.tube(i % 2 ? cream : coral, [x, y, 0], 0.291 - i * 0.033, 0.258 - i * 0.033, 0.345, 9, [0, 0, 1.336])
  }
  return k
}

// Duplicate only the glowing features with a small offset so the matte
// housings remain visible as the shared night material fades up.
export function livingLights() {
  const lamps = new Kit(),
    beacon = new Kit(),
    scope = new Kit()
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.547,
      y = 3.016 - (i % 2) * 0.412
    lamps.tube(i % 2 ? '#ffe862' : '#ff5532', [x, y, 0], 0.242, 0.242, 0.295, 8)
    for (const f of both) lamps.tube(cream, [x, y + f * 0.175, 0], 0.247, 0.247, 0.039, 8)
  }
  beacon.tube(gold, [-0.598, 3.788, -0.382], 0.103, 0.103, 0.371)
  for (let i = 0; i < 3; i++) beacon.box(cyan, [i * 0.229 - 0.217, 0.807, 0.58], [0.124, 0.121, 0.013])
  scope.box(coral, [-0.166, 2.205, 0], [0.152, 0.136, 0.154])
  return { livingLantern: lamps, livingLab: beacon, livingScope: scope }
}

export function livingModels(): Record<string, Kit> {
  return {
    livingSurf: surf(),
    livingSail: landYacht(),
    livingSled: sled(),
    livingCanvas: canvas(),
    livingKoi: koi(),
    livingCanoe: canoe(),
    livingHive: hive(),
    livingLab: instrument(),
    livingPennant: pennant(),
    livingCooler: cooler(),
    livingSki: skis(),
    livingWater: water(),
    livingLantern: lanterns(),
    livingCamp: tent(),
    livingFruit: fruit(),
    livingPanel: panel(),
    livingParasol: parasol(),
    livingScope: scope(),
    livingTea: tea(),
    livingWindsock: windsock(),
  }
}
