import { adventures, foundMark, targetOf, outposts } from '../game/journeys'
import { stunts, zones } from '../game/stunts'
import { wildAt } from '../core/backcountry'
import { landmarks } from '../core/places'
import { citizens } from '../core/residents'
import { waystops } from '../core/living-sites'
import { roads, type Path, type Road } from '../core/roads'
import { type Point, TAU, randomSeed, clamp, dist } from '../core/math'
import { EDGE, REGIONS, regionAt } from '../core/world'
import { tideLevel } from '../core/outer-islands'
import { coastDistance, terrainY } from '../core/land'
import { boards, races, ramps, traps } from '../game/data'
import { ghostAt } from '../game/ghost'
import type { Explored } from '../game/discovery'
import type { Simulation } from '../game/sim'
import { atlasPixels, islandArt, relief } from './cartography'
import { AtlasWindow, type MapFrame } from './atlas-window'
import { chevron, directions, radarRoute } from './atlas-guides'

type Ctx = CanvasRenderingContext2D
const range = EDGE * 2
const density = atlasPixels / range
const tileRadius = 512
type AtlasHit = {
  kind: 'event' | 'place' | 'trap' | 'ramp' | 'board' | 'photo' | 'person'
  index: number
  point: Point
}
type Disc = Point & { radius: number }
type Marker = AtlasHit & Disc & { hitRadius: number }
type Exclusion = Point & { width: number; height: number }
type CaptionHit = Exclusion & { marker: Marker }

// The exploration button and legend change width with the player's progress.
// Reserve their actual rectangles in world space before laying out the markers.
function mapControls(canvas: HTMLCanvasElement, frame: MapFrame) {
  const area: Exclusion[] = []
  const book = canvas.closest?.('.book')
  if (!book) return area
  const chart = canvas.getBoundingClientRect()
  if (!chart.width) return area
  const scale = frame.span / chart.width
  for (const control of book.querySelectorAll(
    '.to-world,.find-road,.chart-name,.compass,.legend,.close,[data-map-control]'
  )) {
    const rect = control.getBoundingClientRect()
    if (
      !rect.width ||
      rect.left >= chart.right ||
      rect.right <= chart.left ||
      rect.top >= chart.bottom ||
      rect.bottom <= chart.top
    )
      continue
    area.push({
      x: frame.x + (rect.left - chart.left + (rect.width - chart.width) * 0.5) * scale,
      z: frame.z + (rect.top - chart.top + (rect.height - chart.height) * 0.5) * scale,
      width: (rect.width + 8) * scale,
      height: (rect.height + 8) * scale,
    })
  }
  return area
}
function covered(areas: Exclusion[], x: number, z: number, w: number, h: number) {
  return areas.some(q => Math.abs(q.x - x) < (w + q.width) * 0.5 && Math.abs(q.z - z) < (h + q.height) * 0.5)
}
type Caption = [number, number, string]
const labels: Caption[][] = [
  [
    [-605, 79, '风帆海岸'],
    [-180, -428, '琥珀高地'],
    [353, -267, '绯岩峡谷'],
    [-79, 192, '椰林小镇'],
    [-257, -51, '青岚山谷'],
    [9, 487, '白沙港'],
  ],
  [
    [316, -2791, '霜冠之巅'],
    [-146, -2589, '冰镜湖'],
    [-61, -1317, '云谷缆车'],
  ],
  [
    [1796, -183, '赤金盆地'],
    [1892, 266, '月牙绿洲'],
    [2211, 549, '金浪沙脊'],
  ],
  [
    [-327, 1720, '栖町'],
    [118, 1648, '中央站前'],
    [-315, 2252, '港南'],
    [513, 2393, '台场海滨'],
    [31, 1977, '电波塔公园'],
  ],
  [
    [-1990, -18, '镜湖'],
    [-2051, 562, '云杉花甸'],
    [-1295, -231, '红杉营地'],
  ],
  [
    [-3859, -3016, '云梢牧场'],
    [-3590, -3693, '雾隐石阵'],
    [-2799, -2893, '青溪河谷'],
    [-2266, -2303, '长风花台'],
  ],
  [
    [3092, 2179, '熔岩湖'],
    [2038, 2719, '琥珀涌泉'],
    [2084, 3598, '白镜盐湖'],
    [3226, 3802, '双潮沙洲'],
  ],
]
function hitsLabel(p: Disc, x: number, z: number, w: number, h: number) {
  return Math.abs(p.x - x) < w * 0.5 + p.radius && Math.abs(p.z - z) < h * 0.5 + p.radius
}

