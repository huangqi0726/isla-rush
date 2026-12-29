import * as T from 'three/webgpu'
import { TAU, clamp, dist, mod, randomSeed, type Point, type V3 } from '../core/math'
import { terrainY, district } from '../core/land'
import { Kit, matrix, solids } from './kit'
import { spawn } from '../core/roads'

const coast = [
  [-628, 168, 13],
  [-547, 253, 11],
  [-594, -63, 17],
  [-302, -517, 48],
  [151, -604, 38],
  [584, -297, 34],
  [618, 229, 26],
  [246, 594, 24],
  [-151, 623, 34],
  [-402, 491, 25],
  [-131, -84, 76],
  [212, 258, 46],
]
const random = randomSeed(557)
const ink = '#29233b',
  white = '#fff6df',
  coral = '#fe6441',
  blue = '#4271a2'
function seabird() {
  const body = new Kit()
  body.ball(white, [0, 0, 0], [0.169, 0.155, 0.434], [0, 0, 0], 1)
  body.ball(white, [0, 0.097, -0.362], [0.143, 0.141, 0.165], [0, 0, 0], 1)
  body.box('#ffad29', [0, 0.079, -0.539], [0.099, 0.075, 0.236])
  body.tri([0.253, 0.087, 0.572], [0, 0, 0.091], [-0.253, 0.087, 0.572], white)
  const wing = (s: number) =>
    new Kit()
      .quad([0, 0.08, -0.228], [s * 0.564, 0.193, -0.288], [s * 0.604, 0.144, 0.072], [0, 0.041, 0.266], white)
      .quad(
        [s * 0.564, 0.193, -0.288],
        [s * 1.039, 0.063, -0.077],
        [s * 0.967, 0.037, 0.136],
        [s * 0.604, 0.144, 0.072],
        '#fff6e5'
      )
      .tri([s * 1.039, 0.063, -0.077], [s * 1.299, -0.086, 0.285], [s * 0.967, 0.037, 0.136], ink)
  return [body, wing(1), wing(-1)]
}
function bobber() {
  const k = new Kit()
  k.tube(coral, [0, 0.227, 0], 0.581, 0.701, 0.675, 10)
  k.tube(white, [0, 0.584, 0], 0.482, 0.58, 0.179, 10)
  k.tube(coral, [0, 0.844, 0], 0.197, 0.483, 0.374, 10)
  k.tube(ink, [0, 1.316, 0], 0.046, 0.053, 0.681, 7)
  k.ball('#ffae4e', [0, 1.728, 0], [0.123, 0.145, 0.123])
  k.tube(blue, [0, 0.075, 0], 0.754, 0.741, 0.139, 10)
  return k
}
function ripple() {
  const k = new Kit()
  for (let i = 0; i < 37; i++) {
    if (random() < 0.27) continue
    const p = (t: number, r: number): V3 => [Math.sin(t) * r, 0, Math.cos(t) * r]
    const a = (i * TAU) / 37,
      b = a + 0.165
    k.quad(p(a, 0.94), p(b, 0.961), p(b, 1.019), p(a, 1.021), '#ceffff')
  }
  return k.geometry()
}
function instance(scene: T.Scene, k: Kit, count: number, mat: T.Material = solids) {
  const m = new T.InstancedMesh(k.geometry(), mat, count)
  m.frustumCulled = false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(m)
  return m
}
type Buoy = { x: number; z: number; scale: number }
export class Life {
  birds: T.InstancedMesh[]
  buoys: T.InstancedMesh
  rings: T.InstancedMesh
  leaves: T.InstancedMesh
  t = 0
  positions: Buoy[] = []
  flecks = Array.from({ length: 167 }, () => [
    random() * 42,
    random() * 11,
    random() * 42,
    0.49 + random() * 0.672,
    random() * TAU,
  ])
  constructor(scene: T.Scene) {
    this.birds = seabird().map(k => instance(scene, k, 48))
    // Mooring markers at the jetty, then small groups out on the open water.
    this.positions.push(
      { x: spawn.x - 11.6, z: spawn.z - 4.99, scale: 0.677 },
      { x: spawn.x - 17.7, z: spawn.z - 3.51, scale: 0.759 }
    )
    for (let i = 0; i < 52; i++) {
      const t = (i * TAU) / 52,
        r = 651 + random() * 62
      const x = r * Math.cos(t),
        z = r * Math.sin(t)
      if (terrainY(x, z) < -0.51) this.positions.push({ x, z, scale: 1.11 + random() * 0.531 })
    }
    this.buoys = instance(scene, bobber(), this.positions.length)
    this.rings = new T.InstancedMesh(
      ripple(),
      new T.MeshBasicMaterial({
        color: '#cdffff',
        transparent: true,
        opacity: 0.611,
        side: T.DoubleSide,
        depthWrite: false,
      }),
      this.positions.length
    )
    this.rings.frustumCulled = false
    scene.add(this.rings)
    this.leaves = instance(
      scene,
      new Kit().quad([-0.064, 0, 0], [0, 0.013, -0.047], [0.091, 0, 0], [0, -0.019, 0.047], white),
      this.flecks.length
    )
    for (let i = 0; i < this.flecks.length; i++)
      this.leaves.setColorAt(i, new T.Color(['#ffcb4f', '#ee6b36', '#fc993b', '#fec478', '#fbdf91'][i % 5]))
  }
  update(p: Point, dt: number) {
    const t = (this.t += dt)
    let n = 0
    for (const [cx, cz, y] of coast) {
      if ((cx - p.x) ** 2 + (cz - p.z) ** 2 > 243 ** 2) continue
      const phase = (cx + cz) * 0.1 + t * 0.151
      for (let i = 0; i < 4; i++) {
        const phi = phase + i * 0.087
        const h = phi - Math.PI * 0.5
        const r = 38 + 7 * Math.sin(i * 7.963)
        const x = cx + Math.sin(phi) * r,
          z = cz + Math.cos(phi) * r
        const pos: V3 = [x, y + 2.31 * Math.cos(phase + 2 * i) + Math.sin(t * 0.925 + i) * 0.587, z]
        const tilt = 0.146 * Math.sin(phi + i),
          flap = Math.sin(t * 5.983 + 2 * i + cz) * (0.255 + 0.277 * Math.cos(t * 0.862 + i)) - 0.037
        this.birds.forEach((b, j) =>
          b.setMatrixAt(n, matrix(pos, h, 1.085, 0, tilt + (j === 1 ? flap : j === 2 ? -flap : 0)))
        )
        n++
      }
    }
    for (const b of this.birds) {
      b.count = n
      b.instanceMatrix.needsUpdate = true
    }
    n = 0
    for (const q of this.positions) {
      if (dist(q, p) > 223) continue
      const y = 0.098 + 0.099 * Math.sin(t * 1.62 + q.z)
      this.buoys.setMatrixAt(
        n,
        matrix([q.x, y, q.z], q.z, q.scale, 0.061 * Math.sin(t + q.x), 0.094 * Math.sin(t * 1.59 + q.z))
      )
      this.rings.setMatrixAt(n++, matrix([q.x, 0.031, q.z], t * 0.077 + q.x, (1.444 + y * 2.514) * q.scale))
    }
    this.buoys.count = this.rings.count = n
    this.buoys.instanceMatrix.needsUpdate = this.rings.instanceMatrix.needsUpdate = true
    n = 0
    const valley = district(p.x, p.z)
    if (valley !== 2 && valley !== 6 && valley !== 7 && valley !== 8)
      for (const [px, py, pz, s, a] of this.flecks) {
        const x = mod(px + t * 1.357 * s - p.x + 21, 42) + p.x - 21
        const z = mod(pz + t * 0.681 - p.z + 21, 42) + p.z - 21
        const r = (x - p.x) ** 2 + (z - p.z) ** 2
        if (r > 413) continue
        const h = mod(py - t * 0.913 * s, 11),
          y = terrainY(x, z) + h
        if (y < 0.39) continue
        const k = clamp(h) * clamp(11 - h) * clamp(2.22 - r / 186) * s
        this.leaves.setMatrixAt(
          n++,
          matrix([x + Math.sin(a + t * 1.717) * 0.486, y, z], a + t * 0.862, k, t * 2.417 + a, t * 1.193 - a)
        )
      }
    this.leaves.count = n
    this.leaves.instanceMatrix.needsUpdate = true
  }
}
