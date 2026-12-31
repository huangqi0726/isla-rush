import { mix, randomSeed, TAU, type V3 } from '../core/math'
import { Kit, shade, blend, type Paint } from './kit'
import type { Setpiece } from './panorama'

type Terrace = [y: number, width: number, color: Paint, shift?: number]
const both = [-1, 1]

// Each rock has its own fracture pattern. Carry its folds through successive
// strata so that the ledges and edges line up when seen from the side.
export function cliff(
  k: Kit,
  rand: () => number,
  x: number,
  z: number,
  depth: number,
  sides: number,
  rings: Terrace[]
) {
  const phase = rand() * 3
  const folds = Array.from({ length: sides }, (_, i) => {
    const a = phase + ((i + rand() * 0.31) * TAU) / sides,
      r = 0.82 + rand() * 0.23
    return { u: Math.sin(a) * r, v: Math.cos(a) * r, tint: 0.69 + rand() * 0.53, tilt: Math.sin(i * 2.913 + phase) }
  })
  let lower: V3[] = []
  for (const [j, [y, w, c, shift = 0]] of rings.entries()) {
    const crown = j === rings.length - 1
    const row = folds.map(({ u, v, tilt }): V3 => {
      const radius = w * (0.95 + Math.cos(tilt * 4.913 + j * 1.211) * 0.05)
      const lift = crown ? 0.023 : 0.099
      return [x + u * radius + shift, y + tilt * Math.min(w, Math.abs(y)) * lift, z + depth * v * radius]
    })
    if (j)
      for (let i = 0; i < sides; i++) {
        const n = (i + 1) % sides,
          light = folds[i].tint
        const low = shade(rings[j - 1][2], light),
          high = shade(c, light)
        k.tri(lower[i], lower[n], row[n], low, low, shade(high, 0.9))
        k.tri(lower[i], row[n], row[i], shade(low, 0.82), high, shade(high, 1.15))
      }
    if (j === rings.length - 1) for (let i = 1; i < sides - 1; i++) k.tri(row[0], row[i], row[i + 1], c)
    lower = row
  }
}

function wash(k: Kit, rand: () => number, x: number, z: number, r: number, depth: number) {
  const n = 27
  for (let i = 0; i < n; i++) {
    if (rand() < 0.18) continue
    const p = (j: number, w: number): V3 => [
      x + Math.sin((j * TAU) / n) * w,
      0.142 + rand() * 0.081,
      z + Math.cos((j * TAU) / n) * w * depth,
    ]
    const a = r * (1.01 + rand() * 0.08),
      w = 0.37 + rand() * 0.57
    k.quad(
      p(i, a),
      p(i + 0.96, a),
      p(i + 0.86, a + w * 0.47),
      p(i + 0.06, a + w),
      '#ebfffb',
      '#a7f8f2',
      '#8edfe3',
      '#c6f9f3'
    )
  }
}

function pine(k: Kit, r: () => number, x: number, y: number, z: number, size: number) {
  const tint = blend('#174b49', '#478545', r())
  k.tube('#68413b', [x, y + size * 0.168, z], size * 0.019, size * 0.035, size * 0.47, 5)
  for (let j = 0; j < 4; j++) {
    const height = 0.392 + j * 0.143
    k.tube(
      shade(tint, 0.73 + j * 0.15),
      [x + size * j * 0.004, y + height * size, z],
      0,
      (0.224 - j * 0.039) * size,
      size * 0.366,
      7,
      [0, r(), 0],
      0.57
    )
  }
}

