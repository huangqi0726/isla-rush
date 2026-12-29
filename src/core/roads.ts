import { type Pair, type Point, angle, bearing, clamp, dist, gridKey, mix, mod, offset } from './math'

import { links, roadNodes } from './world'
export interface Pose extends Point {
  h: number
}
export interface Sample extends Pose {
  s: number
}
export interface Hit extends Sample {
  error: number
  side: number
  index: number
  road: Road
}
export const nodes: Record<string, Pair> = {
  ...roadNodes,
  A: [-520, 320],
  B: [-485, -145],
  C: [-306, -502],
  D: [116, -556],
  E: [531, -206],
  F: [531, 283],
  G: [155, 550],
  H: [-261, 523],
  I: [-247, 87],
  J: [-48, -147],
  K: [262, -81],
  L: [192, 215],
  P: [-95, 333],
}
// All roads are bidirectional. Negative z is north, yaw starts north and turns clockwise.
const roadSpecs: [string, number, Pair[], boolean?][] = [
  [
    'AB',
    13.4,
    [
      [-520, 239],
      [-517, 177],
      [-491, 120],
      [-470, 62],
      [-487, 0],
      [-505, -67],
    ],
  ],
  [
    'BC',
    13.4,
    [
      [-461, -216],
      [-481, -289],
      [-454, -366],
      [-407, -443],
    ],
  ],
  [
    'CD',
    13.4,
    [
      [-234, -527],
      [-144, -514],
      [-45, -553],
      [42, -569],
    ],
  ],
  [
    'DE',
    13.4,
    [
      [199, -534],
      [262, -476],
      [347, -470],
      [433, -434],
      [472, -354],
      [519, -296],
    ],
  ],
  [
    'EF',
    13.4,
    [
      [536, -118],
      [586, -41],
      [600, 55],
      [556, 145],
      [533, 210],
    ],
  ],
  [
    'FG',
    13.4,
    [
      [508, 365],
      [417, 432],
      [362, 511],
      [272, 556],
    ],
  ],
  [
    'GH',
    13.4,
    [
      [57, 542],
      [-43, 574],
      [-135, 583],
      [-213, 565],
    ],
  ],
  [
    'HA',
    13.4,
    [
      [-336, 480],
      [-426, 451],
      [-495, 406],
    ],
  ],
  [
    'IJ',
    13,
    [
      [-238, 12],
      [-190, -25],
      [-171, -95],
      [-115, -133],
    ],
  ],
  [
    'JK',
    13,
    [
      [32, -164],
      [89, -142],
      [174, -169],
      [241, -137],
    ],
  ],
  [
    'KL',
    13,
    [
      [263, -28],
      [301, 32],
      [276, 91],
      [215, 119],
      [188, 167],
    ],
  ],
  [
    'LP',
    13,
    [
      [185, 286],
      [128, 317],
      [45, 290],
      [-30, 322],
    ],
  ],
  [
    'PI',
    13,
    [
      [-169, 325],
      [-222, 277],
      [-211, 216],
      [-247, 157],
    ],
  ],
  [
    'AI',
    13,
    [
      [-452, 271],
      [-423, 186],
      [-368, 141],
      [-295, 141],
    ],
  ],
  [
    'BJ',
    13,
    [
      [-406, -168],
      [-351, -232],
      [-254, -267],
      [-198, -227],
      [-138, -196],
    ],
  ],
  [
    'JD',
    13,
    [
      [5, -225],
      [78, -260],
      [81, -336],
      [44, -424],
      [74, -497],
    ],
  ],
  [
    'KE',
    13,
    [
      [353, -74],
      [421, -101],
      [473, -165],
    ],
  ],
  [
    'LG',
    13,
    [
      [259, 263],
      [279, 362],
      [202, 440],
    ],
  ],
  [
    'PH',
    13,
    [
      [-124, 414],
      [-216, 461],
    ],
  ],
  [
    'IB',
    12,
    [
      [-315, 56],
      [-361, -11],
      [-362, -90],
      [-416, -112],
    ],
    true,
  ],
  [
    'CJ',
    12,
    [
      [-284, -411],
      [-213, -364],
      [-149, -369],
      [-82, -333],
      [-69, -247],
    ],
    true,
  ],
  [
    'JL',
    12,
    [
      [-26, -54],
      [35, -12],
      [45, 70],
      [126, 120],
    ],
    true,
  ],
  [
    'LF',
    12,
    [
      [269, 199],
      [338, 166],
      [428, 181],
      [458, 249],
    ],
    true,
  ],
]
const pt = ([x, z]: Pair) => ({ x, z })
const tangent = (a: Point, b: Point, c: Point) => {
  const scale = dist(b, c) / (dist(a, b) + dist(b, c))
  return { x: (c.x - a.x) * scale, z: (c.z - a.z) * scale }
}
export function curve(controls: Point[]) {
  const pts: Point[] = []
  for (let i = 0; i < controls.length - 1; i++) {
    const a = controls[i - 1] || controls[i],
      b = controls[i],
      c = controls[i + 1],
      d = controls[i + 2] || c
    const m = tangent(a, b, c),
      n = tangent(d, c, b)
    const steps = Math.ceil(dist(b, c) / 2.5)
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        t2 = t * t,
        t3 = t2 * t
      const at = (k: 'x' | 'z') => mix(b[k], c[k], 3 * t2 - 2 * t3) + m[k] * (t3 - 2 * t2 + t) - n[k] * (t3 - t2)
      pts.push({ x: at('x'), z: at('z') })
    }
  }
  pts.push(controls[controls.length - 1])
  return pts
}