// Keep the selected island visible even when the player is in its centre.
function overviewNames(c: Ctx, selection: number, mpp: number, obstacles: Disc[], controls: Exclusion[]) {
  const font = clamp(mpp * 11.3, 177, 273)
  const h = font * 1.79
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 ' + font + 'px "Noto SC","Microsoft YaHei",sans-serif'
  // The overview covers 9.216 km. Keep the ruler in the open northeastern sea.
  if (!covered(controls, 2350, -3810, 1080, 490)) {
    c.save()
    c.translate(2350, -3642)
    c.fillStyle = cream
    c.fillText('1 km', 0, -font * 0.786)
    c.fillRect(-500, -18, 1000, 36)
    c.fillStyle = ink
    c.fillRect(0, -18, 500, 36)
    for (const x of [-500, 0, 500]) c.fillRect(x - 13, -75, 26, 94)
    c.restore()
  }
  for (const [id, area] of REGIONS.entries()) {
    const chosen = selection === id
    const w = font * (area.name.length + 1.74)
    const preferred = [0, -258, -121, 318, 0, -536, 190][id] ?? 0
    const x = area.x
    const choices = [preferred, preferred - 363, preferred + 363, 0, -483, 483].filter(
      v => Math.abs(v) < (id >= 5 ? 842 : 560)
    )
    const avoidsUI = (v: number) => !covered(controls, x, area.z + v, w, h)
    const dz =
      choices.find(v => avoidsUI(v) && !obstacles.some(p => hitsLabel(p, x, area.z + v, w, h))) ??
      choices.find(avoidsUI) ??
      preferred
    const z = area.z + dz
    c.fillStyle = ink
    c.beginPath()
    c.roundRect(x - w * 0.5, z - h * 0.5, w, h + font * 0.124, font * 0.561)
    c.fill()
    c.fillStyle = chosen ? area.color : ink
    c.beginPath()
    c.roundRect(x - w * 0.5, z - h * 0.5, w, h, font * 0.561)
    c.fill()
    c.strokeStyle = chosen ? cream : '#fff5da94'
    c.lineWidth = (chosen ? 0.135 : 0.06) * font
    c.stroke()
    dot(c, x - w * 0.5 + font * 0.558, z, font * 0.224, chosen ? ink : area.color)
    c.fillStyle = chosen ? ink : cream
    c.fillText(area.name, x + font * 0.278, z + font * 0.022)
  }
}

// Place captions after the interactive symbols. A title can move slightly
// along the feature, but may never cover an active marker or leave the sheet.
function localNames(
  c: Ctx,
  frame: MapFrame,
  region: number,
  unit: number,
  discs: Disc[],
  controls: Exclusion[],
  hour: number,
  active?: Path
) {
  const font = unit * 1.02
  c.font = '900 ' + font + 'px "Noto SC","Microsoft YaHei",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.strokeStyle = '#fff3cde8'
  c.lineWidth = font * 0.203
  c.fillStyle = '#3b3042'
  const written: { x: number; z: number; w: number }[] = []
  for (const [x, anchor, title] of labels[region] ?? []) {
    const text = title === '双潮沙洲' ? title + (tideLevel(hour) > 0.3 ? ' · 涉水' : ' · 浅滩') : title
    const w = font * (text.length + 0.297)
    if (Math.abs(x - frame.x) + w * 0.5 > frame.span * 0.489) continue
    for (const offset of [0, 1.41, -1.41, 2.76, -2.76]) {
      const z = anchor + offset * font
      if (z - frame.z > frame.span * 0.401 || z - frame.z < -frame.span * 0.404) continue
      if (covered(controls, x, z, w, font * 1.24)) continue
      if (discs.some(p => hitsLabel(p, x, z, w, font * 1.54))) continue
      if (written.some(p => Math.abs(x - p.x) < (w + p.w) * 0.5 && Math.abs(z - p.z) < font * 1.47)) continue
      if (active?.points.some(p => Math.abs(p.x - x) < w * 0.5 + unit * 0.47 && Math.abs(p.z - z) < font * 1.14))
        continue
      c.strokeText(text, x, z)
      c.fillText(text, x, z)
      written.push({ x, z, w })
      break
    }
  }
}

function markerPosition(
  p: Point,
  radius: number,
  frame: MapFrame,
  unit: number,
  reserved: Disc[],
  controls: Exclusion[]
): Point {
  const room = (x: number, z: number) => {
    const u = (x - frame.x) / frame.span,
      v = (z - frame.z) / frame.span
    if (Math.max(Math.abs(u), Math.abs(v)) + radius / frame.span > 0.49) return false
    if (covered(controls, x, z, 2 * radius, 2 * radius)) return false
    return reserved.every(m => (m.x - x) ** 2 + (m.z - z) ** 2 > (radius + m.radius + unit * 0.158) ** 2)
  }
  if (room(p.x, p.z)) return p
  for (let i = 2; i <= 10; i++) {
    const r = i * 0.434 * unit
    for (let j = 0; j < 12; j++) {
      const a = (j * TAU) / 12
      const x = p.x + r * Math.cos(a),
        z = p.z + r * Math.sin(a)
      if (room(x, z)) return { x, z }
    }
  }
  return p
}
const strokeCache = new WeakMap<Path, Path2D>()
const sea = '#225776',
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
const tier = (r: Road) => (r.dirt ? 0 : r.bridge ? 3 : r.coast || r.width > 17 ? 2 : 1)
const roadLayers = () => [new Path2D(), new Path2D(), new Path2D(), new Path2D()]
function roadNetwork() {
  const tracks = roadLayers()
  for (const road of roads) {
    const layer = tracks[tier(road)]
    const first = road.points[0]
    layer.moveTo(first.x, first.z)
    let previous = first
    for (const p of road.points) {
      if (p.s - previous.s < 7 && Math.abs(p.h - previous.h) < 0.064 && p.s < road.length) continue
      layer.lineTo(p.x, p.z)
      previous = p
    }
  }
  return tracks
}

