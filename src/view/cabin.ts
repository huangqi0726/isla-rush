import * as T from 'three/webgpu'
import { Kit, shade, blend, type Paint } from './kit'
import type { BodySpec } from './fleet-kit'
import type { V3 } from '../core/math'

const leather = '#1c1f2b',
  textile = '#333847',
  inset = '#465061',
  silver = '#9daab7'
const wheelRim = new T.TorusGeometry(0.172, 0.019, 7, 30)
const vent = new T.TorusGeometry(0.043, 0.009, 5, 14)
const shifter = new T.SphereGeometry(0.036, 9, 6)
const cross: V3 = [Math.PI / 2, 0, 0]

// The mesh, the sitting driver and both hand targets use one set of
// measurements. Low sports cars put the steering hub below the window sill.
export function drivingPosition(model: number, size: BodySpec) {
  const pickup = model === 2,
    buggy = model === 5,
    proto = model === 7
  const deck = pickup ? 1.482 : proto ? 0.815 : buggy ? 1.104 : size.deck + 0.025
  const high = pickup ? 2.13 : size.roof - (proto ? 0.071 : 0.115)
  const half = proto ? 0.466 : buggy ? 0.632 : pickup ? 0.886 : size.width - 0.186
  const seatZ = pickup ? 0.151 : proto ? 0.248 : Math.min(0.373, size.rearRoof - 0.164)
  const seatX = proto ? 0 : buggy ? 0.345 : half * 0.49
  const unit = [0.914, 0.962, 1, 0.847, 0.91, 1, 0.992, 0.811][model]
  const wheel = proto ? 0.756 : pickup ? 1.12 : buggy ? 0.922 : model === 3 ? 0.891 : 1
  const steering = buggy ? -0.334 : seatZ - 0.64
  const cy = deck + 0.035 - (model === 3 ? 0.127 : model === 0 || model === 4 ? 0.071 : 0)
  const hip = high - ([0, 3, 4, 7].includes(model) ? 0.857 : model === 2 ? 0.94 : 0.898) * unit
  const handwheel = {
    x: 0,
    y: (cy - hip) / unit,
    z: (steering - seatZ + 0.17) / unit,
    radius: (0.172 * wheel) / unit,
  }
  return { deck, high, half, seatX, seatZ, unit, wheel, steering, cy, hip, handwheel }
}

/** Cabin above the beltline of the exterior model. The width of each
 * cockpit is taken at the narrow roof pillar, including the open buggy. */