export class Path {
  points: Sample[] = []
  length = 0
  constructor(pts: Point[]) {
    pts.forEach((p, i) => {
      if (i) this.length += dist(pts[i - 1], p)
      const h = bearing(pts[Math.max(i - 1, 0)], pts[Math.min(i + 1, pts.length - 1)])
      this.points.push({ x: p.x, z: p.z, s: this.length, h })
    })
  }
  index(s: number) {
    let a = 0,
      b = this.points.length - 1
    while (b - a > 1) {
      const m = (a + b) >> 1
      if (this.points[m].s <= s) a = m
      else b = m
    }
    return a
  }
  at(s: number, lateral = 0): Sample {
    s = clamp(s, 0, this.length)
    const i = this.index(s),
      a = this.points[i],
      b = this.points[i + 1]
    const f = (s - a.s) / (b.s - a.s || 1),
      h = a.h + angle(b.h - a.h) * f
    return { x: mix(a.x, b.x, f) + Math.cos(h) * lateral, z: mix(a.z, b.z, f) + Math.sin(h) * lateral, s, h }
  }
  closest(p: Point, from = 0, to = this.length) {
    let error = Infinity,
      s = 0
    const low = this.index(from),
      high = this.index(to)
    for (let i = low; i <= high; i++) {
      const a = this.points[i],
        b = this.points[i + 1]
      const dx = b.x - a.x,
        dz = b.z - a.z
      const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))
      const e = (p.x - a.x - t * dx) ** 2 + (p.z - a.z - t * dz) ** 2
      if (e < error) {
        s = mix(a.s, b.s, t)
        error = e
      }
    }
    const q = this.at(s)
    return { ...q, error: Math.sqrt(error), side: (p.x - q.x) * Math.cos(q.h) + (p.z - q.z) * Math.sin(q.h) }
  }
}
export class Road extends Path {
  constructor(
    public id: string,
    public width: number,
    control: Pair[],
    public dirt = false,
    public region = 0,
    public bridge = false
  ) {
    super(curve([nodes[id[0]], ...control, nodes[id[1]]].map(pt)))
  }
  get coast() {
    return 'ABCDEFGH'.includes(this.id[0]) && 'ABCDEFGH'.includes(this.id[1])
  }
  pose(s: number, side = 0) {
    return this.at(this.length * clamp(s), side)
  }
}
export const homeRoads = roadSpecs.map(spec => new Road(...spec))
export const roads = homeRoads.concat(links.map(s => new Road(...s)))
export const bridges = roads.filter(r => r.bridge)
export const roadById = Object.fromEntries(roads.map(r => [r.id, r])) as Record<string, Road>
export const loop = roads.filter(r => r.coast)
export const coastPath = new Path(loop.flatMap((r, i) => r.points.slice(+!!i)))
export const spawn = { ...roadById.AB.at(24, -5.97), h: 0.092 }

type Piece = { road: Road; i: number }
const buckets = new Map<number, Piece[]>(),
  cell = 36
for (const road of roads) {
  for (let i = 0; i < road.points.length - 1; i++) {
    const p = road.points[i],
      seg = { road, i }
    const key = gridKey(p.x, p.z, cell)
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key)!.push(seg)
  }
}

