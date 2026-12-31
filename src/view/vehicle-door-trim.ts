import type { V3 } from '../core/math'
import { Kit, blend, shade } from './kit'
import type { BodySpec } from './fleet-kit'
import type { DoorLayout } from './vehicle-door'
import type { Plane } from './vehicle-cut'

const rubber = '#191a26',
  fabric = '#303040',
  rim = '#67677a',
  chrome = '#c1c6c9'

// Section through the side opening at the belt and roof. The front edge of
// the glass follows the rake of the windscreen, clear of the structural post.
export function jamb(model: number, shape: BodySpec, layout: DoorLayout) {
  const pickup = model === 2
  const x = pickup ? 1.019 : shape.width
  const belt = pickup ? 1.464 : shape.deck
  const top = pickup ? 2.071 : shape.roof - 0.119
  const topX = pickup ? 0.933 : model === 4 ? 0.836 : model === 6 ? 0.861 : shape.width - 0.264
  const shoulder = pickup ? 0.985 : shape.width - 0.114
  const topZ = pickup ? layout.frontZ : Math.max(layout.frontZ, shape.frontRoof + 0.058)
  const rake = (topZ - layout.frontZ) / (top - belt)
  const inner = x - 0.246
  // The low wedge has a deep intake behind its handle. Carry that complete
  // scoop on the door, tapering back in at the quarter window.
  const tail = model === 3 ? 0.88 : layout.rearZ
  const tailTop = model === 3 ? 0.551 : tail
  const sweep = (tail - tailTop) / (top - belt + 0.132)
  const tailBelt = tailTop + sweep * (top - belt)
  return { x, belt, top, topX, shoulder, topZ, rake, inner, tail, tailBelt, tailTop, sweep }
}

export function opening(model: number, shape: BodySpec, layout: DoorLayout, side: -1 | 1) {
  const { sillY, frontZ } = layout
  const { belt, top, rake, inner, tail, tailTop, sweep } = jamb(model, shape, layout)
  if (layout.kind === 'canopy') {
    const bay: Plane[] = [
      [0, 0, 1, 0.788],
      [0, 0, -1, 0.465],
      [1, 0, 0, 0.491],
      [-1, 0, 0, 0.491],
      [0, 1, 0, -0.368],
      [0, -1, 0, 0.842],
    ]
    return { body: bay, glass: [], lining: [...bay.slice(0, -1), [0, -1, 0, 0.868] as Plane] }
  }
  const edges: Plane[] = [
    [0, 0, 1, -frontZ],
    [0, 0, -1, tail],
    [0, 1, 0, -sillY],
    [0, -1, 0, top],
    [0, -rake, 1, belt * rake - frontZ],
  ]
  if (sweep) edges.push([0, -sweep, -1, tailTop + top * sweep])
  return {
    body: [[side, 0, 0, -0.099] as Plane, ...edges],
    glass: [[side, 0, 0, -0.56] as Plane, ...edges],
    lining: [
      [side, 0, 0, -0.099] as Plane,
      [0, 0, 1, -frontZ],
      [0, 0, -1, tail],
      [0, 1, 0, -belt + 0.064],
      [0, -1, 0, belt + 0.085],
    ] as Plane[],
    exterior: [side, 0.166, 0, -inner - belt * 0.166] as Plane,
  }
}

