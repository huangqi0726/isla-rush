import { TAU, clamp, mix, type V3 } from '../core/math'
import { blend, shade } from './kit'
import { Cut, brass, flame, leather, ochre, skin, type Profile } from './jiyao-shape'

const hair = '#271c23',
  chestnut = '#55302a',
  lash = '#321f26'
// The origin of the portrait is between the eyes. The fourth and fifth
// dimensions below give the nose relief and the rearward skull offset.
const skull: Profile[] = [
  [-0.133, 0.012, 0.018, 0, -0.047],
  [-0.13, 0.03, 0.036, 0, -0.032],
  [-0.119, 0.046, 0.052, 0, -0.019],
  [-0.103, 0.059, 0.067, 0, -0.006],
  [-0.089, 0.065, 0.076, 0.002, -0.001],
  [-0.076, 0.069, 0.082, 0.004, 0.003],
  [-0.063, 0.075, 0.086, 0.005, 0.005],
  [-0.052, 0.079, 0.089, 0.012, 0.007],
  [-0.044, 0.082, 0.091, 0.025, 0.009],
  [-0.038, 0.084, 0.093, 0.026, 0.011],
  [-0.031, 0.086, 0.094, 0.019, 0.012],
  [-0.021, 0.087, 0.095, 0.014, 0.013],
  [-0.011, 0.086, 0.096, 0.01, 0.014],
  [0.003, 0.085, 0.096, 0.006, 0.015],
  [0.014, 0.086, 0.099, 0.003, 0.015],
  [0.026, 0.086, 0.102, 0, 0.015],
  [0.044, 0.085, 0.103, 0, 0.016],
  [0.06, 0.082, 0.102, 0, 0.018],
  [0.079, 0.073, 0.092, 0, 0.021],
  [0.094, 0.054, 0.077, 0, 0.024],
  [0.104, 0.031, 0.051, 0, 0.021],
  [0.11, 0.006, 0.008, 0, 0.021],
]
function cheek(y: number, x: number, w: number, d: number, nose = 0, z = 0) {
  const forward = Math.sqrt(Math.max(0, 1 - (x / w) ** 2))
  const orbit = Math.exp(-(((Math.abs(x) - 0.036) / 0.022) ** 2 + (y / 0.017) ** 2))
  const lip = Math.exp(-((x / 0.029) ** 2 + ((y + 0.078) / 0.017) ** 2))
  const cartilage = Math.exp(-((x / 0.013) ** 2))
  return z - d * forward + orbit * 0.0037 - lip * 0.0038 - cartilage * nose
}
function surface(x: number, y: number, pad = 0): V3 {
  let j = 1
  while (j < skull.length - 1 && y > skull[j][0]) j++
  const start = skull[j - 1],
    end = skull[j],
    u = clamp((y - start[0]) / (end[0] - start[0]))
  const z = (p: Profile) => cheek(p[0], x, p[1], p[2], p[3], p[4])
  return [x, y, mix(z(start), z(end), u) - pad]
}

