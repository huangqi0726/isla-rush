import * as T from 'three/webgpu'
import { cameraPosition, densityFogFactor, distance, fog, positionWorld, smoothstep, uniform } from 'three/tsl'
import { Kit, blend, shade, type Paint } from './kit'
import { TAU, type V3 } from '../core/math'

// The small twigs, leaflets and splinters only need to be instanced at close
// range. Match by the actual kit so the shared world seed is never replayed.
const details = new WeakMap<Kit, Kit>()
export function botanicalDetail(base: Kit) {
  return details.get(base)
}
export function addDetail(base: Kit) {
  const detail = new Kit()
  details.set(base, detail)
  return detail
}

export const at = (o: V3, a: number, d: number, dy = 0, side = 0): V3 => [
  o[0] + Math.sin(a) * d + Math.cos(a) * side,
  o[1] + dy,
  o[2] + Math.cos(a) * d - Math.sin(a) * side,
]

// Open-ended tapered limbs. The two rings sit perpendicular to the axis,
// so a branch can emerge at any angle without a square-cut end.
export function limb(k: Kit, a: V3, b: V3, r: number, tip: number, bark: Paint, sides = 5) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2]
  const h = Math.hypot(x, z),
    length = Math.hypot(h, y)
  const cs = h ? x / h : 1,
    sn = h ? z / h : 0
  const ring = (o: V3, radius: number, i: number): V3 => {
    const angle = (TAU * i) / sides
    const u = Math.cos(angle) * radius,
      v = (Math.sin(angle) * radius) / length
    return [o[0] + sn * u + cs * y * v, o[1] - h * v, o[2] - cs * u + sn * y * v]
  }
  const light = shade(bark, 1.24),
    dark = shade(bark, 0.748)
  for (let i = 0; i < sides; i++)
    k.quad(
      ring(a, r, i),
      ring(a, r, i + 1),
      ring(b, tip, i + 1),
      ring(b, tip, i),
      i % 2 ? bark : dark,
      dark,
      i % 2 ? light : bark,
      light
    )
}

// A folded spray of tapering blades. Highlights sit at the ends instead of
// covering the whole leaf; the undersides remain legible against the sky.
export function spray(k: Kit, o: V3, a: number, size: number, tint: Paint, count = 5) {
  const tip = blend(tint, '#fff69c', 0.145)
  const low = shade(tint, 0.71)
  for (let j = 0; j < count; j++) {
    const u = j / (count - 1),
      t = a + (u - 0.5) * 3.614
    const d = (0.64 + Math.sin(Math.PI * u) * 0.31) * size
    const top = at(o, t, d, d * (j % 2 ? 0.45 : 0.113))
    const ridge = at(o, t, 0.476 * d, 0.455 * d)
    k.tri(o, at(o, t, 0.42 * d, 0.074 * d, 0.273 * d), top, low, tint, tip)
    k.tri(o, top, ridge, low, tip, tint)
    k.tri(o, ridge, at(o, t, 0.47 * d, 0.157 * d, -0.29 * d), low, tint, tip)
    k.tri(ridge, top, at(o, t, 0.47 * d, 0.157 * d, -0.29 * d), tint, tip, tint)
  }
}

// The giant coastal pillars need the same atmospheric treatment as the
// offshore landmarks. Ordinary boulders retain the full near-scene fog.
export function cragMaterial(scene: T.Scene) {
  const rock = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide })
  const mist = scene.fog
  if (mist instanceof T.FogExp2) {
    const density = uniform(mist.density).onRenderUpdate(() => mist.density)
    const range = distance(cameraPosition, positionWorld)
    // Some granite faces are still in view across a 580 m strait.
    const strength = smoothstep(490, 911, range).mul(0.53).add(0.47)
    rock.fog = false
    rock.outputNode = fog(uniform(mist.color), densityFogFactor(density.mul(strength)))
  }
  return rock
}
