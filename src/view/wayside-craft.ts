import { type V3, randomSeed, TAU } from '../core/math'
import { Kit, blend, shade } from './kit'

export const iron = '#373042',
  gold = '#e4a04a',
  cream = '#ffefc9',
  oak = '#935237',
  honey = '#d4874b',
  blue = '#287783',
  red = '#cd4738',
  glass = '#60bbbc',
  leaf = '#78994e'
export const front: V3 = [Math.PI / 2, 0, 0],
  across: V3 = [0, 0, Math.PI / 2]
export const both = [-1, 1]

export class Craft extends Kit {
  lit = new Kit()
  private rng = randomSeed(2629)

  board(x: number, y: number, z: number, w: number, d: number, paint = oak) {
    this.box(paint, [x, y, z], [w, 0.073, d], [0, 0, 0], 0.26)
    for (let i = 0; i < 3; i++) {
      const a = this.rng() - 0.5
      this.box(
        shade(paint, i === 1 ? 1.32 : 0.65),
        [x + a * w * 0.62, y + 0.037, z + (this.rng() - 0.5) * d * 0.75],
        [w * (0.073 + this.rng() * 0.245), 0.003, 0.009],
        [0, a * 0.04, 0]
      )
    }
  }
  seat(paint = oak) {
    for (const x of both) {
      for (const z of both) this.box(paint, [x * 0.61, 0.173, z * 0.246], [0.104, 0.705, 0.106], [0, 0, 0], 0.46)
      this.box(iron, [x * 0.61, 0.419, 0], [0.156, 0.082, 0.747])
    }
    this.beam(paint, [-0.61, 0.217, 0], [0.61, 0.217, 0], 0.069)
    for (let i = -1; i <= 1; i++) this.board(0, 0.49, i * 0.246, 1.622, 0.23, i ? honey : paint)
    for (const x of both)
      for (const z of both) this.tube(iron, [0.61 * x, 0.532, 0.244 * z], 0.023, 0.023, 0.013, 6)
  }
  rope(a: V3, b: V3, sag: number, w = 0.026, tint = '#e3b16e') {
    let prev = a
    for (let i = 1; i <= 8; i++) {
      const f = i / 8
      const next: V3 = [
        a[0] + f * (b[0] - a[0]),
        a[1] + f * (b[1] - a[1]) - 4 * sag * f * (1 - f),
        a[2] + f * (b[2] - a[2]),
      ]
      this.beam(tint, prev, next, w)
      prev = next
    }
  }
  loop(x: number, y: number, z: number, r: number, w: number, paint: string, accent = paint) {
    const count = w > 0.08 ? 24 : 12
    const p = (i: number, j: number): V3 => {
      const a = (i * TAU) / count,
        b = (j * TAU) / 6
      const radius = r + w * 0.534 * Math.cos(b)
      return [x + Math.sin(a) * radius, y + Math.cos(a) * radius, z + w * 0.534 * Math.sin(b)]
    }
    for (let i = 0; i < count; i++)
      for (let j = 0; j < 6; j++) {
        this.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), i % (count / 4) < count / 12 ? accent : paint)
      }
  }
  garland(x: number, y: number, z: number) {
    const p = (u: number): V3 => [x * u, y - 0.167 * (1 - u * u), z]
    this.rope(p(-1), p(1), 0.167, 0.022, iron)
    for (let i = -3; i <= 3; i++) {
      const u = i * 0.25
      const q = p(u)
      if (i % 2) {
        this.box(iron, [q[0], q[1] - 0.035, z], [0.046, 0.097, 0.046])
        this.lit.ball(shade('#ffdc73', 1.74), [q[0], q[1] - 0.103, z], [0.063, 0.082, 0.063])
      } else {
        this.tri(
          p(u - 0.091),
          p(u + 0.091),
          [q[0] + 0.018, q[1] - 0.198, z + 0.047],
          i < 0 ? red : i === 0 ? cream : glass
        )
      }
    }
  }
  // Brass shoulders, cross-guards, two nested warm lenses and a bent handle.
  lamp(x: number, y: number, z: number, metal = iron) {
    this.tube(metal, [x, y + 0.036, z], 0.141, 0.155, 0.097, 8)
    this.tube(gold, [x, y + 0.092, z], 0.14, 0.147, 0.034, 8)
    this.lit.tube('#ffa133', [x, y + 0.236, z], 0.119, 0.113, 0.273, 8)
    this.lit.tube(shade('#ffe896', 1.73), [x, y + 0.233, z], 0.121, 0.119, 0.183, 8)
    for (const s of both) {
      this.beam(metal, [x + s * 0.133, y + 0.088, z], [x + s * 0.133, y + 0.373, z], 0.026)
      this.beam(metal, [x + s * 0.103, y + 0.092, z + 0.126], [x - s * 0.103, y + 0.362, z + 0.126], 0.018)
      this.beam(metal, [x + s * 0.153, y + 0.369, z], [x + s * 0.107, y + 0.572, z], 0.021)
    }
    this.tube(metal, [x, y + 0.405, z], 0.073, 0.17, 0.1, 8)
    this.tube(gold, [x, y + 0.467, z], 0.061, 0.073, 0.054, 8)
    this.beam(metal, [x - 0.109, y + 0.572, z], [x + 0.109, y + 0.572, z], 0.02)
  }
  case(x: number, y: number, z: number, w: number, paint: string) {
    if (y < 0) this.box('#513b39', [x, y - 0.085, z], [w * 0.968, 0.188, 0.481])
    this.box(iron, [x, y + 0.067, z], [w, 0.154, 0.526])
    this.box(paint, [x, y + 0.245, z], [w, 0.357, 0.529], [0, 0, 0], 0.26)
    this.box(shade(paint, 1.36), [x, y + 0.423, z], [w + 0.019, 0.097, 0.544])
    this.box('#683f36', [x, y + 0.369, z], [w + 0.027, 0.032, 0.547])
    for (const side of both) {
      this.box('#603d39', [x + side * w * 0.315, y + 0.243, z], [0.066, 0.487, 0.563])
      this.box(gold, [x + side * w * 0.315, y + 0.332, z + 0.294], [0.091, 0.103, 0.028])
      this.box(iron, [x + side * 0.107, y + 0.519, z], [0.037, 0.109, 0.061])
    }
    this.box('#673a38', [x, y + 0.566, z], [0.25, 0.041, 0.057])
  }
  cloth(x: number, paint: string, thread: string) {
    // A woven runner turns over the front edge, with individual tassels.
    const tx = (a: number, b: number, c: string, f: number) => {
      this.quad([a, 0.537 + f, -0.354], [b, 0.537 + f, -0.354], [b, 0.537 + f, 0.376], [a, 0.537 + f, 0.376], c)
      this.quad([a, 0.537, 0.376 + f], [b, 0.537, 0.376 + f], [b, 0.192, 0.412 + f], [a, 0.192, 0.412 + f], c)
    }
    tx(x - 0.301, x + 0.301, paint, 0)
    for (const s of both) {
      tx(x + s * 0.207, x + s * 0.256, thread, 0.004)
      tx(x + s * 0.153, x + s * 0.164, thread, 0.005)
    }
    for (let i = -5; i <= 5; i++) {
      const u = x + 0.052 * i
      this.quad(
        [u - 0.013, 0.2, 0.413],
        [u + 0.013, 0.2, 0.413],
        [u + 0.008, 0.134, 0.415],
        [u - 0.011, 0.13, 0.417],
        thread
      )
    }
  }
  flask(x: number, y: number, z: number, paint = blue) {
    this.tube(paint, [x, y + 0.161, z], 0.092, 0.094, 0.327, 10)
    this.tube(cream, [x, y + 0.119, z], 0.096, 0.096, 0.036, 10)
    this.tube(iron, [x, y + 0.33, z], 0.074, 0.094, 0.046, 10)
    this.tube('#c2cbbe', [x, y + 0.399, z], 0.069, 0.07, 0.092, 10)
    this.box('#ffffda', [x + 0.032, y + 0.212, z + 0.083], [0.014, 0.091, 0.016])
  }
}

