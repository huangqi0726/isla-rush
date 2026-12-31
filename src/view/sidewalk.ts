import * as T from 'three/webgpu'
import { type Road, roads, roadNear } from '../core/roads'
import { alley, blockType, sidewalkWidth } from '../core/city'
import { angle, offset, randomSeed, smooth, TAU, type V3 } from '../core/math'
import { ground, pavementY } from '../core/land'
import type { Simulation } from '../game/sim'
import type { ObjectMap } from '../core/objects'
import { signedDistance } from '../core/collision'
import { matrix, Kit, solids, shade } from './kit'
import { residents } from './residents'
import { citizens } from '../core/residents'
import { footway, localWorkers, type Worker } from './resident-routes'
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
  k.tube(tone, [0, 1.087, 0], 0.228, 0.18, 0.492, 8, [0, 0, 0], 0.279)
  k.tube(shade(tone, 0.69), [0, 0.889, 0], 0.184, dress ? 0.294 : 0.193, dress ? 0.571 : 0.172, 8)
  k.tube(face, [0, 1.401, 0], 0.082, 0.079, 0.155, 6)
  k.ball(face, [0, 1.565, -0.014], [0.149, 0.181, 0.147], [0, 0, 0], 1, 0.147)
  k.ball(thatch, [0, 1.653, 0.014], [0.16, 0.122, 0.169], [0.104, 0.166, 0], 1, 0.281)
  k.ball(thatch, [0, 1.549, 0.106], [0.142, dress ? 0.213 : 0.12, 0.076], [0.217, 0, 0])
  for (const f of [-1, 1]) {
    k.box(ink, [f * 0.056, 1.57, -0.147], [0.024, 0.021, 0.018])
    k.beam(thatch, [f * 0.031, 1.607, -0.157], [f * 0.079, 1.609, -0.134], 0.014)
    k.ball(shade(tone, 0.873), [f * 0.204, 1.255, 0], [0.092, 0.113, 0.097])
    if (i % 2 === 0) k.beam(ink, [f * 0.143, 1.343, -0.093], [f * 0.12, 0.945, -0.133], 0.035)
    else k.beam(white, [f * 0.089, 1.33, -0.105], [f * 0.009, 1.227, -0.211], 0.034)
  }
  k.box('#8e4441', [0, 1.494, -0.148], [0.057, 0.014, 0.014])
  if (i % 2 === 0) k.box(i === 2 ? '#b65934' : '#393246', [0, 1.101, 0.236], [0.318, 0.399, 0.196])
  else {
    k.box(i % 3 === 0 ? '#b67b41' : white, [0.191, 0.862, 0.117], [0.158, 0.291, 0.283])
    k.beam(ink, [-0.132, 1.319, -0.139], [0.192, 0.931, -0.102], 0.031)
  }
  if (i === 2 || i === 5)
    k.tube(i === 2 ? ink : '#b66537', [0, 1.729, 0], 0.12, 0.181, 0.131, 9).box(
      white,
      [0, 1.693, -0.181],
      [0.239, 0.029, 0.139]
    )
  if (i === 6) k.tube('#c44943', [0, 1.337, 0], 0.143, 0.154, 0.102, 8)
  return k.geometry()
}
const legs = new Kit()
  .tube('#2b3047', [0, -0.341, 0], 0.092, 0.064, 0.694, 6)
  .box('#624539', [0, -0.706, -0.044], [0.148, 0.129, 0.231])
  .box(white, [0, -0.776, -0.051], [0.151, 0.034, 0.237])
  .geometry()
const arms = new Kit()
  .beam('#615868', [0, 0, 0], [0, -0.215, 0.03], 0.119)
  .beam('#f5f3ee', [0, -0.215, 0.03], [0, -0.442, -0.066], 0.089)
  .ball('#ffffff', [0, -0.469, -0.078], [0.054, 0.074, 0.066])
  .geometry()
