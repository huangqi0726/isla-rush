import { TAU, type V3 } from '../core/math'
import { shade } from './kit'
import { Cut, brass, carbon, cream, flame, indigo, ivory, leather, navy, night, ochre, steel } from './jiyao-shape'

// Bone-local coordinates run down -Y. The kinematic solver only stretches
// this nominal rest length where a planted foot is on a steep slope.
export const thighLength = 0.452,
  shinLength = 0.437,
  upperLength = 0.299,
  foreLength = 0.252
const toward: V3 = [Math.PI / 2, 0, 0]
const rubber = '#161823',
  seam = '#596077'

export function leg(side: number) {
  const f = side,
    k = new Cut(),
    lower = new Cut()
  k.profile(
    (_u, v) => shade(carbon, 0.76 + 0.38 * v),
    [
      [-thighLength - 0.031, 0.047, 0.053],
      [-0.437, 0.061, 0.062],
      [-0.406, 0.066, 0.071],
      [-0.377, 0.063, 0.068, 0, 0.004],
      [-0.366, 0.069, 0.071, 0, 0.005],
      [-0.354, 0.066, 0.064, 0, 0.007],
      [-0.31, 0.069, 0.076, 0, 0.008],
      [-0.224, 0.079, 0.087, 0, 0.01],
      [-0.111, 0.091, 0.101, 0, 0.013],
      [-0.044, 0.09, 0.116, 0, 0.011],
      [0.015, 0.088, 0.106, 0, 0.009],
      [0.058, 0.051, 0.061],
    ],
    18
  )
  k.sweep(
    seam,
    [
      [f * 0.083, 0.013, 0],
      [f * 0.091, -0.107, 0],
      [f * 0.077, -0.244, 0],
      [f * 0.064, -0.374, 0],
    ],
    0.0038,
    0.61,
    5
  )
  k.ball('#333746', [0, -0.431, -0.027], [0.058, 0.071, 0.051], [-0.112, 0, 0], 1)
  k.sweep(
    '#465064',
    [
      [-0.049, -0.416, -0.053],
      [0, -0.425, -0.078],
      [0.049, -0.416, -0.053],
    ],
    0.0024,
    0.92,
    4
  )
  k.sweep(
    '#5b6674',
    [
      [-0.051, -0.389, -0.05],
      [0, -0.394, -0.072],
      [0.051, -0.389, -0.05],
    ],
    0.0024,
    0.92,
    4
  )
  // Gusseted map pocket on the outside of the thigh.
  k.bevel('#323748', [f * 0.077, -0.19, -0.006], [0.047, 0.165, 0.129], 0.009)
  k.box('#485065', [f * 0.097, -0.128, -0.006], [0.017, 0.045, 0.136], [0, 0, -f * 0.132])
  k.box(cream, [f * 0.107, -0.171, -0.021], [0.009, 0.051, 0.022])
  k.box(flame, [f * 0.109, -0.201, -0.021], [0.009, 0.016, 0.022])
  lower.profile(carbon, [
    [-shinLength, 0.046, 0.044],
    [-0.391, 0.05, 0.046],
    [-0.284, 0.05, 0.053],
    [-0.204, 0.059, 0.067, 0, 0.012],
    [-0.138, 0.064, 0.071, 0, 0.012],
    [-0.071, 0.055, 0.06],
    [-0.035, 0.057, 0.058],
    [0.002, 0.059, 0.064],
    [0.043, 0.044, 0.04],
  ])
  lower.profile(
    '#3c4354',
    [
      [-0.259, 0.057, 0.061],
      [-0.225, 0.061, 0.068, 0, 0.01],
    ],
    14,
    false
  )
  lower.sweep(
    seam,
    [
      [f * 0.057, -0.012, 0],
      [f * 0.062, -0.124, 0.013],
      [f * 0.049, -0.243, 0.011],
    ],
    0.003,
    0.6,
    5
  )
  return { thigh: k, shin: lower }
}

