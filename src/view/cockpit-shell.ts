import { carSpecs } from '../game/data'
import { liveries } from '../game/gallery'
import type { V3 } from '../core/math'
import { Kit, blend, shade } from './kit'
import { axial, bezel, black, bone, charcoal, hands, metal, type Trim } from './cockpit-trim'
import { lettering } from './cockpit-dials'

/** Reconstruct the exposed bonnet from the driver's eye. Its front edge falls
 * below the centreline even on the tall pickup. Paint follows the saved wrap. */
export function bonnet(trim: Trim, paint: string, wrap: number, centre: number) {
  const k = new Kit(),
    { model, kind } = trim
  const buggy = model === 5,
    proto = model === 7,
    vintage = model === 4
  const wrapSpec = liveries[wrap - 1]
  const width = buggy ? 0.713 : proto ? 1.181 : model === 2 ? 1.114 : 1.027
  const length = [2.21, 1.873, 2.248, 2.318, 2.347, 2.014, 2.274, 2.318][model]
  const ridge = proto ? 0.156 : kind === 'trail' ? 0.077 : model === 3 ? 0.099 : 0.052
  const cut = (u: number, t: number, lift = 0): V3 => {
    const bulge = Math.max(0, 1 - Math.abs(Math.abs(t) - 0.794) * 5.41)
    const taper = 1 - Math.max(0, u - 0.678) * (proto ? 0.545 : 0.149)
    return [
      centre + width * t * taper,
      -0.271 -
        Math.max(0, 1 - u / 0.394) * (proto ? 0.154 : 0.062) -
        u * (vintage ? 0.014 : proto ? 0.095 : 0.033) +
        bulge * ridge * (0.25 + 0.75 * Math.sin(u * 2.238)) -
        0.021 * t * t +
        lift,
      -0.878 - u * (length - 0.878) + Math.pow(Math.abs(t), 3) * 0.168,
    ]
  }
  const sections = [-1, -0.93, -0.836, -0.767, -0.613, -0.32, 0, 0.32, 0.613, 0.767, 0.836, 0.93, 1]
  for (let j = 0; j < 9; j++) {
    const u = j / 9,
      v = (j + 1) / 9
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i]
      const outer = Math.abs(a + b) > 0.93
      const c = wrapSpec && outer ? wrapSpec.secondary : paint
      k.quad(cut(u, a), cut(u, b), cut(v, b), cut(v, a), c)
      if (j === 8) k.quad(cut(v, a), cut(v, b), cut(v, b, -0.152), cut(v, a, -0.152), shade(c, 0.55))
    }
    for (const sign of hands) {
      const offset = wrapSpec
        ? 0.41
        : vintage
          ? 0.51
          : model === 0
            ? 0.161
            : proto
              ? 0.296
              : model === 3
                ? 0.37
                : 0.557
      const w = wrapSpec ? 0.097 : vintage || model === 0 ? 0.143 : proto ? 0.044 : 0.017
      const tint =
        wrapSpec?.flash ?? (vintage ? bone : proto ? '#59ffdb' : model === 0 ? black : blend(paint, bone, 0.261))
      const a = sign * (offset - w * 0.5),
        b = sign * (offset + w * 0.5)
      k.quad(cut(u, a, 0.004), cut(u, b, 0.004), cut(v, b, 0.004), cut(v, a, 0.004), tint)
      if (vintage || wrapSpec) {
        const inner = sign * (offset + w * 0.5 + 0.037)
        k.quad(
          cut(u, inner, 0.005),
          cut(u, inner + 0.022 * sign, 0.005),
          cut(v, inner + 0.022 * sign, 0.005),
          cut(v, inner, 0.005),
          wrapSpec?.accent ?? bone
        )
      }
      const edge = sign * 0.93
      k.quad(
        cut(u, edge, 0.003),
        cut(u, edge + sign * 0.009, 0.003),
        cut(v, edge + sign * 0.009, 0.003),
        cut(v, edge, 0.003),
        shade(paint, 0.34)
      )
    }
  }
  if (vintage || model === 1 || buggy) {
    const w = vintage ? 0.683 : buggy ? 0.337 : 0.57
    k.bevel(paint, [centre, -0.282, -1.593], [w, 0.103, 0.592], 0.043, [-0.029, 0, 0])
    for (let i = 0; i < 4; i++)
      k.box(black, [centre, -0.225 - i * 0.002, -1.432 - i * 0.091], [w * 0.776, 0.012, 0.05])
  }
  if (proto || model === 3)
    for (const sign of hands)
      for (let i = 0; i < 5; i++) {
        const u = 0.694 - i * 0.062
        for (const [l, r] of [
          [0.707, 0.767],
          [0.767, 0.836],
          [0.836, 0.88],
        ])
          k.quad(
            cut(u, l * sign, 0.005),
            cut(u, r * sign, 0.005),
            cut(u + 0.028, r * sign, 0.005),
            cut(u + 0.028, l * sign, 0.005),
            charcoal
          )
      }
  if (model === 2) {
    k.bevel(charcoal, [centre, -0.422, -2.027], [2.104, 0.083, 0.142], 0.034)
    for (const sign of hands) k.box(black, cut(0.526, sign * 0.693, 0.021), [0.077, 0.067, 0.354])
  }
  return k
}