export function drivingCabin(model: number, size: BodySpec, paint: Paint) {
  const k = new Kit()
  const pickup = model === 2,
    buggy = model === 5,
    proto = model === 7
  const hatch = model === 1 || model === 6
  const classic = model === 4
  const { deck, high, half, seatZ, seatX, wheel, steering, cy } = drivingPosition(model, size)
  const head = high - deck
  const near = pickup ? -1.092 : buggy ? -0.872 : proto ? -0.822 : size.frontPillar + 0.096
  const far = pickup ? 0.615 : buggy ? 0.874 : proto ? 0.952 : size.rearPillar - 0.072
  const accent = classic ? '#b67a53' : buggy ? '#ff7a36' : proto ? '#42e3ce' : blend(paint, '#ede3b5', 0.19)
  const trim = classic ? '#71463b' : leather
  const dashZ = near + (pickup ? 0.245 : proto ? 0.31 : buggy ? 0.22 : 0.329)
  if (!buggy) {
    // Deep padded parcel shelf, dash bolster and rear bulkhead.
    k.bevel(leather, [0, deck - 0.014, (near + far) / 2], [half * 2, 0.067, far - near], 0.029)
    k.bevel(textile, [0, deck + 0.01, near + 0.154], [half * 1.968, 0.105, 0.314], 0.032)
    k.box(leather, [0, deck + 0.026, far - 0.091], [half * 1.843, 0.038, 0.202])
    for (const s of [-1, 1]) {
      const side = half * s
      k.beam(
        blackSeal,
        [side * 0.99, deck + 0.013, near + 0.069],
        [side * 0.99, deck + 0.013, far - 0.043],
        0.058,
        0.082
      )
      k.beam(inset, [side * 0.985, deck + 0.034, near + 0.086], [side * 0.985, deck + 0.034, far - 0.068], 0.018)
      // A layered bucket shell, stitched inset, bolsters and belt guides.
      if (proto && s === 1) continue
      const x = proto ? 0 : s * seatX
      const w = proto ? 0.486 : half * 0.573
      const seatHeight = head * 0.79
      k.bevel(trim, [x, deck + seatHeight * 0.404, seatZ], [w, seatHeight, 0.137], 0.066, [-0.158, 0, 0])
      k.bevel(
        textile,
        [x, deck + seatHeight * 0.288, seatZ - 0.068],
        [w * 0.76, seatHeight * 0.77, 0.073],
        0.032,
        [-0.158, 0, 0]
      )
      for (const hand of [-1, 1]) {
        const a = x + hand * w * 0.421
        k.bevel(inset, [a, deck + head * 0.253, seatZ - 0.063], [w * 0.177, seatHeight * 0.742, 0.135], 0.042, [
          -0.19,
          hand * 0.228,
          0,
        ])
        k.beam(
          accent,
          [x + hand * w * 0.247, deck + 0.014, seatZ - 0.113],
          [x + hand * w * 0.159, deck + head * 0.562, seatZ - 0.075],
          0.034,
          0.017
        )
        k.box(leather, [x + hand * w * 0.154, deck + head * 0.563, seatZ - 0.068], [w * 0.158, 0.033, 0.05])
        k.tube(silver, [x + hand * w * 0.183, deck + head * 0.676, seatZ + 0.028], 0.009, 0.009, head * 0.29, 6)
      }
      k.bevel(
        trim,
        [x, deck + head * 0.803, seatZ + 0.043],
        [w * 0.633, head * 0.263, 0.131],
        0.052,
        [-0.109, 0, 0]
      )
      k.box(accent, [x, deck + head * 0.816, seatZ - 0.025], [w * 0.313, 0.013, 0.004])
      if (hatch) {
        const rearZ = far - 0.394
        k.bevel(textile, [x, deck + head * 0.185, rearZ], [w * 0.93, head * 0.437, 0.132], 0.04)
        k.bevel(leather, [x, deck + head * 0.529, rearZ + 0.032], [w * 0.524, head * 0.297, 0.13], 0.049)
      }
    }
    if (!hatch && !pickup && !proto) {
      // Cross braces between the rear suspension towers.
      for (const s of [-1, 1])
        k.beam(
          shade(accent, 0.565),
          [half * 0.84 * s, deck + 0.048, seatZ + 0.399],
          [-half * 0.8 * s, deck + head * 0.768, seatZ + 0.201],
          0.039
        )
    }
    if (!proto) {
      const z = pickup ? -0.83 : size.frontRoof + 0.029
      k.beam(leather, [0, high + 0.042, z], [0, high - 0.06, z + 0.022], 0.025)
      k.bevel(leather, [0, high - 0.064, z + 0.021], [0.284, 0.084, 0.067], 0.029)
      k.box('#6c8094', [0, high - 0.058, z + 0.056], [0.251, 0.059, 0.006])
    }
  }
  // Cluster and steering column. Set slightly to the left as seen from the rear.
  const col = -seatX
  k.tube(leather, [col, cy, (dashZ + steering) / 2], 0.033, 0.046, Math.abs(steering - dashZ), 12, cross)
  k.bevel(trim, [col, deck + 0.032, dashZ - 0.039], [0.375 * wheel, 0.124 * wheel, 0.151], 0.053)
  k.geom(wheelRim, classic ? '#8b573d' : '#141624', [col, cy, steering], [wheel, wheel, wheel], [-0.376, 0, 0])
  k.tube('#454c5d', [col, cy, steering - 0.019], wheel * 0.059, wheel * 0.046, 0.081, 14, cross)
  for (const sign of [-1, 1]) {
    k.beam(silver, [col, cy, steering], [col + sign * 0.164 * wheel, cy + 0.016, steering - 0.009], 0.021)
    k.geom(vent, silver, [col + sign * 0.076 * wheel, deck + 0.076, dashZ + 0.036], [wheel, wheel, wheel])
    k.tube(
      '#132133',
      [col + sign * 0.076 * wheel, deck + 0.076, dashZ + 0.038],
      0.037 * wheel,
      0.038 * wheel,
      0.009,
      14,
      cross
    )
    k.beam(
      '#51bfdd',
      [col + sign * 0.076 * wheel, deck + 0.076, dashZ + 0.045],
      [col + sign * 0.054 * wheel, deck + 0.097, dashZ + 0.045],
      0.005
    )
  }
  k.beam(silver, [col, cy, steering], [col, cy - 0.152 * wheel, steering + 0.06], 0.028)
  k.bevel(accent, [col, cy + 0.157 * wheel, steering - 0.062], [0.041, 0.026, 0.043], 0.011)
  if (!proto) {
    k.bevel(textile, [0, deck + 0.039, dashZ - 0.035], [0.226, 0.104, 0.136], 0.023)
    k.box('#478ca6', [0, deck + 0.044, dashZ + 0.035], [0.185, 0.069, 0.008])
    k.geom(shifter, leather, [0.041, deck + 0.058, dashZ + 0.259])
  }
  return k
}
const blackSeal = '#181925'
