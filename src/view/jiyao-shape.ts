import * as T from 'three/webgpu'
import { TAU, type V3 } from '../core/math'
import { Kit, color, type Paint } from './kit'

// Metres, with the origin at the midpoint of the hip joints.
export const hipHeight = 0.931,
  eyeLevel = 0.696,
  shoulder = 0.446
export const cream = '#fff1d4',
  ivory = '#faebcf',
  ochre = '#f4ae39',
  flame = '#ef5428',
  rust = '#ad3328'
export const navy = '#21294b',
  indigo = '#344372',
  night = '#181b31',
  steel = '#84939c',
  brass = '#daa156'
export const carbon = '#222737',
  leather = '#613629',
  skin = '#e6a06b'

type Coordinates = (u: number, v: number) => V3
type Tone = Paint | ((u: number, v: number) => Paint)
export type Profile = [height: number, rx: number, rz: number, x?: number, z?: number]

/** Low and high detail use the same curves and cut lines. Smooth surface
 * normals come from neighbouring grid samples, including the wrap seam. */
export class Cut extends Kit {
  constructor(readonly low = false) {
    super()
  }
  grid(across: number, along: number, point: Coordinates, tone: Tone, closed = false) {
    const stride = across + (closed ? 0 : 1),
      n = (along + 1) * stride
    const vertices: V3[] = [],
      normals: T.Vector3[] = [],
      tones: T.Color[] = []
    for (let i = 0; i < n; i++) {
      const u = (i % stride) / across,
        v = Math.floor(i / stride) / along
      vertices.push(point(u, v))
      tones.push(color(typeof tone === 'function' ? tone(u, v) : tone))
    }
    const du = new T.Vector3(),
      dv = new T.Vector3()
    for (let i = 0; i < n; i++) {
      const col = i % stride
      const l = vertices[col ? i - 1 : closed ? i + stride - 1 : i],
        r = vertices[col < stride - 1 ? i + 1 : closed ? i - stride + 1 : i]
      const a = vertices[i < stride ? i : i - stride],
        b = vertices[i + stride >= n ? i : i + stride]
      du.set(r[0] - l[0], r[1] - l[1], r[2] - l[2])
      dv.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      normals.push(new T.Vector3().crossVectors(dv, du).normalize())
    }
    const write = (index: number) => {
      const p = vertices[index],
        q = normals[index],
        c = tones[index]
      this.p.push(p[0], p[1], p[2])
      this.n.push(q.x, q.y, q.z)
      this.c.push(c.r, c.g, c.b)
    }
    for (let j = 0; j < along; j++)
      for (let i = 0; i < across; i++) {
        const a = j * stride + i,
          b = j * stride + ((i + 1) % stride)
        write(a)
        write(a + stride)
        write(b + stride)
        write(a)
        write(b + stride)
        write(b)
      }
    return this
  }
  profile(c: Tone, rings: Profile[], segments = 18, cap = true) {
    const n = this.low ? Math.max(6, Math.round(segments * 0.5)) : segments
    const at: Coordinates = (u, v) => {
      const [y, w, d, x = 0, z = 0] = rings[Math.round(v * (rings.length - 1))]
      return [x + Math.sin(u * TAU) * w, y, z - Math.cos(u * TAU) * d]
    }
    this.grid(n, rings.length - 1, at, c, true)
    if (cap)
      for (const t of [0, 1]) {
        const ink = typeof c === 'function' ? c(0, t) : c
        for (let i = 1; i < n - 1; i++) {
          const a = at(0, t),
            b = at(i / n, t),
            d = at((i + 1) / n, t)
          if (t) this.tri(a, d, b, ink)
          else this.tri(a, b, d, ink)
        }
      }
    return this
  }
  /** A swept cross section for seams, straps, hair and the rolled scarf.
   * A transported basis prevents flips when a curve passes vertical. */
  sweep(c: Tone, coords: V3[], widths: number[] | number, depth = 1, sides = 6, detail = 2, hint: V3 = [1, 0, 0]) {
    const line = new T.CatmullRomCurve3(coords.map(p => new T.Vector3(...p)))
    const sections = (coords.length - 1) * (this.low ? 1 : detail)
    const points = line.getPoints(sections)
    const axis = new T.Vector3(...hint),
      tangent = new T.Vector3()
    const frames = points.map((p, j) => {
      tangent.subVectors(points[Math.min(j + 1, sections)], points[Math.max(0, j - 1)]).normalize()
      axis.addScaledVector(tangent, -axis.dot(tangent))
      if (axis.lengthSq() < 0.0001) {
        axis.set(0, 0, 1)
        if (Math.abs(tangent.z) > 0.98) axis.set(0, 1, 0)
        axis.addScaledVector(tangent, -axis.dot(tangent))
      }
      axis.normalize()
      const u = j / sections
      const a = typeof widths === 'number' ? 0 : u * (widths.length - 1)
      const m = Math.floor(a)
      const w =
        typeof widths === 'number'
          ? widths
          : T.MathUtils.lerp(widths[m], widths[Math.min(m + 1, widths.length - 1)], a - m)
      return {
        p,
        x: axis.clone().multiplyScalar(w),
        z: new T.Vector3().crossVectors(axis, tangent).multiplyScalar(w * depth),
      }
    })
    const v = new T.Vector3()
    return this.grid(
      this.low ? Math.max(3, sides >> 1) : sides,
      sections,
      (u, t) => {
        const f = frames[Math.round(t * sections)]
        v.copy(f.p)
          .addScaledVector(f.x, Math.cos(u * TAU))
          .addScaledVector(f.z, Math.sin(u * TAU))
        return [v.x, v.y, v.z]
      },
      c,
      true
    )
  }
  patch(c: Paint, x: number, y: number, z: number, w: number, h: number) {
    this.quad(
      [x - w * 0.5, y - h * 0.5, z],
      [x - w * 0.5, y + h * 0.5, z],
      [x + w * 0.5, y + h * 0.5, z],
      [x + w * 0.5, y - h * 0.5, z],
      c
    )
    return this
  }
}
