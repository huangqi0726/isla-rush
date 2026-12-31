import { mix, smooth, TAU, type V3 } from '../core/math'
import { blend, shade } from './kit'
import { Cut, brass, leather } from './jiyao-shape'

const roots = '#201a21',
  chestnut = '#472a26',
  sheen = '#74422f'
const sides = [-1, 1]
const centre = 0.017,
  radius = 0.109

// Eye-centred ellipsoid, cropped above the ears and tapered at the nape.
// Both meshes use the same silhouette. No textures or transparent cards.
function crown(a: number, phi: number, extra = 0): V3 {
  const c = Math.cos(phi)
  return [
    Math.sin(a) * c * (0.097 + extra),
    centre + Math.sin(phi) * (radius + extra),
    0.017 - Math.cos(a) * c * (0.123 + extra),
  ]
}

function hairline(a: number) {
  const az = Math.acos(Math.cos(a))
  const brow = 0.056 + 0.006 * Math.sin(3 * a + 0.17) + 0.008 * Math.sin(az * 2.355)
  const cut = mix(brow, 0.013, smooth(0.77, 1.304, az))
  return (
    cut +
    0.006 * Math.exp(-(((az - 1.532) / 0.162) ** 2)) -
    (0.091 + 0.003 * Math.sin(a * 8.37)) * smooth(1.675, 2.52, az)
  )
}

// Short tapered locks, with a narrow warm highlight over a broader shadow.
// The highlight is painted on the same surface, avoiding flickering edges.
function lock(k: Cut, path: V3[], widths: number[], warmth: number, axis: V3, depth = 0.48) {
  const mid = blend(roots, chestnut, warmth)
  k.sweep(
    (u, v) => {
      const strand = Math.cos((u + 0.18 * v) * TAU)
      const glint = (0.5 + 0.5 * strand) ** 4 * Math.sin(Math.PI * v)
      return blend(shade(mid, 0.817 + 0.18 * strand), sheen, glint * warmth * 0.644)
    },
    path,
    widths,
    depth,
    7,
    3,
    axis
  )
}

export function locks(k: Cut) {
  // Emboss a continuous comb pattern on the cap, from the swept crown down
  // to a short fade. No intersecting clumps at the back of the head.
  const comb = (a: number, v: number) => {
    const part = 1.36 * Math.sin(a * 2.0) + 0.66 * Math.sin(a * 5.0)
    const flow = 11 * a + part - 4.473 * v + 0.575 * Math.sin(2 * a + v * 5.24)
    return (0.5 + 0.5 * Math.sin(flow)) ** 1.47
  }
  k.grid(
    k.low ? 24 : 76,
    k.low ? 7 : 18,
    (u, v) => {
      const a = u * TAU,
        lower = Math.asin((hairline(a) - centre) / radius)
      const t = mix(lower, Math.PI / 2 - 0.003, v)
      const cut = -0.008 * (1 - smooth(0, 0.126, v))
      const ridges = 0.00339 * comb(a, v) * Math.sin(v * Math.PI)
      return crown(a, t, cut + ridges)
    },
    (u, v) => {
      const a = TAU * u
      const streak = comb(a, v)
      const lift = Math.sin(v * Math.PI)
      const c = blend(roots, chestnut, 0.133 + 0.406 * v + 0.374 * streak * lift)
      return blend(c, sheen, 0.17 * streak * lift * (0.62 + 0.37 * Math.cos(a * 3 + v * 4.72)))
    },
    true
  )

  // Wind-swept quiff. The part is offset from centre; the leading tips
  // turn to the driver's right and stay clear of the eyebrows.
  const sections = [
    [-0.071, -0.082, 0.091, -0.019, 0.012],
    [-0.059, -0.068, 0.107, -0.014, 0.015],
    [-0.046, -0.041, 0.118, -0.004, 0.017],
    [-0.032, -0.014, 0.126, -0.017, 0.017],
    [-0.017, 0.009, 0.132, -0.009, 0.018],
    [-0.001, 0.031, 0.135, -0.023, 0.018],
    [0.018, 0.051, 0.127, -0.011, 0.017],
    [0.034, 0.068, 0.119, -0.003, 0.017],
    [0.051, 0.079, 0.107, -0.014, 0.014],
    [0.066, 0.089, 0.092, 0.003, 0.012],
  ]
  for (let j = 0; j < sections.length; j++) {
    const [x, tip, top, z, r] = sections[j]
    const line: V3[] = [
      [x, 0.068, -0.077 + x * x * 7.91],
      [mix(x, tip, 0.06), mix(0.066, top, 0.46), -0.084 + x * x * 6.61],
      [mix(x, tip, 0.309), mix(0.074, top, 0.723), -0.065 + x * x * 4.97],
      [mix(x, tip, 0.684), top - 0.008, mix(-0.061, z, 0.662)],
      [tip, top - 0.002, z],
      [tip * 0.764, top * 0.846, z + 0.032],
    ]
    lock(
      k,
      line,
      [r * 0.46, r * 0.841, r, r * 0.772, r * 0.357, 0.00139],
      0.441 + 0.127 * ((j + 1) % 4),
      [1, 0, 0],
      0.664
    )
  }
  for (const f of sides) {
    // Join the short sideburn to the temple, including its inner edge as
    // seen from the opposite side of the windscreen.
    k.quad(
      [f * 0.078, 0.037, -0.032],
      [f * 0.091, 0.033, -0.019],
      [f * 0.086, -0.017, -0.012],
      [f * 0.077, -0.009, -0.004],
      roots
    )
    lock(
      k,
      [
        [f * 0.079, 0.051, -0.036],
        [f * 0.087, 0.031, -0.027],
        [f * 0.087, 0.001, -0.016],
        [f * 0.082, -0.023, -0.009],
      ],
      [0.009, 0.014, 0.009, 0.003],
      0.339,
      [0, 0, 1],
      0.373
    )
    if (!k.low)
      lock(
        k,
        [
          crown(0.758 * f, 0.565),
          crown(1.034 * f, 0.689, 0.0026),
          crown(1.395 * f, 0.716, 0.0036),
          crown(1.789 * f, 0.652, 0.001),
          crown(2.16 * f, 0.487, -0.008),
        ],
        [0.004, 0.011, 0.013, 0.007, 0.001],
        0.714,
        [0, 1, 0],
        0.271
      )
  }
}

