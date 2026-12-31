import { Kit, blend, shade } from './kit'
import { broadleaf, conifer } from './botany-forest'
import { featherPalm } from './botany-palms'
import { boulder, bush } from './botany-ground'
import { randomSeed, TAU, clamp, type V3 } from '../core/math'

const pine = '#224e4a',
  cream = '#fff3cc',
  snow = '#eefaff'
const p = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r]
const move = (v: V3, q: V3): V3 => [v[0] + q[0], v[1] + q[1], v[2] + q[2]]

// Use closed rings of folded facets for the snowy upper slopes and wind-eroded ledges.
function crag(style: number, variant: number) {
  const rng = randomSeed(830 + variant * 781 + style * 1179),
    k = new Kit()
  const n = style === 0 ? 23 : style === 1 ? 16 : 22
  const size = style === 0 ? 47 : style === 1 ? 21 : 24
  const height = (style === 0 ? 71 : style === 1 ? 48 : 48) * (0.781 + rng() * 0.472)
  const strata =
    style === 0
      ? [-0.48, 0, 0.15, 0.32, 0.411, 0.51, 0.589, 0.721, 0.824, 0.94, 1]
      : style === 1
        ? [-0.61, 0.025, 0.084, 0.159, 0.28, 0.326, 0.38, 0.681, 0.714, 0.815, 0.836, 0.967, 1]
        : [-0.67, 0.024, 0.161, 0.36, 0.411, 0.453, 0.685, 0.71, 0.759, 0.832, 0.941, 1]
  const cuts =
    style === 0
      ? [1.18, 1, 0.92, 0.752, 0.68, 0.587, 0.46, 0.35, 0.25, 0.135, 0.037]
      : style === 1
        ? [1.11, 1, 0.82, 0.84, 0.722, 0.702, 0.583, 0.531, 0.485, 0.473, 0.552, 0.533, 0.41]
        : [1.091, 1, 0.978, 0.91, 0.916, 0.784, 0.724, 0.741, 0.557, 0.46, 0.292, 0.134]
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
      const f =
        style === 0
          ? snowline * Math.sin(clamp(h) * Math.PI)
          : (style === 2 ? 0.087 : 0.052) * Math.sin(theta * 2.063 + variant)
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
            : i >= 11 || (i === 8 && j % 4 !== 0) || (i === 5 && j % 3 === 1)
              ? blend('#426243', '#8fa34b', rng())
              : blend('#3d4c5b', '#848281', rng() * 0.74 + (i % 3) * 0.107)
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
  if (style === 2) {
    // Scrubby pines take root on the ledges instead of forming a rigid belt.
    for (const level of [5, 8, 11])
      for (const root of loops[level]) {
        if (rng() > 0.43) continue
        const height = 2.17 + rng() * 2.613
        const base: V3 = [root[0], root[1] - 0.496, root[2]]
        const top: V3 = [root[0] + 0.32, root[1] + height, root[2]]
        for (let j = 0; j < 4; j++) {
          const a = (TAU * j) / 4
          const c = j % 2 ? '#346450' : '#488144'
          k.tri(
            move(base, p(a, height * 0.283, 0)),
            move(base, p(a + TAU / 4, height * 0.283, 0)),
            top,
            c,
            c,
            '#95b947'
          )
        }
      }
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
    redwood: conifer('redwood'),
    cedar: conifer('cedar'),
    fir: conifer('fir'),
    birch: broadleaf(4),
    aspen: broadleaf(5),
    frostPine: conifer('frostPine'),
    frostFir: conifer('frostFir'),
    snowRock: boulder('snow'),
    snowShrub: bush(false, true),
    snowPile: new Kit()
      .ball(snow, [0, 0.048, 0], [1.16, 0.51, 0.917], [0, 0, 0], 1, 0.355)
      .ball('#dbeeff', [0.82, 0.098, 0.36], [0.641, 0.335, 0.516]),
    snowPole: new Kit()
      .tube('#c63427', [0, 0.726, 0], 0.087, 0.09, 2.454, 8)
      .tube(cream, [0, 1.416, 0], 0.094, 0.094, 0.278, 8)
      .tube(cream, [0, 0.813, 0], 0.095, 0.095, 0.307, 8)
      .box('#ffd85b', [0, 1.964, 0], [0.331, 0.257, 0.228]),
    sandRock: boulder('sand'),
    forestRock: boulder('forest'),
    fern: fern(),
    agave: fern(true),
    dryBush: dryBrush(),
    lupine: lupine(),
    mushrooms: mushrooms(),
    datePalm: featherPalm(true),
    saguaro: saguaro(),
  }
  for (const [i, name] of ['peak', 'spire', 'granite'].entries())
    for (let j = 0; j < 3; j++) output[name + j] = crag(i, j)
  return output
}
