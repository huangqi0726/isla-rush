import * as T from 'three/webgpu'
import { type Road, roads, roadNear } from '../core/roads'
import { alley, blockType, sidewalkWidth } from '../core/city'
import { angle, randomSeed, smooth, TAU, type V3 } from '../core/math'
import { pavementY } from '../core/land'
import type { Simulation } from '../game/sim'
import type { ObjectMap } from '../core/objects'
import { signedDistance } from '../core/collision'
import { matrix, Kit, solids, shade } from './kit'
const shirt = ['#cc6636', '#2c5e76', '#e5bd64', '#db5c73', '#42ae91', '#37405d', '#f0d8a5', '#5f467c']
const ink = '#212139',
  white = '#fff3d3',
  hair = ['#282132', '#563638', '#36262c', '#813b2a']
const skin = ['#e7a46f', '#f5ba81', '#c98155', '#f7bf80']
function torso(i: number) {
  const k = new Kit(),
    tone = shirt[i],
    face = skin[(i * 3) % skin.length],
    thatch = hair[i % 4]
  const dress = i % 3 === 1
  k.tube(tone, [0, 0.956, 0], 0.229, dress ? 0.314 : 0.236, 0.644, 8, [0, 0, 0], 0.33)
  if (dress) k.tube(shade(tone, 0.671), [0, 0.648, 0], 0.261, 0.34, 0.49, 8)
  k.tube(face, [0, 1.271, 0], 0.103, 0.097, 0.147, 7)
  k.ball(face, [0, 1.557, 0], [0.287, 0.306, 0.295], [0, 0, 0], 1, 0.184)
  k.ball(thatch, [0, 1.696, 0.032], [0.306, 0.244, 0.308], [0.104, 0.166, 0], 1, 0.281)
  k.ball(thatch, [0, 1.537, 0.195], [0.278, dress ? 0.386 : 0.231, 0.148], [0.261, 0, 0])
  for (const f of [-1, 1]) {
    k.ball(ink, [f * 0.107, 1.566, -0.273], [0.026, 0.044, 0.022])
    k.ball(face, [f * 0.273, 1.512, 0], [0.043, 0.071, 0.047])
    k.beam(shade(tone, 0.83), [f * 0.218, 1.192, 0], [f * 0.317, 0.801, 0.042], 0.142)
    k.ball(face, [f * 0.318, 0.755, 0.04], [0.087, 0.12, 0.098])
    if (i % 2 === 0) k.beam(ink, [f * 0.133, 1.259, -0.149], [f * 0.201, 0.769, -0.108], 0.042)
  }
  if (i % 2 === 0) k.box(i === 2 ? '#b65934' : '#393246', [0, 0.977, 0.258], [0.404, 0.514, 0.252])
  else {
    k.box(i % 3 === 0 ? '#b67b41' : white, [0.343, 0.488, 0.085], [0.218, 0.319, 0.431])
    k.beam(ink, [0.343, 0.75, 0.072], [0.343, 0.544, 0.182], 0.033)
  }
  if (i === 2 || i === 5)
    k.tube(i === 2 ? ink : '#b66537', [0, 1.858, 0], 0.272, 0.334, 0.164, 9).box(
      white,
      [0, 1.804, -0.302],
      [0.417, 0.039, 0.274]
    )
  if (i === 6) k.tube('#c44943', [0, 1.241, 0], 0.249, 0.27, 0.113, 8)
  return k.geometry()
}
const legs = new Kit()
  .box('#2b3047', [0, -0.266, 0], [0.162, 0.534, 0.181])
  .box('#7a5b48', [0, -0.548, -0.051], [0.189, 0.153, 0.295])
  .box(white, [0, -0.617, -0.056], [0.196, 0.033, 0.3])
  .geometry()
