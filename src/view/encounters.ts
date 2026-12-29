import * as T from 'three/webgpu'
import { TAU, dist, clamp, type V3 } from '../core/math'
import { elevation } from '../core/land'
import { REGIONS, goldBasin } from '../core/world'
import { type Pose, roadNear } from '../core/roads'
import { adventures, outposts, foundMark, leadTrain, windRadius, coolantRadius } from '../game/journeys'
import { grade } from '../game/drive'
import type { Simulation } from '../game/sim'
import { Kit, glow, canvasMap, unlit } from './kit'
const dark = '#302640',
  red = '#ff4e42',
  cream = '#ffefc9',
  gold = '#ffc22c',
  cyan = '#38ffdc',
  scarlet = '#ff3e64'
const axis: V3 = [Math.PI / 2, 0, 0]
function at(m: T.Object3D, p: Pose, raise = 0) {
  m.position.set(p.x, elevation(p) + raise, p.z)
  m.rotation.y = -p.h
  return m
}
function floating(tex: T.Texture, width: number, height: number) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
  s.scale.set(width, height, 1)
  return s
}
function ticket(id: number) {
  const area = REGIONS[id]
  const tex = canvasMap(512, 178, c => {
    c.beginPath()
    c.roundRect(7, 7, 498, 125, 39)
    c.fillStyle = dark
    c.fill()
    c.strokeStyle = area.color
    c.lineWidth = 8
    c.stroke()
    c.fillStyle = area.color
    c.beginPath()
    c.moveTo(230, 137)
    c.lineTo(281, 137)
    c.lineTo(255, 167)
    c.fill()
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = '1000 64px "Noto SC",sans-serif'
    c.fillText(adventures[id].name, 302, 66)
    c.save()
    c.translate(81, 65)
    c.rotate(-0.19)
    c.fillRect(-42, -37, 81, 74)
    c.fillStyle = dark
    c.fillRect(-34, -29, 65, 58)
    c.fillStyle = area.color
    c.font = '900 53px Arial'
    c.fillText('0' + (id + 1), 0, 3)
    c.restore()
  })
  const s = floating(tex, 6.45, 2.24)
  const p = outposts[id]
  const side = (roadNear(p.x, p.z)?.road.width ?? 14) * 0.5 - 1.5
  s.position.set(p.x + side * Math.cos(p.h), elevation(p) + 4.53, p.z + Math.sin(p.h) * side)
  return s
}
function flagGate(finish = false) {
  const k = new Kit(),
    lit = new Kit()
  for (const side of [-1, 1]) {
    const color = finish ? '#eaff46' : side < 0 ? '#188cff' : red
    const x = (finish ? 6.312 : 2.822) * side
    k.tube(dark, [x, 1.855, 0], 0.059, 0.091, 4.82)
    k.tube(color, [x, 0.282, 0], 0.132, 0.221, 0.638)
    lit.ball(cream, [x, 4.324, 0], [0.152, 0.14, 0.152])
    const a = x + side * 0.932
    k.box(color, [a, 2.936, 0], [1.862, 2.245, 0.082])
    for (let j = 0; j < 5; j++)
      for (let l = 0; l < 4; l++)
        if ((j + l) % 2 === 0)
          lit.box(
            finish ? dark : cream,
            [x + side * (0.23 + l * 0.465), 2.023 + 0.45 * j, 0.009],
            [0.47, 0.451, 0.103]
          )
    lit.box(color, [x, 1.139, 0], [0.197, 1.263, 0.189])
  }
  if (finish) {
    lit.box('#fcff69', [0, 4.94, 0], [15.673, 0.148, 0.092])
    for (let i = -6; i <= 6; i++)
      k.tri([i - 0.369, 4.911, 0], [i + 0.369, 4.911, 0], [i, 4.212, 0.116], i % 2 ? dark : cream)
  }
  const half = finish ? 6.3 : 2.82
  lit.box(finish ? '#f5ff6d' : cyan, [0, 0.09, 0], [half * 2, 0.02, 0.273])
  const g = new T.Group()
  g.add(k.mesh(), lit.mesh(unlit, false))
  return g
}
function coin() {
  const k = new Kit()
  k.tube('#c86919', [0, 0, 0], 1.642, 1.642, 0.379, 24, axis)
  k.tube(gold, [0, 0, 0], 1.529, 1.529, 0.427, 24, axis)
  k.tube('#f59313', [0, 0, 0], 1.188, 1.188, 0.447, 24, axis)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24
      k.box('#fff05a', [1.374 * Math.sin(a), 1.374 * Math.cos(a), s * 0.224], [0.163, 0.126, 0.039], [0, 0, -a])
    }
    for (let i = 0; i < 10; i++) {
      const a = (j: number): V3 => [
        Math.sin((j * TAU) / 10) * (j % 2 ? 0.543 : 1.106),
        Math.cos((j * TAU) / 10) * (j % 2 ? 0.543 : 1.106),
        s * 0.246,
      ]
      k.tri([0, 0, s * 0.399], a(i), a(i + 1), i % 2 ? cream : '#ffe037')
    }
  }
  return k.mesh(unlit, false)
}
function parcel() {
  const k = new Kit()
  for (let i = 0; i < 22; i++) {
    const a = (i * TAU) / 22,
      b = ((i + 1) * TAU) / 22
    const point = (r: number, f: number): V3 => [r * Math.sin(f), r * Math.cos(f), 0]
    k.beam(i % 3 ? gold : cream, point(1.703, a), point(1.703, b), 0.216, 0.275)
  }
  k.bevel('#ff703d', [0, 0, 0], [2.413, 1.621, 0.346], 0.121)
  k.box('#fff6d9', [0, 0, 0.164], [2.084, 1.279, 0.073])
  for (const d of [-1, 1]) k.beam('#932c40', [d * 1.057, 0.578, 0.211], [0, -0.197, 0.207], 0.066)
  k.ball(red, [0, -0.183, 0.216], [0.207, 0.214, 0.065], [0, 0, 0], 1)
  return k.mesh(unlit, false)
}
function firefly() {
  const group = new T.Group(),
    k = new Kit()
  k.ball('#ffef48', [0, 0, 0], [0.501, 0.534, 0.601], [0, 0, 0], 2)
  k.ball('#354533', [0, 0.007, 0.476], [0.41, 0.398, 0.396], [0, 0, 0], 1)
  for (const s of [-1, 1]) {
    k.ball('#adfff3', [s * 0.567, 0.414, 0], [0.654, 0.261, 0.189], [0, 0, s * 0.671], 1)
    k.ball(cream, [s * 0.167, 0.088, 0.811], [0.076, 0.105, 0.073])
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.419,
      r = 1.23 + 0.738 * Math.sin(i * 0.683)
    k.ball('#ffdc44', [Math.sin(a) * r, Math.cos(a) * r, 0.666 * Math.sin(i * 0.35)], [0.071, 0.073, 0.07])
  }
  group.add(k.mesh(unlit, false), glow('#ffe03d', 7.46, 1.411), glow('#f5ff55', 16, 0.742))
  return group
}
function boostPads(side: number) {
  const k = new Kit(),
    lit = new Kit()
  for (const s of [-1, 1]) {
    const x = s * 4.63,
      isGood = s === side,
      c = isGood ? cyan : scarlet
    k.box(dark, [x, 0.064, 0], [8.211, 0.023, 6.1])
    for (const v of [-1, 1]) lit.box(c, [x + 4.044 * v, 0.092, 0], [0.174, 0.019, 6.112])
    if (isGood) {
      for (const u of [-1.86, 0, 1.86])
        for (const f of [-1, 1]) {
          lit.quad(
            [x, 0.103, u - 0.91],
            [x + 3.786 * f, 0.103, u + 0.235],
            [x + 3.786 * f, 0.103, u + 1.03],
            [x, 0.103, u - 0.087],
            c
          )
        }
    } else
      for (let j = -2; j <= 2; j++) {
        lit.box(c, [x, 0.098, j * 1.229], [7.961, 0.014, 0.432])
      }
  }
  const g = new T.Group()
  g.add(k.mesh(), lit.mesh(unlit, false))
  return g
}