// Sole extends 73 mm behind the ankle and 182 mm forward. Its underside
// is sampled by the foot solver at heel, ball and toe on both edges.
export const soleHeight = 0.084
export const soleSamples: V3[] = []
const footprint = [
  [0, -0.186],
  [0.033, -0.181],
  [0.051, -0.153],
  [0.055, -0.086],
  [0.045, -0.012],
  [0.044, 0.042],
  [0.031, 0.069],
  [0, 0.074],
  [-0.031, 0.069],
  [-0.044, 0.042],
  [-0.046, -0.012],
  [-0.055, -0.086],
  [-0.051, -0.153],
  [-0.033, -0.181],
]
for (const [x, z] of footprint) soleSamples.push([x, -soleHeight, z])
export function boot(side: number) {
  const k = new Cut()
  const point = (i: number, w: number, y: number): V3 => {
    const [x, z] = footprint[i % footprint.length]
    return [x * w, y, z * w]
  }
  const bands = [
    [-soleHeight, 1, rubber] as const,
    [-0.068, 1.02, rubber] as const,
    [-0.06, 1.011, ivory] as const,
    [-0.041, 0.998, navy] as const,
    [-0.014, 0.942, navy] as const,
  ]
  for (let i = 0; i < footprint.length; i++) {
    for (let j = 1; j < bands.length; j++) {
      const [a, w, c] = bands[j - 1],
        [b, r] = bands[j]
      k.quad(point(i, w, a), point(i + 1, w, a), point(i + 1, r, b), point(i, r, b), c)
    }
    k.tri([0, -soleHeight, 0], point(i, 1, -soleHeight), point(i + 1, 1, -soleHeight), rubber)
    k.tri([0, 0.026, -0.093], point(i, 0.942, -0.014), point(i + 1, 0.942, -0.014), navy)
  }
  k.ball(indigo, [0, -0.016, -0.078], [0.053, 0.048, 0.104], [-0.126, 0, 0], 1)
  k.profile(
    navy,
    [
      [-0.048, 0.049, 0.087, 0, -0.02],
      [0.022, 0.05, 0.073, 0, -0.012],
      [0.089, 0.058, 0.061],
      [0.132, 0.056, 0.06],
    ],
    14
  )
  k.profile(
    cream,
    [
      [0.092, 0.061, 0.064],
      [0.119, 0.06, 0.063],
    ],
    14,
    false
  )
  for (let j = 0; j < 4; j++) {
    const y = j * 0.011,
      z = -0.12 + j * 0.013
    k.sweep(
      '#c8b792',
      [
        [-0.029, y, z],
        [0, y + 0.011, z - 0.003],
        [0.029, y, z],
      ],
      0.0031,
      0.73,
      4,
      1,
      [0, 1, 0]
    )
  }
  k.sweep(
    flame,
    [
      [side * 0.051, -0.036, -0.136],
      [side * 0.054, -0.023, -0.087],
      [side * 0.05, 0.018, -0.04],
      [side * 0.052, 0.037, 0.04],
    ],
    0.009,
    0.51,
    4,
    2,
    [0, 1, 0]
  )
  k.box(flame, [0, 0.124, 0.059], [0.023, 0.051, 0.012])
  return k
}

