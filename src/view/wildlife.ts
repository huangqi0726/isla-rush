import { Kit, blend, shade, type Paint } from './kit'
import { randomSeed, TAU, clamp, type V3 } from '../core/math'

const pine = '#224e4a',
  bark = '#683539',
  cream = '#fff3cc',
  snow = '#eefaff'
const p = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r]
const move = (v: V3, q: V3): V3 => [v[0] + q[0], v[1] + q[1], v[2] + q[2]]

// Use closed rings of folded facets for the snowy upper slopes and wind-eroded ledges.
function crag(style: number, variant: number) {
  const rng = randomSeed(830 + variant * 781 + style * 1179),
    k = new Kit()
  const n = style === 0 ? 23 : style === 1 ? 12 : 11
  const size = style === 0 ? 47 : style === 1 ? 21 : 24
  const height = (style === 0 ? 71 : style === 1 ? 48 : 48) * (0.781 + rng() * 0.472)
  const strata =
    style === 0
      ? [-0.48, 0, 0.15, 0.32, 0.411, 0.51, 0.589, 0.721, 0.824, 0.94, 1]
      : style === 1
        ? [-0.61, 0.025, 0.084, 0.159, 0.28, 0.326, 0.38, 0.681, 0.714, 0.815, 0.836, 0.967, 1]
        : [-0.67, 0.024, 0.161, 0.425, 0.68, 0.95, 1]
  const cuts =
    style === 0
      ? [1.18, 1, 0.92, 0.752, 0.68, 0.587, 0.46, 0.35, 0.25, 0.135, 0.037]
      : style === 1
        ? [1.11, 1, 0.82, 0.84, 0.722, 0.702, 0.583, 0.531, 0.485, 0.473, 0.552, 0.533, 0.41]
        : [1.091, 1, 0.978, 0.901, 0.877, 0.724, 0.538]
  const tilt = rng() * 0.46 - 0.23
  const ring = Array.from({ length: n }, (_, j) => ({
    theta: (TAU * j) / n,
    noise: 0.712 + rng() * 0.267 + (j % 2 === 0 ? 0.028 : 0),
    snowline: (rng() - 0.5) * 0.35,
  }))
  const loops = strata.map((h, i) =>
    ring.map(({ theta, noise, snowline }) => {
      const a = theta + (rng() - 0.5) * 0.084,
        r = size * noise * cuts[i] * (0.957 + rng() * 0.094)
      const f = style === 0 ? snowline * Math.sin(clamp(h) * Math.PI) : 0.052 * Math.sin(theta * 2.063 + variant)
      return [
        Math.sin(a) * r + h * tilt * size,
        height * (h + f + (rng() - 0.5) * 0.022),
        Math.cos(a) * r + h * tilt * size,
      ] as V3
    })
  )
  const warm = [
    '#954237',
    '#b84f39',
    '#df7846',
    '#db6943',
    '#ed8b49',
    '#ffa357',
    '#bd523a',
    '#c05c42',
    '#da7541',
    '#eda556',
    '#c56137',
    '#f4994e',
    '#feb260',
  ]
  for (let i = 1; i < loops.length; i++)
    for (let j = 0; j < n; j++) {
      const a = loops[i - 1],
        b = loops[i],
        l = (j + 1) % n
      const c =
        style === 0
          ? i >= 6
            ? snow
            : i >= 5 && j % 4 === 0
              ? '#b5d6ec'
              : blend('#505d85', '#839aba', rng())
          : style === 1
            ? warm[i - 1]
            : i >= 6
              ? '#628345'
              : blend('#44505a', '#737476', rng())
      k.tri(a[j], b[j], a[l], shade(c, 0.8 + rng() * 0.265))
      k.tri(a[l], b[j], b[l], shade(c, 0.913 + rng() * 0.251))
      if (i === loops.length - 1)
        k.tri(
          b[j],
          b[l],
          [tilt * size, height * 1.029, tilt * size],
          style === 0 ? snow : style === 1 ? '#f7ac62' : '#88a853'
        )
    }
  if (style === 0) {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4,
        base = p(a, 24, 7 + rng() * 3)
      k.ball(i % 2 ? '#687b9c' : '#94abbf', base, [13 + rng() * 6, 21 + rng() * 8, 14], [0.04, a, 0.237])
      k.ball('#e4f2fb', move(base, [0, 17, 0]), [10, 9 + rng() * 5, 11], [0.16, a, 0.23])
    }
  }
  return k
}

