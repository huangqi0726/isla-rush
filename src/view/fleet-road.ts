import { shade, blend } from './kit'
import type { V3 } from '../core/math'
import {
  canopy,
  loft,
  wheelHouses,
  outlet,
  nose,
  sides,
  tyre,
  coal,
  slate,
  steel,
  chrome,
  ivory,
  amber,
  ruby,
  type Panels,
} from './fleet-kit'

// Iron: a long flat hood, restrained chrome, inset pairs of lamps and a
// stepped rear transom. The bands follow the bonnet and raised rear lip.
export function iron(p: Panels) {
  const { body: k, headlights: light, brakes, paint, size, low } = p
  const { length: l, width: w, wheelZ: r, deck: y, frontPillar: fp, rearPillar: rp, rearRoof: rr, roof: h } = size
  const dark = shade(paint, 0.54),
    edge = blend(paint, ivory, 0.25)
  loft(k, paint, [
    [-l, 0.359, 0.81, 0.966, 1.009],
    [-2.174, 0.246, 0.888, 1.018, w],
    [-r, 0.261, 0.943, 1.058, w],
    [fp, 0.249, 0.984, y, w],
    [0.467, 0.249, 0.946, 1.064, w],
    [0.942, 0.253, 0.969, 1.089, w * 1.018],
    [rp, 0.258, 0.996, 1.115, w * 1.019],
    [l - 0.147, 0.28, 0.996, 1.132, w],
    [l, 0.302, 0.913, 1.095, w - 0.026],
  ])
  // Wide rear pillars and inset dark vinyl top.
  canopy(p, [[0.556, -0.113]], 0.812, chrome, paint)
  k.bevel(coal, [0, h - 0.039, 0.272], [1.615, 0.089, 1.129], 0.043)
  k.box(tyre, [0, 0.31, 0], [1.5, 0.147, 4.34])
  wheelHouses(p, edge)
  // Hood scoop and a white twin pinstripe.
  k.bevel(dark, [0, 1.073, -1.675], [0.834, 0.142, 0.846], 0.058, [-0.06, 0, 0])
  k.bevel(paint, [0, 1.124, -1.68], [0.771, 0.095, 0.764], 0.041)
  k.box(tyre, [0, 1.101, -2.084], [0.698, 0.068, 0.037])
  k.bevel(tyre, [0, 0.787, -l - 0.007], [1.997, 0.316, 0.083], 0.027)
  k.box(chrome, [0, 0.935, -l - 0.057], [1.953, 0.027, 0.043])
  k.box(chrome, [0, 0.619, -l - 0.057], [1.918, 0.032, 0.047])
  k.bevel(chrome, [0, 0.5, -l - 0.013], [2.143, 0.14, 0.163], 0.039)
  k.bevel(tyre, [0, 0.402, -l + 0.041], [1.94, 0.096, 0.194], 0.033)
  k.box('#b36130', [0, 0.785, -l - 0.079], [0.105, 0.109, 0.039], [0, 0, Math.PI / 4])
  k.bevel(coal, [0, 0.804, l + 0.004], [2.024, 0.388, 0.095], 0.053)
  k.bevel(chrome, [0, 0.504, l - 0.019], [2.165, 0.141, 0.192], 0.04)
  k.box(tyre, [0, 0.653, l + 0.044], [0.696, 0.267, 0.061])
  k.box(chrome, [0, 0.924, l + 0.057], [0.379, 0.026, 0.017])
  k.bevel(paint, [0, 1.161, l - 0.107], [2.172, 0.082, 0.268], 0.032, [0.12, 0, 0])
  k.box(tyre, [0, 1.203, l - 0.016], [2.174, 0.022, 0.044])
  for (const s of sides) {
    const x = w * s
    for (const [q, width] of [
      [0.535, 0.182],
      [0.669, 0.03],
    ]) {
      const stripe = (z: number, h: number, d: number): V3 => [s * q + d * width * 0.5, h + 0.007, z]
      const stations = [
        [fp, y],
        [-r, 1.058],
        [-2.174, 1.018],
        [-l, 0.966],
      ]
      for (let i = 1; i < stations.length; i++) {
        const [z0, y0] = stations[i - 1],
          [z1, y1] = stations[i]
        k.quad(stripe(z0, y0, -1), stripe(z0, y0, 1), stripe(z1, y1, 1), stripe(z1, y1, -1), ivory)
      }
      k.quad(
        stripe(rp, 1.115, -1),
        stripe(rp, 1.115, 1),
        stripe(l - 0.21, 1.131, 1),
        stripe(l - 0.21, 1.131, -1),
        ivory
      )
      k.box(ivory, [s * q, 1.203, l - 0.121], [width, 0.012, 0.211], [0.12, 0, 0])
    }
    k.quad(
      [s * 0.813, h - 0.02, rr],
      [s * 0.918, y + 0.056, 1.263],
      [s * 0.998, y + 0.014, rp],
      [s * 0.838, h - 0.087, 0.858],
      paint
    )
    k.beam(chrome, [x, 0.992, -0.922], [x, 0.988, 0.452], 0.035, 0.032)
    k.beam(chrome, [x, 0.988, 0.452], [x * 1.02, 1.037, 1.017], 0.027, 0.031)
    k.box(dark, [s * 1.079, 0.293, 0], [0.176, 0.168, 1.835])
    k.box(chrome, [s * 1.175, 0.26, 0], [0.029, 0.055, 1.921])
    k.box(tyre, [x, 0.393, 0.023], [0.069, 0.099, 1.72])
    k.box(ivory, [x, 0.402, 0.032], [0.087, 0.046, 1.71])
    for (let j = 0; j < 2; j++) {
      const x0 = s * (0.611 + j * 0.275)
      k.tube(chrome, [x0, 0.78, -l - 0.062], 0.139, 0.139, 0.047, 16, nose)
      k.tube(tyre, [x0, 0.78, -l - 0.093], 0.121, 0.121, 0.024, 16, nose)
      light.tube(j ? ivory : '#fffcd9', [x0, 0.78, -l - 0.108], 0.104, 0.104, 0.021, 16, nose)
    }
    light.box(amber, [s * 0.945, 0.417, -l - 0.06], [0.157, 0.045, 0.035])
    for (let j = 0; j < 3; j++) {
      const x0 = s * (0.526 + j * 0.167)
      k.box(chrome, [x0, 0.808, l + 0.064], [0.133, 0.284, 0.032], [0, 0, -s * 0.12])
      brakes.box(ruby, [x0, 0.809, l + 0.091], [0.101, 0.25, 0.031], [0, 0, -s * 0.12])
      brakes.box('#ff805b', [x0, 0.807, l + 0.11], [0.022, 0.209, 0.01], [0, 0, -s * 0.12])
    }
    outlet(k, s * size.outletX, size.outletY, size.outletZ)
    if (low) continue
    k.beam(tyre, [x, 0.953, 0.484], [x * 0.989, 0.434, 0.562], 0.013)
    k.box(chrome, [x, 0.878, 0.28], [0.046, 0.038, 0.211])
    k.box(coal, [x, 0.881, 0.272], [0.054, 0.016, 0.136])
    for (let i = 0; i < 4; i++) {
      k.box(coal, [s * 0.853, 1.175 + i * 0.057, 1.386 - i * 0.106], [0.123, 0.03, 0.114], [0.4, 0, 0])
      k.box(slate, [s * 0.307, 0.68 + i * 0.061, -l - 0.066], [0.453, 0.019, 0.017])
      k.box(tyre, [s * (w + 0.018), 0.795 - i * 0.013, 0.641 + i * 0.053], [0.034, 0.18, 0.025], [-0.19, 0, 0])
    }
    k.box(chrome, [s * 0.613, 0.475, -l - 0.094], [0.074, 0.228, 0.055])
    k.box(tyre, [s * 0.613, 0.499, -l - 0.12], [0.052, 0.143, 0.021])
    k.box(amber, [s * (w + 0.014), 0.641, -2.118], [0.028, 0.068, 0.134])
    k.box('#c32129', [s * (w + 0.006), 0.634, 2.119], [0.029, 0.064, 0.136])
    for (let j = 0; j < 3; j++) k.box(coal, [s * 0.143, 1.173, -1.524 - j * 0.109], [0.19, 0.012, 0.048])
  }
}