export function cliffGate(): Setpiece {
  const k = new Kit(),
    rand = randomSeed(6909)
  // Axial section of the arch, including the underside of the opening.
  // Deliberately asymmetric: a long headland and a smaller detached stack.
  const cuts = [
    [-38, 9, -4, 5, -5],
    [-34, 26, -4, 8, -4],
    [-29, 40, -4, 9, -4],
    [-23, 42, -4, 10, -2],
    [-18, 43, 3, 9, -1],
    [-16, 41, 15, 6, -1],
    [-11, 37, 24, 7, 0],
    [-7, 36, 27, 6, 0],
    [1, 39, 29, 6, 0],
    [10, 38, 23, 7, 1],
    [15, 42, 22, 7, 1],
    [18, 49, 11, 8, 2],
    [20, 48, -4, 11, 2],
    [26, 44, -4, 9, 3],
    [33, 31, -4, 8, 4],
    [37, 15, -4, 7, 4],
  ]
  const colors = ['#665868', '#ad8270', '#eeae77', '#c78b61', '#ffdaa1', '#f6ce90', '#865841', '#50753c', '#99bd4e']
  const heights = [0, 0.104, 0.342, 0.395, 0.449, 0.845, 0.933, 0.963, 1]
  const point = (i: number, j: number, f: number): V3 => {
    const [x, top, base, d, z] = cuts[i]
    const level = heights[j]
    const width = [0.67, 0.861, 0.918, 0.902, 1, 0.97, 0.78, 0.78, 0.68][j]
    const seam = Math.cos(1.583 * i + j * 2.593)
    return [x + (j % 2) * 0.31 + seam * 0.748, mix(base, top, level), z + f * width * d + seam * 1.396]
  }
  const last = heights.length - 1
  for (let i = 1; i < cuts.length; i++) {
    const shadeBy = 0.73 + rand() * 0.41
    for (const f of both)
      for (let j = 1; j < heights.length; j++) {
        const a = shade(colors[j - 1], shadeBy),
          b = shade(colors[j], shadeBy)
        k.quad(point(i - 1, j - 1, f), point(i, j - 1, f), point(i, j, f), point(i - 1, j, f), a, a, b, b)
      }
    for (const j of [last, 0])
      k.quad(point(i - 1, j, 1), point(i, j, 1), point(i, j, -1), point(i - 1, j, -1), colors[j])
  }
  for (const i of [0, cuts.length - 1])
    for (let j = 1; j < heights.length; j++)
      k.quad(point(i, j - 1, 1), point(i, j - 1, -1), point(i, j, -1), point(i, j, 1), colors[j])
  for (const [x, y, z, w] of [
    [-44, 14, 3, 7],
    [-39, 29, -2, 6],
    [-34, 21, 7, 7],
    [-26, 31, 7, 5],
    [-21, 8, 10, 5],
    [39, 31, -4, 8],
    [44, 11, 4, 6],
    [25, 32, 11, 5],
    [35, 21, 11, 6],
    [29, 7, 13, 9],
  ]) {
    cliff(k, rand, x, z, 0.92, 8, [
      [-3, w, '#5a5768'],
      [y * 0.21, w * 0.91, '#bc8356'],
      [y * 0.67, w * 0.81, '#f7c182', 1],
      [y * 0.76, w * 0.82, '#c68561', 1],
      [y * 0.96, w * 0.68, '#fddfa3', 2],
      [y, w * 0.58, '#7ab35b', 2],
    ])
    wash(k, rand, x, z, w, 0.88)
  }
  for (const f of both)
    for (let j = 0; j < 19; j++) {
      const x = f * (18 + rand() * 24),
        y = rand() * 3.36,
        z = (rand() - 0.5) * 29
      k.ball(
        j % 3 ? '#a77c5d' : '#77605c',
        [x, y, z],
        [3 + rand() * 5, 1.42 + rand() * 3, 3 + rand() * 2.5],
        [rand() * 0.31, rand() * 2.27, rand() * 0.3],
        0,
        0.64
      )
    }
  for (let i = 2; i <= 13; i++) {
    const [x, y, , , z] = cuts[i]
    for (let n = 0; n < 4; n++)
      k.ball(
        n % 2 ? '#6da548' : '#497844',
        [x + rand() * 3 - 2, y - 0.23, z + (rand() - 0.5) * 6],
        [1.38 + rand() * 1.6, 0.81 + rand() * 1.05, 1.98],
        [0.1, rand(), 0.15],
        0,
        0.36
      )
  }
  return { body: k }
}

