import { clamp, gridKey, dist, bearing, type Point } from './math'
import type { Pose } from './roads'
import { ground } from './land'

// Measured half-width/length, including the exposed wheels and bumpers of each car.
export const hulls = [
  { width: 1.279, length: 2.439, height: 1.55 },
  { width: 1.224, length: 2.307, height: 1.957 },
  { width: 1.421, length: 2.58, height: 2.51 },
  { width: 1.333, length: 2.51, height: 1.4 },
  { width: 1.307, length: 2.466, height: 1.567 },
  { width: 1.388, length: 2.247, height: 2.133 },
  { width: 1.285, length: 2.493, height: 1.969 },
  { width: 1.385, length: 2.488, height: 1.318 },
]
export type Hull = (typeof hulls)[number]
export interface Body extends Point {
  kind: string
  looseId?: number
  radius: number
  height: number
  from: number
  top: number
  // Oriented footprints share their yaw with the corresponding mesh.
  box?: { w: number; l: number; sn: number; cs: number }
}
export type Contact = { nx: number; nz: number; depth: number }

export function boxAt(p: Pose, w: number, l: number) {
  return { w, l, sn: Math.sin(p.h), cs: Math.cos(p.h) }
}
export function signedDistance(o: Body, x: number, z: number) {
  const a = x - o.x,
    b = z - o.z,
    k = o.box
  if (!k) return Math.hypot(a, b) - o.radius
  const dx = Math.abs(a * k.cs + b * k.sn) - k.w,
    dz = Math.abs(a * k.sn - b * k.cs) - k.l
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dz))
}
function span(hull: Hull) {
  return hull.width <= 1.45 && hull.length <= 2.61 ? 3.03 : Math.sqrt(hull.width ** 2 + hull.length ** 2)
}
// Separate on the first available axis. For a hit, retain the original
// minimum-depth tie order so a corner does not change its collision normal.
function boxContact(
  car: Hull,
  dx: number,
  dz: number,
  sn: number,
  cs: number,
  w: number,
  l: number,
  s: number,
  c: number
): Contact | null {
  const cos = Math.abs(sn * s + cs * c),
    sin = Math.abs(cs * s - sn * c)
  const x = dx * cs + dz * sn,
    z = dx * sn - dz * cs
  const one = car.width + w * cos + l * sin - Math.abs(x)
  if (one <= 0.00001) return null
  const two = car.length + w * sin + l * cos - Math.abs(z)
  if (two <= 0.00001) return null
  const u = dx * c + dz * s,
    v = dx * s - dz * c
  const three = w + car.width * cos + car.length * sin - Math.abs(u),
    four = l + car.width * sin + car.length * cos - Math.abs(v)
  const depth = Math.min(one, two, three, four)
  if (depth <= 0.00001) return null
  if (depth === three) return { nx: u >= 0 ? c : -c, nz: u >= 0 ? s : -s, depth }
  if (depth === four) return { nx: v >= 0 ? s : -s, nz: v >= 0 ? -c : c, depth }
  if (depth === one) return { nx: x >= 0 ? cs : -cs, nz: x >= 0 ? sn : -sn, depth }
  return { nx: z >= 0 ? sn : -sn, nz: z >= 0 ? -cs : cs, depth }
}
// A box vs circle uses the closest point in vehicle coordinates.
// Normals always push the car out.
export function contact(p: Pose, car: Hull, o: Pick<Body, 'x' | 'z' | 'radius' | 'box'>): Contact | null {
  const dx = p.x - o.x,
    dz = p.z - o.z
  if (dx * dx + dz * dz > (o.radius + span(car)) ** 2) return null
  const sn = Math.sin(p.h),
    cs = Math.cos(p.h)
  const other = o.box
  if (other) return boxContact(car, dx, dz, sn, cs, other.w, other.l, other.sn, other.cs)
  const x = dx * cs + dz * sn,
    z = dx * sn - dz * cs
  const a = x - clamp(x, -car.width, car.width),
    b = z - clamp(z, -car.length, car.length)
  const q = a * a + b * b
  if (q >= o.radius * o.radius) return null
  if (q > 1e-10) {
    const d = Math.sqrt(q)
    return { nx: (a * cs + b * sn) / d, nz: (a * sn - b * cs) / d, depth: o.radius - d }
  }
  if (car.width - Math.abs(x) < car.length - Math.abs(z)) {
    const h = x >= 0 ? 1 : -1
    return { nx: cs * h, nz: sn * h, depth: car.width - Math.abs(x) + o.radius }
  }
  const h = z >= 0 ? 1 : -1
  return { nx: sn * h, nz: -cs * h, depth: car.length - Math.abs(z) + o.radius }
}
export function carPair(p: Pose, hull: Hull, other: Pose, otherHull: Hull) {
  const x = p.x - other.x,
    z = p.z - other.z
  if (x * x + z * z > (span(hull) + span(otherHull)) ** 2) return null
  return boxContact(
    hull,
    x,
    z,
    Math.sin(p.h),
    Math.cos(p.h),
    otherHull.width,
    otherHull.length,
    Math.sin(other.h),
    Math.cos(other.h)
  )
}

