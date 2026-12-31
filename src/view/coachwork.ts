import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit, blend, type Paint } from './kit'
import { mix, type V3 } from '../core/math'

type Knot = { p: V3; c: Paint; n: V3 }
const lerp3 = (a: V3, b: V3, f: number): V3 => [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)]
const delta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: V3, b: V3): V3 => {
  const x = a[1] * b[2] - a[2] * b[1],
    y = a[2] * b[0] - a[0] * b[2],
    z = a[0] * b[1] - a[1] * b[0]
  const r = 1 / (Math.hypot(x, y, z) || 1)
  return [x * r, y * r, z * r]
}
function emit(k: Kit, rows: Knot[][], closed: boolean) {
  for (const [i, row] of rows.entries()) {
    const forward = rows[Math.min(i + 1, rows.length - 1)],
      back = rows[Math.max(i - 1, 0)]
    const len = row.length
    for (let j = 0; j < len; j++) {
      const l = j === 0 ? (closed ? len - 1 : 0) : j - 1
      const r = j === len - 1 ? (closed ? 0 : len - 1) : j + 1
      row[j].n = cross(delta(forward[j].p, back[j].p), delta(row[r].p, row[l].p))
    }
    if (i === 0) continue
    for (let j = 0; j < (closed ? len : len - 1); j++) {
      const q = (j + 1) % len
      const a = back[j],
        b = row[j],
        c = row[q],
        d = back[q]
      let at = k.n.length
      k.tri(a.p, b.p, c.p, a.c, b.c, c.c)
      k.tri(a.p, c.p, d.p, a.c, c.c, d.c)
      for (const v of [a, b, c, a, c, d]) {
        k.n[at++] = v.n[0]
        k.n[at++] = v.n[1]
        k.n[at++] = v.n[2]
      }
    }
  }
}
const knot = (p: V3, c: Paint): Knot => ({ p, c, n: [0, 0, 0] })

// Each old cross-section is still a dimensional constraint (door seams,
// lights, stripes). Curve between stations and round each sheet-metal fold.
export function coachSkin(k: Kit, sections: V3[][], swatches: Paint[]) {
  const N = sections.length
  const rows: Knot[][] = []
  for (let station = 0; station < (N - 1) * 4 + 1; station++) {
    const i = Math.min(N - 2, Math.floor(station / 4)),
      t = station / 4 - i
    const prev = sections[Math.max(i - 1, 0)],
      a = sections[i],
      b = sections[i + 1],
      next = sections[Math.min(N - 1, i + 2)]
    const section = a.map((v, j): V3 => {
      const x = lerp3(v, b[j], t)
      for (let d = 0; d < 2; d++) {
        // Monotone cubic segments avoid overshooting a lamp or a bumper.
        const diff = b[j][d] - v[d]
        const slope = (p: number) => (diff * p > 0 ? (2 * p * diff) / (p + diff) : 0)
        const l = slope(v[d] - prev[j][d]),
          r = slope(next[j][d] - b[j][d])
        x[d] = v[d] + t * (l + t * (3 * diff - 2 * l - r + t * (-2 * diff + l + r)))
      }
      return x
    })
    const row: Knot[] = []
    for (let j = 0; j < section.length; j++) {
      const prev = (j + section.length - 1) % section.length,
        next = (j + 1) % section.length
      const v = section[j],
        u = section[prev],
        w = section[next]
      const trim = (x: V3) => lerp3(v, x, Math.min(0.34, 0.049 / Math.max(0.001, Math.hypot(...delta(v, x)))))
      const left = trim(u),
        right = trim(w)
      for (const f of [0, 0.33, 0.67, 1]) {
        row.push(knot(lerp3(lerp3(left, v, f), lerp3(v, right, f), f), blend(swatches[prev], swatches[j], f)))
      }
    }
    rows.push(row)
  }
  emit(k, rows, true)
}

// Near-car geometry only. Keep the projection of the pillars and a narrow
// rubber border, with a slight compound curve for travelling reflections.
export class Windscreen extends Kit {
  override quad(a: V3, b: V3, c: V3, d: V3, ca: Paint, cb: Paint = ca, cc: Paint = ca, cd: Paint = ca) {
    const u = delta(b, a),
      v = delta(d, a)
    const normal = cross(u, v)
    const centre = lerp3(lerp3(a, b, 0.5), lerp3(c, d, 0.5), 0.5)
    const flip = centre[0] * normal[0] + (centre[1] - 0.65) * normal[1] + centre[2] * normal[2] < 0
    const bulge = Math.min(0.054, Math.hypot(...u) * 0.047, Math.hypot(...v) * 0.053) * (flip ? -1 : 1)
    const rows: Knot[][] = []
    const steps = [0, 0.032, 0.09, 0.21, 0.35, 0.5, 0.65, 0.79, 0.91, 0.968, 1]
    for (const f of steps) {
      const row: Knot[] = []
      for (const t of steps) {
        const p = lerp3(lerp3(a, b, f), lerp3(d, c, f), t)
        const depth = bulge * 16 * f * (1 - f) * t * (1 - t)
        for (let q = 0; q < 3; q++) p[q] += depth * normal[q]
        const tint = blend(blend(ca, cb, f), blend(cd, cc, f), t)
        if (f === 0 || f === 1 || t === 0 || t === 1) tint.multiplyScalar(0.31)
        row.push(knot(p, tint))
      }
      rows.push(row)
    }
    emit(this, flip ? rows.reverse() : rows, false)
    return this
  }
}

const radiused = new Map<string, T.BufferGeometry>()
export class CoachKit extends Kit {
  override bevel(c: Paint, pos: V3, dim: V3, r = 0.045, rot: V3 = [0, 0, 0]) {
    if (Math.max(...dim) < 0.6 || r < 0.032) return super.bevel(c, pos, dim, r, rot)
    const key = [...dim, r].join('/')
    let mesh = radiused.get(key)
    if (!mesh) {
      mesh = new RoundedBoxGeometry(...dim, 2, r)
      radiused.set(key, mesh)
    }
    return this.geom(mesh, c, pos, [1, 1, 1], rot)
  }
  override tube(c: Paint, pos: V3, rt: number, rb: number, h: number, seg = 8, rot: V3 = [0, 0, 0], fade = 0) {
    if (Math.max(rt, rb) < 0.052) return super.tube(c, pos, rt, rb, h, seg, rot, fade)
    const key = 'c/' + [rt, rb, seg].join('/')
    let mesh = radiused.get(key)
    if (!mesh) {
      mesh = new T.CylinderGeometry(rt, rb, 1, Math.max(18, seg * 2))
      radiused.set(key, mesh)
    }
    return this.geom(mesh, c, pos, [1, h, 1], rot, fade)
  }
}