export function roadNear(x: number, z: number, except?: Road): Hit | null {
  const key = gridKey(x, z, cell)
  let found: Piece | undefined,
    best = 32 * 32,
    u = 0
  for (let gx = -1; gx <= 1; gx++)
    for (let gz = -1; gz <= 1; gz++) {
      const list = buckets.get(key + gx * 4096 + gz)
      if (!list) continue
      for (const item of list) {
        const { road, i } = item
        if (road === except) continue
        const a = road.points[i],
          b = road.points[i + 1]
        const dx = b.x - a.x,
          dz = b.z - a.z
        const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))
        const d = (x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2
        if (d < best) {
          found = item
          best = d
          u = t
        }
      }
    }
  if (!found) return null
  const { road, i } = found
  const a = road.points[i],
    b = road.points[i + 1]
  const q = road.at(mix(a.s, b.s, u))
  return {
    ...q,
    index: i,
    road,
    error: Math.sqrt(best),
    side: (x - q.x) * Math.cos(q.h) + (z - q.z) * Math.sin(q.h),
  }
}
export function nearestRoad(p: Point) {
  const fast = roadNear(p.x, p.z)
  if (fast) return fast
  let hit: Hit | undefined
  for (const road of roads) {
    const r = road.closest(p)
    if (!hit || hit.error > r.error) hit = { ...r, index: road.index(r.s), road }
  }
  return hit!
}
export function following(ids: string, start = 0, finish = 0) {
  const out: Point[] = []
  for (let i = 0; i < ids.length - 1; i++) {
    const edge = ids.slice(i, i + 2),
      r = roadById[edge] || roadById[edge[1] + edge[0]]
    const copy = r.points.slice()
    if (r.id !== edge) copy.reverse()
    out.push(...copy.slice(+!!i))
  }
  const path = new Path(out)
  return start || finish ? subpath(path, start, path.length - finish) : path
}
export function subpath(p: Path, from: number, to: number) {
  const pts: Point[] = [p.at(from)]
  for (let i = p.index(from) + 1; i <= p.index(to); i++) if (p.points[i].s < to - 0.001) pts.push(p.points[i])
  pts.push(p.at(to))
  return new Path(pts)
}
// Cache shortest junction-to-junction distances. The first and last road may be partial.
const ids = Object.keys(nodes),
  order = new Map(ids.map((s, i) => [s, i]))
const count = ids.length,
  costs = new Float64Array(count * count).fill(Infinity)
const via = new Int16Array(count * count).fill(-1)
const indexOf = (a: string, b: string) => order.get(a)! * count + order.get(b)!
for (let i = 0; i < count; i++) costs[i * count + i] = 0
for (const r of roads) {
  const [a, b] = r.id
  costs[indexOf(a, b)] = costs[indexOf(b, a)] = r.length
  via[indexOf(a, b)] = order.get(b)!
  via[indexOf(b, a)] = order.get(a)!
}
for (let k = 0; k < count; k++)
  for (let i = 0; i < count; i++)
    for (let j = 0; j < count; j++) {
      const v = costs[i * count + k] + costs[k * count + j]
      if (v < costs[i * count + j]) {
        costs[i * count + j] = v
        via[i * count + j] = via[i * count + k]
      }
    }
export function navigate(a: Point, b: Point) {
  const start = nearestRoad(a),
    end = nearestRoad(b),
    r = start.road,
    t = end.road
  let first = 0,
    last = 0,
    min = r === t ? Math.abs(end.s - start.s) : Infinity,
    direct = r === t
  for (const i of [0, 1])
    for (const j of [0, 1]) {
      const len =
        (i ? r.length - start.s : start.s) + costs[indexOf(r.id[i], t.id[j])] + (j ? t.length - end.s : end.s)
      if (len < min) {
        direct = false
        min = len
        first = i
        last = j
      }
    }
  if (direct) {
    const path = subpath(r, Math.min(start.s, end.s), Math.max(start.s, end.s))
    return start.s > end.s ? new Path(path.points.reverse()) : path
  }
  let u = r.id[first]
  const v = t.id[last]
  const result: Point[] = first ? subpath(r, start.s, r.length).points : subpath(r, 0, start.s).points.reverse()
  while (u !== v) {
    const next = ids[via[indexOf(u, v)]]
    if (!next) throw new Error('Unconnected road ' + u + ' / ' + v)
    const road = roadById[u + next] || roadById[next + u]
    const points = road.id[0] === u ? road.points : road.points.slice().reverse()
    result.push(...points.slice(1))
    u = next
  }
  const tail = last ? subpath(t, end.s, t.length).points.reverse() : subpath(t, 0, end.s).points
  return new Path(result.concat(tail.slice(1)))
}
export function lapAt(path: Path, d: number) {
  return path.at(mod(d, path.length))
}
export function beside(q: Pose, x: number, forward = 0): Pose {
  return { ...offset(q, q.h, x, forward), h: q.h }
}
