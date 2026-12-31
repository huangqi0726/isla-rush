import { mix, type V3 } from '../core/math'
import { blend, shade, type Paint } from './kit'
import {
  Cut,
  brass,
  carbon,
  cream,
  flame,
  indigo,
  ivory,
  leather,
  navy,
  night,
  ochre,
  rust,
  skin,
  steel,
  type Profile,
} from './jiyao-shape'

const cut: Profile[] = [
  [0.016, 0.161, 0.114, 0, 0.006],
  [0.071, 0.158, 0.113, 0, 0.002],
  [0.138, 0.151, 0.109, 0, 0.002],
  [0.191, 0.15, 0.109, 0, 0.006],
  [0.263, 0.162, 0.116, 0, 0.003],
  [0.323, 0.167, 0.124, 0, -0.003],
  [0.369, 0.18, 0.128, 0, -0.005],
  [0.401, 0.188, 0.127, 0, -0.004],
  [0.439, 0.199, 0.118, 0, 0.003],
  [0.464, 0.194, 0.102, 0, 0.008],
  [0.479, 0.167, 0.089, 0, 0.009],
  [0.494, 0.111, 0.074, 0, 0.012],
  [0.502, 0.076, 0.062, 0, 0.011],
]

function shell(x: number, y: number, f: number, d: number): V3 {
  let i = 1
  while (i < cut.length - 1 && cut[i][0] < y) i++
  const a = cut[i - 1],
    b = cut[i]
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])))
  const w = mix(a[1], b[1], t),
    r = mix(a[2], b[2], t),
    z = mix(a[4]!, b[4]!, t)
  return [x, y, z + f * (Math.sqrt(Math.max(0.022, 1 - (x / w) ** 2)) * r + d)]
}

// The wing bars follow the curved back panel. The hooked bill is picked out
// separately so the white bird stays readable from the follow camera.
function pelican(k: Cut) {
  const patch = (p: number[], d: number): V3 => shell(p[0], p[1], 1, d)
  const mark = (c: Paint, d: number, ...p: number[][]) => {
    const points = p.map(v => patch(v, d))
    for (let i = 1; i < points.length - 1; i++) k.tri(points[0], points[i], points[i + 1], c)
  }
  for (const f of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = (0.135 - 0.018 * i) * f,
        y = 0.405 - 0.039 * i
      const a = 0.309 - 0.019 * i
      // Split the tapered feathers across the convex shoulder blade.
      k.grid(
        6,
        2,
        (u, v) => shell(mix(0.018 * f, x, u), mix(a + 0.027 * v, y + 0.012 * v, u), 1, 0.011),
        i === 2 ? flame : navy
      )
    }
    mark(navy, 0.013, [0, 0.223], [0.036 * f, 0.291], [0.016 * f, 0.336], [0, 0.351])
    mark(ochre, 0.015, [0, 0.198], [0.018 * f, 0.237], [0, 0.251])
  }
  mark(
    navy,
    0.017,
    [-0.029, 0.31],
    [-0.019, 0.38],
    [0.004, 0.401],
    [0.036, 0.393],
    [0.041, 0.37],
    [0.019, 0.353],
    [0.038, 0.283]
  )
  mark(
    cream,
    0.02,
    [-0.022, 0.311],
    [-0.011, 0.378],
    [0.002, 0.389],
    [0.028, 0.385],
    [0.035, 0.362],
    [0.011, 0.348],
    [0.023, 0.294]
  )
  mark(flame, 0.023, [0.017, 0.372], [0.086, 0.347], [0.083, 0.333], [0.025, 0.347])
  mark(ochre, 0.025, [0.017, 0.372], [0.084, 0.347], [0.039, 0.356])
  mark(navy, 0.025, [0.007, 0.378], [0.021, 0.375], [0.011, 0.367])
  mark(cream, 0.025, [-0.021, 0.328], [0.023, 0.304], [0.013, 0.276], [0, 0.26])
}

function stripe(k: Cut, c: Paint, bottom: number, top: number, extra: number) {
  for (const f of [-1, 1])
    k.grid(
      k.low ? 8 : 26,
      3,
      (u, v) => {
        const y = mix(bottom, top, v) - 0.022 * Math.sin(u * Math.PI)
        return shell((u - 0.5) * 0.32, y, f, extra)
      },
      c
    )
}