export function goggles(k: Cut, lens: Cut) {
  // The two folded edges of the leather strap sit flush against the hair.
  const band = (u: number, v: number, depth = 0.0048): V3 => {
    const a = u * TAU
    const y = 0.034 + 0.041 * Math.cos(a) + v * 0.014
    return crown(a, Math.asin((y - centre) / radius), depth)
  }
  const n = k.low ? 24 : 56
  k.grid(n, k.low ? 2 : 4, band, (_u, v) => (v < 0.21 || v > 0.79 ? '#382329' : leather), true)
  for (const edge of [0, 1]) k.grid(n, 1, (u, v) => band(u, edge, mix(-0.007, 0.0048, v)), '#36232a', true)
  k.beam('#744336', [-0.013, 0.082, -0.107], [0.013, 0.082, -0.107], 0.009, 0.011)
  for (const f of sides) {
    const x = f * 0.039,
      y = 0.084,
      z = -0.084
    const rot: V3 = [0.21, -f * 0.391, 0.082 * f]
    k.ball('#251e26', [x, y, z], [0.042, 0.026, 0.021], rot, k.low ? 0 : 1)
    k.beam(leather, [f * 0.081, 0.067, -0.043], [f * 0.069, 0.083, -0.079], 0.019, 0.014)
    k.box(brass, [f * 0.082, 0.075, -0.061], [0.005, 0.013, 0.016], [0.322, -f * 0.349, 0.041 * f])
    if (!k.low) k.ball('#ffe8b3', [f * 0.085, 0.076, -0.062], [0.0023, 0.0028, 0.0023])
    const point = (a: number, r: number): V3 => {
      const u = Math.sin(a) * r,
        v = Math.cos(a) * r
      return [
        x + u * 0.0346 * (1 + 0.074 * v * v),
        y + v * 0.0208 * (1 + 0.156 * u * u) + 0.002 * u * f,
        z - 0.032 + 0.006 * r * r + 0.013 * u * f + 0.004 * v,
      ]
    }
    const frame = [
      [1.051, 0.023],
      [1.114, 0.012],
      [1.1, 0.003],
      [1.064, -0.001],
      [1, -0.0015],
      [0.977, 0.001],
    ]
    k.grid(
      k.low ? 12 : 28,
      frame.length - 1,
      (u, v) => {
        const [r, h] = frame[Math.round(v * (frame.length - 1))]
        const p = point(u * TAU, r)
        p[2] += h
        return p
      },
      (_u, v) => (v < 0.3 ? '#432c27' : v < 0.7 ? '#b76b27' : '#ffd46e'),
      true
    )
    lens.grid(
      k.low ? 12 : 28,
      k.low ? 2 : 6,
      (u, v) => point(u * TAU, 0.004 + v),
      (u, v) => {
        const t = Math.cos(u * TAU) * v
        return t < 0 ? blend('#ab421c', '#ff9c25', -t) : blend('#eb7f17', '#ffe670', t)
      },
      true
    )
    if (!k.low) {
      const stripe: V3[] = [point(-1.011, 0.813), point(-0.763, 0.797), point(-0.392, 0.819), point(0.093, 0.814)]
      lens.sweep(
        '#fff3bc',
        stripe.map(([x, y, z]): V3 => [x, y, z - 0.00151]),
        [0.0005, 0.00174, 0.00146, 0.00049],
        0.65,
        4,
        2,
        [0, 1, 0]
      )
      lens.ball('#fff5ca', point(0.811, 0.734), [0.00167, 0.00191, 0.0014])
    }
  }
}
