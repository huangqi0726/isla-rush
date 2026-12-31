import { TAU, type V3 } from '../core/math'
import { Kit, shade, blend, type Paint } from './kit'

const ink = '#252336',
  cream = '#fff0d5',
  brass = '#f5b148',
  silver = '#94a8ac'
const skin = ['#d99260', '#bc744e', '#995633', '#f1b487', '#ac7856', '#efb887', '#c98c5f']
const hair = ['#693428', '#302732', '#262035', '#5d2230', '#87827a', '#904b31', '#272638']
const cloth = ['#147f87', '#e74120', '#d99347', '#942d53', '#3b654a', '#efb62c', '#29546a']
const trim = ['#c75d30', '#ffe083', '#254584', '#ffbb58', '#bd7741', '#fff1cb', '#f58721']
const boots = ['#543431', '#243449', '#633938', '#2f2538', '#4c3228', '#975333', '#212438']

// Stature, breadth and silhouette vary independently from the head. Keep
// eye level inside the same portrait framing in both screen orientations.
export const builds: V3[] = [
  [0.914, 0.976, 0.926],
  [1.196, 1.059, 1.166],
  [0.91, 1.03, 0.949],
  [0.913, 0.961, 0.933],
  [1.172, 1.019, 1.187],
  [1.046, 0.942, 1.065],
  [1.083, 1.065, 1.089],
]
const features = [
  { chin: 0.049, jaw: 0.088, cheek: 0.126, eye: 0.046, opening: 0.013, arch: 0.048, nose: 0.016 },
  { chin: 0.074, jaw: 0.114, cheek: 0.131, eye: 0.051, opening: 0.009, arch: 0.032, nose: 0.025 },
  { chin: 0.046, jaw: 0.079, cheek: 0.118, eye: 0.049, opening: 0.012, arch: 0.051, nose: 0.02 },
  { chin: 0.062, jaw: 0.1, cheek: 0.132, eye: 0.051, opening: 0.013, arch: 0.046, nose: 0.016 },
  { chin: 0.07, jaw: 0.108, cheek: 0.135, eye: 0.046, opening: 0.009, arch: 0.034, nose: 0.026 },
  { chin: 0.057, jaw: 0.098, cheek: 0.134, eye: 0.051, opening: 0.009, arch: 0.045, nose: 0.019 },
  { chin: 0.061, jaw: 0.096, cheek: 0.116, eye: 0.047, opening: 0.011, arch: 0.046, nose: 0.02 },
]

type Ring = [number, number, number, Paint, number?]
// Cross sections in height, half-width, depth and fore/aft offset.
export function form(k: Kit, n: number, rings: Ring[]) {
  let prior: V3[] = []
  for (const [j, [y, w, d, c, z = 0]] of rings.entries()) {
    const row = Array.from({ length: n }, (_, i): V3 => {
      const a = ((i + 0.5) * TAU) / n
      return [Math.sin(a) * w, y, z - Math.cos(a) * d]
    })
    if (j)
      for (let i = 0; i < n; i++) {
        const b = (i + 1) % n,
          a = rings[j - 1][3]
        k.quad(prior[i], prior[b], row[b], row[i], a, a, c, c)
      }
    if (j === 0 || j === rings.length - 1) for (let i = 1; i < n - 1; i++) k.tri(row[0], row[i], row[i + 1], c)
    prior = row
  }
}

function band(k: Kit, c: Paint, y: number, w: number, d: number, h: number) {
  form(k, 10, [
    [y - h * 0.5, w, d, c],
    [y + h * 0.5, w, d, shade(c, 1.22)],
  ])
}

function braid(k: Kit, c: string, x: number, start: number, finish: number, z: number) {
  const n = 6
  for (let i = 0; i < n; i++) {
    const r = 0.046 - i * 0.003
    k.ball(
      i === 4 ? brass : c,
      [x + 0.009 * Math.sin(i * 2.4), start + (i * (finish - start)) / n, z],
      [r, r * 1.47, r],
      [0, 0, i % 2 ? 0.42 : -0.45]
    )
  }
}