// Voyage: the long daylight opening is divided into three panes; the rear
// lamps climb up the D pillars and aluminium rails follow the whole roof.
export function voyage(p: Panels) {
  const { body: k, headlights: light, brakes, paint, size, low } = p
  const { length: l, width: w, deck: y, frontPillar: fp, rearPillar: rp, roof: h } = size
  const navy = '#1a3450',
    jade = '#20bdab',
    base = '#293340'
  loft(k, paint, [
    [-l, 0.485, 0.867, 1.014, 0.977],
    [-2.231, 0.326, 0.983, 1.081, 1.026],
    [-1.556, 0.281, 1.037, 1.147, w],
    [fp, 0.292, 1.06, y, w],
    [1.516, 0.291, 1.079, y, w],
    [rp, 0.32, 1.051, y, w - 0.047],
    [l, 0.406, 1.019, 1.134, w - 0.091],
  ])
  canopy(
    p,
    [
      [0.097, -0.032],
      [1.097, -0.104],
    ],
    0.846,
    navy,
    paint
  )
  k.box(base, [0, 0.343, 0.04], [1.771, 0.131, 4.382])
  wheelHouses(p, base)
  const accent = blend(paint, '#bffcea', 0.31)
  k.bevel(navy, [0, 0.786, -l + 0.004], [1.078, 0.317, 0.078], 0.056)
  k.bevel(base, [0, 0.481, -l + 0.017], [2.022, 0.229, 0.196], 0.08)
  k.box(steel, [0, 0.326, -l + 0.063], [1.42, 0.082, 0.299])
  k.box(chrome, [0, 0.777, -l - 0.049], [0.834, 0.043, 0.022])
  k.box(jade, [0, 0.779, -l - 0.083], [0.134, 0.132, 0.039], [0, 0, 0.785])
  k.bevel(base, [0, 0.48, l + 0.005], [2.054, 0.231, 0.193], 0.061)
  k.bevel(paint, [0, h - 0.036, 1.977], [1.905, 0.107, 0.392], 0.043, [-0.093, 0, 0])
  brakes.box(ruby, [0, h - 0.069, 2.181], [0.783, 0.047, 0.041])
  k.bevel(navy, [0, 1.01, l - 0.03], [1.873, 0.117, 0.113], 0.027)
  k.box(tyre, [0, 0.778, l + 0.025], [0.774, 0.224, 0.061])
  k.box(chrome, [0, 0.912, l + 0.031], [0.678, 0.031, 0.04])
  k.box(jade, [0, 1.016, l + 0.043], [0.081, 0.079, 0.022], [0, 0, 0.785])
  k.beam(base, [-0.061, 1.219, 2.243], [0.481, 1.236, 2.241], 0.026)
  k.bevel('#1a334a', [0, h + 0.005, 0.248], [1.253, 0.02, 1.207], 0.01)
  for (const s of sides) {
    const x = s * w
    k.box(base, [x * 0.968, 0.342, 0.008], [0.166, 0.175, 1.95])
    k.box(steel, [s * 1.132, 0.307, 0], [0.036, 0.054, 1.864])
    k.box(navy, [s * 1.089, 0.503, 0], [0.036, 0.208, 1.816])
    k.box(jade, [s * 1.112, 0.424, 0], [0.022, 0.045, 1.795])
    k.beam(accent, [x, 1.092, -0.871], [x, 1.108, 0.961], 0.042)
    k.box(base, [s * 0.765, h + 0.071, 0.767], [0.074, 0.081, 2.253])
    k.box(chrome, [s * 0.765, h + 0.107, 0.767], [0.078, 0.023, 2.248])
    for (const z of [-0.311, 1.034, 1.819]) k.box(navy, [s * 0.765, h + 0.037, z], [0.112, 0.078, 0.181])
    k.bevel(tyre, [s * 0.755, 0.916, -l - 0.011], [0.46, 0.168, 0.061], 0.021)
    light.box('#dbfff7', [s * 0.743, 0.941, -l - 0.048], [0.39, 0.044, 0.022])
    light.box('#9cf7fd', [s * 0.835, 0.889, -l - 0.055], [0.073, 0.134, 0.024])
    light.box(ivory, [s * 0.696, 0.903, -l - 0.051], [0.092, 0.068, 0.025])
    light.box(amber, [s * 0.865, 0.49, -l - 0.083], [0.19, 0.067, 0.022])
    const lowP: V3 = [s * 0.95, 1.121, 2.321],
      highP: V3 = [s * 0.816, 1.755, 2.021]
    k.beam(base, lowP, highP, 0.169, 0.109)
    brakes.beam(ruby, [s * 0.946, 1.102, 2.38], [s * 0.81, 1.756, 2.088], 0.094, 0.065)
    brakes.box('#ff2541', [s * 0.723, 1.026, l + 0.05], [0.473, 0.128, 0.059])
    brakes.box('#ff976a', [s * 0.73, 0.979, l + 0.084], [0.419, 0.022, 0.012])
    k.box(amber, [s * 0.795, 0.525, l + 0.108], [0.273, 0.048, 0.022])
    outlet(k, s * size.outletX, size.outletY, size.outletZ)
    if (low) continue
    for (const z of [-0.118, 0.794]) {
      k.box(navy, [x, 1.008, z], [0.051, 0.056, 0.22])
      k.box(chrome, [s * (w + 0.023), 1.014, z], [0.025, 0.032, 0.162])
    }
    for (const z of [0.104, 0.914]) k.beam(steel, [x, 1.142, z], [x, 0.512, z + 0.052], 0.015)
    // Twin, wrapped graphic ticks on the D pillar.
    for (let j = 0; j < 2; j++)
      k.beam(j ? jade : ivory, [s * 0.949, 1.186, 2.155 - j * 0.124], [s * 0.862, 1.638, 1.957 - j * 0.124], 0.049)
    k.box(tyre, [s * 0.93, 0.328, 1.923], [0.313, 0.31, 0.052], [-0.066, 0, 0])
    k.box(amber, [s * 0.933, 0.26, 1.961], [0.241, 0.038, 0.018])
    k.box(tyre, [s * 0.722, 0.434, -l - 0.083], [0.174, 0.151, 0.031])
    light.box(ivory, [s * 0.728, 0.465, -l - 0.111], [0.096, 0.046, 0.022])
    k.beam(jade, [x, 1.055, -1.016], [x, 0.99, -1.607], 0.046)
    // Three alpine ridges rise out of the rocker trim. This graphic is kept
    // off the number disc and remains readable on both light and dark paint.
    for (const [c, dx, a, b, z, h] of [
      [navy, 1.114, 0.022, 0.669, 0.431, 0.826],
      [navy, 1.117, 0.446, 0.929, 0.716, 0.748],
      [jade, 1.12, 0.049, 0.529, 0.36, 0.715],
    ] as const)
      k.tri([s * dx, 0.57, a], [s * dx, h, z], [s * dx, 0.57, b], c)
    k.tri([s * 1.123, 0.738, 0.308], [s * 1.123, 0.831, 0.431], [s * 1.123, 0.738, 0.53], ivory)
    k.box(slate, [s * 0.804, 1.043, l + 0.034], [0.039, 0.029, 0.024])
  }
  for (const z of [-0.353, 1.206, 1.804]) k.box(navy, [0, h + 0.066, z], [1.573, 0.065, 0.083])
  if (!low) for (let j = -4; j <= 4; j++) k.box(slate, [j * 0.103, 0.74, -l - 0.061], [0.026, 0.162, 0.014])
}