// The snow rests on the tips and the centre of each fan of branches.
function powdered(seed: number) {
  const rng = randomSeed(seed),
    k = new Kit(),
    h = seed % 2 ? 10.76 : 14.04
  k.tube('#805040', [0, h * 0.31, 0], 0.182, 0.504, h * 0.786, 9, [0, 0, 0], 0.29)
  k.ball('#e5f3fa', [0, 0.065, 0], [1.38, 0.61, 1.33], [0, 0.47, 0], 1, 0.12)
  for (let i = 0; i < 5; i++) {
    const t = i * 0.211,
      y = h * (0.219 + t * 0.79)
    const r = (1 - 0.752 * t) * (seed % 2 ? 2.85 : 3.47)
    const tint = blend('#205367', '#5bb2ad', 0.162 * i)
    const co = blend('#bcdaf0', '#fcffff', 0.12 * i + 0.428)
    k.tube(tint, [0, y + 0.52, 0], r * 0.31, r * 0.951, 1.68, 8, [0, i * 0.68, 0], 0.42)
    k.tube(co, [0, y + 1.46, 0], i === 4 ? 0.054 : r * 0.41, r * 0.923, 2.18, 8, [0, 0.371 * i, 0], 0.18)
    for (let j = 0; j < 7; j++) {
      const a = (TAU * (j + rng() * 0.156)) / 7 + i * 1.81
      const l = r * (0.68 + rng() * 0.157)
      const dy = y + 0.235 * rng() - 0.15
      const shape: V3 = [0.416 * r, 0.516 * r + 0.168, 0.495 * r]
      k.ball(tint, p(a, l * 0.91, dy + 0.12), shape, [0.163, a, 0.04], 0, 0.55)
      k.ball(co, p(a, l, dy + 0.673), [0.434 * r, 0.408 * r + 0.061, 0.493 * r], [0.391, a, 0.1 * rng()], 0, 0.22)
      if (j % 3 === 0 && i < 4)
        k.ball('#edfaff', p(a, l + 0.271 * r, dy + 0.353), [r * 0.21, 0.373, r * 0.223], [0.238, a, 0])
    }
  }
  k.ball('#f4fdff', [0.04, h * 1.001, 0], [0.807, 1.118, 0.771], [0.052, 0.017, 0.144], 1, 0.2)
  return k
}

function aspen(v: number) {
  const k = new Kit(),
    r = randomSeed(51 + v),
    h = v ? 11.7 : 9.5
  const color = v ? '#eda936' : '#8ec846'
  for (let j = 0; j < 3; j++) {
    const a = j * 2.1
    const top = p(a, 1.36, h * (1.04 - 0.164 * j))
    k.beam('#f0dbbc', [0, -1.3, 0], top, j === 0 ? 0.37 : 0.254)
    for (let l = 0; l < 6; l++) {
      const t = 0.07 + l * 0.122
      k.box(
        '#4f3537',
        [top[0] * t, -1.24 + (1.28 + top[1]) * t, top[2] * t],
        [j === 0 ? 0.391 : 0.271, r() * 0.21 + 0.04, j === 0 ? 0.423 : 0.297],
        [0.04, 0.05, 0.06]
      )
    }
    for (let l = 0; l < 5; l++) {
      const b = l * 2.389 + a,
        q = move(top, p(b, 0.846 + r() * 0.57, l * 0.931 - 2.05))
      k.beam('#725446', move(top, [0, -3, 0]), q, 0.171)
      k.ball(
        blend(color, v ? '#ffdf42' : '#d2de44', r() * 0.65),
        q,
        [1.43, 1.443 + r(), 1.281],
        [0.38, a, 0.689],
        0,
        0.32
      )
    }
  }
  return k
}