function windHoop() {
  const g = new T.Group(),
    rim = new Kit(),
    guide = new Kit()
  const p = (angle: number, r: number, z: number): V3 => [Math.cos(angle) * r, Math.sin(angle) * r, z]
  const r = windRadius
  // The inner rim follows the scoring radius. Four swept petals rotate
  // around a clear centre so the driver can still see the next turn.
  for (let i = 0; i < 40; i++) {
    const a = (TAU * i) / 40,
      b = (TAU * (i + 1)) / 40
    const fill = i % 10 < 2 ? gold : i % 10 === 2 ? cream : '#4cf3cb'
    rim.quad(p(a, r, 0.116), p(b, r, 0.116), p(b, r + 0.249, 0.116), p(a, r + 0.249, 0.116), fill)
    rim.quad(p(a, r, -0.074), p(b, r, -0.074), p(b, r, 0.116), p(a, r, 0.116), '#1a886b')
    rim.quad(
      p(a, r + 0.249, -0.074),
      p(b, r + 0.249, -0.074),
      p(b, r + 0.249, 0.116),
      p(a, r + 0.249, 0.116),
      '#186679'
    )
    if (i % 10 === 0) {
      rim.tri(
        p(a, r + 0.205, 0.06),
        p(a + 0.259, r + 0.185, 0.06),
        p(a + 0.087, r + 0.934, 0.124),
        '#ff837e',
        cream,
        '#ff4e78'
      )
      rim.tri(
        p(a + 0.087, r + 0.934, 0.124),
        p(a + 0.259, r + 0.185, 0.06),
        p(a + 0.387, r + 0.438, -0.077),
        '#ffce72'
      )
    }
  }
  for (const f of [-1, 1]) {
    guide.box('#289779', [f * r, 0.127, 0.02], [0.131, 0.07, 3.412])
    for (let i = 0; i < 3; i++) {
      const x = f * (r + 0.718 + i * 0.237),
        y = 2.317 + i * 0.278
      guide.beam(cream, [x, y, 0.326], [f * (r + 0.133), y + 0.124, -0.268], 0.062)
    }
  }
  const wheel = rim.mesh(unlit, false)
  wheel.position.y = 2.41
  g.add(wheel, guide.mesh(unlit, false))
  return g
}

