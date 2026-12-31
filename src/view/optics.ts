import { Kit, type Paint } from './kit'
import type { BodySpec } from './fleet-kit'
import { TAU, type V3 } from '../core/math'

const nose: V3 = [Math.PI / 2, 0, 0],
  metal = '#9da7ba',
  graphite = '#222533',
  black = '#0c1324'
// Build the optics into the existing body and luminous batches. A dark
// reflector, polished bezel, inset projector and two bright catchlights
// remain distinct when bloom is turned down.
function projector(k: Kit, l: Kit, x: number, y: number, z: number, r: number, tint: Paint, warm = false) {
  const d = Math.sign(z)
  k.tube(graphite, [x, y, z + d * 0.001], r * 0.83, r * 0.85, 0.006, 24, nose)
  k.tube(warm ? '#bf7541' : '#475268', [x, y, z + d * 0.005], r * 0.723, r * 0.703, 0.006, 20, nose)
  l.tube(tint, [x, y, z + d * 0.009], r * 0.572, r * 0.559, 0.005, 20, nose)
  l.tube(
    z > 0 ? '#ff7368' : warm ? '#ffebad' : '#d4f7ff',
    [x, y, z + d * 0.012],
    r * 0.347,
    r * 0.368,
    0.005,
    16,
    nose
  )
  for (const side of [-1, 1]) {
    k.box(
      metal,
      [x + side * r * 0.593, y + r * 0.167, z + d * 0.009],
      [0.009, r * 0.269, 0.008],
      [0, 0, side * 0.319]
    )
    l.box(tint, [x + side * r * 0.719, y - r * 0.138, z + d * 0.008], [0.008, r * 0.141, 0.006])
  }
}
function blades(k: Kit, x: number, y: number, z: number, n: number, width: number, h: number, theta = 0) {
  for (let i = 1; i < n; i++) {
    const t = (i / n - 0.5) * width
    k.box(graphite, [x + Math.cos(theta) * t, y + Math.sin(theta) * t, z], [0.011, h, 0.009], [0, 0, theta])
  }
}
function comb(k: Kit, width: number, center: number, z: number, height: number, count: number) {
  for (let i = 0; i < count; i++) {
    const x = (i / (count - 1) - 0.5) * width
    if (Math.abs(x) < 0.096) continue
    k.box('#46445a', [x, center, z], [0.014, height, 0.029])
  }
}
export function optics(model: number, size: BodySpec, k: Kit, l: Kit, b: Kit) {
  const { width: w, length: len, deck: y } = size
  for (const s of [-1, 1]) {
    if (model === 0 || model === 1) {
      const h = y - (model === 0 ? 0.16 : 0.097) - 0.128
      const x = s * w * 0.65
      k.box(black, [x, h, -len - 0.066], [0.354, 0.077, 0.008])
      for (let j = -1; j <= 1; j++) {
        const xx = x + 0.117 * j
        l.box('#e4f3ff', [xx, h, -len - 0.073], [0.095, 0.041, 0.007])
        k.box('#a1abbf', [xx, h - 0.029, -len - 0.074], [0.093, 0.007, 0.009])
      }
      if (model === 0) {
        for (let i = 0; i < 2; i++) {
          const cx = s * (w * 0.728 - 0.261 * i)
          k.tube('#7d182d', [cx, y - 0.201, len + 0.142], 0.069, 0.069, 0.009, 22, nose)
          b.tube('#fa2c37', [cx, y - 0.201, len + 0.147], 0.036, 0.036, 0.011, 16, nose)
        }
      } else {
        for (let i = 0; i < 2; i++)
          projector(k, l, s * (0.148 + 0.296 * i), 0.741, -len - 0.299, 0.113, i ? '#ffae3a' : '#fff7cc', true)
      }
    }
    if (model === 1 || model === 3) blades(k, s * w * 0.594, y - 0.178, len + 0.128, 8, 0.635, 0.121)
    if (model === 2) {
      projector(k, l, s * 0.657, 1.209, -2.492, 0.1, '#ffd674', true)
      blades(k, s * 0.895, 1.209, -2.479, 4, 0.204, 0.229)
      blades(k, s * 0.768, 1.245, 2.441, 5, 0.318, 0.142)
      for (const z of [-1.53, 1.53]) {
        for (let i = -1; i <= 1; i++) {
          const zz = z + i * 0.229
          k.box('#161826', [s * 1.198, 1.441, zz], [0.189, 0.033, 0.126])
          k.tube(metal, [s * 1.235, 1.465, zz], 0.019, 0.019, 0.025, 6)
        }
      }
    }
    if (model === 4) {
      for (let j = 0; j < 2; j++)
        projector(k, l, s * (0.611 + j * 0.275), 0.78, -len - 0.12, 0.104, '#ffefd4', true)
      for (let j = 0; j < 3; j++) {
        const x = s * (0.526 + j * 0.167)
        for (const a of [-1, 1])
          k.box(
            '#711930',
            [x + s * a * 0.009, 0.809 + a * 0.077, len + 0.114],
            [0.099, 0.014, 0.009],
            [0, 0, -s * 0.12]
          )
      }
    }
    if (model === 5) {
      for (let i = 0; i < 2; i++)
        projector(k, l, s * (0.141 + 0.286 * i), 1.992, -0.725, 0.091, i ? '#fff7ca' : '#ffd051', true)
      projector(k, b, s * 0.697, 1.071, 2.145, 0.103, '#ff2829')
      blades(k, s * 0.323, 0.859, -2.102, 3, 0.18, 0.081)
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 6
        k.tube('#d8ccbb', [0.198 * Math.sin(a), 1.234 + 0.198 * Math.cos(a), 2.196], 0.014, 0.014, 0.015, 6, nose)
      }
    }
    if (model === 6) {
      blades(k, s * 0.743, 0.941, -len - 0.066, 5, 0.387, 0.053)
      blades(k, s * 0.723, 1.033, len + 0.088, 7, 0.469, 0.089)
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.5) / 6
        k.box(
          '#802438',
          [s * (0.946 - 0.136 * t), 1.102 + 0.654 * t, 2.425 - 0.292 * t],
          [0.097, 0.015, 0.014],
          [-0.37, 0, 0]
        )
      }
    }
    if (model === 7) {
      for (let j = 0; j < 3; j++) {
        const z = -2.314 + j * 0.069
        blades(k, s * 0.893, 0.474 + j * 0.095, z, 4, 0.316, 0.036, s * 0.06)
      }
      for (let j = 0; j < 12; j++) {
        const a = (TAU * j) / 12
        k.box(
          '#546078',
          [s * 0.527 + Math.sin(a) * 0.069, 0.282 + Math.cos(a) * 0.069, 2.415],
          [0.014, 0.056, 0.024],
          [0, 0, -a + 0.309]
        )
      }
      b.tube('#3af9f0', [s * 0.527, 0.282, 2.427], 0.038, 0.042, 0.021, 16, nose)
    }
  }
  if (model === 0) comb(k, 0.766, 0.719, -len - 0.072, 0.153, 17)
  if (model === 4) comb(k, 0.937, 0.785, -len - 0.068, 0.247, 21)
  if (model === 6) comb(k, 0.941, 0.797, -len - 0.062, 0.178, 19)
  if (model === 7) blades(k, 0, 0.591, 2.37, 42, 2.186, 0.053)
  if (model === 2)
    for (let i = -2; i <= 2; i++) {
      blades(k, i * 0.32, 2.416, -0.91, 3, 0.191, 0.143)
      k.box(metal, [i * 0.32, 2.503, -0.874], [0.216, 0.01, 0.017])
    }
}