function roundFrames(k: Kit) {
  const copper = '#8a4b27'
  for (const f of [-1, 1]) {
    const point = (j: number): V3 => {
      const a = (TAU * j) / 12
      return [f * (0.051 + 0.046 * Math.cos(a)), 0.041 * Math.sin(a) - 0.005, -0.143 + 0.012 * Math.cos(a)]
    }
    for (let j = 0; j < 12; j++) k.beam(copper, point(j), point(j + 1), 0.005)
    k.beam(copper, point(0), [f * 0.138, 0.003, 0], 0.006)
  }
  k.beam(copper, [-0.012, 0.007, -0.155], [0.012, 0.007, -0.155], 0.008)
}

// Eye-level origin. Eyes and mouth are separate small batches so the face
// can blink and speak while the neck follows the approaching car.
export function portrait(i: number) {
  const k = new Kit(),
    eyes = new Kit(),
    mouth = new Kit()
  const face = skin[i],
    lock = hair[i],
    cap = cloth[i],
    accent = trim[i]
  const shadow = shade(face, 0.69)
  const female = i === 0 || i === 2 || i === 3 || i === 5
  const feature = features[i]
  const { chin, jaw, cheek, eye, opening, arch, nose } = feature
  form(k, 16, [
    [-0.156, chin, 0.069, shadow, -0.019],
    [-0.12, jaw, 0.096, i === 1 ? shade(face, 0.77) : face, -0.013],
    [-0.051, cheek, 0.112, face, -0.007],
    [0.004, 0.132, 0.119, face],
    [0.067, 0.131, 0.121, face],
    [0.139, 0.091, 0.097, shadow, 0.014],
  ])
  k.ball(lock, [0, 0.083, 0.021], [0.147, 0.108, 0.148], [0, 0.14, 0.018], 1, 0.27)
  k.ball(lock, [0, -0.014, 0.067], [0.138, i === 3 ? 0.193 : 0.124, 0.108], [0.14, 0.04, 0], 1)
  k.ball(blend(face, '#bb6748', 0.38), [0, -0.044, -0.121], [nose, nose * 1.063, nose], [0.22, 0, 0.104], 1)
  k.beam(face, [0, -0.043, -0.13], [0, 0.006, -0.109], nose * 1.03)
  const pupil = ['#29353e', '#353039', '#451d1e', '#332129', '#2b331e', '#54392b', '#292b3e'][i]
  const brow = female ? 0.007 : i === 4 ? 0.018 : 0.013
  for (const f of [-1, 1]) {
    const x = eye * f
    k.ball(face, [f * 0.127, -0.028, 0.007], [0.025, 0.046, 0.029])
    k.ball(lock, [f * 0.114, 0.027, 0.01], [0.029, 0.057, 0.091], [0.21, 0.08 * f, 0])
    const mid: V3 = [x + f * 0.009, arch, -0.111]
    k.beam(lock, [x - f * 0.026, arch - 0.006, -0.119], mid, brow, 0.007)
    k.beam(lock, mid, [x + f * 0.034, arch - (i === 1 ? 0.004 : 0.013), -0.098], brow * 0.73, 0.007)
    eyes.ball('#ffefce', [x, -0.002, -0.113], [0.022, opening, 0.009], [0, -f * 0.29, 0.034 * f], 1)
    eyes.ball(pupil, [x, 0, -0.12], [opening * 0.896, opening * 1.076, 0.006], [0, -f * 0.31, 0], 1)
    eyes.ball('#fffde9', [x - 0.003, 0.005, -0.126], [0.0037, 0.0037, 0.0034])
    eyes.beam(
      shade(lock, 0.51),
      [x - f * 0.022, opening - 0.003, -0.122],
      [x + f * 0.012, opening + 0.001, -0.114],
      0.0051
    )
    eyes.beam(
      shade(lock, 0.51),
      [x + f * 0.012, opening + 0.001, -0.114],
      [x + f * 0.028, opening - 0.005, -0.106],
      0.0038
    )
    if (i === 1 || i === 4 || i === 5) {
      const fold = shade(face, 0.656)
      k.beam(fold, [f * 0.071, -0.012, -0.104], [f * 0.087, -0.023, -0.092], 0.003)
      k.beam(fold, [f * 0.034, -0.037, -0.119], [f * 0.065, -0.033, -0.107], 0.0028)
    }
    if (female) {
      k.ball(brass, [f * 0.134, -0.071, -0.003], [0.01, 0.012, 0.011])
      k.ball(blend(face, '#cc7848', 0.36), [f * 0.081, -0.036, -0.093], [0.018, 0.006, 0.004], [0, -f * 0.52, 0])
    }
  }
  const lips = i === 3 ? '#b2324a' : female ? '#903b33' : '#713e32'
  mouth.ball(lips, [0, 0, -0.115], [0.031, 0.007, 0.004], [0, 0, 0], 1)
  mouth.ball('#ffe8bf', [0, 0.002, -0.119], [0.021, 0.002, 0.0018])
  for (const f of [-1, 1]) mouth.beam(lips, [f * 0.023, 0.001, -0.116], [f * 0.037, 0.005, -0.109], 0.004)
  if (i === 0) {
    // Weatherproof cap, tucked ponytail and embroidered sun patch.
    k.ball(lock, [0, -0.073, 0.193], [0.074, 0.135, 0.067], [-0.44, 0, 0])
    for (const f of [-1, 1]) {
      k.ball(lock, [f * 0.113, 0.047, -0.057], [0.029, 0.078, 0.052], [0.13, 0, -f * 0.34], 1)
      k.ball(lock, [f * 0.124, -0.019, -0.047], [0.013, 0.073, 0.028], [0.14, 0, f * 0.065])
      for (const [x, y, z] of [
        [0.065, -0.036, -0.105],
        [0.08, -0.028, -0.099],
        [0.071, -0.047, -0.102],
        [0.092, -0.043, -0.084],
      ])
        k.ball(shade(face, 0.381), [x * f, y, z], [0.0043, 0.0043, 0.0043])
    }
    k.ball('#7d3a26', [0.025, 0.084, -0.087], [0.094, 0.052, 0.048], [0.1, -0.11, 0.14], 1)
    k.tube(cap, [0, 0.127, 0.006], 0.12, 0.169, 0.106, 12, [0.06, 0, 0], 0.36)
    k.ball(cap, [0, 0.089, -0.146], [0.139, 0.016, 0.105], [-0.079, 0, 0], 1)
    k.box(cream, [0, 0.13, -0.145], [0.097, 0.048, 0.016])
    k.box(accent, [0, 0.132, -0.155], [0.066, 0.023, 0.013])
  } else if (i === 1) {
    k.ball('#28455e', [0, 0.121, 0.009], [0.174, 0.128, 0.173], [0.04, 0, 0], 1)
    k.tube(brass, [0, 0.115, 0.009], 0.168, 0.172, 0.034, 12)
    k.ball('#283846', [0, 0.237, 0.008], [0.047, 0.049, 0.049])
    for (const f of [-1, 1]) {
      k.ball(ink, [f * 0.068, 0.121, -0.133], [0.09, 0.063, 0.042], [0, -0.35 * f, 0])
      k.ball('#27c6cf', [f * 0.066, 0.121, -0.149], [0.076, 0.05, 0.04], [0, -0.35 * f, 0])
      k.beam('#e6fff9', [f * 0.015, 0.136, -0.191], [f * 0.089, 0.142, -0.181], 0.009)
    }
    for (const f of [-1, 1]) {
      k.ball(lock, [0.098 * f, -0.087, -0.033], [0.028, 0.078, 0.052], [0.41, 0, -f * 0.17])
      k.beam(lock, [0.098 * f, -0.112, -0.052], [0.048 * f, -0.141, -0.097], 0.033)
      k.beam('#644543', [0.018 * f, -0.073, -0.119], [0.059 * f, -0.079, -0.11], 0.014)
      k.ball('#234354', [f * 0.142, -0.024, 0], [0.039, 0.067, 0.058])
      k.box(accent, [f * 0.159, -0.026, -0.027], [0.033, 0.056, 0.031])
    }
    k.ball(lock, [0, -0.146, -0.075], [0.072, 0.035, 0.044])
  } else if (i === 2 || i === 5) {
    const straw = i === 5 ? '#eeb451' : '#d7a565',
      r = i === 5 ? 0.246 : 0.216
    k.tube(straw, [0, 0.092, 0.004], r - 0.023, r, 0.036, 16)
    k.tube('#ffe1a4', [0, 0.161, 0.003], 0.113, 0.164, 0.132, 12)
    k.tube(i === 5 ? '#b84c31' : accent, [0, 0.136, 0.003], 0.145, 0.159, 0.043, 12)
    k.tube('#ad6228', [0, 0.081, 0.004], r + 0.004, r, 0.008, 16)
    for (const f of [-1, 1]) {
      if (i === 5) braid(k, lock, f * 0.136, -0.046, -0.347, 0.023)
      else k.ball(accent, [f * 0.119, -0.075, 0.066], [0.064, 0.2, 0.127], [0.22, 0, 0.087 * f])
    }
    if (i === 5) {
      roundFrames(k)
      for (const f of [-1, 1]) {
        k.ball('#d5a371', [f * 0.112, 0.044, -0.081], [0.034, 0.085, 0.032], [0.083, 0, -f * 0.504], 1)
        k.ball('#d48664', [f * 0.085, -0.052, -0.091], [0.022, 0.011, 0.01], [0, -f * 0.54, 0], 1)
      }
      for (let n = 0; n < 6; n++) {
        const a = (n * TAU) / 6
        k.ball(cream, [0.106 + 0.029 * Math.sin(a), 0.142 + 0.029 * Math.cos(a), -0.135], [0.018, 0.018, 0.014])
      }
      k.ball(brass, [0.106, 0.142, -0.151], [0.018, 0.019, 0.011])
    } else {
      k.ball(lock, [0.068, 0.063, -0.101], [0.088, 0.029, 0.03], [0, -0.371, -0.237], 1)
      for (const f of [-1, 1]) {
        k.ball(cream, [f * 0.133, -0.101, -0.03], [0.012, 0.029, 0.011])
        k.ball('#25d9cf', [f * 0.133, -0.134, -0.031], [0.016, 0.023, 0.014])
        k.beam('#7395c9', [0.079 * f, 0.104, -0.126], [0.129 * f, 0.103, -0.082], 0.011)
      }
    }
  } else if (i === 3) {
    for (const f of [-1, 1]) k.ball(lock, [f * 0.114, -0.021, 0.042], [0.049, 0.147, 0.111], [0.13, 0, 0.07 * f], 1)
    k.ball(lock, [-0.055, 0.087, -0.101], [0.118, 0.051, 0.067], [0.142, -0.07, 0.344], 1)
    k.ball('#822c3b', [-0.096, 0.016, -0.065], [0.044, 0.149, 0.036], [0.13, 0.25, -0.113], 1)
    k.ball(lock, [0.143, -0.086, 0.166], [0.078, 0.139, 0.084], [-0.37, 0.12, 0.117], 1)
    k.beam(brass, [0.093, 0.044, -0.106], [0.139, 0.053, -0.038], 0.011)
    k.ball(cream, [0.131, 0.049, -0.073], [0.014, 0.017, 0.012])
  } else if (i === 4) {
    k.tube('#5b6841', [0, 0.133, 0.02], 0.112, 0.158, 0.092, 11)
    k.tube('#81603b', [0, 0.104, 0.02], 0.161, 0.167, 0.045, 11)
    k.tube('#778450', [0, 0.079, -0.008], 0.19, 0.219, 0.042, 15)
    for (const f of [-1, 1]) {
      k.ball(lock, [0.097 * f, -0.098, -0.047], [0.056, 0.106, 0.071], [0.38, 0, -0.213 * f], 1)
      k.ball('#c2b9a9', [0.044 * f, -0.081, -0.114], [0.051, 0.012, 0.013], [0, -f * 0.32, -0.286 * f], 1)
      k.ball(lock, [0.125 * f, -0.056, 0.021], [0.029, 0.104, 0.05])
      for (let j = 0; j < 3; j++) {
        const a = f * (0.024 + j * 0.028)
        k.beam(
          '#b6aea3',
          [a, -0.131, -0.13 + j * 0.009],
          [a * 0.836, -0.196 + j * 0.003, -0.109 + j * 0.012],
          0.005
        )
      }
    }
    k.ball(lock, [0, -0.151, -0.069], [0.099, 0.077, 0.069], [-0.067, 0.12, 0.078], 1)
  } else {
    k.ball('#ef9d20', [0, 0.117, 0.003], [0.168, 0.108, 0.174], [0, 0, 0], 1)
    k.tube('#ffb62c', [0, 0.079, -0.004], 0.18, 0.199, 0.04, 14)
    k.box('#ffcb50', [0, 0.203, 0], [0.061, 0.037, 0.203])
    k.box(ink, [0, 0.137, -0.153], [0.12, 0.062, 0.055])
    k.box('#ffe39a', [0, 0.137, -0.182], [0.086, 0.037, 0.016])
    for (const f of [-1, 1]) {
      k.beam(lock, [f * 0.111, -0.007, -0.045], [f * 0.106, -0.064, -0.041], 0.022)
      k.beam(ink, [0, 0.017, -0.137], [0.105 * f, 0.017, -0.108], 0.009)
      k.beam(ink, [0.105 * f, 0.017, -0.108], [0.137 * f, 0.015, 0.002], 0.009)
      k.beam(ink, [0.095 * f, -0.029, -0.109], [0.018 * f, -0.029, -0.134], 0.006)
      k.beam(ink, [0.105 * f, 0.017, -0.108], [0.095 * f, -0.029, -0.109], 0.007)
    }
  }
  return { head: k, eyes, mouth }
}