// Vector strokes use the display scale, not the atlas texture resolution.
// Bridges must still join the islands on a phone and minor streets must
// leave space for an active route when the user zooms in.
function roadInk(c: Ctx, layers: Path2D[], mpp: number, overview: boolean) {
  const weight = overview ? mpp : mpp * clamp(1.26 - mpp * 0.068, 0.75, 1.6)
  const widths = (overview ? [0.66, 1.01, 1.53, 2.71] : [2.16, 3.54, 4.82, 6.4]).map(v => v * weight)
  c.lineCap = c.lineJoin = 'round'
  c.strokeStyle = overview ? '#3138559c' : '#463a51'
  for (let i = 1; i < 4; i++) {
    c.lineWidth = widths[i]
    c.stroke(layers[i])
  }
  for (const [i, layer] of layers.entries()) {
    if (!i) {
      c.lineWidth = widths[i]
      c.strokeStyle = '#985e43'
      c.stroke(layer)
      if (overview) continue
      c.setLineDash([1.8 * weight, 1.6 * weight])
    }
    c.strokeStyle = !i ? '#ffe6ae' : i === 3 ? '#ffd482' : '#fff6d9'
    widths[i] *= i ? 0.625 : 0.47
    c.lineWidth = widths[i]
    c.stroke(layer)
    if (!i) c.setLineDash([])
  }
  return widths
}

// Trace the original road vertices between exact 50 m boundaries. Merge
// adjacent bins before stroking so the tint is seamless around tight bends.
function exploredRoads(c: Ctx, region: number, explored: Explored, widths: number[]) {
  const tracks = roadLayers()
  for (const road of roads) {
    if (!road.bridge && road.region !== region) continue
    const visited = explored[road.id] ?? []
    if (!visited.length) continue
    const bins = visited.slice().sort((a, b) => a - b)
    const track = tracks[tier(road)]
    for (let i = 0; i < bins.length; i++) {
      const first = bins[i]
      if (!Number.isInteger(first) || first < 0 || first * 50 >= road.length) continue
      while (i + 1 < bins.length && bins[i + 1] <= bins[i] + 1) i++
      const from = first * 50,
        to = Math.min((bins[i] + 1) * 50, road.length)
      const a = road.at(from),
        b = road.at(to)
      track.moveTo(a.x, a.z)
      for (let n = road.index(from) + 1; road.points[n].s < to; n++) {
        const p = road.points[n]
        track.lineTo(p.x, p.z)
      }
      track.lineTo(b.x, b.z)
    }
  }
  c.save()
  c.strokeStyle = '#64bba1'
  c.lineCap = 'butt'
  for (const [i, path] of tracks.entries()) {
    c.lineWidth = widths[i]
    if (!i) c.setLineDash([widths[i] * 1.8, widths[i] * 1.6])
    c.stroke(path)
    if (!i) c.setLineDash([])
  }
  c.restore()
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
function selectedRing(c: Ctx, p: Point, r: number) {
  // The cream keyline reads on dark basalt, the navy edge on salt or snow.
  dot(c, p.x, p.z, r * 1.37, cream, ink, r * 0.16)
  c.fillStyle = ink
  c.beginPath()
  c.moveTo(p.x - r * 0.44, p.z - r * 1.34)
  c.lineTo(p.x, p.z - r * 1.81)
  c.lineTo(p.x + r * 0.44, p.z - r * 1.34)
  c.fill()
}
function person(c: Ctx, p: Point, r: number, done: boolean) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(r, r)
  dot(c, 0, 0, 1, done ? '#217669' : '#c95538', cream, 0.138)
  dot(c, 0, -0.24, 0.29, cream)
  c.beginPath()
  c.ellipse(0, 0.49, 0.57, 0.4, 0, Math.PI, TAU)
  c.closePath()
  c.fillStyle = cream
  c.fill()
  c.restore()
}
function camera(c: Ctx, p: Point, r: number) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(r, r)
  dot(c, 0, 0, 1, '#155665', cream, 0.14)
  c.fillStyle = cream
  c.beginPath()
  c.roundRect(-0.67, -0.36, 1.34, 0.86, 0.13)
  c.fill()
  c.fillRect(-0.35, -0.54, 0.7, 0.24)
  dot(c, 0, 0.066, 0.336, ink)
  dot(c, 0, 0.066, 0.187, cyan)
  c.restore()
}

