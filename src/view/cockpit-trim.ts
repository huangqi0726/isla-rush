import * as T from 'three/webgpu'
import { clamp, TAU, type V3 } from '../core/math'
import { Kit, blend, shade, type Paint } from './kit'

export const metal = '#a4afbc',
  bone = '#efe8cf',
  black = '#101521',
  charcoal = '#252937'
export const axial: V3 = [Math.PI / 2, 0, 0]
export const hands = [-1, 1] as const

// Dashboard materials and wheel travel are paired to the actual vehicle,
// including the timber rim on the V8 and the carbon yoke in the prototype.
const settings = [
  ['sport', '#252734', '#3e4150', '#ffa521', 1.86],
  ['rally', '#1b2632', '#314054', '#37eeb1', 2.02],
  ['trail', '#272b33', '#51525a', '#ff893b', 2.36],
  ['sport', '#171b2a', '#303347', '#b398ff', 1.47],
  ['classic', '#402a2a', '#864e35', '#ffcf81', 2.26],
  ['trail', '#252533', '#3c3d4b', '#fa842a', 2.17],
  ['tour', '#273340', '#526574', '#26efcb', 1.99],
  ['electric', '#191b2d', '#34324d', '#54ffed', 1.28],
] as const
export function trimFor(model: number, paint: string) {
  const [kind, skin, inset, accent, turn] = settings[model]
  const stripe = kind === 'sport' ? blend(accent, paint, 0.493) : new T.Color(accent)
  return { model, kind, skin, inset, accent, turn, stripe }
}
export type Trim = ReturnType<typeof trimFor>

// A narrow chamfered strip in the local XY plane. Stitching, dial markings
// and small glyphs are merged rather than drawn as individual objects.
export function stroke(k: Kit, tone: Paint, x: number, y: number, u: number, v: number, z: number, width: number) {
  const dx = u - x,
    dy = v - y,
    s = (0.5 * width) / Math.hypot(dx, dy)
  k.quad(
    [x - dy * s, y + dx * s, z],
    [u - dy * s, v + dx * s, z],
    [u + dy * s, v - dx * s, z],
    [x + dy * s, y - dx * s, z],
    tone
  )
}
export function bezel(k: Kit, tone: Paint, p: V3, r: number, thickness: number, segments = 28) {
  const g = new T.TorusGeometry(r, thickness, 6, segments)
  k.geom(g, tone, p)
  g.dispose()
}