const complexion = shirt.map((_, i) => new T.Color(skin[(i * 3) % skin.length]))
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
  private hosts: ReturnType<typeof residents>
  private bodies: T.InstancedMesh[]
  private workers: Worker[]
  private arms: T.InstancedMesh
  private legs: T.InstancedMesh
  private canopies: T.InstancedMesh[]
  private all: T.InstancedMesh[]
  private population: Walker[] = []
  private nearby: Walker[] = []
  private focus = { x: 0, z: 0 }
  constructor(scene: T.Scene, map: ObjectMap) {
    this.hosts = residents(scene)
    this.workers = localWorkers(map)
    const rng = randomSeed(490196)
    this.bodies = shirt.map((_, i) => root(scene, torso(i), 98))
    this.legs = root(scene, legs, 910)
    this.arms = root(scene, arms, 910)
    this.arms.setColorAt(0, complexion[0])
    this.arms.instanceColor!.setUsage(T.DynamicDrawUsage)
    this.canopies = ['#ec565f', '#4ac5b7', '#f1d064', '#4561ae'].map(c => root(scene, umbrella(c), 141))
    this.all = [...this.bodies, this.legs, this.arms, ...this.canopies]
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
  private person(
    bodyId: number,
    x: number,
    y: number,
    z: number,
    h: number,
    s: number,
    cycle: number,
    phase: number,
    rain: boolean,
    task = -1
  ) {
    const body = this.bodies[bodyId]
    if (body.count >= body.instanceMatrix.count || this.legs.count + 2 > this.legs.instanceMatrix.count) return
    const base = y + (0.793 * (Math.cos(cycle) - 1) + 0.004) * s
    const sn = Math.sin(h),
      cs = Math.cos(h)
    const reach = 0.5 + 0.5 * Math.sin(phase)
    const lean = task === 4 || task === 6 ? -0.09 * reach : 0
    body.setMatrixAt(body.count++, matrix([x, base, z], -h, s, lean, cycle * 0.038))
    for (const sign of [-1, 1]) {
      const f = s * sign * 0.102
      this.legs.setMatrixAt(
        this.legs.count++,
        matrix([x + cs * f, base + 0.794 * s, z + sn * f], -h, s, sign * cycle)
      )
      const a = s * sign * 0.224
      let swing = 0.101 - sign * cycle * 0.879,
        roll = sign * 0.083
      if (task === 0) swing = sign > 0 ? 0.47 + 0.781 * reach : 0.416
      if (task === 1 && sign < 0) swing = 0.24 + reach * 1.13
      if (task === 2) swing = sign > 0 ? 0.772 : 1.16 + 0.229 * reach
      if (task === 3 && sign > 0) {
        swing = 1.76 + 0.446 * reach
        roll = 0.515 * Math.sin(phase * 2)
      }
      if (task === 4) swing = 0.38 + reach * 0.354
      if (task === 5) swing = 0.86 + reach * 0.501
      if (task === 6) swing = sign > 0 ? 0.436 : 1.16 + 0.315 * reach
      if (rain && sign > 0) swing = 0.744
      const index = this.arms.count++
      this.arms.setMatrixAt(
        index,
        matrix([x + cs * a - sn * lean, base + 1.267 * s, z + sn * a + cs * lean], -h, s, swing, roll)
      )
      this.arms.setColorAt(index, complexion[bodyId])
    }
    if (rain) {
      const canopy = this.canopies[bodyId % 4]
      if (canopy.count < canopy.instanceMatrix.count)
        canopy.setMatrixAt(canopy.count++, matrix([x, base, z], -angle(h), s, 0, -0.062))
    }
  }
  private local(sim: Simulation, t: number) {
    const d = sim.car
    const walking = !!sim.walker
    for (const worker of this.workers) {
      const distance = (worker.x - d.x) ** 2 + (worker.z - d.z) ** 2
      if (distance > 90 ** 2) continue
      const phase = t * 0.721 + worker.phase
      const q = offset(worker, worker.h, 0, worker.stride * Math.sin(phase))
      const dx = q.x - d.x,
        dz = q.z - d.z,
        range = Math.hypot(dx, dz)
      if (range < 0.21) continue
      if (range < (walking ? 1.38 : 8.19)) {
        const shift = (walking ? smooth(1.38, 0.18, range) * 0.71 : smooth(8.19, 3.78, range) * 1.413) / range
        const next = { x: q.x + dx * shift, z: q.z + dz * shift }
        if (footway(sim.map, next)) {
          q.x = next.x
          q.z = next.z
        }
      }
      const clear = Math.hypot(q.x - d.x, q.z - d.z)
      if (clear <= (walking ? 0.38 : 3.371)) continue
      const s =
        (walking ? smooth(0.38, 0.669, clear) : smooth(3.371, 4.467, clear)) * smooth(90, 73, Math.sqrt(distance))
      const walk = !!worker.stride
      const beat = t * (walk ? 5.71 : 1.874) + worker.phase
      const turn = walk ? Math.PI * smooth(0.181, -0.181, Math.cos(phase)) : Math.sin(phase) * 0.237
      const cycle = walk ? 0.397 * Math.sin(beat) * Math.cos(phase) : 0.034 * Math.cos(phase)
      this.person(
        worker.body,
        q.x,
        ground(q.x, q.z),
        q.z,
        worker.h + turn,
        s,
        cycle,
        beat,
        sim.climate.rain > 0.178,
        walk ? -1 : worker.region
      )
    }
  }
  update(sim: Simulation, t: number, rodHand?: T.Object3D) {
    const d = sim.car
    this.hosts.update(sim, t, rodHand)
    for (const m of this.all) {
      m.count = 0
      m.visible = false
    }
    this.local(sim, t)
    if (d.z >= 856 && Math.abs(d.x) <= 1090) this.downtown(sim, t)
    for (const m of this.all) {
      m.visible = m.count > 0
      if (!m.visible) continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, m.count * 16)
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) {
        m.instanceColor.clearUpdateRanges()
        m.instanceColor.addUpdateRange(0, m.count * 3)
        m.instanceColor.needsUpdate = true
      }
    }
  }
  private downtown(sim: Simulation, t: number) {
    const d = sim.car
    const walking = !!sim.walker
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
      const danger = walking ? smooth(1.65, 0.25, near) * 0.6 : smooth(7.3, 2.45, near)
      if (danger > 0) {
        const safe = offset(q, q.h, side * danger * 1.414)
        if (footway(sim.map, safe)) {
          q.x = safe.x
          q.z = safe.z
        }
      }
      const reach = Math.hypot(d.x - q.x, d.z - q.z)
      if (reach < (walking ? 0.4 : 3.41)) continue
      const host = citizens[3].pose
      if ((host.x - q.x) ** 2 + (host.z - q.z) ** 2 < (sim.panel === 'chat' || sim.together ? 3.91 : 0.81) ** 2)
        continue
      const s =
        w.scale *
        (walking ? smooth(0.4, 0.68, reach) : smooth(3.41, 4.23, reach)) *
        smooth(105, 93, Math.sqrt(range))
      const h = w.wait ? q.h - side * 1.047 + w.turn * 0.313 : q.h + Math.PI * smooth(0.174, -0.174, Math.cos(p))
      const y = pavementY(q.x, q.z) + (alley(w.r) ? 0.084 : 0.18)
      const phase = t * (w.wait ? 0.691 : 6.197) + w.phase
      const cycle = Math.sin(phase) * (w.wait || stopped ? 0.083 : 0.516) * Math.abs(Math.cos(p)) * dir
      this.person(w.body, q.x, y, q.z, h, s, cycle, phase, sim.climate.rain > 0.178 && w.body !== 3)
    }
  }
}