// Add the surfaces exposed only while the cabin is open. These sit below
// the existing seats, steering column and trim; they use the cabin finish.
export function interior(model: number, shape: BodySpec, layout: DoorLayout, side: -1 | 1, paint: string) {
  const { seatX, seatY, seatZ, sillY, frontZ } = layout
  const { x, belt, topX, top, topZ, tail, tailBelt, tailTop, shoulder } = jamb(model, shape, layout)
  const canopy = layout.kind === 'canopy'
  const base = canopy ? 0.368 : sillY
  const front = canopy ? -0.788 : frontZ,
    rear = canopy ? 0.465 : tail
  const span = rear - front,
    middle = (rear + front) * 0.5
  const k = new Kit(),
    trim = blend(paint, '#252038', 0.661)
  const seat = side * seatX
  const rail = canopy ? 0.491 : x - 0.019
  const width = canopy ? 0.982 : rail - 0.092
  const centre = canopy ? 0 : side * (0.092 + width * 0.5)
  const high = canopy ? 0.811 : belt
  const w = canopy ? 0.45 : Math.min(0.553, seatX * 1.319)
  k.box(rubber, [centre, base - 0.039, middle], [width, 0.079, span + 0.022])
  for (const z of [front, rear]) {
    k.box(fabric, [centre, (base + high) * 0.5, z], [width, high - base, 0.054])
    k.box(rubber, [centre, high - 0.046, z], [width, 0.084, 0.071])
  }
  const edges = canopy ? [-1, 1] : [side]
  for (const f of edges) {
    const sx = canopy ? f * rail : side * 0.098
    k.box(rubber, [sx, (base + high) * 0.5, middle], [0.049, high - base, span])
    k.box(iron, [f * (rail - 0.057), base + 0.012, middle], [0.122, 0.031, span])
    k.box(chrome, [f * (rail - 0.057), base + 0.031, middle], [0.073, 0.012, span * 0.67])
    for (const i of [-2, -1, 0, 1, 2])
      k.box(rubber, [f * (rail - 0.049), base + 0.039, middle + i * 0.054], [0.036, 0.005, 0.031])
    if (canopy) {
      k.tube(iron, [f * 0.335, 0.681, -1.407], 0.041, 0.041, 0.133, 8, [0, 0, Math.PI / 2])
      k.bevel(rubber, [f * 0.527, 0.751, -0.514], [0.092, 0.117, 0.124], 0.023)
    } else {
      const lip: V3 = [f * topX, top, tailTop]
      k.beam(rubber, [f * topX, top, topZ], lip, 0.057)
      k.beam(rubber, lip, [f * shoulder, belt, tailBelt], 0.057)
      k.beam(iron, [f * (rail - 0.033), base, rear], [f * (rail - 0.033), belt - 0.132, rear], 0.064)
      k.box(chrome, [f * (rail - 0.045), base + 0.358, rear - 0.019], [0.055, 0.078, 0.048])
    }
  }
  k.box(
    rubber,
    [seat, (seatY + base) * 0.5 - 0.051, seatZ - 0.136],
    [w * 0.908, Math.max(0.061, seatY - base - 0.056), 0.521]
  )
  k.bevel(fabric, [seat, seatY - 0.072, seatZ - 0.098], [w, 0.144, 0.597], 0.043, [-0.094, 0, 0])
  k.bevel(iron, [seat, seatY - 0.011, seatZ - 0.102], [w * 0.707, 0.058, 0.495], 0.019, [-0.094, 0, 0])
  k.bevel(
    fabric,
    [seat, (seatY + high) * 0.5, seatZ + 0.171],
    [w, Math.max(0.112, high - seatY + 0.057), 0.143],
    0.036,
    [-0.135, 0, 0]
  )
  for (const f of [-1, 1]) {
    k.bevel(trim, [seat + f * w * 0.416, seatY + 0.014, seatZ - 0.106], [w * 0.146, 0.125, 0.543], 0.029)
    k.beam(
      rim,
      [seat + f * w * 0.359, seatY + 0.071, seatZ + 0.151],
      [seat + f * w * 0.359, seatY + 0.033, seatZ - 0.34],
      0.018
    )
  }
  k.box('#e53527', [seat - side * w * 0.463, seatY + 0.059, seatZ + 0.078], [0.054, 0.092, 0.082])
  return k
}
const iron = '#464756'

// Both gas struts share the same stroke. Build them on the local Y axis
// so a single transform can follow the two sides of the rising canopy.
export function gasStruts() {
  const k = new Kit()
  for (const s of [-1, 1]) {
    k.tube(chrome, [s * 0.527, 0.66, 0], 0.012, 0.012, 0.68, 8)
    k.tube(iron, [s * 0.527, 0.219, 0], 0.024, 0.024, 0.438, 8)
    k.tube('#ff8b3d', [s * 0.527, 0.418, 0], 0.026, 0.026, 0.043, 8)
  }
  return k
}