function gaze(face: Cut, eyes: Cut, side: number) {
  const x = side * 0.035
  const line = (t: number, upper: boolean): V3 => {
    const y = t * side * 0.0015 + (1 - t * t) * (upper ? 0.0068 : -0.0057)
    return surface(x + t * 0.0187, y, 0.00264)
  }
  const corners = [-1, -0.54, 0.12, 0.66, 1]
  eyes.grid(
    eyes.low ? 5 : 13,
    3,
    (u, v) => {
      const t = u * 1.98 - 0.99
      const y = mix(line(t, false)[1], line(t, true)[1], v)
      return surface(x + t * 0.0187, y, 0.00144 + 0.002 * (1 - t * t) * Math.sin(v * Math.PI))
    },
    (_u, v) => blend('#fae5cf', '#bc9682', v * v)
  )
  const p = surface(x + 0.0004, -0.00018, 0.00385)
  eyes.ball('#402122', p, [0.00671, 0.00642, 0.00291], [0, -side * 0.449, 0], 1)
  if (!eyes.low) {
    eyes.ball('#170f1d', [p[0], p[1] + 0.00064, p[2] - 0.00203], [0.0038, 0.0046, 0.00211])
    eyes.ball('#fff2dc', [p[0] - 0.00154, p[1] + 0.00263, p[2] - 0.00362], [0.0016, 0.00158, 0.00111])
    eyes.sweep(
      '#743833',
      corners.map(t => line(t, false)),
      [0.00032, 0.00057, 0.00062, 0.00052, 0.00025],
      0.87,
      4,
      1,
      [0, 1, 0]
    )
  }
  const path = corners.map(t => line(t, true))
  const tip = surface(x + side * 0.0234, 0.0048, 0.00267)
  if (side > 0) path.push(tip)
  else path.unshift(tip)
  eyes.sweep(lash, path, [0.0005, 0.00132, 0.00144, 0.00147, 0.00103, 0.00044], 0.95, 5, 2, [0, 1, 0])
  const brow = [
    surface(x - side * 0.019, 0.021, 0.0028),
    surface(x - side * 0.007, 0.026, 0.0034),
    surface(x + side * 0.009, 0.028 + side * 0.0016, 0.0033),
    surface(x + side * 0.021, 0.025, 0.0032),
    surface(x + side * 0.028, 0.019, 0.0029),
  ]
  face.sweep('#3e2225', brow, [0.0021, 0.00351, 0.00343, 0.00236, 0.00041], 0.49, 6, 2, [0, 1, 0])
  if (!face.low) {
    face.sweep(
      '#b35d4a',
      [-0.93, -0.23, 0.52, 0.99].map(t => surface(x + t * 0.018, 0.01 + 0.002 * (1 - t * t), 0.00184)),
      [0.00029, 0.00068, 0.00068, 0.00019],
      0.78,
      4,
      2,
      [0, 1, 0]
    )
    face.ball(
      '#ad503d',
      surface(side * 0.009, -0.049, 0.0039),
      [0.004, 0.0015, 0.00191],
      [0.37, -side * 0.3, -side * 0.12]
    )
  }
}

function smile(mouth: Cut, pose = -1) {
  // Local Y is scaled about the mouth centre for quiet speech.
  const top = (x: number) => 0.0059 + 0.0028 * Math.sin(Math.abs(x) * 6.1)
  const section = (x: number, v: number) => {
    const lift = pose === 1 ? 0.012 : pose === 0 ? 0.009 : 0.00498
    const y = lift * x * x - 0.00174 * x + v * (1 - x * x)
    const p = surface(
      x * (pose === 1 ? 0.032 : pose === 0 ? 0.029 : 0.027),
      -0.078 + y,
      0.00287 + 0.0036 * (1 - x * x)
    )
    return [p[0], y, p[2]] as V3
  }
  mouth.grid(
    mouth.low ? 7 : 19,
    pose === 1 ? 10 : 5,
    (u, v) => {
      const x = u * 1.982 - 0.991
      return section(x, mix(pose === 1 ? -0.011 : -0.0082, top(x), v))
    },
    (u, v) =>
      pose === 1 && u > 0.124 && u < 0.876 && v >= 0.481 && v < 0.731
        ? '#ffebda'
        : v < 0.2
          ? '#c05b53'
          : v < 0.4
            ? '#dd7467'
            : v < 0.6
              ? '#652a2c'
              : v < 0.8
                ? '#ae3941'
                : '#b94748'
  )
}

export function portraitSmile(pose: number) {
  const k = new Cut()
  smile(k, pose)
  return k
}

