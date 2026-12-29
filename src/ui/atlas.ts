import { adventures, foundMark, targetOf, outposts } from '../game/journeys'
import { stunts, zones } from '../game/stunts'
import { wildAt, blueIce } from '../core/backcountry'
import { landmarks } from '../core/places'
import { roads, type Path } from '../core/roads'
import { type Point, TAU, randomSeed, clamp, dist } from '../core/math'
import { EDGE, REGIONS, regionAt } from '../core/world'
import { coastDistance, terrainY } from '../core/land'
import { boards, races, ramps, traps } from '../game/data'
import type { Simulation } from '../game/sim'

type Ctx = CanvasRenderingContext2D
const range = EDGE * 2
const pixels = range / 2
const colors = [
  ['#c2ce87', '#adc779', '#94b679', '#81a66a', '#749063'],
  ['#b0cdd0', '#c6dfe0', '#eef7ee', '#cedfe8', '#a3bed3'],
  ['#f8d18c', '#efb974', '#e0975e', '#c97551', '#b55842'],
  ['#90bea2', '#b9b3b7', '#bbbacc', '#aaa7c0', '#9999b3'],
  ['#92c987', '#76b783', '#58a279', '#518d74', '#3d7b70'],
] as const
const strokeCache = new WeakMap<Path, Path2D>()
const sea = '#438eaa',
  ink = '#302844',
  cream = '#fff6d9'