function coolingStation() {
  const g = new T.Group(),
    metal = new Kit(),
    light = new Kit(),
    mist = new Kit()
  const r = coolantRadius,
    ice = '#a9f4ff',
    blue = '#237ff2'
  metal.box('#1b3e60', [0, 0.074, 0], [r * 2, 0.05, 4.472])
  for (const f of [-1, 1]) {
    const x = (r + 0.171) * f
    metal.box(dark, [x, 1.423, 0], [0.512, 3.212, 0.573])
    metal.box('#536da1', [x, 3.096, 0], [0.637, 0.846, 0.739])
    light.box(cyan, [x, 1.696, 0.302], [0.173, 2.198, 0.083])
    light.box(ice, [x, 3.264, 0.402], [0.681, 0.183, 0.114])
    light.box('#19c4ff', [f * (r - 0.082), 0.117, 0], [0.159, 0.045, 4.592])
    metal.beam(dark, [x, 3.023, 0], [f * (r - 0.802), 4.687, 0], 0.348)
    light.beam(blue, [x, 3.201, 0.219], [f * (r - 0.809), 4.734, 0.219], 0.144)
    for (let i = 0; i < 3; i++) {
      const z = i * 1.325 - 1.38
      light.quad(
        [0, 0.141, z - 0.615],
        [f * (r - 0.401), 0.141, z + 0.126],
        [f * (r - 0.401), 0.141, z + 0.524],
        [0, 0.141, z - 0.22],
        i === 1 ? ice : blue
      )
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 0.762
      mist.ball(
        i % 2 ? cyan : ice,
        [f * (r - 0.34 - 0.43 * Math.sin(a) ** 2), 0.559 + 0.247 * i, 0.26 * Math.cos(a)],
        [0.063, 0.136, 0.065],
        [0, 0, -0.232 * f]
      )
    }
  }
  metal.box('#22416a', [0, 4.64, 0], [r * 2 - 1.34, 0.341, 0.457])
  light.box('#40afff', [0, 4.661, 0.253], [r * 2 - 1.375, 0.108, 0.061])
  metal.tube(dark, [0, 4.827, 0.072], 0.999, 0.999, 0.529, 12, axis)
  light.tube(blue, [0, 4.827, 0.381], 0.872, 0.88, 0.099, 12, axis)
  light.tube(ice, [0, 4.635, 0.455], 0.413, 0.416, 0.049, 14, axis)
  light.tri([-0.391, 4.781, 0.487], [0.391, 4.781, 0.487], [0, 5.472, 0.487], ice)
  g.add(mist.mesh(unlit, false), metal.mesh(), light.mesh(unlit, false))
  return g
}