export function doorTrim(model: number, shape: BodySpec, layout: DoorLayout, side: -1 | 1, paint: string) {
  const { sillY, frontZ, rearZ } = layout
  const { x, belt, top, topX, shoulder, topZ, inner, tail, tailBelt, tailTop } = jamb(model, shape, layout)
  const k = new Kit(),
    s = side
  const length = rearZ - frontZ,
    middle = (frontZ + rearZ) * 0.5
  const height = belt - sillY
  const width = (y: number) => inner + (belt - y) * 0.166
  const p = (y: number, z: number, dx = 0): V3 => [s * (width(y) + dx), y, z]
  const trim = shade(paint, 0.68),
    leather = blend('#363445', paint, 0.098)
  // Closed ends, rubber seal and metal return from the skin.
  for (const z of [frontZ, tail]) {
    const end = z === tail ? tailBelt : frontZ
    const lip: V3 = [s * (x - 0.044), sillY, z],
      peak: V3 = [s * (x - 0.014), belt - 0.132, z]
    k.quad(p(sillY, z), lip, peak, p(belt - 0.132, z), trim)
    k.quad(p(belt - 0.132, z), peak, [s * shoulder, belt, end], p(belt, end), trim)
    k.beam(rubber, p(sillY, z), p(belt - 0.132, z), 0.032)
    k.beam(rubber, p(belt - 0.132, z), p(belt, end), 0.032)
  }
  k.quad(p(sillY, tail), p(sillY, frontZ), p(belt, frontZ), p(belt, tailBelt), leather)
  if (tail !== tailBelt) k.tri(p(sillY, tail), p(belt - 0.132, tail), p(belt, tailBelt), leather)
  k.quad(p(sillY, tail), p(sillY, frontZ), [s * (x - 0.044), sillY, frontZ], [s * (x - 0.044), sillY, tail], rubber)
  k.quad(p(belt, tailBelt), p(belt, frontZ), [s * shoulder, belt, frontZ], [s * shoulder, belt, tailBelt], rubber)
  const handleY = sillY + height * 0.641
  const tilt: V3 = [0, 0, s * 0.164]
  k.bevel(fabric, p(handleY, middle, -0.01), [0.057, height * 0.432, length * 0.882], 0.023, tilt)
  k.bevel(iron, p(handleY - 0.061, middle + 0.078, -0.051), [0.135, 0.079, length * 0.58], 0.028)
  k.bevel(chrome, p(handleY + 0.064, middle - 0.169, -0.045), [0.043, 0.038, 0.192], 0.013)
  k.box('#ff693a', p(sillY + 0.104, tail - 0.089, -0.014), [0.017, 0.037, 0.083], tilt)
  k.box(rubber, p(belt - 0.061, middle, -0.012), [0.048, 0.067, length * 0.971])
  k.beam(trim, p(belt - 0.108, frontZ + 0.062, -0.039), p(belt - 0.108, rearZ - 0.062, -0.039), 0.019)
  k.tube('#1e202d', p(sillY + 0.129, frontZ + 0.174, -0.021), 0.103, 0.103, 0.033, 12, [0, 0, s * 1.727])
  k.tube('#474852', p(sillY + 0.129, frontZ + 0.174, -0.043), 0.078, 0.078, 0.014, 12, [0, 0, s * 1.727])
  const a: V3 = [s * shoulder, belt, frontZ],
    b: V3 = [s * topX, top, topZ]
  const c: V3 = [s * topX, top, tailTop],
    d: V3 = [s * shoulder, belt, tailBelt]
  k.beam(rubber, a, b, 0.053)
    .beam(rubber, b, c, model === 2 ? 0.115 : 0.085, 0.053)
    .beam(rubber, c, d, 0.059)
  k.beam(iron, a, d, 0.062)
  return k
}