export function steering(trim: Trim) {
  const k = new Kit(),
    { kind, skin, stripe } = trim
  const vintage = kind === 'classic',
    yoke = kind === 'electric',
    trail = kind === 'trail'
  const leather = vintage ? '#834124' : trail ? '#2c2a31' : '#171a25'
  const point = (a: number, phi: number): V3 => {
    const grip = Math.abs(Math.sin(a)) ** 6
    const section = (vintage ? 0.0148 : trail ? 0.024 : 0.0203) * (1 + 0.213 * grip)
    const r = 0.177 + Math.cos(phi) * section
    const x = r * Math.sin(a)
    let y = r * Math.cos(a)
    if (!vintage && !trail) y = Math.max(y, -0.142 + Math.cos(phi) * -0.017)
    if (yoke) y = clamp(y, -0.121 - 0.018 * Math.cos(phi), 0.108 + 0.021 * Math.cos(phi))
    return [x, y, Math.sin(phi) * section + 0.006 * grip]
  }
  const n = 84
  for (let i = 0; i < n; i++) {
    const a = ((i - 0.5) * TAU) / n,
      b = ((i + 0.5) * TAU) / n
    const grip = Math.abs(Math.sin(a)) > 0.82
    if (yoke && Math.cos(a) > 0.694) continue
    const tone =
      !vintage && (i === 0 || (yoke && Math.abs(Math.sin(a)) < 0.761))
        ? stripe
        : vintage
          ? shade(leather, 0.843 + 0.237 * Math.sin(i * 2.143) ** 2)
          : grip
            ? charcoal
            : leather
    for (let j = 0; j < 8; j++) {
      const u = (j * TAU) / 8,
        v = ((j + 1) * TAU) / 8
      k.quad(point(a, u), point(b, u), point(b, v), point(a, v), tone)
    }
    const stitch = vintage ? bone : stripe
    k.beam(stitch, point(a, 2.296), point(a + 0.047, 2.296), 0.00163, 0.00153)
    if (vintage && i % 7 === 0) k.tube(metal, point(a, Math.PI / 2), 0.0038, 0.0038, 0.0011, 7, axial)
  }
  if (yoke)
    for (const sign of hands) {
      k.bevel(charcoal, [sign * 0.151, 0.093, 0.003], [0.073, 0.059, 0.051], 0.023, [0, 0, sign * -0.251])
      k.box(stripe, [sign * 0.158, 0.112, 0.012], [0.048, 0.014, 0.02], [0, 0, sign * -0.251])
    }
  const spoke = (a: number, width: number, tone: Paint) => {
    const x = Math.sin(a),
      y = Math.cos(a)
    const p = (d: number, f: number, z: number): V3 => [d * x + f * width * y, d * y - f * width * x, z]
    const left = p(0.031, -0.549, 0.018),
      right = p(0.031, 0.549, 0.018)
    const end = vintage ? 0.169 : 0.16
    const open = !vintage && Math.abs(x) > 0.57
    if (open) {
      // Split grip mounts keep a window over the centre display in a turn.
      for (const s of hands) {
        k.quad(
          p(0.031, s * 0.549, 0.018),
          p(0.066, s * 0.461, 0.017),
          p(end, s * 0.514, 0.004),
          p(end, s * 0.812, 0.004),
          tone
        )
        k.beam(tone, p(0.05, s * 0.257, 0.015), p(0.102, s * 0.576, 0.009), 0.011, 0.008)
      }
    } else k.quad(left, right, p(end, 0.812, 0.004), p(end, -0.812, 0.004), tone)
    for (const sign of hands) {
      k.quad(
        p(0.031, sign * 0.549, 0.018),
        p(end, sign * 0.812, 0.004),
        p(end, sign * 0.812, -0.017),
        p(0.031, sign * 0.549, -0.016),
        shade(tone, 0.47)
      )
      if (!vintage) k.beam(stripe, p(0.066, sign * 0.533, 0.016), p(0.142, sign * 0.705, 0.008), 0.004, 0.004)
    }
    if (vintage)
      for (let j = 0; j < 4; j++)
        k.tube(black, p(0.071 + j * 0.021, 0, 0.021 - j * 0.0026), 0.005 + j * 0.0007, 0.006, 0.0016, 10, axial)
    else if (Math.abs(x) > 0.57) {
      k.box(black, p(0.151, 0, 0.016), [0.029, 0.057, 0.013], [0, 0, Math.PI * 0.5 - a])
      for (let j = -1; j <= 1; j++)
        k.box(j ? metal : stripe, p(0.151, j * 0.279, 0.024), [0.015, 0.004, 0.004], [0, 0, Math.PI * 0.5 - a])
    }
  }
  for (const sign of hands) spoke(sign * (vintage ? 1.74 : 1.71), vintage ? 0.029 : 0.049, vintage ? metal : skin)
  if (trail) for (const sign of hands) spoke(Math.PI + sign * 0.466, 0.032, charcoal)
  else spoke(Math.PI, vintage ? 0.029 : 0.044, vintage ? metal : charcoal)
  const r = trail ? 0.068 : vintage ? 0.052 : 0.06
  k.tube(vintage ? metal : black, [0, 0, 0.012], r, r + 0.009, 0.047, 24, axial)
  k.tube(vintage ? '#643625' : skin, [0, 0, 0.039], r * 0.891, r * 0.95, 0.011, 20, axial)
  bezel(k, vintage ? bone : metal, [0, 0, 0.043], r * 0.762, 0.0026)
  for (const sign of hands)
    k.quad(
      [0, -0.012, 0.049],
      [sign * 0.003, 0.004, 0.049],
      [sign * 0.031, 0.014, 0.049],
      [sign * 0.018, -0.001, 0.049],
      vintage ? bone : stripe
    )
  if (trail)
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6
      k.tube(metal, [Math.sin(a) * 0.059, Math.cos(a) * 0.059, 0.043], 0.005, 0.006, 0.006, 6, axial)
    }
  return k
}