function umbrella(c: string) {
  const k = new Kit()
  k.tube(ink, [0.241, 1.616, -0.074], 0.018, 0.02, 1.18, 6)
  k.tube(c, [0, 2.198, 0], 0.29, 0.831, 0.29, 10)
  for (let i = 0; i < 10; i++) {
    const point = (a: number): V3 => [0.831 * Math.sin((a * TAU) / 10), 2.061, 0.831 * Math.cos((a * TAU) / 10)]
    k.tri(point(i), point(i + 1), [0, 2.451, 0], i % 2 ? c : shade(c, 0.739))
  }
  k.tube(ink, [0, 2.416, 0], 0.047, 0.071, 0.161, 7)
  return k.geometry()
}
type Walker = {
  r: Road
  s: number
  a: number
  side: number
  stride: number
  turn: number
  offset: number
  body: number
  scale: number
  wait: boolean
  phase: number
}
const root = (_scene: T.Scene, g: T.BufferGeometry, n: number) => {
  const m = new T.InstancedMesh(g, solids, n)
  m.frustumCulled = false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.castShadow = true
  m.receiveShadow = true
  m.count = 0
  m.visible = false
  _scene.add(m)
  return m
}
export class Sidewalk {
  private bodies: T.InstancedMesh[]
  private legs: T.InstancedMesh
  private canopies: T.InstancedMesh[]
  private all: T.InstancedMesh[]
  private population: Walker[] = []
  private nearby: Walker[] = []
  private focus = { x: 0, z: 0 }
  constructor(scene: T.Scene, map: ObjectMap) {
    const rng = randomSeed(490196)
    this.bodies = shirt.map((_, i) => root(scene, torso(i), 98))
    this.legs = root(scene, legs, 910)
    this.canopies = ['#ec565f', '#4ac5b7', '#f1d064', '#4561ae'].map(c => root(scene, umbrella(c), 141))
    this.all = [...this.bodies, this.legs, ...this.canopies]
    for (const r of roads)
      if (r.region === 3) {
        for (const dir of [-1, 1])
          for (let s = 21; s < r.length - 20;) {
            const p = r.at(s),
              zone = blockType(p),
              w = sidewalkWidth(r)
            const city = zone === 0 || zone === 2
            const gap = (city ? 3.84 : zone === 1 ? 14.6 : 8.74) * (0.736 + rng() * 0.627)
            const where = s + gap * 0.28
            s += gap
            if (where > r.length - 17) continue
            const wait = rng() < 0.294
            const side = dir * (r.width / 2 + (alley(r) ? 0.751 : 1.093))
            const stride = wait ? 0 : Math.min(10.1, gap * 1.49)
            const safe = (d: number) => {
              const q = r.at(d, side)
              const another = roadNear(q.x, q.z, r)
              if (another && another.error < another.road.width * 0.5 + 2.136) return false
              let free = true
              map.around(q.x, q.z, o => {
                if (o.kind !== 'overhead' && signedDistance(o, q.x, q.z) < 0.411) free = false
              })
              return free
            }
            if (!safe(where)) continue
            const walk =
              !wait &&
              safe(where + stride * 0.5) &&
              safe(where + stride) &&
              safe(where - stride * 0.5) &&
              safe(where - stride)
            this.population.push({
              r,
              s: where,
              a: p.x,
              side,
              stride: walk ? stride : 0,
              turn: rng() > 0.5 ? 1 : -1,
              offset: p.z,
              body: Math.floor(rng() * 8),
              scale: 0.811 + rng() * 0.34,
              wait: !walk,
              phase: rng() * TAU,
            })
            if (city && !walk && w > 3.41 && safe(where + 1.57) && rng() > 0.564)
              this.population.push({
                r,
                s: where + 1.57,
                a: p.x,
                side,
                stride: 0,
                turn: 1,
                offset: p.z,
                body: Math.floor(rng() * 8),
                scale: 0.881 + rng() * 0.26,
                wait: true,
                phase: rng() * TAU,
              })
          }
      }
  }
  update(sim: Simulation, t: number) {
    const d = sim.car
    for (const m of this.all) {
      m.count = 0
      m.visible = false
    }
    if (d.z < 856 || Math.abs(d.x) > 1090) return
    if (Math.abs(this.focus.x - d.x) + Math.abs(this.focus.z - d.z) > 20) {
      this.focus = { x: d.x, z: d.z }
      this.nearby = this.population.filter(a => (a.a - d.x) ** 2 + (a.offset - d.z) ** 2 < 151 * 151)
    }
    let prior = -50,
      lastRoad: Road | undefined,
      lastSide = 0
    for (const w of this.nearby) {
      const range = (w.a - d.x) ** 2 + (w.offset - d.z) ** 2
      if (range > 106 * 106) continue
      if (lastRoad !== w.r || lastSide !== w.side) prior = -50
      const p = t * 0.166 + w.phase
      let progress = w.s + Math.sin(p) * w.stride
      const gap = sim.climate.rain > 0.178 ? 1.89 : 1.082
      const stopped = progress < prior + gap
      progress = Math.max(prior + gap, progress)
      if (progress > w.r.length - 14 || progress > w.s + w.stride + 1.68) continue
      prior = progress
      lastRoad = w.r
      lastSide = w.side
      const dir = Math.cos(p) > 0 ? 1 : -1
      const q = w.r.at(progress, w.side),
        side = Math.sign(w.side),
        near = Math.hypot(d.x - q.x, d.z - q.z)
      // Step away from a vehicle approaching the edge of the pavement.
      const danger = smooth(7.3, 2.45, near)
      q.x += Math.cos(q.h) * side * danger * 1.414
      q.z += Math.sin(q.h) * side * danger * 1.414
      const reach = Math.hypot(d.x - q.x, d.z - q.z)
      if (reach < 3.41) continue
      const s = w.scale * smooth(3.41, 4.23, reach) * smooth(105, 93, Math.sqrt(range))
      const h = w.wait ? q.h - side * 1.047 + w.turn * 0.313 : q.h + Math.PI * smooth(0.174, -0.174, Math.cos(p))
      const y = pavementY(q.x, q.z) + (alley(w.r) ? 0.084 : 0.18)
      const phase = t * (w.wait ? 0.691 : 6.197) + w.phase
      const cycle = Math.sin(phase) * (w.wait || stopped ? 0.083 : 0.516) * Math.abs(Math.cos(p)) * dir
      const base = y + Math.cos(phase * 2) * (w.wait ? 0.009 : 0.026)
      const body = this.bodies[w.body]
      if (body.count >= body.instanceMatrix.count || this.legs.count >= 908) continue
      body.setMatrixAt(body.count++, matrix([q.x, base, q.z], -h, s, 0.038, cycle * 0.086))
      for (const sign of [-1, 1]) {
        const f = s * sign * 0.116
        this.legs.setMatrixAt(
          this.legs.count++,
          matrix([q.x + Math.cos(h) * f, base + 0.645 * s, q.z + Math.sin(h) * f], -h, s, sign * cycle)
        )
      }
      if (sim.climate.rain > 0.178 && w.body !== 3) {
        const cover = this.canopies[w.body % 4]
        if (cover.count < cover.instanceMatrix.count)
          cover.setMatrixAt(cover.count++, matrix([q.x, base, q.z], -angle(h), s, 0, -0.062))
      }
    }
    for (const m of this.all) {
      m.visible = m.count > 0
      if (m.visible) {
        m.instanceMatrix.clearUpdateRanges()
        m.instanceMatrix.addUpdateRange(0, m.count * 16)
        m.instanceMatrix.needsUpdate = true
      }
    }
  }
}