export function glacier(): Setpiece {
  const k = new Kit(),
    rand = randomSeed(49905)
  // A high, serrated hanging glacier. Broken blue ice at the waterline
  // separates its snow caps from the much paler peaks on the horizon.
  const ridge = [
    76, 103, 109, 136, 134, 141, 138, 111, 118, 143, 144, 150, 161, 163, 140, 141, 123, 101, 104, 127, 121, 124, 96,
    76, 56,
  ]
  const frost = ['#143b67', '#1d6198', '#28a5c6', '#56cfdf', '#bef6ff', '#fafffa']
  let prev: V3[][] = []
  for (const [i, y] of ridge.entries()) {
    const x = -74 + i * 6.24,
      tilt = 6.2 * Math.cos(i * 0.77),
      slit = i % 3 === 1
    const rows = both.map(f =>
      [-4, 0.43 * y, 0.76 * y, y - 17 - rand() * 6, y - 3 - rand() * 5, y].map((height, j): V3 => {
        const lip = [18, 17, 15, 13, 11, 8][j] - (slit ? 5 : 0)
        return [x + tilt * (height / y) + rand() * 1.91, height, -12 + f * (lip + rand() * 5)]
      })
    )
    if (i) {
      for (let f = 0; f < 2; f++)
        for (let j = 1; j < frost.length; j++) {
          const a = prev[f],
            b = rows[f],
            c = shade(frost[j], slit ? 0.61 : 1.06)
          k.tri(a[j - 1], a[j], b[j - 1], frost[j - 1], c, shade(frost[j - 1], 0.61))
          k.tri(b[j - 1], a[j], b[j], c, shade(c, 0.93), frost[j])
        }
      k.quad(prev[0][5], prev[1][5], rows[1][5], rows[0][5], frost[5])
    }
    if (i === 0 || i === ridge.length - 1)
      for (let j = 1; j < frost.length; j++)
        k.quad(rows[0][j - 1], rows[1][j - 1], rows[1][j], rows[0][j], frost[j])
    prev = rows
  }
  // Slabs lean in alternating directions, leaving deep vertical crevasses.
  for (const f of both)
    for (let i = 0; i < 18; i++) {
      const x = -69 + i * 8,
        z = -12 + f * (19 + Math.sin(i * 0.77) * 4.9)
      const top = 91 + 24 * Math.sin(i * 0.828 + 1.45) + rand() * 22
      const r = 6.9 + rand() * 4.66,
        tilt = rand() * 24 - 12
      cliff(k, rand, x, z, 0.86, 5, [
        [-5, r, '#15547c'],
        [9, r * 1.044, '#298caf'],
        [top * 0.68, r * 0.98, '#1398bf', tilt * 0.37],
        [top * 0.899, r * 0.82, '#54d6ef', tilt],
        [top * 0.969, r * 0.668, '#9ae7ff', tilt],
        [top, r * 0.559, '#ffffff', tilt + 1.91],
      ])
      if (f < 0) continue
      const h = 6 + rand() * 61
      cliff(k, rand, x * 0.89, z + 13, 0.812, 6, [
        [-4, r, '#127ea2'],
        [h * 0.58, r * 0.781, '#6ee8ec'],
        [h, r * 0.269, '#ecffff', 3.1],
      ])
    }
  for (let j = 0; j < 32; j++) {
    const s = 0.67 + rand() ** 2 * 5.6
    k.ball(
      '#c4fcff',
      [(rand() - 0.5) * 105, 0.28, 31 + rand() * 29],
      [s, s * 0.59, s * 1.21],
      [0.118, rand(), 0.29],
      0,
      0.71
    )
  }
  return { body: k }
}