export function arm(f: number, low: boolean) {
  const upper = new Cut(low),
    lower = new Cut(low)
  upper.profile(
    (_u, v) => (v < 0.13 ? indigo : v < 0.793 ? cream : navy),
    [
      [-upperLength - 0.032, 0.031, 0.032],
      [-0.299, 0.05, 0.051],
      [-0.251, 0.049, 0.054],
      [-0.237, 0.051, 0.052],
      [-0.219, 0.047, 0.051],
      [-0.208, 0.053, 0.056],
      [-0.169, 0.055, 0.059],
      [-0.113, 0.058, 0.064],
      [-0.072, 0.065, 0.066],
      [-0.022, 0.067, 0.064],
      [0.015, 0.064, 0.059],
      [0.033, 0.049, 0.046],
      [0.046, 0.026, 0.031],
      [0.052, 0.012, 0.014],
    ],
    18
  )
  upper.profile(
    indigo,
    [
      [-0.163, 0.06, 0.066],
      [-0.102, 0.069, 0.071],
    ],
    16,
    false
  )
  upper.profile(
    flame,
    [
      [-0.185, 0.06, 0.065],
      [-0.169, 0.059, 0.066],
    ],
    16,
    false
  )
  if (!low) {
    upper.sweep(
      ochre,
      [
        [f * 0.06, 0.001, 0.005],
        [f * 0.067, -0.068, 0.003],
        [f * 0.061, -0.164, 0.006],
      ],
      0.0038,
      0.81,
      5
    )
    upper.box(night, [f * 0.061, -0.126, 0], [0.012, 0.051, 0.075], [0, 0, f * 0.121])
    upper.sweep(
      '#e7c9a2',
      [
        [f * 0.039, -0.206, -0.038],
        [f * 0.007, -0.22, -0.052],
        [-f * 0.043, -0.217, -0.031],
      ],
      [0.0016, 0.0046, 0.0021],
      0.5,
      4,
      3,
      [0, 1, 0]
    )
    upper.sweep(
      '#c39773',
      [
        [f * 0.019, -0.218, -0.049],
        [f * 0.004, -0.224, -0.052],
        [-f * 0.029, -0.244, -0.045],
      ],
      0.0016,
      0.5,
      4
    )
    for (const j of [-1, 0, 1])
      upper.box(j ? cream : flame, [f * 0.069, -0.126, j * 0.017], [0.003, 0.026, 0.008], [0.214, 0, 0])
  }
  lower.profile(
    (_u, v) => (v < 0.37 ? navy : v < 0.8 ? ivory : indigo),
    [
      [-foreLength, 0.035, 0.036],
      [-0.212, 0.038, 0.041],
      [-0.172, 0.041, 0.046],
      [-0.115, 0.046, 0.05],
      [-0.079, 0.051, 0.052],
      [-0.035, 0.053, 0.054],
      [0.001, 0.052, 0.055],
      [0.035, 0.037, 0.035],
    ],
    16
  )
  lower.profile(
    flame,
    [
      [-0.198, 0.045, 0.045],
      [-0.181, 0.045, 0.047],
    ],
    14,
    false
  )
  lower.profile(
    night,
    [
      [-0.246, 0.043, 0.042],
      [-0.223, 0.045, 0.045],
    ],
    14,
    false
  )
  if (!low) {
    lower.ball(navy, [0.009 * f, -0.022, 0.039], [0.036, 0.058, 0.026], [0.193, 0, -f * 0.09], 1)
    lower.sweep(
      steel,
      [
        [0.01 * f, -0.184, -0.046],
        [0.01 * f, -0.108, -0.054],
        [0.01 * f, -0.052, -0.056],
      ],
      0.0028,
      0.61,
      4
    )
  }
  return { upper, lower }
}

/** Hand pivot is the wrist, fingers along -Y. Keep a compact curl around
 * the camera grip or wheel rim, with separate padded knuckles and thumb. */
export function glove(f: number, low: boolean, closed: boolean, spread = false) {
  const k = new Cut(low)
  k.profile(
    (_u, v) => (v < 0.6 ? carbon : night),
    [
      [-0.101, 0.035, 0.019],
      [-0.087, 0.044, 0.022],
      [-0.049, 0.044, 0.027],
      [-0.013, 0.033, 0.025],
      [0.014, 0.034, 0.03],
    ],
    12
  )
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * f * 0.0213,
      l = [0.069, 0.077, 0.071, 0.054][j]
    const start: V3 = [x, -0.083, 0]
    const middle: V3 = [x * 1.027, -0.087 - l * 0.472, l * (closed ? 0.326 : 0.172)]
    const end: V3 = [x * 1.018, -0.093 - l * (closed ? 0.472 : 0.819), l * (closed ? 0.738 : 0.371)]
    const tip: V3 = [x * 0.981, -0.093 - l * (closed ? 0.108 : 0.962), l * (closed ? 0.836 : 0.54)]
    if (spread) {
      middle[0] = x * 1.266
      end[0] = x * 1.538
      tip[0] = x * 1.711
      middle[2] = l * 0.047
      end[2] = l * 0.106
      tip[2] = l * 0.163
    }
    k.sweep(night, [start, middle, end, tip], [0.0122, 0.0117, 0.0107, 0.0087], 0.975, low ? 5 : 7, low ? 1 : 2)
    k.ball(night, tip, [0.0089, 0.01, 0.009])
    if (low) continue
    k.ball('#424959', [x, -0.095, -0.008], [0.009, 0.016, 0.008], [0.09, 0, 0])
    k.beam('#8e775b', [x - 0.006, -0.092, -0.016], [x + 0.006, -0.092, -0.016], 0.0019)
  }
  const thumb: V3 = [-f * (closed ? 0.026 : spread ? 0.082 : 0.051), -0.087, closed ? 0.058 : 0.041]
  k.sweep(
    carbon,
    [[-f * 0.024, -0.027, 0], [-f * 0.045, -0.044, 0.017], [-f * 0.049, -0.062, 0.034], thumb],
    [0.021, 0.018, 0.015, 0.012],
    0.879,
    8,
    low ? 1 : 2,
    [0, 0, 1]
  )
  k.ball(carbon, thumb, [0.0118, 0.013, 0.0123])
  if (!low) {
    k.ball('#434856', [0, -0.064, -0.019], [0.035, 0.025, 0.008], [-0.17, 0, 0], 1)
    k.patch(flame, 0, -0.059, -0.028, 0.038, 0.007)
    k.profile(
      '#4a4c5b',
      [
        [-0.023, 0.039, 0.029],
        [-0.012, 0.039, 0.029],
      ],
      12,
      false
    )
  }
  return k
}