function stroke(c: Ctx, r: Path, color: string, w: number) {
  let line = strokeCache.get(r)
  if (!line) {
    line = new Path2D()
    for (const p of r.points) line.lineTo(p.x, p.z)
    strokeCache.set(r, line)
  }
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke(line)
}
function dot(c: Ctx, x: number, z: number, s: number, color: string, outline?: string, width = 1) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, z, s, 0, TAU)
  c.fill()
  if (outline) {
    c.strokeStyle = outline
    c.lineWidth = width
    c.stroke()
  }
}
function flag(c: Ctx, p: Point, size: number, accent: string, selected: boolean, done = false) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(size, size)
  if (selected) dot(c, 0, 0, 1.56, '#fff6cd55', cream, 0.099)
  dot(c, 0, 0.11, 1.09, ink)
  dot(c, 0, 0, 0.97, accent, ink, 0.112)
  c.fillStyle = ink
  c.fillRect(-0.5, -0.456, 0.103, 1.042)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      if ((i + j) % 2 === 0) c.fillRect(-0.412 + i * 0.24, -0.452 + j * 0.24, 0.25, 0.25)
    }
  if (done) {
    dot(c, 0.641, 0.71, 0.406, '#99e879', ink, 0.065)
    c.lineWidth = 0.093
    c.beginPath()
    c.moveTo(0.477, 0.7)
    c.lineTo(0.623, 0.829)
    c.lineTo(0.826, 0.568)
    c.stroke()
  }
  c.restore()
}
function player(c: Ctx, p: Point, h: number, size: number) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(size, size)
  c.rotate(h)
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(0, -1.22)
  c.lineTo(0.811, 0.948)
  c.lineTo(0, 0.576)
  c.lineTo(-0.811, 0.948)
  c.closePath()
  c.fillStyle = '#fffef0'
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = 0.293
  c.stroke()
  c.restore()
}
function target(c: Ctx, q: Point, size: number) {
  c.save()
  c.translate(q.x, q.z)
  c.scale(size, size)
  dot(c, 0, 0, 1, '#fff2cb5e', cream, 0.087)
  dot(c, 0, 0, 0.6, '#ff7057', ink, 0.13)
  dot(c, 0, 0, 0.197, cream)
  c.restore()
}
export class Atlas {
  page = document.createElement('canvas')
  selection = 0
  region = 0
  overview = false
  displayAll = false
  contains(p: Point) {
    return regionAt(p.x, p.z) === this.region
  }
  get frame(): { x: number; z: number; span: number } {
    return this.overview || this.displayAll
      ? { x: 0, z: 0, span: range }
      : this.region === 1
        ? { x: 0, z: -2056, span: 2396 }
        : REGIONS[this.region]
  }
  exhibit = false
  wild = false
  challenges = false
  pin: Point | null = null
  mini: HTMLCanvasElement
  last = 0
  constructor(mini: HTMLCanvasElement) {
    this.mini = mini
    this.page.width = this.page.height = pixels
    const c = this.page.getContext('2d')!,
      rng = randomSeed(761)
    c.setTransform(0.5, 0, 0, 0.5, pixels / 2, pixels / 2)
    c.fillStyle = sea
    c.fillRect(-EDGE, -EDGE, range, range)
    const cell = 6
    for (let z = -EDGE; z < EDGE; z += cell)
      for (let x = -EDGE; x < EDGE; x += cell) {
        const coast = coastDistance(x, z)
        if (coast < -96) continue
        const h = terrainY(x, z),
          id = regionAt(x, z)
        const band =
          id === 1
            ? Math.floor(h / 42)
            : id === 2
              ? Math.floor((h - 8) / 6)
              : id === 3
                ? Math.max(Math.abs(x), Math.abs(z - 1940)) < 610
                  ? 2
                  : 0
                : Math.floor(h / 11)
        const east =
          id === 0 &&
          x + Math.cos(0.021 * z) * 27 + Math.sin(0.051 * z + 0.031 * x) * 14 + Math.cos(0.149 * z) * 5 >
            226 - z * 0.178
        c.fillStyle =
          id === 1 && blueIce(x, z) < 64
            ? '#67b8d8'
            : coast < -44
              ? '#4699af'
              : coast < -17
                ? '#53afbb'
                : coast < -4
                  ? '#79ccbf'
                  : coast < 3
                    ? '#fff8d7'
                    : coast < 14
                      ? '#e9c88c'
                      : east
                        ? ['#d88e6a', '#c47a60', '#ba6553', '#a2544e'][clamp(Math.floor(h / 12), 0, 3)]
                        : colors[id][clamp(band, 0, 4)]
        c.fillRect(x, z, cell, cell)
      }
    for (let i = 0; i < 27640; i++) {
      const x = rng() * range - EDGE,
        z = rng() * range - EDGE
      if (coastDistance(x, z) < 0) {
        c.fillStyle = '#c2ecf029'
        c.fillRect(x, z, 9 + rng() * 19, 2.7)
      } else {
        const region = regionAt(x, z)
        if (region === 3) {
          c.fillStyle = '#66537b2d'
          c.fillRect(x, z, 10, 14)
        } else if (region === 4 || terrainY(x, z) > 19) {
          c.fillStyle = region === 2 ? '#b24f432d' : '#355e5526'
          c.beginPath()
          c.moveTo(x, z)
          c.lineTo(x + 7, z - (region === 2 ? 5 : 14))
          c.lineTo(x + 14, z)
          c.fill()
        }
      }
    }
    // Draw unobtrusive hill and woodland symbols on the base layer, away from the road symbols.
    const hill = (x: number, y: number, w: number, h: number) => {
      c.fillStyle = '#52624860'
      c.beginPath()
      c.moveTo(x - w, y)
      c.lineTo(x, y - h)
      c.lineTo(x + w, y)
      c.fill()
      c.fillStyle = '#364e534f'
      c.beginPath()
      c.moveTo(x + 2, y)
      c.lineTo(x, y - h)
      c.lineTo(x + w, y)
      c.fill()
      c.fillStyle = '#f9e3af9e'
      c.beginPath()
      c.moveTo(x - w * 0.376, y - h * 0.624)
      c.lineTo(x, y - h)
      c.lineTo(x + w * 0.376, y - h * 0.624)
      c.lineTo(x + 0.126 * w, y - h * 0.697)
      c.lineTo(x - 0.045 * w, y - h * 0.587)
      c.lineTo(x - 0.191 * w, y - h * 0.686)
      c.fill()
    }
    for (const [x, z] of [
      [-94, -229],
      [166, -352],
      [-293, -315],
      [-92, 117],
      [366, -157],
      [427, 54],
      [-356, 343],
    ]) {
      for (let j = 0; j < 3; j++) hill(x + 31 * j - 27, z + 13, 26 + rng() * 16, 45 + rng() * 43)
    }
    for (const [x, z] of [
      [-365, -17],
      [-383, -206],
      [135, -47],
      [124, 362],
      [31, 216],
      [-167, -302],
      [259, -268],
      [-25, -425],
      [-29, 422],
    ]) {
      for (let i = 0; i < 13; i++) {
        const a = x + (rng() - 0.5) * 84,
          b = z + (rng() - 0.5) * 64
        c.fillStyle = '#58744d77'
        c.beginPath()
        c.moveTo(a - 7, b)
        c.lineTo(a, b - 17)
        c.lineTo(a + 7, b)
        c.fill()
        c.fillStyle = '#4a614c7c'
        c.fillRect(a - 1.6, b, 3.2, 4.8)
      }
    }
    for (const [x, z] of [
      [-659, 198],
      [258, 664],
      [635, -374],
      [-337, -627],
    ]) {
      c.fillStyle = '#ffedc7aa'
      c.beginPath()
      c.moveTo(x - 18, z)
      c.lineTo(x + 21, z)
      c.lineTo(x + 11, z + 9)
      c.lineTo(x - 10, z + 9)
      c.fill()
      c.beginPath()
      c.moveTo(x - 11, z - 4)
      c.lineTo(x + 2, z - 29)
      c.lineTo(x + 2, z - 4)
      c.fill()
      c.beginPath()
      c.moveTo(x + 6, z - 4)
      c.lineTo(x + 6, z - 21)
      c.lineTo(x + 16, z - 4)
      c.fill()
    }
    for (let i = 0; i < 27; i++) {
      const x = rng() * 1500 - 750,
        z = -1940 - rng() * 600
      for (let j = 0; j < 3; j++) hill(x + j * 55, z + rng() * 20, 52 + rng() * 24, 58 + rng() * 76)
    }
    for (let i = 0; i < 83; i++) {
      const x = 1210 + rng() * 1420,
        z = -740 + rng() * 1300
      if (coastDistance(x, z) < 64) continue
      c.fillStyle = '#ad503e45'
      c.beginPath()
      c.moveTo(x - 41, z)
      c.quadraticCurveTo(x - 7, z - 53, x + 62, z)
      c.quadraticCurveTo(x, z - 25, x - 41, z)
      c.fill()
    }
    c.strokeStyle = '#fff1c72b'
    c.lineWidth = 1.2
    for (let i = -21; i <= 21; i++) {
      c.beginPath()
      c.moveTo(i * 150, -EDGE)
      c.lineTo(i * 150, EDGE)
      c.moveTo(-EDGE, i * 150)
      c.lineTo(EDGE, i * 150)
      c.stroke()
    }
    c.lineJoin = 'round'
    c.lineCap = 'round'
    for (const r of roads) if (!r.dirt) stroke(c, r, '#534256', r.bridge ? 34 : r.coast || r.width > 17 ? 23 : 17)
    for (const r of roads) {
      if (r.dirt) {
        stroke(c, r, '#925844', 12)
        c.setLineDash([9, 10])
        stroke(c, r, '#ffdbaa', 4.91)
        c.setLineDash([])
      } else stroke(c, r, r.bridge ? '#f6de99' : '#ffefcd', r.bridge ? 19 : r.coast || r.width > 17 ? 13 : 10)
    }
  }
  point(u: number, v: number): Point {
    const { x, z, span } = this.frame
    return { x: x + (u - 0.5) * span, z: z + (v - 0.5) * span }
  }
  base(c: Ctx) {
    c.drawImage(this.page, -EDGE, -EDGE, range, range)
  }
  paint(sim: Simulation, canvas: HTMLCanvasElement) {
    const index = this.selection,
      r = this.exhibit || this.challenges || this.overview ? undefined : races[index]
    this.displayAll = !!r && r.path.points.some(p => !this.contains(p))
    const { x, z, span } = this.frame
    const c = canvas.getContext('2d')!,
      s = canvas.width / span
    c.setTransform(s, 0, 0, s, canvas.width / 2 - x * s, canvas.height / 2 - z * s)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    this.base(c)
    if (this.overview || this.displayAll) {
      if (sim.nav && this.overview) {
        stroke(c, sim.nav.route, ink, 58)
        stroke(c, sim.nav.route, cyan, 32)
      }
      if (r) {
        stroke(c, r.path, ink, 67)
        stroke(c, r.path, r.color, 43)
        flag(c, r.spawn, 109, r.color, true)
        if (!r.circuit) target(c, r.path.points.at(-1)!, 93)
      }
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      for (const [id, area] of REGIONS.entries()) {
        const x = area.x,
          y = area.z + (id === 1 ? -243 : id === 3 ? 318 : 0)
        const chosen = this.overview && id === this.region
        const w = chosen ? 1020 : 969
        c.fillStyle = ink
        c.beginPath()
        c.roundRect(x - w / 2, y - 153, w, 349, 102)
        c.fill()
        if (chosen) {
          c.strokeStyle = cream
          c.lineWidth = 26
          c.stroke()
        }
        c.fillStyle = chosen ? area.color : ink
        c.beginPath()
        c.roundRect(x - w / 2 + 17, y - 143, w - 34, 293, 84)
        c.fill()
        c.fillStyle = chosen ? ink : cream
        c.font = '900 170px "Noto SC",sans-serif'
        c.fillText(area.name, x, y + 1)
      }
      player(c, sim.car, sim.car.h, 103)
      return
    }
    if (r) {
      stroke(c, r.path, '#312540', 29)
      stroke(c, r.path, r.color, 19)
      const pts = r.path
      for (let i = 123; i < pts.length; i += 124) {
        const p = pts.at(i)
        c.save()
        c.translate(p.x, p.z)
        c.rotate(p.h)
        c.beginPath()
        c.moveTo(-6, 6)
        c.lineTo(0, -5)
        c.lineTo(6, 6)
        c.strokeStyle = '#392b41'
        c.lineWidth = 4
        c.stroke()
        c.restore()
      }
      if (!r.circuit) target(c, r.path.points.at(-1)!, 26)
    } else if (sim.nav) {
      stroke(c, sim.nav.route, '#24243e', 24)
      stroke(c, sim.nav.route, '#74f9ed', 14)
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const labels: [number, number, string][] = [
      [-605, 79, '风帆海岸'],
      [-180, -428, '琥珀高地'],
      [353, -267, '绯岩峡谷'],
      [-79, 192, '椰林小镇'],
      [-257, -51, '青岚山谷'],
      [9, 487, '白 沙 港'],
    ]
    c.font = '900 31px "Noto SC",sans-serif'
    c.fillStyle = '#37293f'
    if (!this.region)
      for (const [x, z, txt] of labels) {
        c.strokeStyle = '#f8edcbad'
        c.lineWidth = 6
        c.strokeText(txt, x, z)
        c.fillText(txt, x, z)
      }
    boards.forEach((q, i) => {
      if (!sim.save.boards[i]) dot(c, q.x, q.z, 9, '#ffeb5c', ink, 4)
    })
    traps.forEach(t => {
      dot(c, t.pose.x, t.pose.z, 22, '#46aaf0', ink, 4)
      c.fillStyle = '#fff0ce'
      c.fillRect(t.pose.x - 13, t.pose.z - 7, 26, 15)
      dot(c, t.pose.x, t.pose.z, 6, ink)
    })
    ramps.forEach(([p]) => {
      dot(c, p.x, p.z, 22, '#f47c47', ink, 4)
      c.fillStyle = cream
      c.beginPath()
      c.moveTo(p.x - 13, p.z + 7)
      c.lineTo(p.x + 11, p.z - 9)
      c.lineTo(p.x + 11, p.z + 7)
      c.fill()
    })
    if (this.challenges) {
      for (const z of zones) {
        stroke(c, z.path, ink, 23)
        stroke(c, z.path, '#ca82ea', 14)
      }
      stunts.forEach((a, i) => {
        const p = a.pose
        if (this.pin === p) dot(c, p.x, p.z, 61, '#fff7d085', cream, 6)
        dot(c, p.x, p.z, 35, a.color, ink, 5)
        c.fillStyle = ink
        c.font = '900 37px Arial'
        c.fillText(String(i + 1), p.x, p.z + 3)
      })
    } else if (this.exhibit) {
      landmarks.forEach((a, i) => {
        const site = wildAt(a.pose)
        if (!!site !== this.wild || !this.contains(a.pose)) return
        if (site) {
          for (const path of site.paths) {
            stroke(c, path, '#544138bc', 19)
            c.setLineDash([14, 19])
            stroke(c, path, '#fff4a6', 9)
            c.setLineDash([])
          }
        }
        const p = a.pose,
          v = sim.save.visited[i],
          accent = v ? '#82f0c4' : '#ffdc57',
          sel = this.pin === a.pose
        if (sel) dot(c, p.x, p.z, 65, '#fff3cb66', cream, 7)
        dot(c, p.x, p.z + 5, 40, ink)
        dot(c, p.x, p.z, 40, accent, ink, 5)
        c.fillStyle = ink
        c.font = '900 42px Arial'
        c.fillText(String(i + 1), p.x, p.z + 3)
      })
    } else
      races.forEach(
        (event, i) =>
          event.region === this.region &&
          flag(c, event.spawn, i === index ? 46 : 36, event.color, i === index, sim.save.medals[i] > 0)
      )
    if (
      this.pin &&
      !(this.challenges && stunts.some(a => this.pin === a.pose)) &&
      !landmarks.some(a => this.pin === a.pose)
    )
      target(c, this.pin, 39)
    player(c, sim.car, sim.car.h, 29)
  }
  radar(sim: Simulation, now: number) {
    if (now - this.last < 34) return
    this.last = now
    const d = sim.car,
      c = this.mini.getContext('2d')!,
      r = this.mini.width / 2
    const mapScale = (1 / (202 + sim.speed * 0.31)) * r
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, r * 2, r * 2)
    c.save()
    c.beginPath()
    c.arc(r, r, r - 2, 0, TAU)
    c.clip()
    c.fillStyle = sea
    c.fillRect(0, 0, r * 2, r * 2)
    c.translate(r, r)
    c.scale(mapScale, mapScale)
    c.rotate(-d.h)
    c.translate(-d.x, -d.z)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    this.base(c)
    if (sim.journey) {
      const j = sim.journey,
        spec = adventures[j.id]
      if (j.id !== 2) {
        stroke(c, spec.path, ink, 27)
        stroke(c, spec.path, REGIONS[j.id].color, 16)
        flag(c, spec.end, 18, '#f9f394', false)
      }
      for (const [i, q] of spec.marks.entries()) {
        if (foundMark(j, i) || i < j.next) continue
        dot(c, q.x, q.z, j.id === 2 ? 9.6 : 7.89, '#ffda50', ink, 2.8)
      }
      target(c, targetOf(j, d), 17)
    } else if (sim.race && sim.run) {
      const p = sim.race.path
      stroke(c, p, '#51323f', 25)
      stroke(c, p, '#ffbe2c', 16)
      for (const rival of sim.run.rivals) if(!rival.finish) dot(c, rival.x, rival.z, 8, '#ed6360', '#371f34', 3)
      const q = p.at(sim.race.gates[sim.run.gate] ?? p.length)
      dot(c, q.x, q.z, 14, '#ebff5c', '#36273d', 4)
    } else {
      if (sim.nav) {
        stroke(c, sim.nav.route, ink, 27)
        stroke(c, sim.nav.route, cyan, 18)
        target(c, sim.nav.point, 24)
      }
      boards.forEach((q, i) => {
        if (!sim.save.boards[i]) dot(c, q.x, q.z, 6, '#ffe860', ink, 2.51)
      })
      for (const z of zones) {
        stroke(c, z.path, '#704e92', 19)
        stroke(c, z.path, '#e4a0ff', 10)
      }
      for (const trap of traps) dot(c, trap.pose.x, trap.pose.z, 11, '#58beff', ink, 3)
      for (const [p] of ramps) dot(c, p.x, p.z, 11, '#ff8456', ink, 3)
      for (let i = 0; i < landmarks.length; i++)
        if (!sim.save.visited[i]) dot(c, landmarks[i].pose.x, landmarks[i].pose.z, 8, cream, ink, 2.54)
      for (const [i, p] of outposts.entries()) {
        if (dist(p, d) > 238) continue
        dot(c, p.x, p.z, 13.27, REGIONS[i].color, ink, 3)
        c.save()
        c.translate(p.x, p.z)
        c.rotate(d.h)
        c.fillStyle = ink
        c.fillRect(-6, -7, 12, 14)
        c.fillStyle = cream
        c.fillRect(-4, -5, 8, 3)
        c.restore()
      }
      for (const race of races) {
        c.save()
        c.translate(race.spawn.x, race.spawn.z)
        c.rotate(d.h)
        flag(c, { x: 0, z: 0 }, (r / mapScale) * 0.15, race.color, false)
        c.restore()
      }
    }
    if (!sim.inEvent && !sim.tour)
      for (const a of sim.locals) if (dist(a, d) < 195) dot(c, a.x, a.z, 4.45, '#fff', ink, 1.657)
    c.restore()
    player(c, { x: r, z: r }, 0, r * 0.153)
    const x = r - Math.sin(d.h) * r * 0.834,
      y = r - Math.cos(d.h) * r * 0.834
    dot(c, x, y, r * 0.114, ink)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = cream
    c.font = '900 ' + r * 0.155 + 'px Arial'
    c.fillText('N', x, y + 1)
  }
}
const cyan = '#73fff0'