function trialTarget(id: number) {
  if (id === 1) return flagGate()
  if (id === 3) return boostPads(1)
  if (id === 5) return windHoop()
  if (id === 6) return coolingStation()
  return token(id)
}
function token(id: number) {
  const g = new T.Group()
  const col = id === 0 ? '#ffb739' : id === 2 ? gold : '#ffe84d'
  const ring = new T.Mesh(
    new T.RingGeometry(id === 2 ? 4.841 : 2.837, id === 2 ? 5.073 : 3.01, 44).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.783,
      depthWrite: false,
      side: T.DoubleSide,
    })
  )
  g.add(id === 2 ? coin() : id === 4 ? firefly() : parcel(), ring)
  ring.position.y = 0.196
  if (id === 2) {
    const m = glow('#ffaa33', 8, 0.913)
    m.position.y = 2.598
    g.add(m)
    const light = new T.Mesh(
      new T.CylinderGeometry(0.139, 1.18, 9.6, 12),
      new T.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.263, depthWrite: false })
    )
    light.position.y = 5
    g.add(light)
  }
  return g
}
function arena() {
  const g = new T.Group(),
    k = new Kit()
  for (let i = 0; i < 96; i++) {
    const a = (TAU * i) / 96,
      r = 143
    const x = goldBasin.x + Math.sin(a) * r,
      z = goldBasin.z + Math.cos(a) * r
    const y = elevation({ x, z })
    k.tube(dark, [x, y + 1.49, z], 0.061, 0.081, 3.912)
    k.box(i % 3 === 0 ? '#e64524' : gold, [x, y + 2.214, z], [1.821, 2.372, 0.091], [0, a, 0])
    k.box(cream, [x, y + 2.244, z], [1.251, 0.416, 0.109], [0, a, 0])
  }
  g.add(k.mesh())
  return g
}
export class Encounters {
  groups: T.Group[] = []
  finish = flagGate(true)
  trail = outposts.map((_, i) => ticket(i))
  tag: T.Sprite
  constructor(scene: T.Scene) {
    for (const a of adventures) {
      const group = new T.Group(),
        id = a.id
      const regular = trialTarget(id),
        alt = id === 3 ? boostPads(-1) : regular
      for (const m of a.marks) {
        const root = (id === 3 && m.lane < 0 ? alt : regular).clone()
        const pos = id === 3 ? a.path.at(m.s) : m
        at(root, pos)
        const slope = grade(pos)
        if (id === 1 || id === 3 || id === 5 || id === 6) root.rotation.set(slope.pitch, -pos.h, slope.roll, 'YXZ')
        else root.children[1].rotation.set(slope.pitch, 0, slope.roll, 'YXZ')
        group.add(root)
      }
      if (id === 2) group.add(arena())
      group.visible = false
      this.groups.push(group)
      scene.add(group)
    }
    this.tag = floating(
      canvasMap(416, 99, c => {
        c.fillStyle = '#ff4b79'
        c.beginPath()
        c.roundRect(0, 0, 416, 96, 44)
        c.fill()
        c.fillStyle = '#fff8db'
        c.font = '900 56px "Noto SC",sans-serif'
        c.textAlign = 'center'
        c.fillText('末班轻轨', 208, 68)
      }),
      9.2,
      2.24
    )
    scene.add(...this.trail, this.finish, this.tag)
  }
  update(sim: Simulation) {
    const d = sim.car,
      j = sim.journey
    this.trail.forEach((m, i) => {
      const s = dist(d, outposts[i])
      m.visible = !sim.panel && !sim.intro && !sim.inEvent && !sim.tour && s > 27 && s < 110
      if (m.visible) {
        m.position.y = elevation(outposts[i]) + 5.123 + Math.sin(sim.elapsed * 2.838 + i) * 0.245
        m.material.opacity = clamp((110 - s) * 0.044) * clamp((s - 27) * 0.094)
      }
    })
    for (const [i, g] of this.groups.entries()) g.visible = i === j?.id
    this.finish.visible = this.tag.visible = false
    if (!j || sim.panel === 'photo') {
      for (const g of this.groups) g.visible = false
      return
    }
    const spec = adventures[j.id],
      g = this.groups[j.id],
      t = j.time
    if (j.id === 3) {
      this.tag.visible = true
      this.tag.position.set(157, 25.81, leadTrain(j) - 6)
    }
    if (j.id !== 2 && dist(d, spec.end) < 250) {
      this.finish.visible = true
      at(this.finish, spec.end)
      const q = grade(spec.end)
      this.finish.rotation.set(q.pitch, -spec.end.h, q.roll, 'YXZ')
    }
    spec.marks.forEach((p, i) => {
      const marker = g.children[i]
      marker.visible = !foundMark(j, i) && (j.id === 2 || j.next <= i) && dist(p, d) < (j.id === 2 ? 337 : 227)
      if (!marker.visible || j.id === 1 || j.id === 3) return
      const active = marker.children[0]
      if (j.id === 5) {
        active.rotation.z = i * 0.74 - t * 0.658
        return
      }
      if (j.id === 6) {
        active.position.y = 0.221 * Math.sin(6.92 * t + i)
        return
      }
      active.position.y = (j.id === 4 ? 2.03 : 2.58) + Math.sin(t * 2.134 + i) * 0.276
      active.rotation.y = j.id === 2 ? t * 2.17 + i * 0.469 : 0.291 * Math.sin(t * 2.831 + i)
    })
  }
}
