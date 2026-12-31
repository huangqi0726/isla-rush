import { randomSeed, TAU, type V3 } from '../core/math'
import { Kit, blend, shade, type Paint } from './kit'
import { addDetail, at, spray } from './botany'

const rockPalettes = {
  snow: ['#536988', '#90acc8', '#f1fbff'],
  forest: ['#303c3d', '#56665e', '#729b39'],
  sand: ['#8d4232', '#d57942', '#ffb666'],
  clay: ['#884047', '#c9694d', '#ed9a67'],
  reef: ['#3e435e', '#66647a', '#91818a'],
} as const
type Stone = keyof typeof rockPalettes

// A single set of fracture lines cuts through all the ledges. The lighter
// upper course can be snow, a cap of moss, or a layer of sun-bleached stone.
function slab(k: Kit, o: V3, width: number, h: number, kind: Stone, r: () => number, steps: number, small = false) {
  const [low, middle, high] = rockPalettes[kind]
  const row = Array.from({ length: steps }, (_, i) => ({
    a: (TAU * (i + r() * 0.273)) / steps,
    d: width * (0.815 + r() * 0.204),
    y: (r() - 0.5) * 0.158,
    lean: r() * 0.112 - 0.154,
  }))
  const foot: [number, number, Paint][] = small
    ? [
        [-0.237, 1, low],
        [0.62, 0.826, middle],
        [0.856, 0.465, high],
      ]
    : [
        [-0.57, 0.88, low],
        [0.203, 1, low],
        [0.467, 0.915, middle],
        [0.713, 0.796, middle],
        [0.826, 0.751, high],
      ]
  let last: V3[] = []
  for (const [j, [level, span, tint]] of foot.entries()) {
    const ring = row.map(({ a, d, y, lean }) => {
      const q = at(o, a, d * span, (level + y + Math.cos(a) * 0.094) * h)
      q[0] += level * lean * width
      q[2] = o[2] + (q[2] - o[2]) * 0.848
      return q
    })
    if (j)
      for (let i = 0; i < steps; i++) {
        const f = (i + 1) % steps
        const face = shade(tint, 0.76 + r() * 0.385)
        const below = shade(foot[j - 1][2], 0.882)
        k.quad(last[i], last[f], ring[f], ring[i], below, face, face, tint)
        if (j === foot.length - 1) k.tri(ring[i], ring[f], [o[0] - 0.117 * width, o[1] + h, o[2]], face, high, high)
      }
    last = ring
  }
}
export function boulder(kind: Stone) {
  const k = new Kit(),
    fine = addDetail(k)
  const seed = Object.keys(rockPalettes).indexOf(kind)
  const r = randomSeed(9817 + seed * 37)
  const low = kind === 'clay' || kind === 'reef'
  const radius = low ? 1.231 : 1.499
  const h = kind === 'reef' ? 0.951 : low ? 1.249 : 1.721
  slab(k, [0, 0, 0], radius, h, kind, r, 7)
  const angle = kind === 'clay' ? 1.44 : 0.619
  slab(k, at([0, 0, 0], angle, radius * 0.831), radius * 0.487, h * 0.549, kind, r, 5, true)
  for (let i = 0; i < 4; i++) {
    const t = angle + i * 1.641
    const base = at([0, 0, 0], t, radius * (0.868 + r() * 0.205), -0.071)
    slab(fine, base, radius * (0.153 + r() * 0.107), h * (0.109 + r() * 0.231), kind, r, 4, true)
    if (kind === 'forest') spray(fine, at(base, t, -0.151, 0.116), t, 0.388, '#659633', 4)
  }
  return k
}