function petals(k: Kit, x: number, y: number, z: number, color: string, size: number) {
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5
    const p = (angle: number, length: number, h: number): V3 => [
      x + size * Math.sin(angle) * length,
      y + h * size,
      z + size * Math.cos(angle) * length,
    ]
    k.quad(
      [x, y, z],
      p(a - 0.53, 0.69, 0.09),
      p(a, 1, 0.286),
      p(a + 0.53, 0.62, 0.12),
      color,
      color,
      shade(color, 1.28),
      color
    )
  }
  k.tri(
    [x - size * 0.34, y + 0.013, z],
    [x, y + 0.02, z + size * 0.42],
    [x + size * 0.33, y + 0.013, z - size * 0.233],
    gold
  )
}

export function verge(kind: string, seed: number) {
  const k = new Kit(),
    rng = randomSeed(seed)
  const petalsOnly = kind === 'wayPetals',
    rock = kind === 'waySucculent',
    ferns = kind === 'wayFern',
    frost = kind === 'wayHeather'
  const start = rock ? '#6b5045' : frost ? '#5a8297' : ferns ? '#205b46' : '#778537'
  const tip = rock ? '#b1c477' : frost ? '#e6f3ff' : ferns ? '#91c65c' : '#e9d461'
  for (let i = 0; i < (petalsOnly ? 32 : 86); i++) {
    const a = TAU * rng(),
      r = Math.sqrt(rng()) * 0.481
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r
    const t = rng() * TAU,
      w = rng() * 0.031 + 0.019
    const u = Math.sin(t) * w,
      v = Math.cos(t) * w
    if (i % 4 === 0 || petalsOnly) {
      const c = petalsOnly
        ? i % 3
          ? '#ffa3b5'
          : '#fff2cd'
        : rock
          ? '#b3745b'
          : frost
            ? '#e6f5ff'
            : i % 3
              ? '#c88337'
              : '#e3b444'
      k.quad([x - u, 0.018, z - v], [x + v, 0.011, z - u], [x + u, 0.016, z + v], [x - v, 0.026, z + u], c)
      if (petalsOnly && i % 5 === 0) petals(k, x, 0.021, z, c, 0.072)
    }
    if (petalsOnly) continue
    const h = 0.114 + rng() * (ferns ? 0.316 : rock ? 0.169 : 0.235)
    k.tri(
      [x - u, -0.065, z - v],
      [x + u, -0.065, z + v],
      [x + 1.72 * v, h, z - 1.72 * u],
      start,
      start,
      blend(tip, cream, rng() * 0.31)
    )
    if (i % 11 === 0) {
      k.beam(start, [x, -0.039, z], [x + u, h + 0.091, z + v], 0.011)
      petals(k, x + u, h + 0.091, z + v, rock ? red : frost ? '#c6c0ff' : i % 2 ? '#ff8d83' : cream, 0.068)
    }
  }
  return k
}