export function forestBridge(): Setpiece {
  const k = new Kit(),
    rand = randomSeed(19224)
  for (const f of both) {
    const x = 34 * f,
      y = f === 1 ? 14 : 22
    cliff(k, rand, x, 0, 1.32, 12, [
      [-4, 22, '#26374a'],
      [4, 20, '#4e6370'],
      [5, 17, '#769177'],
      [y - 1.6, 16, '#8b8580', f],
      [y - 0.66, 16.4, '#546d3b', f],
      [y, 15.07, '#85af41', f],
    ])
    wash(k, rand, x, 0, 20.4, 1.26)
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10
      const s = (1.5 + rand()) * 2.21
      k.ball(
        '#62745e',
        [x + Math.cos(a) * 18, 0.83, Math.sin(a) * 21],
        [s, s * 0.85, s * 1.03],
        [0.24, rand(), 0.11],
        0,
        0.3
      )
      if (i % 3) pine(k, rand, x + Math.sin(a) * 10, y - 1.07, -5 + 7 * Math.cos(a), 8 + rand() * 14)
    }
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12,
        tx = x + Math.sin(a) * 15.1,
        tz = Math.cos(a) * 17.1
      const h = (0.41 + 0.59 * rand()) * y,
        w = 4.1 + 3.31 * rand()
      cliff(k, rand, tx, tz, 1, 6, [
        [-3, w, '#243742'],
        [h * 0.58, w * 0.82, '#4e5d5c', f],
        [h - 0.63, w * 0.72, '#8d7b64', f],
        [h, w * 0.652, '#70a548', f],
      ])
      if (i % 2) pine(k, rand, tx, h - 0.72, tz, 4 + rand() * 7)
    }
    pine(k, rand, x + 6 * f, y - 0.44, -2, f === 1 ? 21 : 28)
    for (const sign of both) {
      k.box('#654231', [f * 23, y + 3, sign * 1.91], [0.791, 9, 0.79])
      k.box('#ffa23a', [f * 23, y + 7.34, sign * 1.91], [0.921, 0.72, 0.931])
    }
    k.box('#763c28', [f * 23, y + 6.71, 0], [1.07, 0.697, 5.021])
  }
  const p = (j: number, f: number, h: number, sag: number): V3 => {
    const u = j / 32
    return [mix(-23, 23, u), mix(22.6, 14.6, u) + h - sag * 4 * u * (1 - u), f * 1.91]
  }
  for (let i = 0; i < 32; i++) {
    k.beam(i % 3 ? '#bb7242' : '#d28447', p(i, 0, 0, 3.72), p(i + 1, 0, 0, 3.72), 3.99, 0.413)
    for (const f of both) {
      for (const [h, sag] of [
        [6.7, 7.045],
        [1.141, 3.72],
      ])
        k.beam('#49384a', p(i, f, h, sag), p(i + 1, f, h, sag), 0.192)
      if (i % 2 === 0) k.beam('#cf9960', p(i, f, 0, 3.72), p(i, f, 6.7, 7.045), 0.153)
    }
  }
  // Ranger shelter on the lower island.
  k.box('#965032', [33, 16.11, 7], [9, 5.16, 5.45])
  k.box('#36434a', [33, 17.14, 9.75], [8.33, 1.616, 0.187])
  k.box('#763c28', [33, 14.4, 11.62], [12.06, 0.553, 4.87])
  for (let i = 0; i < 6; i++) {
    k.box('#f3bb79', [29.36 + i * 1.45, 17.14, 9.883], [0.191, 1.701, 0.11])
    k.box('#cd8a57', [27.46 + i * 2.25, 15.186, 13.8], [0.211, 1.72, 0.252])
  }
  k.box('#d0905e', [33, 16.062, 13.81], [11.972, 0.216, 0.234])
  k.box('#73483f', [29, 20.9, 8], [1.355, 4.27, 1.166])
  for (const f of both) {
    k.box('#e34628', [33 + f * 2.96, 20.116, 7], [7.12, 0.547, 7.24], [0, 0, -0.548 * f])
    k.tri([27, 18.369, 7 + f * 3.31], [39, 18.369, 7 + f * 3.31], [33, 22.041, 7 + f * 3.31], '#efb767')
  }
  return { body: k }
}

