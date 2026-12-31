import { randomSeed, TAU, type V3 } from '../core/math'
import { Kit, blend, shade, type Paint } from './kit'
import { addDetail, at, limb, spray } from './botany'

const trunk: V3 = [0, 0, 0]
const needleTrees = {
  pine: [9.63, 1.53, 2.17, 0.41, 5, 865],
  cedar: [10.71, 1.89, 2.97, 0.4, 4, 323],
  fir: [14.22, 2.16, 3.03, 0.42, 5, 622],
  redwood: [22.92, 8.67, 3.74, 0.838, 7, 433],
  frostPine: [12.08, 2.29, 3.31, 0.51, 5, 771],
  frostFir: [15.16, 2.97, 3.88, 0.52, 6, 418],
} as const

// Each tier is a whorl of separate branches. A common spine links the
// forked ends to the heart and carries a smaller cap of snow in the north.
export function conifer(kind: keyof typeof needleTrees) {
  const k = new Kit(),
    fine = addDetail(k)
  const [height, start, radius, girth, layers, seed] = needleTrees[kind]
  const r = randomSeed(seed),
    frozen = kind.startsWith('frost'),
    tall = kind === 'redwood'
  const bark = tall ? '#823e2b' : frozen ? '#624046' : '#643739'
  const wood = tall ? '#c76332' : '#9e6541'
  const lower = frozen ? '#17405a' : tall ? '#17443c' : '#164640'
  const upper = frozen ? '#509696' : kind === 'fir' ? '#3e996a' : '#96b347'
  limb(k, [0, -height * 0.083, 0], [0, height * 0.798, 0], girth, girth * 0.367, bark, 8)
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8
    const base = at(trunk, a, girth * (1.76 + r() * 0.47), -0.293)
    const top = at(trunk, a + 0.145, girth * 0.84, 1.386 + r() * 1.759)
    const left = at(trunk, a - 0.61, girth, 0.099),
      right = at(trunk, a + 0.61, girth, 0.07)
    k.tri(left, top, base, bark, wood, bark).tri(top, right, base, wood, bark, bark)
    for (let i = 0; i < 3; i++) {
      const u = a + i * 0.214
      const y = (tall ? 10 : 4) * (0.37 + r() * 0.622)
      const a1 = at(trunk, u, girth * (0.956 - (y / height) * 0.744), y)
      const a2 = at(trunk, u, girth, 0.012)
      const a3 = at(trunk, u + 0.067, girth * 0.959, y * 0.314)
      fine.tri(a1, a2, a3, wood, bark, i % 2 ? wood : shade(bark, 0.673))
    }
  }
  if (frozen) k.ball('#dceaf9', [0, 0.036, 0], [1.22, 0.478, 1.049], [0, 0.47, 0], 0, 0.321)
  const gap = (height - start) / (layers + 0.73)
  for (let i = 0; i < layers; i++) {
    const u = i / (layers - 1)
    const y = start + i * gap
    const width = radius * Math.pow(1 - u * 0.861, 0.68)
    const centre: V3 = [
      0.137 * Math.sin(i * 1.474),
      y + gap * (i === layers - 1 ? 1.73 : 1.21),
      0.121 * Math.cos(i * 0.711),
    ]
    const tone = blend(lower, upper, 0.04 + u * 0.698)
    const tips = blend(tone, upper, 0.324)
    const arms = (tall ? 11 : 9) - Math.round(u * 3)
    const step = TAU / arms
    for (let j = 0; j < arms; j++) {
      const a = j * step + i * 2.378 + r() * 0.104
      const d = width * (0.842 + 0.317 * r()),
        bank = step * 0.521
      const bottom: V3 = [0, y + gap * 0.187, 0]
      const pivot = at(bottom, a, d * 0.55, gap * (0.132 + r() * 0.182))
      const tip = at(bottom, a, d, -gap * (0.144 + r() * 0.243))
      const middle = at(bottom, a, d * 0.81, gap * 0.046)
      const light = shade(tips, 0.812 + r() * 0.429)
      const dark = shade(tone, 0.731)
      for (const side of [-1, 1]) {
        const wing = at(bottom, a + side * bank, d * 0.604, -0.138 * gap)
        const fork = at(bottom, a + side * bank * 0.521, d * 0.852, -(0.09 + r() * 0.216) * gap)
        const low = side > 0 ? tone : dark
        k.tri(centre, pivot, wing, tips, low, dark)
        k.tri(pivot, fork, wing, low, tips, dark)
        k.tri(pivot, middle, fork, tone, light, low)
        k.tri(middle, tip, fork, tone, light, low)
        k.tri(bottom, wing, tip, dark, low, dark)
        const needle = at(fork, a + side * 0.196, d * 0.14, -0.22)
        fine.tri(fork, needle, middle, tone, light, dark)
        fine.tri(fork, at(wing, a, d * 0.328, -0.194), pivot, low, tips, dark)
        const end = at(fork, a + side * 0.531, d * 0.094, 0.098)
        fine.tri(middle, end, at(end, a, d * 0.154, -0.351), light, low, tips)
        fine.tri(pivot, at(middle, a + side * bank, d * 0.17, 0.167), end, light, tone, low)
        if (frozen) {
          const snow = blend('#afcce6', '#fffdfa', 0.37 + r() * 0.54)
          const cap = at(pivot, a, 0.023, 0.193)
          const ridge = at(wing, a, -0.031, 0.219)
          const end = at(tip, a, -0.145, 0.189)
          k.tri(centre, cap, ridge, snow, snow, '#b7d5ea')
          k.tri(cap, end, ridge, snow, '#f3ffff', '#c8e4f4')
          k.tri(ridge, end, at(fork, a, -0.017, 0.082), '#a2c7e4', snow, '#cee0f6')
        }
      }
      const rib = at(bottom, a, d * 0.754, -0.161 * gap)
      if (j % 2 === 0 || i < 2) limb(fine, [0, y + gap * 0.423, 0], rib, 0.084, 0.026, bark, 3)
      const lowTip = at(tip, a, d * 0.049, -0.293)
      fine.tri(middle, lowTip, at(tip, a, -0.218, -0.026, 0.104), light, tips, dark)
      fine.tri(middle, lowTip, at(tip, a, -0.093, 0.028, -0.111), tone, tips, dark)
    }
  }
  return k
}