export function rangefinderStrap() {
  const k = new Cut()
  for (const f of [-1, 1]) {
    const path: V3[] = [
      [0.127 * f, 0.475, -0.03],
      [0.134 * f, 0.426, -0.109],
      [0.109 * f, 0.366, -0.137],
      [0.088 * f, 0.299, -0.188],
      [0.081 * f - 0.021, 0.249, -0.222],
    ]
    k.sweep(leather, path, 0.009, 0.377, 5, 3)
    k.box(brass, [0.093 * f, 0.317, -0.17], [0.025, 0.021, 0.014], [0.57, 0, 0])
  }
  return k
}

export const lensFront: V3 = [0.011, 0.001, -0.083]
export function rangefinder() {
  const k = new Cut()
  k.bevel('#40312f', [0, 0, 0], [0.155, 0.093, 0.063], 0.008)
  k.bevel(leather, [0, 0, -0.019], [0.152, 0.068, 0.031], 0.008)
  k.bevel(brass, [0, 0.039, 0], [0.159, 0.019, 0.067], 0.004)
  k.bevel('#946d48', [0, -0.042, 0], [0.158, 0.014, 0.067], 0.003)
  k.box(night, [0.05, 0.031, 0], [0.035, 0.026, 0.071])
  k.patch('#90d3d1', 0.05, 0.031, -0.036, 0.025, 0.015)
  k.box(carbon, [0.068, -0.006, -0.03], [0.024, 0.064, 0.027], [0, 0, 0], 0.227)
  for (const f of [-1, 1]) {
    k.tube(steel, [f * 0.054, 0.052, 0], 0.014, 0.014, 0.009, 13)
    k.tube(night, [f * 0.054, 0.058, 0], 0.01, 0.012, 0.005, 12)
    k.tube(brass, [f * 0.081, 0.016, 0], 0.006, 0.006, 0.012, 8, [0, 0, Math.PI / 2])
  }
  for (let j = 0; j < 4; j++) {
    const r = [0.035, 0.033, 0.031, 0.032][j]
    k.tube([brass, carbon, steel, night][j], [0.011, 0.001, -0.04 - j * 0.011], r, r, 0.0112, 24, toward)
  }
  for (let j = 0; j < 16; j++) {
    const a = (j * TAU) / 16
    k.box(
      '#5d605f',
      [0.011 + 0.033 * Math.sin(a), 0.001 + 0.033 * Math.cos(a), -0.051],
      [0.0024, 0.0019, 0.01],
      [0, 0, -a]
    )
  }
  k.tube('#103847', [0.011, 0.001, -0.079], 0.024, 0.024, 0.004, 24, toward)
  k.ball('#368c97', [0.008, 0.006, -0.081], [0.015, 0.014, 0.002], [0, 0, 0], 1)
  k.ball('#b2e3d5', [0.015, 0.013, -0.083], [0.005, 0.003, 0.0015])
  k.patch('#edd3a1', -0.047, 0.014, -0.036, 0.032, 0.009)
  return k
}