function conifer(seed: number, frost: boolean, high = false) {
  const rng = randomSeed(seed),
    k = new Kit(),
    h = high ? 21.5 : seed % 2 ? 10.5 : 13.5
  const trunk = high ? 0.843 : 0.401
  k.tube(high ? '#883a27' : bark, [0, h * 0.352, 0], trunk * 0.371, trunk, h * 0.87, 9, [0, 0, 0], 0.47)
  for (let i = 0; i < 7; i++) {
    const t = (TAU * i) / 7
    k.tri(p(t - 0.36, trunk, 0), p(t, trunk * 1.95, -0.31), p(t + 0.08, trunk * 0.848, 3.57), bark)
    if (high)
      k.beam(i % 2 ? '#994d34' : '#643437', p(t, trunk * 0.959, 0), p(t + 0.13, trunk * 0.531, h * 0.63), 0.091)
  }
  const sections = high ? 7 : seed % 2 ? 4 : 5
  for (let i = 0; i < sections; i++) {
    const y = (high ? 0.412 : 0.156) * h + ((high ? 0.509 : 0.697) * h * i) / sections
    const r = (high ? 3.543 : 2.963) * (1 - 0.137 * i),
      height = h * (high ? 0.218 : 0.34)
    const base = frost
      ? blend('#10304b', '#377682', i * 0.133)
      : blend(seed % 2 ? '#123d3e' : '#1a4241', seed % 2 ? '#739b34' : '#31865d', i * 0.152)
    const top: V3 = [0, y + height, 0]
    k.tube(base, [0, y + height * 0.451, 0], 0.069, r * 0.94, height * 0.99, 8, [0, i * 0.518, 0], 0.399)
    const count = high ? 11 : 8
    for (let j = 0; j < count; j++) {
      const t = (TAU * j) / count + i * 2.14 + (rng() - 0.5) * 0.113
      const len = r * (0.871 + rng() * 0.371)
      const a = p(t - 0.414, r * 0.761, y + 0.092),
        b = p(t, len, y - rng() * 0.462),
        d = p(t + 0.449, r * 0.743, y + 0.128)
      const c = p(t, r * 0.764, y + height * 0.278)
      k.tri(a, b, c, base).tri(b, d, c, shade(base, 1.126))
      if (frost) {
        const col = blend('#88aacc', '#fafbff', i * 0.086 + 0.573)
        const l = p(t - 0.464, r * 0.78, y + height * 0.24),
          m = p(t, len * 0.949, y - 0.094),
          v = p(t + 0.464, r * 0.78, y + height * 0.21)
        k.tri(l, m, top, col).tri(m, v, top, shade(col, 0.938))
        if (j % 3 === 0) k.tri(l, m, p(t - 0.149, len * 0.834, y - 0.275), shade(col, 0.769))
      } else {
        k.tri(a, c, top, shade(base, 0.925)).tri(c, d, top, shade(base, 1.071))
        if (j % 3 !== 0) k.tri(c, b, p(t + 0.21, len * 0.938, y + 0.183), shade(base, 1.342))
      }
    }
    if (frost) k.tube(snow, [0, y + height * 0.724, 0], 0.061, r * 0.557, height * 0.683, 8, [0, 0.45, 0], 0.18)
  }
  if (frost) k.ball('#d3ecff', [0, 0.036, 0], [1.236, 0.531, 1.026], [0, 0, 0], 0, 0.312)
  return k
}

function boulder(type: number) {
  const k = new Kit()
  const c = ['#8799ba', '#d06f3d', '#53605b'][type]
  k.ball(c, [0, 0.236, 0], [1.477, 1.476, 1.421], [0.038, 0.331, 0.215], 0, 0.413)
  k.ball(shade(c, 0.86), [0.651, 0.166, 0.81], [0.824, 0.881, 0.776], [0.269, 0.137, 0.36], 0, 0.361)
  if (type !== 1)
    k.ball(type === 0 ? snow : '#89ac3c', [0, 1.164, 0.061], [1.308, 0.586, 1.19], [0.016, 0.331, 0.197], 1, 0.198)
  return k
}

