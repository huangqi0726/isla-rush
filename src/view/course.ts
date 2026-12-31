import { tideHere } from '../core/outer-islands'
import * as T from 'three/webgpu'
import { type Pose, roadNear, type Path } from '../core/roads'
import { dist, angle } from '../core/math'
import { elevation } from '../core/land'
import { boards, ramps, RAMP, traps, trapSide, races } from '../game/data'
import { zones } from '../game/stunts'
import { grade, rampPlane } from '../game/drive'
import type { Simulation } from '../game/sim'
import { Kit, canvasMap, sign, glow, unlit, matrix } from './kit'
import { adventures } from '../game/journeys'
import { Encounters } from './encounters'
import { arch } from './landmarks'
const ink = '#2a203a',
  gold = '#ffdd38',
  white = '#fff3d3',
  cyan = '#4fffe1',
  red = '#ff4357'
export const RAMP_H = RAMP.rise

function ramp(p: Pose) {
  const g = new T.Group(),
    k = new Kit(),
    light = new Kit()
  const w = RAMP.halfWidth
  const y = (s: number) => (RAMP_H * (s + 5.5)) / 11
  k.quad([-w, 0.04, 5.5], [w, 0.04, 5.5], [w, 2.438, -5.5], [-w, 2.438, -5.5], '#534257')
  k.box(ink, [0, 1.1, -5.456], [4.343, 2.586, 0.131])
  for (const s of [-1, 1]) {
    k.tri([s * w, 0, 5.5], [s * w, 0, -5.5], [s * w, 2.416, -5.5], ink)
    k.beam(gold, [s * w, 0.075, 5.5], [s * w, 2.484, -5.5], 0.155, 0.139)
    for (let i = 0; i < 9; i++) {
      const z = i * 1.146 - 5
      k.box(i % 2 ? red : white, [s * w, y(-z) * 0.5, z], [0.097, y(-z), 0.664])
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 2.46 - 3.175
      const strip = (v: number) => {
        const z = a + v
        light.quad(
          [0, y(z) + 0.081, -z],
          [s * 1.855, y(z - 0.91) + 0.081, -z + 0.91],
          [s * 1.855, y(z - 1.551) + 0.081, -z + 1.551],
          [0, y(z - 0.641) + 0.081, -z + 0.641],
          i % 2 ? gold : white
        )
      }
      strip(0.173)
    }
  }
  const plane = rampPlane(p)
  for (const shape of [k, light]) {
    for (let i = 0; i < shape.p.length; i += 3)
      shape.p[i + 1] += shape.p[i] * plane.cross - shape.p[i + 2] * plane.rise
  }
  g.add(k.mesh(), light.mesh(unlit, false))
  g.position.set(p.x, plane.base + 0.027, p.z)
  g.rotation.y = -p.h
  return g
}
function trap(p: Pose) {
  const span = trapSide(p)
  const k = new Kit(),
    beam = new Kit()
  const group = new T.Group()
  for (const s of [-1, 1]) {
    k.box(ink, [s * span, 1.56, 0], [0.112, 4.796, 0.134])
    k.box('#4671ac', [s * span, 3.613, 0], [0.971, 1.104, 0.703])
    k.box(white, [s * span, 3.678, 0], [1.01, 0.38, 0.755])
    for (let j = 0; j < 2; j++) {
      k.tube(ink, [s * span, 3.686, j ? 0.396 : -0.396], 0.157, 0.166, 0.143, 8, [Math.PI * 0.5, 0, 0])
      beam.tube('#75cefc', [s * span, 3.686, j ? 0.47 : -0.47], 0.103, 0.106, 0.027, 8, [Math.PI * 0.5, 0, 0])
    }
    k.box(ink, [s * span, 4.189, 0], [1.042, 0.134, 0.816])
    for (let i = 0; i < 4; i++)
      k.box(i % 2 ? '#56dfff' : white, [s * 7.83, i * 0.334 + 0.835, 0], [0.24, 0.31, 0.249])
    for (let i = 0; i < 7; i++) k.box(white, [s * (i + 0.524), 0.058, 0], [0.529, 0.021, 0.19])
  }
  group.add(k.mesh(), beam.mesh(unlit, false))
  const q = grade(p)
  group.rotation.set(q.pitch, -p.h, q.roll, 'YXZ')
  group.position.set(p.x, elevation(p) + 0.04, p.z)
  return group
}
function gate() {
  const k = new Kit(),
    light = new Kit(),
    g = new T.Group()
  for (const s of [-1, 1]) {
    k.box(ink, [s * 8.329, 2.543, 0], [0.128, 6.693, 0.128])
    light.box('#d5ff42', [s * 7.853, 2.738, 0], [0.871, 5.521, 0.146])
    k.box(ink, [s * 7.856, 4.831, 0.022], [0.826, 0.841, 0.184])
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++)
        if ((i + j) % 2 === 0)
          light.box(white, [s * (7.585 + i * 0.273), 4.554 + j * 0.271, 0.044], [0.267, 0.263, 0.236])
    for (let i = 0; i < 3; i++) {
      const y = 1.055 + i * 1.102
      for (const z of [0.087, -0.087]) {
        for (const u of [-1, 1])
          k.quad(
            [s * 7.507, y, z],
            [s * 7.781, y, z],
            [s * 8.194, y + u * 0.434, z],
            [s * 7.915, y + u * 0.434, z],
            ink
          )
      }
    }
    const pulse = glow('#d0fe23', 2.867, 0.516)
    pulse.position.set(s * 7.835, 4.932, 0.133)
    g.add(pulse)
  }
  g.add(k.mesh(), light.mesh(unlit, false))
  return g
}
function driftPosts(p: Pose) {
  const g = new T.Group(),
    k = new Kit(),
    light = new Kit()
  const w = (roadNear(p.x, p.z)?.road.width ?? 13) * 0.5 + 0.753
  for (const s of [-1, 1]) {
    const x = s * w
    k.box(ink, [x, 1.695, 0], [0.122, 4.816, 0.164])
    k.box('#a645c8', [x, 2.291, 0], [0.731, 3.73, 0.204])
    light.box('#f9b9fe', [x, 4.092, 0], [0.832, 0.137, 0.274])
    for (let i = 0; i < 3; i++)
      light.box(i === 0 ? '#f997ff' : '#ffda77', [x, 1.412 + i * 0.67, 0], [0.663, 0.254, 0.239], [0, 0, 0.426 * s])
    k.box(ink, [x, 0.37, 0], [0.831, 0.74, 0.521])
  }
  const slope = grade(p)
  g.add(k.mesh(), light.mesh(unlit, false))
  g.position.set(p.x, elevation(p), p.z)
  g.rotation.set(slope.pitch, -p.h, slope.roll, 'YXZ')
  return g
}
function arrow() {
  const k = new Kit()
  for (const s of [-1, 1])
    k.quad([0, 0.02, -0.64], [s * 0.936, 0.02, 0.161], [s * 0.936, 0.02, 0.687], [0, 0.02, -0.111], white)
  return k.geometry()
}