const cell = 20
const padding = 4.6 // Includes the full diagonal reach of a bus.
export class CollisionWorld {
  obstacles: Body[] = []
  cells = new Map<number, Body[]>()
  private add(o: Body) {
    this.obstacles.push(o)
    // Populate all buckets touched by the true bounds, including long walls.
    const box = o.box
    const rx = padding + (box ? Math.abs(box.cs) * box.w + Math.abs(box.sn) * box.l : o.radius)
    const rz = padding + (box ? Math.abs(box.sn) * box.w + Math.abs(box.cs) * box.l : o.radius)
    const loX = Math.floor((o.x - rx) / cell),
      hiX = Math.floor((o.x + rx) / cell)
    const loZ = Math.floor((o.z - rz) / cell),
      hiZ = Math.floor((o.z + rz) / cell)
    for (let a = loX; a <= hiX; a++)
      for (let b = loZ; b <= hiZ; b++) {
        const key = gridKey(a * cell, b * cell, cell)
        const list = this.cells.get(key)
        if (list) list.push(o)
        else this.cells.set(key, [o])
      }
  }
  addCollider(p: Point, radius: number, kind: string, height = 99, base = ground(p.x, p.z)) {
    this.add({ x: p.x, z: p.z, radius, kind, height, from: -Infinity, top: base + height })
  }
  addBox(
    p: Pose,
    halfWidth: number,
    halfLength: number,
    kind: string,
    height: number,
    base = ground(p.x, p.z),
    from = -Infinity
  ) {
    this.add({
      x: p.x,
      z: p.z,
      radius: Math.hypot(halfWidth, halfLength),
      kind,
      height,
      box: boxAt(p, halfWidth, halfLength),
      from,
      top: base + height,
    })
  }
  addWall(a: Point, b: Point, halfWidth: number, kind: string, height: number) {
    this.addBox(
      { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, h: bearing(a, b) },
      halfWidth,
      dist(a, b) * 0.5 + 0.026,
      kind,
      height,
      Math.max(ground(a.x, a.z), ground(b.x, b.z))
    )
  }
  around(x: number, z: number, visit: (o: Body) => void, radius = 0) {
    if (radius <= 3.1) {
      const items = this.cells.get(gridKey(x, z, cell))
      if (items) for (const o of items) visit(o)
      return
    }
    const seen = new Set<Body>()
    for (let u = Math.floor((x - radius) / cell); u <= Math.floor((x + radius) / cell); u++) {
      for (let v = Math.floor((z - radius) / cell); v <= Math.floor((z + radius) / cell); v++) {
        const items = this.cells.get(gridKey(u * cell, v * cell, cell))
        if (items)
          for (const o of items)
            if (!seen.has(o)) {
              seen.add(o)
              visit(o)
            }
      }
    }
  }
  // Radius-aware camera probe. Test the whole boom, including photo and garage angles.
  sightline(a: Point, ay: number, b: Point, by: number, padding = 0.36, fallen?: ReadonlyMap<number, unknown>) {
    const length = Math.hypot(a.x - b.x, ay - by, a.z - b.z)
    const steps = Math.max(1, Math.ceil(length / 0.34))
    let lastKey = NaN,
      items: Body[] | undefined
    for (let i = 1; i <= steps; i++) {
      const f = i / steps,
        x = a.x + (b.x - a.x) * f,
        z = a.z + (b.z - a.z) * f,
        y = ay + (by - ay) * f
      if (y < ground(x, z) + padding) return (i - 1) / steps
      const key = gridKey(x, z, cell)
      if (key !== lastKey) {
        items = this.cells.get(key)
        lastKey = key
      }
      if (!items) continue
      for (const o of items) {
        if (
          (o.looseId !== undefined && fallen?.has(o.looseId)) ||
          y > o.top + padding ||
          y < o.from - padding ||
          Math.abs(x - o.x) > o.radius + padding ||
          Math.abs(z - o.z) > o.radius + padding
        )
          continue
        if (signedDistance(o, x, z) < padding) return (i - 1) / steps
      }
    }
    return 1
  }
}