function locks(k: Cut) {
  // Swept-back sections taper into the knot at the nape. A few thinner
  // locks break the silhouette at the temples and catch the rim light.
  k.grid(
    k.low ? 18 : 36,
    9,
    (u, v) => {
      const a = u * TAU
      const front = Math.cos(a)
      const y0 = -0.057 + 0.119 * Math.max(0, front) ** 2 + 0.007 * Math.sin(a * 3.26)
      const y = mix(y0, 0.131, v)
      const radius = Math.sqrt(Math.max(0.0007, 1 - ((y - 0.029) / 0.1025) ** 2))
      return [Math.sin(a) * radius * 0.101, y, 0.024 - front * radius * 0.123]
    },
    (u, v) => blend(hair, chestnut, 0.17 + v * 0.44 + 0.118 * Math.sin(u * 47))
  )
  for (const side of [-1, 1]) {
    k.ball(hair, [side * 0.069, -0.007, 0.066], [0.033, 0.078, 0.069], [0.627, 0, 0], 1)
    const n = k.low ? 2 : 7
    for (let j = 0; j < n; j++) {
      const t = j / n
      const c = blend(hair, chestnut, j % 3 === 0 ? 0.87 : 0.41)
      const coords: V3[] = [
        [side * 0.017, 0.116 - t * 0.041, -0.04 - t * 0.042],
        [side * (0.058 + t * 0.02), 0.107 - t * 0.067, -0.039 - t * 0.022],
        [side * (0.073 + t * 0.027), 0.074 - t * 0.066, 0.026],
        [side * (0.064 + t * 0.017), 0.024 - t * 0.063, 0.094],
        [side * 0.024, -0.046, 0.127],
      ]
      k.sweep(c, coords, [0.004, 0.013, 0.012, 0.013, 0.003], 0.66, 6, 2, [0, 1, 0])
    }
    k.sweep(
      chestnut,
      [
        [side * 0.078, 0.061, -0.027],
        [side * 0.088, 0.011, -0.019],
        [side * 0.084, -0.025, -0.021],
        [side * 0.079, -0.067, -0.034],
      ],
      [0.013, 0.009, 0.006, 0.00046],
      0.54,
      6,
      3,
      [0, 0, 1]
    )
    if (!k.low)
      k.sweep(
        '#8b4b31',
        [
          [side * 0.077, 0.056, -0.031],
          [side * 0.092, 0.011, -0.031],
          [side * 0.091, -0.047, -0.046],
        ],
        [0.0012, 0.00167, 0.00031],
        0.81,
        4,
        3,
        [1, 0, 0]
      )
  }
  k.sweep(
    '#492822',
    [
      [0.013, 0.102, -0.073],
      [-0.023, 0.072, -0.084],
      [-0.064, 0.056, -0.067],
      [-0.081, 0.026, -0.048],
      [-0.078, 0.001, -0.047],
    ],
    [0.014, 0.017, 0.016, 0.009, 0.0009],
    0.53,
    7,
    3,
    [0, 1, 0]
  )
  k.ball(hair, [0, -0.054, 0.105], [0.064, 0.047, 0.044], [0, 0, 0], 1)
  k.tube(flame, [0, -0.059, 0.132], 0.042, 0.042, 0.033, 10, [Math.PI * 0.5, 0, 0])
}

export function ponytail() {
  const k = new Cut()
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12,
      f = Math.sin(a),
      b = Math.cos(a)
    const material = blend(hair, chestnut, 0.21 + 0.53 * Math.abs(f))
    const points: V3[] = [
      [0.022 * f, 0, 0.021 * b],
      [0.049 * f, -0.036, 0.047 + 0.032 * b],
      [0.047 * f, -0.114, 0.065 + 0.034 * b],
      [0.041 * f + 0.006, -0.187, 0.081 + 0.028 * b],
      [0.029 * f - 0.004, -0.235, 0.104 + 0.022 * b],
      [0.017 * f - 0.031, -0.274 + 0.023 * Math.sin(3 * a), 0.118 + 0.014 * b],
    ]
    k.sweep(material, points, [0.012, 0.024, 0.027, 0.026, 0.016, 0.0012], 0.72, 7, 3)
    if (j % 2 === 1)
      k.sweep(
        '#784130',
        points.map(([x, y, z]): V3 => [x + f * 0.021, y, z + b * 0.017]),
        [0.00053, 0.0028, 0.0024, 0.0021, 0.0004],
        0.65,
        4,
        2
      )
  }
  return k
}