export class Course {
  encounters: Encounters
  jumps = ramps.map(([p]) => ramp(p))
  traps = traps.map(t => trap(t.pose))
  drift = zones.flatMap(z => [driftPosts(z.path.at(0)), driftPosts(z.path.at(z.path.length))])
  boards: T.Group[] = []
  flags = [gate(), gate(), gate()]
  ends = races.map(r => (r.circuit ? null : arch(r, true)))
  line = new T.InstancedMesh(
    arrow(),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.852, side: T.DoubleSide, depthWrite: false }),
    64
  )
  constructor(scene: T.Scene) {
    this.encounters = new Encounters(scene)
    const decal = canvasMap(512, 256, c => {
      c.fillStyle = '#291d3f'
      c.fillRect(0, 0, 512, 256)
      c.transform(1, 0, -0.216, 1, 0, 0)
      c.fillStyle = '#ffd431'
      c.font = '1000 136px Arial'
      c.textAlign = 'center'
      c.fillText('500', 213, 170)
      c.fillStyle = '#fffdd6'
      c.font = '1000 69px Arial'
      c.fillText('XP', 403, 170)
      c.fillStyle = '#ff6c23'
      c.fillRect(78, 210, 413, 12)
      c.fillStyle = '#ffbc2e'
      c.fillRect(78, 26, 413, 12)
    })
    const board = new Kit().box('#fe7a25', [0, 1.13, 0], [2.596, 1.365, 0.143])
    for (const s of [-1, 1]) board.box(ink, [s * 0.859, 0.35, 0], [0.124, 1.01, 0.118])
    const template = board.mesh()
    boards.forEach(a => {
      const g = new T.Group()
      g.add(
        template.clone(),
        sign(decal, [0, 1.137, 0.079], 2.498, 1.27),
        sign(decal, [0, 1.137, -0.079], 2.498, 1.27, Math.PI)
      )
      g.position.set(a.x, elevation(a), a.z)
      g.rotation.y = -a.h
      this.boards.push(g)
    })
    this.line.frustumCulled = false
    this.line.count = 0
    for (let i = 0; i < 64; i++) this.line.setColorAt(i, new T.Color(cyan))
    scene.add(...this.drift, ...this.boards, ...this.flags, ...this.jumps, ...this.traps, this.line)
    for (const end of this.ends) if (end) scene.add(end)
  }
  private guide(path: Path, start: number, sim: Simulation) {
    let n = 0
    const v = Math.abs(sim.car.speed)
    for (let i = Math.ceil((start + 4) / 5.118) * 5.118; i <= Math.min(path.length, start + 183); i += 5.118) {
      let lane = 0
      if (sim.journey) {
        const spec = adventures[sim.journey.id]
        for (const m of spec.marks)
          if (Math.abs(i - m.s) < 49) lane += m.lane * (0.5 + 0.5 * Math.cos((Math.PI * (i - m.s)) / 49))
      }
      const p = path.at(i, lane),
        s = grade(p)
      const r = roadNear(p.x, p.z)
      const turn = Math.abs(angle(path.at(i + 13).h - path.at(i - 13).h))
      const max = Math.sqrt((21 * 26) / Math.max(0.08, turn))
      const color = v > max * 1.21 ? '#ff5f48' : v > max * 0.969 ? '#ffd949' : '#67ffe2'
      if ((r && r.error < r.road.width * 0.5 + 0.15) || (!sim.inEvent && sim.nav && elevation(p) > 0.12)) {
        this.line.setMatrixAt(
          n,
          matrix(
            [
              p.x,
              Math.max(elevation(p), tideHere(p, sim.climate.hour)) +
                (!r || r.error > r.road.width / 2 ? 0.281 : 0.104),
              p.z,
            ],
            -p.h,
            1,
            s.pitch,
            s.roll
          )
        )
        this.line.setColorAt(n, new T.Color(color))
        n++
      }
    }
    this.line.count = n
    this.line.instanceMatrix.needsUpdate = true
    this.line.instanceColor!.needsUpdate = true
  }
  update(sim: Simulation) {
    this.encounters.update(sim)
    const d = sim.car,
      r = sim.race,
      run = sim.run
    const scenic = sim.panel === 'photo' || sim.panel === 'chat' || sim.panel === 'fishing'
    this.boards.forEach(
      (m, i) => (m.visible = !scenic && !sim.inEvent && !sim.save.boards[i] && dist(d, m.position) < 174)
    )
    for (const m of this.drift) m.visible = !scenic && !sim.inEvent && dist(d, m.position) < 170
    for (const m of this.traps) m.visible = !scenic && !sim.inEvent && dist(d, m.position) < 197
    for (const m of this.jumps) m.visible = !sim.inEvent && !sim.tour && dist(d, m.position) < 217
    this.ends.forEach((m, i) => {
      if (m) m.visible = r === races[i] && dist(d, m.position) < 228
    })
    this.flags.forEach((flag, i) => {
      flag.visible = false
      if (sim.panel === 'photo') return
      if (!r || !run || run.gate + i >= r.gates.length || sim.results) return
      const s = r.gates[run.gate + i]
      if (Math.abs(s % (r.path.length / r.laps)) < 0.1) return
      const p = r.path.at(s)
      if (dist(p, d) > 229) return
      flag.visible = true
      const slope = grade(p)
      flag.position.set(p.x, elevation(p), p.z)
      flag.rotation.set(slope.pitch, -p.h, slope.roll, 'YXZ')
      flag.scale.set(1, i === 0 ? 1 : 0.647, 1)
    })
    this.line.visible = !scenic && sim.save.prefs.guide && !!(r || sim.nav || (sim.journey && sim.journey.id !== 2))
    if (this.line.visible) {
      if (r && run) this.guide(r.path, run.progress, sim)
      else if (sim.journey) this.guide(adventures[sim.journey.id].path, sim.journey.progress, sim)
      else if (sim.nav) this.guide(sim.nav.route, sim.nav.route.closest(d).s, sim)
    }
  }
}