export function racingJacket(low: boolean) {
  const k = new Cut(low)
  k.profile(
    (_u, v) => (v < 0.09 ? navy : v < 0.25 ? shade(cream, 0.721) : v < 0.64 ? ivory : navy),
    cut,
    low ? 18 : 32
  )
  // Distinct yoke, off-white side piping and ballistic inserts at the waist.
  stripe(k, indigo, 0.407, 0.458, 0.004)
  stripe(k, flame, 0.401, 0.413, 0.006)
  stripe(k, cream, 0.394, 0.4, 0.006)
  for (const f of [-1, 1]) {
    for (const side of [-1, 1]) {
      k.grid(
        5,
        low ? 4 : 9,
        (u, v) => {
          const y = mix(0.05, 0.423, v)
          const x = side * mix(0.123, 0.158, v) + side * 0.014 * Math.sin((v - 0.51) * Math.PI)
          return shell(x - side * (1 - u) * (0.004 + 0.018 * Math.sin(v * Math.PI)), y, f, 0.005)
        },
        navy
      )
    }
    // Reinforced lower pockets and welted seams.
    if (!low) {
      k.sweep(
        navy,
        [
          [f * 0.122, 0.232, -0.067],
          [f * 0.094, 0.177, -0.081],
          [f * 0.043, 0.112, -0.108],
        ],
        0.008,
        0.49
      )
      k.sweep(
        ochre,
        [
          [f * 0.116, 0.213, -0.07],
          [f * 0.093, 0.174, -0.084],
          [f * 0.055, 0.128, -0.107],
        ],
        0.0026,
        0.7,
        4
      )
      for (const dx of [0, 0.009])
        k.sweep(
          '#f8ecd8',
          [
            shell(f * (0.117 + dx), 0.408, -1, 0.007),
            shell(f * (0.105 + dx), 0.445, -1, 0.008),
            shell(f * (0.086 + dx), 0.48, -1, 0.011),
            [f * (0.087 + dx), 0.499, 0.018],
            shell(f * (0.103 + dx), 0.469, 1, 0.009),
            shell(f * (0.116 + dx), 0.408, 1, 0.01),
          ],
          0.0028,
          0.64,
          4
        )
    }
  }
  k.sweep(
    night,
    cut.slice(0, -1).map(([y]) => shell(0, y, -1, 0.004)),
    0.008,
    0.42,
    5,
    1
  )
  k.profile(
    navy,
    [
      [0.035, 0.172, 0.131],
      [0.046, 0.171, 0.128],
      [0.069, 0.167, 0.122],
    ],
    28,
    false
  )
  k.profile(
    cream,
    [
      [0.044, 0.173, 0.131],
      [0.049, 0.173, 0.131],
    ],
    28,
    false
  )
  k.profile(
    skin,
    [
      [0.474, 0.066, 0.059, 0, 0.012],
      [0.513, 0.054, 0.051, 0, 0.006],
      [0.548, 0.047, 0.045, 0, 0.004],
      [0.581, 0.045, 0.044, 0, 0.003],
      [0.613, 0.047, 0.046, 0, 0.002],
      [0.641, 0.051, 0.047, 0, 0.001],
    ],
    24
  )
  k.profile(
    night,
    [
      [0.461, 0.106, 0.102],
      [0.495, 0.092, 0.082],
      [0.524, 0.078, 0.071],
    ],
    18,
    false
  )
  if (!low) {
    for (let i = 0; i < 16; i++) {
      const y = 0.112 + i * 0.019
      const pos = shell(i % 2 ? 0.0024 : -0.0024, y, -1, 0.009)
      k.box(steel, pos, [0.0064, 0.0043, 0.0032])
    }
    // Metal pull, embroidered name bars, rank stripes and club crest.
    k.box(brass, [0, 0.405, -0.141], [0.017, 0.032, 0.009])
    k.box(leather, [0, 0.379, -0.149], [0.011, 0.036, 0.006])
    for (const f of [-1, 1]) {
      const x = f * 0.073
      k.grid(10, 5, (u, v) => shell(x + 0.083 * (u - 0.5), 0.343 + 0.036 * v, -1, 0.008), navy)
      for (let j = 0; j < 3; j++) {
        const dx = x - 0.022 + j * 0.021
        k.grid(
          2,
          2,
          (u, v) => shell(dx + (u - 0.5) * 0.011 + 0.009 * v, 0.35 + 0.021 * v, -1, 0.013),
          f > 0 ? cream : j === 1 ? ochre : flame
        )
      }
    }
    k.sweep(
      flame,
      [shell(0.014, 0.292, -1, 0.006), shell(0.053, 0.299, -1, 0.006), shell(0.096, 0.311, -1, 0.006)],
      0.0036,
      0.7,
      5
    )
    pelican(k)
  }
  // Wrapped scarf with a fixed knot and a separately articulated tail.
  k.profile(
    (_u, v) => (v < 0.4 ? rust : flame),
    [
      [0.466, 0.105, 0.096, 0, 0.004],
      [0.491, 0.118, 0.094, 0, 0.006],
      [0.521, 0.103, 0.087, 0, 0.003],
      [0.543, 0.083, 0.073, 0, 0.002],
      [0.534, 0.061, 0.058],
    ],
    low ? 18 : 34,
    false
  )
  k.sweep(
    '#ff7941',
    [
      [-0.105, 0.49, 0.025],
      [-0.078, 0.484, -0.054],
      [-0.035, 0.481, -0.093],
      [0.024, 0.495, -0.096],
      [0.077, 0.515, -0.067],
      [0.098, 0.53, -0.003],
    ],
    0.013,
    0.58,
    7,
    2,
    [0, 1, 0]
  )
  k.ball(flame, [-0.089, 0.494, 0.058], [0.043, 0.036, 0.047], [0.1, 0.15, 0.22], 1)
  return k
}