function selectionName(
  c: Ctx,
  marker: Marker,
  name: string,
  frame: MapFrame,
  unit: number,
  discs: Disc[],
  controls: Exclusion[],
  path?: Path
): CaptionHit | undefined {
  const width = unit * (name.length + 1.52),
    height = unit * 1.91
  const dx = width / 2 + 1.97 * unit,
    dz = height / 2 + 2.03 * unit
  for (const [u, v] of [
    [dx, 0],
    [-dx, 0],
    [0, -dz],
    [0, dz],
    [dx, -dz],
    [-dx, -dz],
    [dx, dz],
    [-dx, dz],
  ]) {
    const x = marker.x + u,
      z = marker.z + v
    if (
      Math.abs(x - frame.x) + width / 2 > frame.span * 0.48 ||
      Math.abs(z - frame.z) + height / 2 > frame.span * 0.48
    )
      continue
    if (covered(controls, x, z, width, height) || discs.some(p => hitsLabel(p, x, z, width, height))) continue
    if (
      path?.points.some(
        p => Math.abs(p.x - x) < width / 2 + unit * 0.35 && Math.abs(p.z - z) < height / 2 + unit * 0.35
      )
    )
      continue
    c.fillStyle = ink
    c.beginPath()
    c.roundRect(x - width / 2, z - height / 2, width, height, unit * 0.5)
    c.fill()
    c.strokeStyle = cream
    c.lineWidth = unit * 0.085
    c.stroke()
    c.fillStyle = cream
    c.font = '800 ' + unit + 'px "Noto SC","Microsoft YaHei",sans-serif'
    c.fillText(name, x, z, width - unit * 0.72)
    return { marker, x, z, width, height }
  }
}
function flag(c: Ctx, p: Point, size: number, accent: string, selected: boolean, done = false) {
  if (selected) selectedRing(c, p, size)
  c.save()
  c.translate(p.x, p.z)
  c.scale(size, size)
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
  private tile = document.createElement('canvas')
  private tileCenter: Point = { x: Infinity, z: Infinity }
  private markers: Marker[] = []
  private caption?: CaptionHit
  private network = roadNetwork()
  private viewport = new AtlasWindow()
  photoSpots: readonly Point[] = []
  selection = 0
  region = 0
  overview = false
  displayAll = false
  contains(p: Point) {
    return regionAt(p.x, p.z) === this.region
  }
  private get sheet(): MapFrame {
    return this.overview || this.displayAll
      ? { x: 0, z: 0, span: range }
      : this.region === 1
        ? { x: 0, z: -2056, span: 2396 }
        : REGIONS[this.region]
  }
  get frame() {
    return this.viewport.frame(this.sheet)
  }
  get zoom() {
    return this.viewport.zoom
  }
  zoomBy(factor: number) {
    this.viewport.zoomBy(factor)
  }
  exhibit = false
  stops = false
  wild = false
  challenges = false
  pin: Point | null = null
  mini: HTMLCanvasElement
  last = 0
  constructor(mini: HTMLCanvasElement) {
    this.mini = mini
    this.page.width = this.page.height = atlasPixels
    this.tile.width = this.tile.height = tileRadius * 2 * density
    const c = this.page.getContext('2d')!,
      rng = randomSeed(761)
    c.setTransform(density, 0, 0, density, atlasPixels / 2, atlasPixels / 2)
    relief(c)
    for (let i = 0; i < 19300; i++) {
      const x = rng() * range - EDGE,
        z = rng() * range - EDGE
      if (coastDistance(x, z) < 0) {
        c.fillStyle = '#c2ecf029'
        c.fillRect(x, z, 9 + rng() * 19, 2.7)
      } else {
        const region = regionAt(x, z)
        if (region === 4 || (region !== 3 && terrainY(x, z) > 19)) {
          c.fillStyle = region === 2 ? '#b24f432d' : region === 4 ? '#21564470' : '#355e5526'
          c.beginPath()
          c.moveTo(x, z)
          c.lineTo(x + 7, z - (region === 2 ? 5 : region === 4 ? 24 : 14))
          c.lineTo(x + 14, z)
          c.fill()
          if (region === 4) c.fillRect(x + 5.5, z, 3, 4)
        }
      }
    }
    // Draw unobtrusive hill and woodland symbols on the base layer, away from the road symbols.
    const hill = (x: number, y: number, w: number, h: number) => {
      const alpine = y < -1000
      c.fillStyle = alpine ? '#7ba9bc73' : '#42685350'
      c.beginPath()
      c.moveTo(x - w, y)
      c.lineTo(x, y - h)
      c.lineTo(x + w, y)
      c.fill()
      c.fillStyle = alpine ? '#2c567b6b' : '#364e534f'
      c.beginPath()
      c.moveTo(x + 2, y)
      c.lineTo(x, y - h)
      c.lineTo(x + w, y)
      c.fill()
      c.fillStyle = alpine ? '#fffef8ed' : '#f9e3af9e'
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
    for (const [x, z] of [
      [-499, -2340],
      [-188, -2200],
      [97, -2480],
      [312, -2111],
      [442, -2260],
      [55, -1640],
      [-218, -1487],
    ]) {
      for (let j = 0; j < 3; j++) hill(x + j * 49, z + rng() * 20, 36 + rng() * 25, 54 + rng() * 55)
    }
    for (let i = 0; i < 46; i++) {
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
    islandArt(c)
    c.strokeStyle = '#fff4d31c'
    c.lineWidth = 1.2
    for (let i = -Math.floor(EDGE / 250); i <= EDGE / 250; i++) {
      c.beginPath()
      c.moveTo(i * 250, -EDGE)
      c.lineTo(i * 250, EDGE)
      c.moveTo(-EDGE, i * 250)
      c.lineTo(EDGE, i * 250)
      c.stroke()
    }
  }
  point(u: number, v: number): Point {
    const { x, z, span } = this.frame
    return { x: x + (u - 0.5) * span, z: z + (v - 0.5) * span }
  }
  // Use the same map-space positions for mouse, touch and the painted symbols.
  private entrances: (Disc & { index: number })[] = []
  entranceAt(p: Point) {
    return this.entrances.find(q => dist(q, p) < q.radius)?.index ?? -1
  }
  pick(p: Point): AtlasHit | undefined {
    const label = this.caption
    if (label && Math.abs(label.x - p.x) <= label.width * 0.5 && Math.abs(label.z - p.z) <= label.height * 0.5)
      return label.marker
    let hit: Marker | undefined,
      score = Infinity
    for (const m of this.markers) {
      const d = dist(m, p)
      // A visible symbol always wins over the expanded hit area of a neighbour.
      const distance = d <= m.radius ? d - m.hitRadius : d
      if (d <= m.hitRadius && distance < score) {
        hit = m
        score = distance
      }
    }
    return hit ?? this.markers.find(m => dist(m.point, p) < m.hitRadius * 0.354)
  }
  base(c: Ctx) {
    c.drawImage(this.page, -EDGE, -EDGE, range, range)
  }
  // A 384px crop is enough for a full turn at top speed. Refresh the crop only
  // when the radar nears its edge, rather than sampling the entire atlas each frame.
  private radarBase(c: Ctx, p: Point, radius: number) {
    const mid = this.tileCenter
    if (Math.max(Math.abs(p.x - mid.x), Math.abs(p.z - mid.z)) + radius + 2 >= tileRadius) {
      mid.x = Math.round(p.x / 8) * 8
      mid.z = Math.round(p.z / 8) * 8
      const tile = this.tile.getContext('2d')!,
        w = this.tile.width
      tile.fillStyle = sea
      tile.fillRect(0, 0, w, w)
      tile.drawImage(
        this.page,
        (mid.x + EDGE - tileRadius) * density,
        (mid.z + EDGE - tileRadius) * density,
        w,
        w,
        0,
        0,
        w,
        w
      )
      tile.save()
      tile.setTransform(density, 0, 0, density, w * 0.5 - mid.x * density, w * 0.5 - mid.z * density)
      roadInk(tile, this.network, 5, false)
      tile.restore()
    }
    c.drawImage(this.tile, mid.x - tileRadius, mid.z - tileRadius, tileRadius * 2, tileRadius * 2)
  }
  paint(sim: Simulation, canvas: HTMLCanvasElement) {
    this.markers.length = 0
    this.entrances.length = 0
    this.caption = undefined
    const index = this.selection
    const race = this.exhibit || this.challenges || this.overview ? undefined : races[index]
    this.displayAll = !!race && race.path.points.some(p => !this.contains(p))
    this.viewport.prepare(
      canvas,
      this.sheet,
      !this.overview && !this.displayAll,
      race?.spawn ?? this.pin ?? undefined,
      chart => this.paint(sim, chart)
    )
    const frame = this.frame,
      { x, z, span } = frame
    const c = canvas.getContext('2d')!,
      s = canvas.width / span
    const mpp = span / (canvas.clientWidth || canvas.width * 0.5)
    const controls = mapControls(canvas, frame)
    c.setTransform(s, 0, 0, s, canvas.width * 0.5 - x * s, canvas.height * 0.5 - z * s)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    this.base(c)
    const widths = roadInk(c, this.network, mpp, this.overview || this.displayAll)
    if (this.overview || this.displayAll) {
      const size = clamp(10 * mpp, 119, 231)
      const width = clamp(4.4 * mpp, 43, 119)
      const blocked: Disc[] = [{ x: sim.car.x, z: sim.car.z, radius: size * 1.32 }]
      if (sim.nav && this.overview) {
        stroke(c, sim.nav.route, ink, width * 1.54)
        stroke(c, sim.nav.route, cyan, width)
        directions(c, sim.nav.route, width, frame)
        blocked.push({ ...sim.nav.point, radius: size })
      }
      if (race) {
        stroke(c, race.path, ink, width * 1.54)
        stroke(c, race.path, race.color, width)
        directions(c, race.path, width, frame, race.laps)
        blocked.push({ ...race.spawn, radius: 1.6 * size })
        if (!race.circuit) blocked.push({ ...race.path.points.at(-1)!, radius: size })
      }
      overviewNames(c, this.overview ? this.region : -1, mpp, blocked, controls)
      if (race) {
        flag(c, race.spawn, size, race.color, true)
        if (!race.circuit) target(c, race.path.points.at(-1)!, size)
      } else if (sim.nav) target(c, sim.nav.point, size)
      player(c, sim.car, sim.car.h, size)
      return
    }

    exploredRoads(c, this.region, sim.save.explored, widths)
    const unit = clamp(12.8 * mpp, span * 0.017, span * 0.036)
    const reserved: Disc[] = [{ x: sim.car.x, z: sim.car.z, radius: unit * 1.098 }]
    const navigation = sim.nav && (!this.pin || dist(this.pin, sim.nav.point) < 4) ? sim.nav : undefined
    const end = race
      ? race.circuit
        ? undefined
        : race.path.points.at(-1)
      : !this.pin
        ? navigation?.point
        : undefined
    if (race) {
      stroke(c, race.path, ink, unit * 0.83)
      stroke(c, race.path, race.color, unit * 0.556)
      directions(c, race.path, unit * 0.556, frame, race.laps)
    } else if (navigation) {
      stroke(c, navigation.route, '#24243e', unit * 0.696)
      stroke(c, navigation.route, cyan, unit * 0.47)
      directions(c, navigation.route, unit * 0.47, frame)
    }
    const add = (kind: AtlasHit['kind'], point: Point, index: number, r: number) => {
      if (!this.contains(point)) return
      if (this.zoom > 1 && Math.max(Math.abs(point.x - x), Math.abs(point.z - z)) > span * 0.5) return
      const radius = r * unit
      const pos = markerPosition(point, radius, frame, unit, reserved, controls)
      const marker = {
        kind,
        index,
        point,
        x: pos.x,
        z: pos.z,
        radius,
        hitRadius: Math.max(radius * 1.23, mpp * (r >= 1 ? 16 : r >= 0.6 ? 11 : 8)),
      }
      reserved.push(marker)
      this.markers.push(marker)
    }
    // Allocate the symbols in a stable order so changing the selection never
    // makes an adjacent target jump away from the pointer.
    if (this.challenges) {
      for (const zone of zones) {
        if (!this.contains(zone.path.at(0))) continue
        stroke(c, zone.path, ink, unit * 0.667)
        stroke(c, zone.path, '#ca82ea', unit * 0.413)
      }
      stunts.forEach((a, i) => add('place', a.pose, i, 1.19))
    } else if (this.stops) {
      add('person', citizens[this.region].stop, this.region, 1.3)
      waystops.forEach((stop, i) => add('place', stop.pose, i, 1.19))
    } else if (this.exhibit) {
      if (!this.wild && this.photoSpots[this.region]) add('photo', this.photoSpots[this.region], this.region, 1.32)
      landmarks.forEach((a, i) => {
        const site = wildAt(a.pose)
        if (!!site !== this.wild || !this.contains(a.pose)) return
        if (site) {
          for (const [idx, path] of site.paths.entries()) {
            const selected = this.pin === a.pose
            stroke(c, path, '#544138da', unit * (selected ? 0.574 : 0.441))
            if (!selected) c.setLineDash([unit * 0.35, unit * 0.37])
            stroke(c, path, selected ? (idx ? '#6df7db' : '#ffce44') : '#fff4a6', unit * (selected ? 0.29 : 0.214))
            c.setLineDash([])
            if (selected) directions(c, path, unit * 0.389, frame)
          }
        }
        add('place', a.pose, i, 1.19)
      })
    } else races.forEach((r, i) => add('event', r.spawn, i, 1.26))
    if (!this.challenges && !this.exhibit) {
      traps.forEach((a, i) => add('trap', a.pose, i, 0.663))
      ramps.forEach(([p], i) => add('ramp', p, i, 0.663))
      boards.forEach((a, i) => {
        if (!sim.save.boards[i]) add('board', a, i, 0.271)
      })
    }
    // Place the finish after resolving all event icons, otherwise choosing a
    // different race pushes neighbouring starts out from under the pointer.
    if (end && Math.max(Math.abs(end.x - x), Math.abs(end.z - z)) < span * 0.5) {
      const finish = markerPosition(end, unit * 0.81, frame, unit, reserved, controls)
      if (finish !== end) {
        c.beginPath()
        c.moveTo(finish.x, finish.z)
        c.lineTo(end.x, end.z)
        c.strokeStyle = ink
        c.lineWidth = unit * 0.13
        c.stroke()
      }
      target(c, finish, unit * 0.81)
      reserved.push({ ...finish, radius: unit * 0.81 })
    }
    const chosen = this.pin && wildAt(this.pin)
    if (chosen && this.wild) {
      for (const [idx, path] of chosen.paths.entries()) {
        const source = path.at(0)
        if (this.zoom > 1 && Math.max(Math.abs(source.x - x), Math.abs(source.z - z)) > span * 0.5) continue
        const radius = Math.max(unit * 0.742, mpp * 9.71)
        const p = markerPosition(source, radius, frame, unit, reserved, controls)
        reserved.push({ ...p, radius })
        c.beginPath()
        c.moveTo(source.x, source.z)
        c.lineTo(p.x, p.z)
        c.strokeStyle = ink
        c.lineWidth = 0.096 * unit
        c.stroke()
        dot(c, p.x, p.z, radius, idx ? '#6df7db' : '#ffce44', ink, unit * 0.113)
        c.fillStyle = ink
        c.font = '900 ' + radius * 1.134 + 'px Arial,sans-serif'
        c.fillText(idx ? 'B' : 'A', p.x, p.z + unit * 0.04)
        this.entrances.push({ ...p, index: idx, radius: Math.max(radius * 1.24, mpp * 14) })
      }
    }
    const pinned =
      this.pin &&
      !this.markers.some(
        m => (m.kind === 'place' || m.kind === 'photo' || m.kind === 'person') && m.point === this.pin
      )
    if (this.pin && pinned) reserved.push({ ...this.pin, radius: unit })
    const active = race?.path ?? navigation?.route
    const current = this.markers.find(m => (m.kind === 'event' && m.index === index) || m.point === this.pin)
    if (current && canvas.clientWidth >= 390) {
      const places = this.stops ? waystops : this.challenges ? stunts : landmarks
      const name =
        race?.name ??
        (current.kind === 'person'
          ? citizens[current.index].name
          : current.kind === 'photo'
            ? '推荐取景'
            : current.kind === 'place'
              ? places[current.index].name
              : undefined)
      if (name) this.caption = selectionName(c, current, name, frame, unit, reserved, controls, active)
      if (this.caption) controls.push(this.caption)
    }
    localNames(c, frame, this.region, unit, reserved, controls, sim.climate.hour, active)

    for (const m of this.markers) {
      if (dist(m, m.point) < 0.01) continue
      c.beginPath()
      c.moveTo(m.point.x, m.point.z)
      c.lineTo(m.x, m.z)
      c.strokeStyle = cream
      c.lineWidth = unit * 0.17
      c.stroke()
      c.strokeStyle = ink
      c.lineWidth = unit * 0.08
      c.stroke()
      dot(c, m.point.x, m.point.z, unit * 0.129, ink)
    }
    for (const m of this.markers) {
      const i = m.index
      switch (m.kind) {
        case 'person':
          if (this.pin === m.point) selectedRing(c, m, unit * 1.14)
          person(c, m, unit * 1.14, sim.save.favors[i])
          break
        case 'photo':
          if (this.pin === m.point) selectedRing(c, m, unit * 1.14)
          camera(c, m, unit * 1.14)
          break
        case 'event':
          flag(c, m, i === index ? unit * 1.17 : unit, races[i].color, i === index, sim.save.medals[i] > 0)
          break
        case 'place': {
          const stop = this.stops ? waystops[i] : undefined
          const color = stop
            ? sim.save.stops.includes(stop.key)
              ? '#82f0c4'
              : '#ff996e'
            : this.challenges
              ? stunts[i].color
              : sim.save.visited[i]
                ? '#82f0c4'
                : '#ffdc57'
          if (this.pin === m.point) selectedRing(c, m, unit * 1.12)
          dot(c, m.x, m.z + unit * 0.112, unit * 1.041, ink)
          dot(c, m.x, m.z, unit, color, ink, unit * 0.137)
          c.fillStyle = ink
          c.font = '900 ' + unit * 1.056 + 'px Arial,sans-serif'
          c.fillText(String((stop?.variant ?? i) + 1), m.x, m.z + unit * 0.068)
          break
        }
        case 'trap':
          dot(c, m.x, m.z, m.radius, '#46aaf0', ink, unit * 0.107)
          c.fillStyle = cream
          c.fillRect(m.x - unit * 0.377, m.z - unit * 0.22, unit * 0.754, unit * 0.44)
          dot(c, m.x, m.z, unit * 0.17, ink)
          break
        case 'ramp':
          dot(c, m.x, m.z, m.radius, '#f47c47', ink, unit * 0.107)
          c.fillStyle = cream
          c.beginPath()
          c.moveTo(m.x - unit * 0.387, m.z + unit * 0.222)
          c.lineTo(m.x + unit * 0.313, m.z - unit * 0.289)
          c.lineTo(m.x + unit * 0.313, m.z + unit * 0.222)
          c.fill()
          break
        case 'board':
          dot(c, m.x, m.z, m.radius, '#ffeb5c', ink, unit * 0.102)
      }
    }
    if (this.pin && pinned) target(c, this.pin, unit)
    player(c, sim.car, sim.car.h, unit * 0.841)
  }
  radar(sim: Simulation, now: number) {
    if (now - this.last < 34) return
    this.last = now
    const d = sim.car,
      c = this.mini.getContext('2d')!,
      r = this.mini.width / 2
    const radius = sim.walker ? 95 : 202 + sim.speed * 0.31
    const heading = sim.walker ? sim.walkYaw : d.h
    const mapScale = r / radius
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
    c.rotate(-heading)
    c.translate(-d.x, -d.z)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    this.radarBase(c, d, radius)
    let exit: ReturnType<typeof radarRoute>
    let routeColor = cyan
    if (sim.journey) {
      const j = sim.journey,
        spec = adventures[j.id]
      if (j.id !== 2) {
        routeColor = REGIONS[j.id].color
        exit = radarRoute(c, spec.path, d, j.progress, radius, routeColor)
        flag(c, spec.end, 18, '#f9f394', false)
      }
      for (const [i, q] of spec.marks.entries()) {
        if (foundMark(j, i) || i < j.next || dist(q, d) > radius + 14) continue
        dot(
          c,
          q.x,
          q.z,
          j.id === 2 ? 9.6 : 7.89,
          j.id === 6 ? '#6cecfa' : j.id === 5 ? '#64ffcf' : '#ffda50',
          ink,
          2.8
        )
      }
      target(c, targetOf(j, d), 17)
    } else if (sim.race && sim.run) {
      const p = sim.race.path
      routeColor = '#ffbe2c'
      exit = radarRoute(c, p, d, sim.run.progress, radius, routeColor)
      for (const rival of sim.run.rivals) if (!rival.finish) dot(c, rival.x, rival.z, 8, '#ed6360', '#371f34', 3)
      const ghost = sim.referenceGhost
      if (ghost) {
        const reference = ghostAt(ghost, sim.run.time)
        if (reference) dot(c, reference.x, reference.z, 9, '#4bffef', ink, 3)
      }
      const q = p.at(sim.race.gates[sim.run.gate] ?? p.length)
      dot(c, q.x, q.z, 14, '#ebff5c', '#36273d', 4)
    } else if (sim.nav) {
      const { route, distance, point, plan } = sim.nav
      if (plan?.stunt.group === 'drifts') {
        const sector = zones[plan.stunt.i].path
        stroke(c, sector, '#704e92', 19)
        stroke(c, sector, '#e4a0ff', 10)
      }
      exit = radarRoute(c, route, d, route.length - distance, radius, routeColor)
      if (dist(d, point) < radius + 24) target(c, point, 24)
    } else {
      // Navigation and nearby traffic stay legible at crowded festival starts.
      const occupied: Disc[] = [
        { x: d.x, z: d.z, radius: radius * 0.15 },
        { x: d.x, z: d.z - radius * 0.834, radius: radius * 0.116 },
      ]
      const reserve = (p: Point, r: number) => {
        if (Math.abs(d.x - p.x) > radius + r || Math.abs(d.z - p.z) > radius + r || dist(p, d) > radius + r)
          return false
        if (occupied.some(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (q.radius + r) ** 2)) return false
        occupied.push({ x: p.x, z: p.z, radius: r })
        return true
      }
      for (const z of zones) {
        if (dist(d, z.path.points[0]) > radius + z.path.length + 11) continue
        stroke(c, z.path, '#704e92', 19)
        stroke(c, z.path, '#e4a0ff', 10)
      }
      for (const race of races) {
        const size = clamp((dist(race.spawn, d) - radius * 0.16) * 0.813, 10, radius * 0.115)
        if (!reserve(race.spawn, size * 1.142)) continue
        c.save()
        c.translate(race.spawn.x, race.spawn.z)
        c.rotate(heading)
        flag(c, { x: 0, z: 0 }, size, race.color, false)
        c.restore()
      }
      for (const friend of citizens)
        if (reserve(friend.stop, 15)) {
          c.save()
          c.translate(friend.stop.x, friend.stop.z)
          c.rotate(heading)
          person(c, { x: 0, z: 0 }, 13, sim.save.favors[friend.region])
          c.restore()
        }
      for (const p of this.photoSpots)
        if (reserve(p, 13)) {
          c.save()
          c.translate(p.x, p.z)
          c.rotate(heading)
          camera(c, { x: 0, z: 0 }, 11.5)
          c.restore()
        }
      for (const [i, p] of outposts.entries()) {
        if (!reserve(p, 15)) continue
        dot(c, p.x, p.z, 13.27, REGIONS[i].color, ink, 3)
        c.save()
        c.translate(p.x, p.z)
        c.rotate(heading)
        c.fillStyle = ink
        c.fillRect(-6, -7, 12, 14)
        c.fillStyle = cream
        c.fillRect(-4, -5, 8, 3)
        c.restore()
      }
      for (const trap of traps) if (reserve(trap.pose, 13)) dot(c, trap.pose.x, trap.pose.z, 11, '#58beff', ink, 3)
      for (const [p] of ramps) if (reserve(p, 13)) dot(c, p.x, p.z, 11, '#ff8456', ink, 3)
      boards.forEach((q, i) => {
        if (!sim.save.boards[i] && reserve(q, 7.5)) dot(c, q.x, q.z, 6, '#ffe860', ink, 2.51)
      })
      for (let i = 0; i < landmarks.length; i++)
        if (!sim.save.visited[i] && reserve(landmarks[i].pose, 9.5))
          dot(c, landmarks[i].pose.x, landmarks[i].pose.z, 8, cream, ink, 2.54)
      for (const stop of waystops) {
        const p = stop.pose
        if (
          Math.abs(p.x - d.x) > radius ||
          Math.abs(p.z - d.z) > radius ||
          sim.save.stops.includes(stop.key) ||
          !reserve(p, 11.5)
        )
          continue
        c.save()
        c.translate(p.x, p.z)
        c.rotate(heading + Math.PI * 0.25)
        c.fillStyle = ink
        c.fillRect(-9, -9, 18, 18)
        c.fillStyle = '#ff996e'
        c.fillRect(-6.7, -6.7, 13.4, 13.4)
        c.restore()
      }
    }
    if (!sim.inEvent && !sim.tour)
      for (const a of sim.locals) if (dist(a, d) < 195) dot(c, a.x, a.z, 4.45, '#fff', ink, 1.657)
    if (sim.parked) {
      const f = sim.parked,
        distance = dist(f, d)
      if (distance > 6) {
        const factor = Math.min(1, (radius * 0.824) / distance)
        c.save()
        c.translate(d.x + (f.x - d.x) * factor, d.z + (f.z - d.z) * factor)
        c.rotate(heading)
        dot(c, 0, 0, 9.8, '#ffdf71', ink, 1.8)
        c.font = 'bold 14px Arial'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = ink
        c.fillText('P', 0, 0.2)
        c.restore()
      }
    }
    if (exit) chevron(c, exit, radius * 0.109, routeColor)
    c.restore()
    player(c, { x: r, z: r }, d.h - heading, r * 0.153)
    const x = r - Math.sin(heading) * r * 0.834,
      y = r - Math.cos(heading) * r * 0.834
    dot(c, x, y, r * 0.114, ink)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = cream
    c.font = '900 ' + r * 0.155 + 'px Arial'
    c.fillText('N', x, y + 1)
  }
}
const cyan = '#73fff0'