export function uniform(i: number) {
  const k = new Kit(),
    c = cloth[i],
    accent = trim[i],
    skinTone = skin[i]
  const wide = i === 1 || i === 4 || i === 6
  const w = wide ? 0.253 : 0.215,
    waist = [0.18, 0.213, 0.178, 0.165, 0.224, 0.213, 0.201][i]
  const pants = wide ? '#354053' : '#484059'
  for (const f of [-1, 1]) {
    const x = f * 0.113,
      z = f * 0.037
    k.tube(pants, [x, 0.701, (z - 0.044) * 0.5], 0.114, 0.091, 0.433, 8, [(0.044 - z) * 2.37, 0, 0], 0.26)
    k.tube(shade(pants, 0.851), [x * 1.091, 0.311, z - 0.022], 0.091, 0.071, 0.424, 8, [-0.109, 0, 0.041 * f])
    k.ball(pants, [x, 0.496, z - 0.037], [0.092, 0.102, 0.094])
    k.box(boots[i], [x * 1.19, 0.094, z - 0.044], [0.149, 0.172, 0.249])
    k.ball(boots[i], [x * 1.19, 0.073, z - 0.158], [0.079, 0.063, 0.078])
    k.box(ink, [x * 1.19, 0.023, z - 0.077], [0.163, 0.046, 0.305])
    k.box(wide ? accent : cream, [x * 1.19, 0.139, z - 0.171], [0.127, 0.023, 0.016])
  }
  form(k, 12, [
    [0.793, waist + 0.019, 0.154, shade(c, 0.67)],
    [0.942, waist, 0.123, c],
    [1.212, w, 0.158, c],
    [1.352, w, 0.14, shade(c, 1.11)],
    [1.417, 0.124, 0.091, shade(c, 0.79)],
  ])
  k.tube(skinTone, [0, 1.458, 0.005], 0.071, 0.077, 0.164, 8)
  band(k, ink, 0.936, waist + 0.022, 0.141, 0.054)
  k.box(silver, [0, 0.936, -0.142], [0.069, 0.046, 0.012])
  k.beam(shade(c, 0.58), [0, 0.973, -0.132], [0, 1.353, -0.148], 0.016)
  for (const f of [-1, 1]) {
    if (i !== 0 && i !== 5) {
      k.box(shade(c, 0.764), [0.121 * f, 1.144, -0.135], [0.108, 0.122, 0.034], [0, -f * 0.216, 0])
      k.box(accent, [0.121 * f, 1.19, -0.158], [0.107, 0.027, 0.015], [0, -f * 0.216, 0])
    }
    k.beam(cream, [f * 0.104, 1.394, -0.064], [f * 0.026, 1.307, -0.152], 0.047, 0.014)
  }
  if (i === 0 || i === 5) {
    const a = i === 0 ? '#245976' : '#d98035'
    for (const f of [-1, 1]) k.beam(boots[i], [0.124 * f, 1.401, -0.079], [0.113 * f, 1.259, -0.177], 0.041, 0.026)
    k.box(a, [0, 1.127, -0.162], [0.314, 0.374, 0.041])
    k.box(a, [0, 0.848, -0.166], [0.39, 0.291, 0.041])
    k.box(i === 0 ? '#143b61' : '#b65e2d', [0, 0.898, -0.191], [0.318, 0.116, 0.026])
    k.box(cream, [0.069, 1.249, -0.189], [0.119, 0.053, 0.018])
    k.box(i === 0 ? accent : '#efad33', [0.068, 1.247, -0.201], [0.077, 0.019, 0.013])
    for (const f of [-1, 1]) {
      k.ball(brass, [0.115 * f, 1.267, -0.193], [0.012, 0.012, 0.009])
      k.box('#e7b974', [f * 0.143, 0.899, -0.206], [0.008, 0.089, 0.009])
    }
    if (i === 0) {
      k.box(boots[i], [0.23, 0.916, 0], [0.124, 0.209, 0.232])
      k.tube('#566075', [0.231, 1.047, 0], 0.029, 0.034, 0.174, 7)
      band(k, accent, 1.421, 0.107, 0.118, 0.063)
    }
  } else if (i === 1 || i === 6) {
    band(k, '#f6e99f', 1.251, w + 0.009, 0.165, 0.044)
    band(k, accent, 0.864, 0.218, 0.161, 0.052)
    for (const f of [-1, 1]) {
      k.beam(ink, [f * 0.149, 1.382, -0.057], [f * 0.158, 1.039, -0.138], 0.057)
      k.beam('#eee6cb', [f * 0.149, 1.386, -0.09], [f * 0.158, 1.054, -0.169], 0.025)
    }
    k.box(i === 1 ? '#873b39' : '#da701b', [0, 1.149, 0.219], [0.39, 0.491, 0.198])
    k.box(ink, [0, 1.317, 0.292], [0.411, 0.088, 0.114])
    band(k, c, 1.421, 0.128, 0.127, 0.066)
    if (i === 1) {
      k.box(ink, [-0.16, 1.272, -0.165], [0.084, 0.145, 0.081])
      k.tube(ink, [-0.177, 1.391, -0.167], 0.008, 0.011, 0.182, 6)
      k.box('#7ce2df', [-0.16, 1.301, -0.214], [0.049, 0.024, 0.011])
    }
  } else if (i === 2) {
    band(k, accent, 1.432, 0.161, 0.152, 0.107)
    k.tri([-0.157, 1.45, -0.139], [0.177, 1.465, -0.139], [0.107, 1.137, -0.194], accent)
    k.beam('#7dc4d5', [-0.137, 1.434, -0.151], [0.102, 1.162, -0.199], 0.016, 0.009)
    k.beam('#6096c5', [-0.076, 1.438, -0.153], [0.109, 1.218, -0.199], 0.011, 0.01)
    k.beam('#5a3729', [0.132, 1.387, -0.1], [-0.181, 0.916, -0.133], 0.071, 0.024)
    k.box(boots[i], [-0.22, 0.911, 0.04], [0.142, 0.225, 0.318])
    for (const f of [-1, 1]) k.tube(cream, [f * 0.109, 1.168, 0.217], 0.069, 0.068, 0.524, 7, [0, 0, f * 0.103])
  } else if (i === 3) {
    band(k, accent, 1.396, 0.133, 0.14, 0.052)
    for (const f of [-1, 1]) {
      const rot: V3 = [0, f * 0.33, 0]
      k.tube(ink, [0.125 * f, 1.365, -0.139], 0.079, 0.081, 0.054, 10, [Math.PI / 2, 0, 0])
      k.box(accent, [0.126 * f, 1.365, -0.177], [0.066, 0.07, 0.029], rot)
      k.beam('#f5ddc6', [0.114 * f, 1.406, -0.091], [0.035 * f, 1.241, -0.167], 0.017)
    }
    k.box(brass, [0, 1.194, -0.177], [0.028, 0.092, 0.024])
  } else {
    band(k, accent, 1.421, 0.131, 0.137, 0.062)
    for (const f of [-1, 1]) k.beam(boots[i], [f * 0.148, 1.358, -0.081], [f * 0.098, 1.091, -0.16], 0.037)
    k.box(ink, [0, 1.153, 0.178], [0.354, 0.458, 0.199])
    k.tube('#6f9274', [0, 1.367, 0.24], 0.093, 0.093, 0.428, 8, [0, 0, Math.PI * 0.5])
  }
  return k
}