export function scarfEnd() {
  const k = new Cut()
  for (let i = 0; i < 2; i++) {
    const at = (u: number, t: number): V3 => {
      const w = (u - 0.5) * (0.057 + 0.013 * t)
      const v = t * (i ? 0.202 : 0.299) + Math.abs(w) * t * 0.921
      return [
        -v * (i ? 0.623 : 0.459) + w,
        0.012 - v + 0.18 * v * Math.sin(v * 29 + i) + w * 0.379,
        v * 0.71 + w * 0.088 + 0.029 * Math.sin(36 * v + i) * t,
      ]
    }
    k.grid(5, 16, at, (u, v) => blend(i ? rust : flame, '#ff9150', Math.abs(u - 0.5) * 0.41 + v * 0.154))
    for (const edge of [0.761, 0.844])
      k.grid(
        5,
        1,
        (u, v) => {
          const p = at(u, edge + 0.022 * v)
          p[2] += 0.002
          return p
        },
        cream
      )
  }
  return k
}

export function belt() {
  const k = new Cut()
  k.profile(
    carbon,
    [
      [-0.096, 0.103, 0.078],
      [-0.056, 0.154, 0.112, 0, 0.009],
      [0.01, 0.177, 0.125, 0, 0.012],
      [0.061, 0.164, 0.114, 0, 0.009],
      [0.112, 0.145, 0.106],
    ],
    24
  )
  k.profile(
    '#332631',
    [
      [0.001, 0.181, 0.131, 0, 0.008],
      [0.048, 0.176, 0.129, 0, 0.005],
    ],
    24,
    false
  )
  k.bevel(steel, [0, 0.027, -0.129], [0.078, 0.046, 0.011], 0.004)
  k.patch(night, 0, 0.027, -0.135, 0.049, 0.025)
  for (const f of [-1, 1]) {
    k.box(navy, [f * 0.086, 0.035, 0.122], [0.024, 0.069, 0.023], [0, f * 0.386, 0])
    k.box(leather, [f * 0.111, 0.022, -0.087], [0.019, 0.064, 0.027], [0, -f * 0.54, 0])
  }
  k.box(leather, [-0.153, 0.021, -0.063], [0.041, 0.051, 0.042], [0, -0.42, 0])
  k.tube(brass, [-0.171, 0.014, -0.094], 0.013, 0.013, 0.021, 8, [Math.PI * 0.5, 0, 0])
  return k
}