export function shipwreck(): Setpiece {
  const k = new Kit(),
    rand = randomSeed(6379)
  // Tilt the joints of neighbouring basalt columns as a group. The wreck
  // sits in a sheltered notch below the two taller fractures.
  for (const [x, z, w, top, n] of [
    [-33, -18, 22, 76, 27],
    [5, -23, 16, 45, 17],
    [43, -13, 19, 60, 23],
    [-60, 7, 12, 21, 9],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.397,
        r = w * Math.sqrt(i / n),
        u = x + Math.sin(a) * r,
        v = z + Math.cos(a) * r
      const h = top * (1 - (r / w) * 0.81) * (0.82 + 0.29 * rand()),
        radius = 4.87 + rand() * 3.27
      const rock = blend('#332940', '#63405b', rand())
      cliff(k, rand, u, v, 0.89, 6, [
        [-4, radius, '#212036'],
        [h * 0.235, radius * 0.98, shade(rock, 0.7), h * 0.049],
        [h * 0.93, radius * 0.902, rock, h * 0.19],
        [h, radius * 0.744, '#8c7680', h * 0.196],
      ])
    }
  }
  for (const f of both) {
    const point = (u: number, y: number, z: number): V3 => [
      f * (2 + u * 0.977 + y * 0.202),
      1.85 + y - u * 0.188 + z * 0.232,
      17 + z - f * u * 0.166,
    ]
    for (let j = 0; j < 7; j++) {
      const a = j * 5,
        b = a + 5
      const p = (u: number, r: number, y: number, side: number) =>
        point(u, y + Math.max(0, u - 21) * 0.239, side * r * (1 - (u / 36) ** 4))
      for (const s of both) {
        const rust = blend('#793139', '#a74c31', rand())
        k.quad(p(a, 5, -7, s), p(b, 5, -7, s), p(b, 9, 6, s), p(a, 9, 6, s), '#3e2838', '#56323c', rust, rust)
        k.quad(p(a, 9, 6, s), p(b, 9, 6, s), p(b, 9.2, 7, s), p(a, 9.2, 7, s), '#ffc978')
        k.quad(p(a, 9.2, 7, s), p(b, 9.2, 7, s), p(b, 9, 8, s), p(a, 9, 8, s), '#563947')
        k.beam('#573940', p(a, 8.87, 5.79, s), p(a, 8.95, 8.16, s), 0.348)
      }
      k.quad(p(a, 9, 7.84, -1), p(b, 9, 7.84, -1), p(b, 9, 7.84, 1), p(a, 9, 7.84, 1), '#613832')
    }
    const high = f > 0 ? 39 : 28,
      tip = point(18, high, -3)
    k.beam('#562e35', point(11, 5, 0), tip, 0.955)
    k.beam('#563a39', point(8, high * 0.72, -2), point(22, high * 0.72, -2), 0.647)
    k.beam('#3b3040', point(33, 11, 0), tip, 0.194)
    k.beam('#49303d', point(2, 8, 1), tip, 0.207)
    const shreds = f > 0 ? [8, 12, 8, 2, 4, 6, 8, 5] : [2, 5, 6, 4, 3, 7, 7, 9]
    for (let j = 1; j < shreds.length; j++) {
      const a = 8 + j * 2
      const cloth = j % 2 ? '#edbc7c' : '#d79e5e'
      k.quad(
        point(a - 2, high * 0.72, -2),
        point(a, high * 0.72, -2),
        point(a + 0.7, high * 0.72 - shreds[j], 1),
        point(a - 1.3, high * 0.72 - shreds[j - 1], 1),
        cloth,
        cloth,
        '#ab6443',
        '#c18755'
      )
    }
    for (let i = 0; i < 12; i++) {
      const x = f * (18 + rand() * 39),
        z = 22 + rand() * 14,
        r = rand() * 4.6 + 1.72
      k.ball('#47344a', [x, 0.24, z], [r, r * rand(), r], [0.171, rand(), 0.052], 0, 0.337)
      if (i % 3 === 0) wash(k, rand, x, z, r, 0.92)
    }
  }
  return { body: k }
}