// Asymmetric foliage lobes: a dark underside, a folded outer edge and small
// sprays growing from the rim. The near and far meshes share every anchor.
function crown(k: Kit, fine: Kit, o: V3, w: number, h: number, tint: Paint, r: () => number, sides: number) {
  const low = shade(tint, 0.538)
  const highlight = blend(tint, '#fff183', 0.227)
  const base = at(o, 1, 0.118 * w, -h * 0.583)
  const peak = at(o, 2.8, r() * 0.284 * w, h * 0.923)
  const ring = Array.from({ length: sides }, (_, i) => {
    const a = ((i + r() * 0.17) * TAU) / sides
    const l = w * (0.77 + r() * 0.294)
    return {
      a,
      ridge: at(o, a, l, h * (r() * 0.473 - 0.296)),
      shoulder: at(o, a + 0.231, l * (0.59 + 0.247 * r()), h * (0.37 + 0.397 * r())),
    }
  })
  for (const [i, { ridge, shoulder, a }] of ring.entries()) {
    const next = ring[(i + 1) % sides]
    const color = shade(tint, 0.78 + r() * 0.387)
    const apron = at(ridge, a + 0.972, w * 0.232, -h * (0.173 + 0.166 * Math.sin(a * 4) ** 2))
    k.tri(base, ridge, apron, low, low, color)
    k.tri(base, apron, next.ridge, low, color, low)
    k.tri(ridge, apron, next.ridge, tint, color, low)
    k.tri(ridge, next.ridge, shoulder, low, color, highlight)
    k.tri(shoulder, next.ridge, next.shoulder, tint, color, tint)
    k.tri(peak, shoulder, next.shoulder, highlight, color, highlight)
    const lip = at(ridge, a, 0.185 * w, 0.225 * h, 0.099 * w)
    k.tri(ridge, lip, shoulder, low, color, highlight)
    k.tri(shoulder, lip, next.shoulder, tint, color, highlight)
    spray(fine, i % 2 ? shoulder : ridge, a, w * (0.329 + r() * 0.172), i % 2 ? highlight : color, 3)
    const fringe = at(ridge, a, -w * 0.121, -h * 0.267)
    fine.tri(ridge, fringe, at(ridge, a + 0.87, w * 0.177, -h * 0.19), color, low, tint)
    if (i % 2 === 0) spray(fine, fringe, a, w * 0.322, color, 3)
  }
}

