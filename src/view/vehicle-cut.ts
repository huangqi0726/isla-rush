import * as T from 'three/webgpu'
import type { Kit } from './kit'

// Plane convention: ax + by + cz + d >= 0 is inside the opening.
export type Plane = readonly [a: number, b: number, c: number, d: number]
export type PanelRange = readonly [first: number, end: number, move: boolean]

// Keep the prototype's compound roof and individual stamped parts intact
// where they cross the seam. Store only offsets into the finished mesh.
const panels = new WeakMap<Kit, Map<number, PanelRange[]>>()
export function markPanel(body: Kit, start: number, side = 0, move = true) {
  let groups = panels.get(body)
  if (!groups) panels.set(body, (groups = new Map()))
  let list = groups.get(side)
  if (!list) groups.set(side, (list = []))
  list.push([start / 3, body.p.length / 3, move])
}
export function panelRanges(body: Kit) {
  return panels.get(body)
}

/** Split a non-indexed Kit mesh at the door seam. No changes are made to
 * the source geometry. Both outputs keep their coordinates in car space,
 * including normals and interpolated vertex paint, so projected wraps remain
 * registered as the hinge turns. A missing exterior plane only cuts a recess. */
export function panelCut(
  source: T.BufferGeometry,
  planes: readonly Plane[],
  exterior?: Plane,
  { marked, rim = 0 }: { marked?: readonly PanelRange[]; rim?: number } = {}
) {
  const original = source.getAttribute('position').count
  const copy = (name: string) => {
    const data = new Float32Array((original + 1024) * 3)
    data.set(source.getAttribute(name).array)
    return data
  }
  let p = copy('position'),
    n = copy('normal'),
    c = copy('color'),
    count = original
  const fixed: number[] = [],
    swing: number[] = []
  const grow = (data: Float32Array) => {
    const more = new Float32Array(data.length + 12288)
    more.set(data)
    return more
  }
  function join(a: number, b: number, t: number) {
    if (t <= 0.000001) return a
    if (t >= 0.999999) return b
    if (count * 3 === p.length) {
      p = grow(p)
      n = grow(n)
      c = grow(c)
    }
    const k = count * 3
    let length = 0
    for (let j = 0; j < 3; j++) {
      const u = a * 3 + j,
        v = b * 3 + j
      p[k + j] = p[u] + t * (p[v] - p[u])
      c[k + j] = c[u] + t * (c[v] - c[u])
      const q = (n[k + j] = n[u] + t * (n[v] - n[u]))
      length += q * q
    }
    const norm = 1 / (Math.sqrt(length) || 1)
    n[k] *= norm
    n[k + 1] *= norm
    n[k + 2] *= norm
    return count++
  }
  const value = (plane: Plane, i: number) =>
    p[i * 3] * plane[0] + p[i * 3 + 1] * plane[1] + p[i * 3 + 2] * plane[2] + plane[3]
  function emit(output: number[], poly: number[]) {
    for (let i = 1; i + 1 < poly.length; i++) {
      const a = poly[0],
        b = poly[i],
        d = poly[i + 1]
      if (a !== b && a !== d && b !== d) output.push(a, b, d)
    }
  }
  // A split edge is calculated once and shared by the two adjacent pieces.
  function slice(input: number[], plane: Plane, keep: boolean) {
    const outside: number[] = [],
      inside: number[] = []
    let a = input[input.length - 1],
      u = value(plane, a)
    for (const b of input) {
      const v = value(plane, b)
      if (u < 0 !== v < 0) {
        const cut = join(a, b, u / (u - v))
        inside.push(cut)
        outside.push(cut)
      }
      if (v < 0) outside.push(b)
      else inside.push(b)
      a = b
      u = v
    }
    if (keep) emit(fixed, outside)
    return inside
  }
  // A centre post extends into the roof when closed. End the moving
  // section at the weather strip to avoid leaving a spike on either side.
  const roof = exterior && planes.find(([x, y, z]) => x === 0 && y === -1 && z === 0)
  let piece = 0
  triangle: for (let i = 0; i < original; i += 3) {
    if (marked) {
      while (piece < marked.length && i >= marked[piece][1]) piece++
      if (piece < marked.length && i >= marked[piece][0]) {
        if (!marked[piece][2]) fixed.push(i, i + 1, i + 2)
        else if (roof) emit(swing, slice([i, i + 1, i + 2], roof, false))
        else swing.push(i, i + 1, i + 2)
        continue
      }
    }
    // The flat parcel shelf spans the entire cabin. Cut only pieces whose
    // corners are on that rim, leaving seats, wheel and instruments intact.
    if (rim && (Math.abs(p[3 * i]) < rim || Math.abs(p[3 * i + 3]) < rim || Math.abs(p[3 * i + 6]) < rim)) {
      fixed.push(i, i + 1, i + 2)
      continue
    }
    // Most triangles are entirely outside. Reject them without creating
    // polygon arrays or allocating vectors for the untouched car.
    let partial = 0
    for (let j = 0; j < planes.length; j++) {
      const plane = planes[j]
      const a = value(plane, i),
        b = value(plane, i + 1),
        d = value(plane, i + 2)
      if (a < 0 && b < 0 && d < 0) {
        fixed.push(i, i + 1, i + 2)
        continue triangle
      }
      if (a < 0 || b < 0 || d < 0) partial |= 1 << j
    }
    if (!partial && !exterior) continue
    let poly = [i, i + 1, i + 2]
    for (let j = 0; j < planes.length; j++) {
      if (partial & (1 << j)) poly = slice(poly, planes[j], true)
      if (poly.length < 3) continue triangle
    }
    if (exterior) emit(swing, slice(poly, exterior, false))
  }
  const packed = (arr: Float32Array) => new T.BufferAttribute(arr.subarray(0, count * 3), 3)
  const position = packed(p),
    normal = packed(n),
    color = packed(c)
  function build(indices: number[]) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', position)
    g.setAttribute('normal', normal)
    g.setAttribute('color', color)
    g.setIndex(indices)
    // A common conservative sphere also covers the inserted edge vertices.
    g.boundingSphere = source.boundingSphere?.clone() ?? null
    return g
  }
  return { fixed: build(fixed), moving: swing.length ? build(swing) : undefined }
}