function outlet(k: Kit, x: number, trim: Trim) {
  const { kind, inset } = trim
  const y = -0.332,
    z = -0.624
  if (kind === 'classic' || kind === 'trail' || kind === 'rally') {
    const rim = kind === 'classic' ? bone : metal
    k.tube(black, [x, y, z], 0.062, 0.071, 0.053, 24, axial)
    bezel(k, rim, [x, y, z + 0.021], 0.063, 0.0065)
    bezel(k, charcoal, [x, y, z + 0.026], 0.056, 0.0047)
    for (let j = -2; j <= 2; j++) {
      const h = j * 0.018
      k.box(inset, [x, y + h, z + 0.031], [Math.sqrt(0.052 ** 2 - h * h) * 2, 0.0064, 0.019], [-0.377, 0, 0])
    }
    k.box(rim, [x + 0.011, y, z + 0.043], [0.023, 0.013, 0.011])
  } else {
    const w = kind === 'electric' ? 0.277 : 0.207
    k.bevel(inset, [x, y, z - 0.005], [w, 0.087, 0.046], 0.019)
    k.box(black, [x, y, z + 0.018], [w - 0.019, 0.063, 0.01])
    for (let j = -1; j <= 1; j++)
      k.box(j === 0 ? metal : charcoal, [x, y + j * 0.018, z + 0.028], [w - 0.034, 0.004, 0.017], [-0.301, 0, 0])
    k.box(metal, [x - 0.043, y, z + 0.033], [0.031, 0.012, 0.019])
  }
}