const foliage = [
  ['#c75326', '#f6c234'],
  ['#29744a', '#b9ce36'],
  ['#ac3759', '#ff8d82'],
  ['#68417e', '#c59ff1'],
  ['#507b31', '#cae143'],
  ['#cb5f27', '#ffd43e'],
  ['#488245', '#ec972c'],
]
export function broadleaf(style: number) {
  const k = new Kit(),
    fine = addDetail(k)
  const rand = randomSeed(251 + style * 311)
  const silver = style === 4 || style === 5
  const dale = style === 6
  const bark = silver ? '#e4ccab' : dale ? '#784537' : '#754136'
  const [low, high] = foliage[style]
  const count = silver ? 3 : dale ? 8 : 9
  const swirl = style * 0.461
  const thickness = dale ? 0.516 : silver ? 0.243 : 0.432
  const fork: V3 = [-0.118, dale ? 3.493 : silver ? 2.302 : 2.68, 0.128]
  limb(k, [0, -0.953, 0], fork, thickness, thickness * 0.618, bark, 8)
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + swirl
    const root = at(trunk, a, thickness * (2.118 + 0.297 * rand()), -0.147)
    const top = at(trunk, a, thickness * 0.682, 0.886 + rand() * 0.461)
    k.tri(at(trunk, a - 0.617, thickness), root, top, bark, shade(bark, 0.529), bark)
    k.tri(at(trunk, a + 0.617, thickness), root, top, bark, shade(bark, 0.629), bark)
    fine.tri(root, at(root, a + 0.99, 0.153), at(top, a, 0.01, 0.315), bark, shade(bark, 0.639), shade(bark, 1.26))
  }
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + swirl
    if (silver) {
      const height = (style === 5 ? 11.57 : 9.71) * (1.03 - i * 0.135)
      const stem = at(trunk, a, 1.236, height)
      const start = at(trunk, a, 0.19, -0.761)
      limb(k, start, stem, 0.198, 0.067, bark, 5)
      for (let j = 0; j < 8; j++) {
        const u = 0.122 + j * 0.069
        const knot: V3 = [
          start[0] + (stem[0] - start[0]) * u,
          start[1] + (stem[1] - start[1]) * u,
          start[2] + (stem[2] - start[2]) * u,
        ]
        const t = j * 1.969
        const side = at(knot, t, 0.197 - u * 0.131)
        k.tri(
          at(side, t, -0.06, 0.069, 0.132),
          at(side, t, 0.032, 0.106),
          at(side, t, -0.047, -0.082, -0.116),
          '#4c3635'
        )
        fine.tri(
          at(side, t, -0.012, 0.128, 0.143),
          at(side, t, 0.012, 0.072),
          at(side, t, -0.025, 0.229, -0.081),
          '#7a584d'
        )
      }
      for (let j = 0; j < 5; j++) {
        const t = a + j * 2.399
        const o = at(stem, t, 0.947 + rand() * 0.513, j * 0.983 - 2.07)
        limb(k, at(stem, t, -0.206, -3.43), o, 0.103, 0.046, bark, 3)
        crown(k, fine, o, 1.361, 1.511 + rand() * 0.363, blend(low, high, 0.19 + rand() * 0.56), rand, 6)
      }
      continue
    }
    const spread = (dale ? 2.312 : 2.039) * (0.68 + rand() * 0.427)
    const y = (dale ? 5.657 : 4.429) + rand() * 1.32
    const elbow = at(fork, a, spread * 0.56, 0.763 + 0.146 * (i % 3))
    const o = at(trunk, a, spread, y)
    const tint = blend(low, high, rand() * 0.584 + (i % 3) * 0.115)
    limb(k, fork, elbow, 0.175, 0.128, bark, 4)
    limb(k, elbow, o, 0.138, 0.061, bark, 4)
    const secondary = at(o, a + 1.513, 1.138, 0.458)
    limb(fine, elbow, secondary, 0.081, 0.023, bark, 4)
    const size = dale ? 1.524 : 1.188 + rand() * 0.346
    crown(k, fine, o, size, size * 0.948, tint, rand, dale ? 6 : 8)
    if (i % 2 === 0) {
      const highPoint = at(o, a + Math.PI, spread * 0.531, dale ? 1.703 : 1.574)
      crown(k, fine, highPoint, size * 1.117, size, blend(tint, high, 0.75), rand, dale ? 6 : 8)
    }
  }
  if (!silver)
    crown(k, fine, [0, dale ? 8.146 : 6.59, -0.118], dale ? 2.11 : 1.848, dale ? 1.943 : 1.482, high, rand, 9)
  return k
}