function goggles(k: Cut, lens: Cut) {
  const band = (u: number, v: number): V3 => {
    const a = u * TAU
    return [0.101 * Math.sin(a), 0.042 + 0.032 * Math.cos(a) + v * 0.026, 0.021 - 0.116 * Math.cos(a)]
  }
  k.grid(k.low ? 18 : 42, 3, band, (_u, v) => (v < 0.3 || v > 0.72 ? leather : '#9e5b39'))
  k.beam('#794329', [-0.018, 0.091, -0.106], [0.018, 0.091, -0.106], 0.011, 0.014)
  for (const f of [-1, 1]) {
    const x = f * 0.042,
      y = 0.089,
      z = -0.085
    const rot: V3 = [0.212, -f * 0.391, 0.082 * f]
    k.ball('#241f2d', [x, y, z], [0.047, 0.032, 0.023], rot, k.low ? 0 : 2)
    k.box(leather, [f * 0.084, 0.075, -0.053], [0.018, 0.026, 0.047], [0, -f * 0.294, 0.041 * f])
    k.box(brass, [f * 0.093, 0.076, -0.059], [0.006, 0.018, 0.019], [0, -f * 0.294, 0.041 * f])
    const point = (a: number, r: number): V3 => {
      const u = Math.sin(a) * r,
        v = Math.cos(a) * r
      return [x + u * 0.038, y + v * 0.024 + 0.002 * u * f, z - 0.036 + 0.007 * r * r + 0.015 * u * f + 0.004 * v]
    }
    const frame = [
      [1.05, 0.021],
      [1.129, 0.012],
      [1.115, 0.003],
      [1.08, -0.001],
      [1, -0.0015],
      [0.976, 0.001],
    ]
    k.grid(
      k.low ? 14 : 28,
      frame.length - 1,
      (u, v) => {
        const [r, h] = frame[Math.round(v * (frame.length - 1))]
        const p = point(u * TAU, r)
        p[2] += h
        return p
      },
      (_u, v) => (v < 0.3 ? '#4d2e27' : v < 0.7 ? '#b86c2c' : '#ffd471')
    )
    lens.grid(
      k.low ? 14 : 28,
      k.low ? 2 : 5,
      (u, v) => point(u * TAU, 0.002 + v),
      (u, v) => {
        const t = Math.cos(u * TAU) * v
        return blend(t > 0 ? '#ed8c19' : '#98331a', t > 0 ? '#ffdb68' : '#ff9b2a', Math.abs(t))
      }
    )
    if (!k.low) {
      const stripe: V3[] = [point(-1.091, 0.831), point(-0.763, 0.814), point(-0.392, 0.836), point(0.093, 0.814)]
      lens.sweep(
        '#fff1b4',
        stripe.map(([x, y, z]): V3 => [x, y, z - 0.0018]),
        [0.0005, 0.00241, 0.002, 0.00048],
        0.69,
        4,
        2,
        [0, 1, 0]
      )
      lens.ball(ochre, point(0.811, 0.734), [0.0028, 0.0036, 0.003])
    }
  }
}

export function jiYaoHead(low: boolean) {
  const face = new Cut(low),
    eyes = new Cut(low),
    mouth = new Cut(low),
    lens = new Cut(low)
  face.grid(
    low ? 18 : 44,
    skull.length - 1,
    (u, v) => {
      const [y, w, d, nose, z] = skull[Math.round(v * (skull.length - 1))]
      const x = Math.sin(u * TAU) * w
      return [x, y, Math.cos(u * TAU) > 0 ? cheek(y, x, w, d, nose, z) : (z ?? 0) - Math.cos(u * TAU) * d]
    },
    (u, v) => {
      const y = skull[Math.round(v * (skull.length - 1))][0]
      const blush = Math.exp(-(((Math.abs(Math.sin(u * TAU)) - 0.717) / 0.217) ** 2 + ((y + 0.036) / 0.026) ** 2))
      return blend(shade(skin, 0.83 + 0.163 * Math.min(1, v * 4)), '#d06e58', blush * 0.691)
    }
  )
  for (const f of [-1, 1]) {
    face.ball(skin, [f * 0.085, -0.025, 0.014], [0.017, 0.034, 0.021], [0.231, 0, 0.06 * f], low ? 0 : 1)
    face.ball('#c57759', [f * 0.097, -0.022, 0.007], [0.007, 0.021, 0.014], [0.227, 0, 0.058 * f])
    face.ball(brass, [f * 0.093, -0.053, -0.001], [0.0063, 0.0061, 0.0062])
    gaze(face, eyes, f)
    if (!low)
      for (const [x, y] of [
        [0.045, -0.037],
        [0.06, -0.03],
        [0.066, -0.036],
        [0.055, -0.042],
      ])
        face.ball('#bd7051', surface(x * f, y + 0.002 * f, 0.002), [0.00128, 0.00114, 0.00112])
  }
  face.ball('#783f36', surface(-0.043, -0.068, 0.0021), [0.00157, 0.00152, 0.00132])
  smile(mouth)
  locks(face)
  goggles(face, lens)
  return { face, eyes, mouth, lens }
}