export function dash(trim: Trim, centre: number, paint: string) {
  const k = new Kit(),
    { model, kind, stripe, skin, inset } = trim
  const classic = kind === 'classic',
    rugged = kind === 'trail',
    proto = kind === 'electric'
  const width = proto ? 1.025 : 1.137
  // The central instrument recess lies behind the padded upper roll.
  k.bevel(skin, [centre, -0.512, -0.991], [width * 2, 0.536, 0.321], 0.057)
  k.bevel(charcoal, [centre, -0.754, -0.582], [width * 2, 0.511, 0.581], 0.061)
  k.bevel(skin, [centre, 0.472, 0.132], [width * 1.784, 0.127, 1.074], 0.056)
  k.bevel(black, [centre, 0.411, -0.364], [width * 1.756, 0.057, 0.103], 0.024)
  const edge = classic ? '#c59767' : metal
  for (const sign of hands) {
    const end = centre + sign * width,
      inner = sign * 0.231
    const span = Math.abs(end - inner),
      x = (inner + end) * 0.5
    k.bevel(skin, [x, -0.458, -0.774], [span, 0.416, 0.316], 0.061)
    k.bevel(inset, [x, -0.374, -0.637], [span - 0.018, 0.162, 0.058], 0.023)
    k.box(black, [x, -0.279, -0.626], [span - 0.017, 0.014, 0.026])
    k.box(edge, [x, -0.286, -0.608], [span - 0.023, 0.007, 0.009])
    k.box(stripe, [x, -0.452, -0.602], [span - 0.026, 0.008, 0.008])
    // Double seam on the dash bolster.
    for (let s = 0.024; s < span - 0.041; s += 0.022)
      for (const line of [0, 0.008])
        k.box(classic ? bone : stripe, [inner + sign * s, -0.261 - line, -0.636], [0.012, 0.0023, 0.0028])
    outlet(k, sign * (proto ? 0.426 : 0.384), trim)
    const lower: V3 = [end, -0.224, -0.914]
    const upper: V3 = [centre + sign * width * 0.794, 0.419, -0.287]
    k.beam(skin, upper, [upper[0], 0.416, 0.62], 0.131, 0.127)
    k.beam(black, [end, -0.298, 0.463], [upper[0], 0.427, 0.496], 0.142, 0.128)
    if (model === 5) {
      k.beam(paint, lower, upper, 0.078, 0.079)
      k.beam(
        black,
        [lower[0] - sign * 0.088, -0.234, -0.945],
        [upper[0] - sign * 0.081, 0.414, -0.346],
        0.041,
        0.044
      )
      k.beam(stripe, [end, -0.216, -0.817], [end, 0.26, 0.192], 0.064)
    } else {
      k.beam(skin, lower, upper, 0.102, 0.119)
      k.beam(black, [lower[0] - sign * 0.079, -0.214, -0.936], [upper[0] - sign * 0.062, 0.419, -0.312], 0.033)
      k.beam(paint, [lower[0] + sign * 0.061, -0.238, -0.914], [upper[0] + sign * 0.064, 0.411, -0.293], 0.053)
    }
    // Glancing sideways reveals the top of the door and its actual frame.
    k.bevel(skin, [end, -0.533, -0.184], [0.178, 0.594, 1.595], 0.048)
    k.box(black, [end, -0.233, -0.131], [0.127, 0.037, 1.48])
    k.box(paint, [end + sign * 0.092, -0.229, -0.142], [0.066, 0.043, 1.533])
    k.box(inset, [end - sign * 0.096, -0.346, -0.187], [0.018, 0.116, 1.291])
    k.box(edge, [end - sign * 0.111, -0.318, -0.219], [0.017, 0.018, 0.297])
    k.box(stripe, [end - sign * 0.111, -0.274, -0.166], [0.01, 0.005, 1.298])
    if (rugged) {
      k.beam(stripe, [end - sign * 0.069, -0.148, -0.758], [end - sign * 0.112, 0.116, -0.513], 0.026)
      for (const side of hands)
        k.box(black, [x + side * (span * 0.5 - 0.049), -0.351, -0.601], [0.017, 0.019, 0.018])
    }
  }
  // Rubber seal at the foot of the windscreen. Its narrow wipers stay
  // below the centreline and do not cover the road as the car pitches.
  k.bevel(black, [centre, -0.248, -1.076], [width * 1.963, 0.053, 0.092], 0.018)
  for (const side of hands) {
    const x = centre + 0.524 * side
    k.beam(charcoal, [x - 0.344, -0.221, -1.068], [x + 0.357, -0.207, -1.095], 0.012, 0.016)
    k.beam(black, [x + 0.074, -0.21, -1.094], [x - 0.279, -0.232, -1.047], 0.012, 0.019)
  }
  const x = proto ? 0.733 : 0.652
  if (classic) {
    k.bevel('#75452f', [x, -0.349, -0.595], [0.355, 0.097, 0.037], 0.014)
    for (let i = 0; i < 5; i++) k.box('#955b3b', [x, -0.382 + i * 0.016, -0.575], [0.315, 0.003, 0.004])
  }
  lettering(k, 'ISLA', x, -0.336, -0.57, 0.027, classic ? bone : metal)
  lettering(k, String(carSpecs[model].number).padStart(2, '0'), x + 0.094, -0.336, -0.571, 0.027, stripe)
  for (let i = 0; i < 3; i++) {
    k.tube(black, [x - 0.083 + i * 0.078, -0.429, -0.601], 0.028, 0.034, 0.052, 12, axial)
    k.tube(edge, [x - 0.083 + i * 0.078, -0.429, -0.571], 0.024, 0.025, 0.014, 16, axial)
  }
  k.tube(black, [0, -0.423, -0.617], 0.059, 0.066, 0.193, 18, axial)
  for (const side of hands) {
    k.beam(black, [0, -0.419, -0.628], [side * 0.209, -0.331, -0.644], 0.021)
    k.box(charcoal, [side * 0.209, -0.329, -0.638], [0.068, 0.033, 0.04])
    k.box(metal, [side * 0.203, -0.328, -0.616], [0.019, 0.009, 0.004])
    if (!classic && !rugged) k.bevel(inset, [side * 0.181, -0.342, -0.607], [0.027, 0.09, 0.021], 0.009)
  }
  return k
}