// Mixed-height blades bend along their length. A few seed heads break the
// edge of the verge rather than using full flower meshes for every clump.
export function meadowGrass(gold: boolean) {
  const k = new Kit(),
    r = randomSeed(gold ? 981 : 543)
  const root = gold ? '#954932' : '#59612b'
  for (let i = 0; i < 11; i++) {
    const t = i * 2.399,
      radius = 0.674 * r()
    const o = at([0, -0.088, 0], t, radius)
    const h = 0.373 + 0.526 * r(),
      w = 0.035 + r() * 0.071
    const axis = t + (r() - 0.5) * 0.682
    const lean = 0.078 + r() * 0.267
    const tip = at(o, axis, lean, h)
    const left = at(o, axis, 0, 0, -w),
      right = at(o, axis, 0, 0, w)
    const c = blend(gold ? '#e9892e' : '#86a336', gold ? '#ffe47b' : '#ebe764', 0.32 + 0.638 * r())
    if (i % 3 === 1) k.tri(left, right, tip, root, root, c)
    else {
      const l = at(o, axis, lean * 0.286, h * 0.567, -w * 0.676)
      const u = at(o, axis, lean * 0.286, h * 0.567, w * 0.676)
      k.quad(left, right, u, l, root, root, c, shade(c, 0.791))
      k.tri(l, u, tip, c, shade(c, 0.891), blend(c, '#fff2af', 0.538))
    }
    if (i % 5 === 0) {
      const a = at(tip, axis, 0.043, 0.089, -0.037)
      const b = at(tip, axis, 0.046, 0.079, 0.043)
      k.quad(tip, a, at(tip, axis, 0.067, 0.163), b, c, '#ffdc8a', '#fff0a5', c)
    }
  }
  return k
}

export function bush(flowers = false, snow = false) {
  const k = new Kit(),
    fine = addDetail(k),
    r = randomSeed(flowers ? 481 : snow ? 781 : 433)
  const origin: V3 = [0, 0, 0]
  const root = snow ? '#254b61' : '#205447'
  const height = snow ? 0.923 : 1.024
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399,
      d = i < 6 ? 0.572 + r() * 0.252 : r() * 0.246
    const h = height - d * 0.503 + r() * 0.201
    const tip = at(origin, a, d, h)
    const front = at(origin, a, d + 0.41, h * 0.314)
    const left = at(origin, a - 0.836, d + 0.168, h * 0.447)
    const right = at(origin, a + 0.821, d + 0.154, h * 0.503)
    const c = blend(snow ? '#236074' : '#338343', snow ? '#4d9282' : '#b5cb38', r())
    k.tri(origin, left, front, root, root, c)
    k.tri(origin, front, right, root, c, root)
    k.tri(left, tip, front, root, c, c)
    k.tri(front, tip, right, c, c, root)
    k.tri(tip, left, at(origin, a, 0, h * 0.471), c, root, root)
    k.tri(tip, right, at(origin, a, 0, h * 0.471), c, root, root)
    spray(k, at(tip, a, -0.092, -0.143), a, 0.409, c, 5)
    spray(fine, at(front, a, -0.159), a, 0.291, c, 5)
    if (snow) {
      k.ball('#e2f3fc', at(tip, a, 0, -0.04), [0.435, 0.184, 0.434], [0.185, a, 0], 0, 0.261)
      if (i % 3 === 0) k.ball('#ff4852', at(tip, a, 0.306, -0.141), [0.132, 0.119, 0.113])
    }
    if (!flowers) continue
    for (let j = 0; j < 2; j++) {
      const t = a + j * 0.751
      const o = at(tip, t, 0.051 + j * 0.193, 0.107)
      k.quad(
        at(tip, t, -0.07, -0.093, -0.022),
        at(tip, t, -0.07, -0.093, 0.022),
        at(o, t, 0, 0, 0.018),
        at(o, t, 0, 0, -0.018),
        root,
        c,
        c,
        c
      )
      const tint = i % 3 ? '#ff5368' : '#fff09c'
      const middle = at(o, t, 0.034, 0.048)
      for (let f = 0; f < 5; f++) {
        const petal = (f * TAU) / 5
        const edge = at(o, petal, 0.138, 0.036 + r() * 0.04)
        k.tri(o, at(o, petal - 0.498, 0.105, 0.091), edge, '#eca328', tint, tint)
        k.tri(o, edge, at(o, petal + 0.421, 0.107, 0.061), '#ee7c3b', tint, blend(tint, '#fff3dc', 0.461))
      }
      fine.tri(at(o, t, 0.053, 0.034, -0.05), middle, at(o, t, 0.057, 0.071, 0.072), '#ffb321')
    }
  }
  return k
}