// Unit-length limbs point along local Y. The view solves the elbow and
// wrist positions at run time so that the tool does not slide in the hand.
export function sleeve(i: number) {
  const c = cloth[i],
    hand = i === 1 || i === 6 ? ink : skin[i]
  const upper = new Kit()
    .tube(c, [0, 0.496, 0], 0.069, 0.087, 1, 8)
    .ball(c, [0, 0.066, 0], [0.091, 0.301, 0.091], [0, 0, 0], 1)
    .tube(trim[i], [0, 0.753, 0], 0.077, 0.079, 0.103, 8)
  const lower = new Kit()
    .ball(shade(c, 0.834), [0, 0.043, 0], [0.076, 0.243, 0.072])
    .tube(i === 5 ? cream : c, [0, 0.433, 0], 0.056, 0.071, 0.867, 8)
    .tube(shade(c, 0.58), [0, 0.816, 0], 0.057, 0.063, 0.125, 8)
  // A cupped palm with curled fingers. The thumb crosses the grip, while
  // the knuckles curve back towards the cuff on the far side.
  lower.ball(hand, [0, 0.983, 0.005], [0.048, 0.178, 0.044], [0, 0, 0], 1)
  const glove = i === 1 || i === 6
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 0.021,
      length = 1.168 - 0.012 * (j - 1.35) ** 2
    const shadeBy = glove ? 1.19 : 1.03
    lower.ball(shade(hand, shadeBy), [x, length - 0.032, 0.006], [0.012, 0.069, 0.032], [0, 0, 0.04 * (j - 1)])
    lower.ball(shade(hand, 0.945), [x, length - 0.076, -0.017], [0.012, 0.083, 0.017])
  }
  lower.ball(hand, [0.033, 1.017, -0.023], [0.021, 0.093, 0.031], [0.1, -0.5, -0.166], 1)
  if (glove) lower.box(trim[i], [0, 0.927, 0.044], [0.053, 0.045, 0.009])
  return { upper, lower }
}