function shrub() {
  const k = new Kit()
  for (let i = 0; i < 8; i++) {
    const t = i * 2.4
    k.beam('#6b4841', [0, 0, 0], p(t, 0.613, 0.768 + Math.sin(t) * 0.233), 0.051)
    k.ball('#397482', p(t, 0.394, 0.416), [0.349, 0.481, 0.334], [0.28, t, 0.381])
    k.ball(snow, p(t, 0.446, 0.776), [0.381, 0.191, 0.379], [0, t, 0])
    if (i % 3 === 0) k.ball('#ff5843', p(t, 0.696, 0.669), [0.126, 0.128, 0.121])
  }
  return k
}
function fern(agave = false) {
  const k = new Kit()
  for (let j = 0; j < 13; j++) {
    const t = j * 2.429,
      r = 0.674 + 0.537 * Math.sin(j * 0.72) ** 2
    const c = agave ? blend('#27816b', '#93c725', (j % 3) * 0.26) : blend('#287243', '#89b933', (j % 4) * 0.252)
    const a = p(t - 0.51, r * 0.421, 0.391),
      b = p(t + 0.51, r * 0.421, 0.391)
    const mid = p(t, r * 0.61, 0.737),
      tip = p(t, r, agave ? 1.9 - r * 0.756 : 0.383)
    k.quad([0, 0, 0], a, tip, mid, c, c, shade(c, 1.452), c)
    k.quad([0, 0, 0], b, tip, mid, shade(c, 0.78))
    if (!agave)
      for (let i = 0; i < 4; i++) {
        const a = 0.62 + i * 0.084
        k.tri(p(t, r * a, 1.312 - a), p(t + 0.257, r * (a + 0.095), 1.132 - a), p(t, r * (a + 0.117), 1.219 - a), c)
      }
  }
  return k
}
function lupine() {
  const k = new Kit()
  for (let j = 0; j < 6; j++) {
    const t = j * 2.491,
      r = j * 0.105,
      h = 0.591 + Math.cos(j * 0.817) ** 2 * 0.736
    k.beam(pine, p(t, r, 0), p(t, r + 0.244, h), 0.033)
    for (let i = 0; i < 4; i++)
      k.ball(
        blend(j % 2 ? '#c73f8c' : '#854db5', '#ffbfdc', i * 0.259),
        p(t, r + 0.214 + i * 0.02, h - 0.225 + 0.094 * i),
        [0.112 - i * 0.013, 0.11, 0.107 - i * 0.011]
      )
    k.tri([0, 0, 0], p(t, r + 0.41, h * 0.656), p(t + 0.78, r + 0.226, 0.275), '#659934')
  }
  return k
}
function mushrooms() {
  const k = new Kit()
  for (const [x, z, s] of [
    [0, 0, 1],
    [0.41, 0.25, 0.69],
    [-0.45, 0.223, 0.542],
  ]) {
    k.tube(cream, [x, 0.235 * s, z], 0.075 * s, 0.147 * s, 0.616 * s)
    k.tube('#e0452d', [x, 0.557 * s, z], 0.136 * s, 0.392 * s, 0.269 * s, 9)
    k.tube('#ffcf94', [x, 0.421 * s, z], 0.38 * s, 0.246 * s, 0.057 * s, 9)
    for (let i = 0; i < 6; i++) {
      const pos = move([x, 0.608 * s, z], p((i * TAU) / 6, 0.209 * s, 0))
      k.ball(cream, pos, [0.042 * s, 0.038 * s, 0.043 * s])
    }
  }
  return k
}
function dryBrush() {
  const k = new Kit()
  for (let j = 0; j < 10; j++) {
    const a = j * 2.399,
      v = p(a, 0.51, 0.34)
    k.beam('#985335', [0, -0.041, 0], v, 0.036)
    k.ball(j % 3 ? '#eba331' : '#edd053', v, [0.318, 0.228, 0.292], [0, a, 0.086], 0, 0.35)
    k.tri(p(a, 0.409, 0.414), p(a, 0.632, 0.804), p(a + 0.234, 0.63, 0.351), '#ffce5b')
  }
  return k
}
function palm() {
  const k = new Kit()
  k.tube('#894639', [0, 3.214, 0], 0.222, 0.522, 7.631, 9, [0, 0, 0], 0.331)
  for (let i = 0; i < 12; i++) k.tube('#ba7246', [0, i * 0.577, 0], 0.48 - i * 0.019, 0.52 - i * 0.019, 0.262, 7)
  for (let j = 0; j < 22; j++) {
    const t = (j * TAU) / 11 + j * 0.52,
      h = 7.012,
      len = 2.74 + Math.sin(t) * 0.771
    const c: Paint = j % 3 ? '#50ad44' : '#267b53'
    const a = p(t - 0.379, len * 0.51, h + 0.624),
      b = p(t + 0.379, len * 0.51, h + 0.602),
      tip = p(t, len, h + (j % 2 ? 1.697 : -1.792)),
      center = p(t, len * 0.531, h + 1.061)
    k.quad([0, h, 0], a, tip, center, c, c, '#b4d733', c)
    k.quad([0, h, 0], b, tip, center, shade(c, 0.831))
  }
  return k
}
function saguaro() {
  const k = new Kit()
  for (const [x, h, s] of [
    [0, 5.783, 0.581],
    [-1.274, 4.393, 0.326],
    [1.484, 3.22, 0.426],
  ]) {
    const y = x ? 1.66 : 0
    k.tube('#489e73', [x, (y + h) / 2, 0], s * 0.872, s, h - y + 0.223, 9, [0, 0, 0], 0.38)
    k.ball('#5faf67', [x, h, 0], [s * 0.883, s * 1.272, s * 0.883], [0, 0, 0], 1)
    for (let j = 0; j < 8; j++) {
      const t = (j * TAU) / 8
      k.beam('#95bc4f', move([x, 0, 0], p(t, s * 0.946, y)), move([x, 0, 0], p(t, s * 0.836, h)), 0.047)
    }
    if (x) k.beam('#559e63', [0, y - 0.342, 0], [x, y + 0.167, 0], s * 1.671)
    for (let j = 0; j < 5; j++)
      k.ball(j % 2 ? '#ff623a' : '#ff9386', move([x, h + s, 0], p(j * 1.256, 0.193, 0.136)), [0.139, 0.168, 0.13])
  }
  return k
}
export function terrainProps(): Record<string, Kit> {
  const output: Record<string, Kit> = {
    redwood: conifer(433, false, true),
    cedar: conifer(323, false),
    fir: conifer(622, false),
    birch: aspen(0),
    aspen: aspen(1),
    frostPine: powdered(771),
    frostFir: powdered(418),
    snowRock: boulder(0),
    snowShrub: shrub(),
    snowPile: new Kit()
      .ball(snow, [0, 0.048, 0], [1.16, 0.51, 0.917], [0, 0, 0], 1, 0.355)
      .ball('#dbeeff', [0.82, 0.098, 0.36], [0.641, 0.335, 0.516]),
    snowPole: new Kit()
      .tube('#c63427', [0, 0.726, 0], 0.087, 0.09, 2.454, 8)
      .tube(cream, [0, 1.416, 0], 0.094, 0.094, 0.278, 8)
      .tube(cream, [0, 0.813, 0], 0.095, 0.095, 0.307, 8)
      .box('#ffd85b', [0, 1.964, 0], [0.331, 0.257, 0.228]),
    sandRock: boulder(1),
    forestRock: boulder(2),
    fern: fern(),
    agave: fern(true),
    dryBush: dryBrush(),
    lupine: lupine(),
    mushrooms: mushrooms(),
    datePalm: palm(),
    saguaro: saguaro(),
  }
  for (const [i, name] of ['peak', 'spire', 'granite'].entries())
    for (let j = 0; j < 3; j++) output[name + j] = crag(i, j)
  return output
}
