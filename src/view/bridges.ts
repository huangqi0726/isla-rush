import * as T from 'three/webgpu'
import { attribute, instanceColor, vec3 } from 'three/tsl'
import { bridges, type Road } from '../core/roads'
import { riverBridges } from '../core/outer-islands'
import { REGIONS, regionAt } from '../core/world'
import { pavementY, terrainY } from '../core/land'
import { type Point, type V3, mix } from '../core/math'
import { Kit, canvasMap, color, sign, solids, unlit, shade, type Paint } from './kit'

const ivory = '#f8ebcf',
  ink = '#35324b',
  gold = '#ffb53c'
const deckPaint = [
  '#d44738',
  '#d88338',
  '#4aaac3',
  '#3e917e',
  '#ff8657',
  '#c88ead',
  '#75b6af',
  '#96a2b4',
  '#558f96',
  '#5780b4',
  '#bd7858',
  '#40816b',
  '#e5653d',
  '#d99a33',
  '#dc725c',
  '#a692bc',
]
const crossingsOfDale = [
  { name: '岚川北桥', iron: '#157568', trim: '#dabb76', stone: '#b79874', rise: 18.6 },
  { name: '岚川中桥', iron: '#f2e8cc', trim: '#377467', stone: '#cfb6a2', rise: 23.7 },
  { name: '岚川南桥', iron: '#d5892f', trim: '#634756', stone: '#936450', rise: 14.8 },
]
type Position = (d: number, side: number, height: number) => V3

// All straight beams, reflectors, posts and handrails are transformed unit
// boxes. Share their indexed faces across the islands. Keep the original two
// draws per section, one for boxes and one for the remaining custom surfaces.
const boxGeometry = new T.BoxGeometry()
const layouts = new Map<string, T.BufferGeometry>()
function lampLayout(regular: number, total: number) {
  if (regular === total) return boxGeometry
  const key = regular + '/' + total
  let g = layouts.get(key)
  if (!g) {
    g = new T.BufferGeometry()
    g.setIndex(boxGeometry.index)
    g.setAttribute('position', boxGeometry.attributes.position)
    g.setAttribute('normal', boxGeometry.attributes.normal)
    g.setAttribute('lamp', new T.InstancedBufferAttribute(new Float32Array(total).fill(1, regular), 1))
    layouts.set(key, g)
  }
  return g
}

// Lamps keep their unlit colour in the emissive channel, bypass reflected
// light and never cast a shadow. Steel receives and casts shadows normally.
function steelAndLamps(instanced: boolean) {
  const material = new T.MeshLambertNodeMaterial({ side: T.DoubleSide })
  const lamp = attribute('lamp', 'float')
  const tint = instanced ? instanceColor : attribute('color', 'vec3')
  // Three multiplies the diffuse colour by instanceColor automatically.
  material.colorNode = (instanced ? vec3(1) : tint).mul(lamp.oneMinus())
  material.emissiveNode = tint.mul(lamp)
  material.maskShadowNode = lamp.lessThan(0.5)
  return material
}
const steel = steelAndLamps(true)
const masonry = steelAndLamps(false)
const transform = new T.Object3D()
class Section extends Kit {
  private transforms: number[] = []
  private colours: number[] = []
  constructor(private origin: Point) {
    super()
  }
  override geom(
    geometry: T.BufferGeometry,
    paint: Paint | undefined,
    pos: V3 = [0, 0, 0],
    size: V3 = [1, 1, 1],
    rotation: V3 | T.Quaternion = [0, 0, 0],
    fade = 0
  ) {
    // Curved shapes and the weathered towers still need their vertex colours.
    if (geometry.type !== 'BoxGeometry' || fade || paint === undefined)
      return super.geom(geometry, paint, pos, size, rotation, fade)
    transform.position.set(pos[0] - this.origin.x, pos[1], pos[2] - this.origin.z)
    transform.scale.set(...size)
    if (Array.isArray(rotation)) transform.rotation.set(...rotation, 'YXZ')
    else transform.quaternion.copy(rotation)
    transform.updateMatrix()
    transform.matrix.toArray(this.transforms, this.transforms.length)
    color(paint).toArray(this.colours, this.colours.length)
    return this
  }
  group(lights: Section) {
    const group = new T.Group()
    group.position.set(this.origin.x, 0, this.origin.z)
    if (this.p.length || lights.p.length) {
      const start = this.p.length / 3
      this.p.push(...lights.p)
      this.n.push(...lights.n)
      this.c.push(...lights.c)
      const mixed = start > 0 && lights.p.length > 0
      const fixed = this.mesh(mixed ? masonry : start ? solids : unlit, start > 0)
      if (mixed) {
        const flags = new Float32Array(this.p.length / 3).fill(1, start)
        fixed.geometry.setAttribute('lamp', new T.BufferAttribute(flags, 1))
      }
      fixed.geometry.translate(-this.origin.x, 0, -this.origin.z)
      group.add(fixed)
    }
    if (this.transforms.length) {
      const start = this.transforms.length / 16
      const count = start + lights.transforms.length / 16
      const mesh = new T.InstancedMesh(lampLayout(start, count), count === start ? solids : steel, count)
      mesh.instanceMatrix.array.set(this.transforms)
      mesh.instanceMatrix.array.set(lights.transforms, start * 16)
      const colours = new Float32Array(count * 3)
      colours.set(this.colours)
      colours.set(lights.colours, start * 3)
      mesh.instanceColor = new T.InstancedBufferAttribute(colours, 3)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      group.add(mesh)
    }
    return group
  }
}

const banners = new Map<string, T.CanvasTexture>()
function destination(road: Road, forward: boolean) {
  const target = road.at(forward ? road.length : 0)
  const district = REGIONS[regionAt(target.x, target.z)]
  const name = crossingsOfDale[riverBridges.indexOf(road.id)]?.name ?? district.name
  if (!banners.has(name))
    banners.set(
      name,
      canvasMap(1024, 208, ctx => {
        ctx.fillStyle = '#203551'
        ctx.fillRect(0, 0, 1024, 208)
        ctx.strokeStyle = '#fef9d9'
        ctx.lineWidth = 7
        ctx.beginPath()
        ctx.roundRect(9, 9, 1006, 190, 22)
        ctx.stroke()
        ctx.fillStyle = district.color
        ctx.beginPath()
        ctx.roundRect(33, 33, 145, 143, 17)
        ctx.fill()
        ctx.fillStyle = '#243049'
        ctx.font = '900 82px Arial'
        ctx.textAlign = 'center'
        ctx.fillText('0' + (regionAt(target.x, target.z) + 1), 106, 137)
        ctx.fillStyle = ivory
        ctx.font = '900 124px "Microsoft YaHei", "Noto SC",sans-serif'
        ctx.fillText(name, 504, 149)
        ctx.strokeStyle = district.color
        ctx.lineWidth = 23
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(875, 160)
        ctx.lineTo(875, 56)
        ctx.moveTo(821, 106)
        ctx.lineTo(875, 52)
        ctx.lineTo(929, 106)
        ctx.stroke()
      })
    )
  return banners.get(name)!
}

// Find the actual break in the terrain instead of assuming that the river
// crosses the centre of each road. One stone vault bears on the banks. The
// entire arch stays underneath the guarded deck and needs no valley piers.
function valleyVault(road: Road, pos: Position, stone: string) {
  const width = road.width * 0.5 - 0.61
  let start = 0,
    end = 0,
    run = 0,
    depth = 0
  for (let s = 18; s < road.length - 16; s += 2) {
    const p = road.at(s)
    const gap = pavementY(p.x, p.z) - terrainY(p.x, p.z)
    if (gap < 3) {
      run = 0
      continue
    }
    if (!run) run = s
    if (s - run > end - start) {
      start = run
      end = s
    }
    depth = Math.max(depth, gap)
  }
  if (end - start < 32) return
  // Along a diagonal crossing the far shoulder can reach the bank several
  // metres after the centreline. Bury the full width of both abutments.
  const onBank = (s: number) => {
    for (let i = -4; i <= 4; i++) {
      const p = road.at(s, (road.width * i) / 8)
      if (pavementY(p.x, p.z) - terrainY(p.x, p.z) > 1.15) return false
    }
    return true
  }
  while (start > 17 && !onBank(start)) start -= 2
  while (end < road.length - 17 && !onBank(end)) end += 2
  start = Math.max(16, start - 4)
  end = Math.min(road.length - 16, end + 4)
  const k = new Kit(),
    n = 46
  const rise = Math.min((end - start) * 0.303, depth * 0.61)
  const intrados = (f: number) => -5.64 - rise * (2 * f - 1) ** 2
  for (const d of [start, end]) {
    k.quad(
      pos(d, -width, -1.83),
      pos(d, width, -1.83),
      pos(d, width, intrados(0)),
      pos(d, -width, intrados(0)),
      stone
    )
  }
  for (let i = 0; i < n; i++) {
    const s = mix(start, end, i / n),
      t = mix(start, end, (i + 1) / n)
    const a = intrados(i / n),
      b = intrados((i + 1) / n)
    const brick = shade(stone, i % 2 ? 0.98 : 1.25)
    k.quad(pos(s, -width, a), pos(s, width, a), pos(t, width, b), pos(t, -width, b), shade(stone, 0.52))
    for (const side of [-1, 1]) {
      const x = side * width,
        lip = x + 0.34 * side
      const face = shade(stone, 0.74 + 0.04 * (i % 4))
      k.quad(pos(s, x, a), pos(s, x, -1.83), pos(t, x, -1.83), pos(t, x, b), face)
      k.quad(pos(s, lip, a), pos(s, lip, a + 2.91), pos(t, lip, b + 2.91), pos(t, lip, b), brick)
      for (const h of [0, 2.91]) {
        k.quad(pos(s, x, a + h), pos(s, lip, a + h), pos(t, lip, b + h), pos(t, x, b + h), shade(brick, 0.71))
      }
      if (i % 4 === 1 && a < -9) {
        k.beam(stone, pos(s, x, a + 2.7), pos(s, x, -1.84), 0.764)
      }
    }
  }
  const middle = road.at((start + end) / 2),
    mesh = k.mesh()
  mesh.geometry.translate(-middle.x, 0, -middle.z)
  mesh.position.set(middle.x, 0, middle.z)
  return mesh
}

// Each end portal fits the bridge-pier and overhead footprints in core/objects.
function valleyPortal(k: Kit, lit: Kit, pos: Position, s: number, w: number, yaw: number, style: number) {
  const { iron, trim, stone } = crossingsOfDale[style]
  const reach = w + 1.46
  const box = (colour: string, x: number, y: number, dx: number, h: number, dz: number) =>
    k.box(colour, pos(s, x, y), [dx, h, dz], [0, yaw, 0])
  box(ink, 0, -1.66, 2 * reach + 2.52, 1.62, 3.28)
  for (const side of [-1, 1]) {
    const x = side * reach
    box(stone, x, 4.58, 2.54, 11.84, 3.34)
    box(iron, x, 21.33, 2.11, 22.65, 2.66)
    box(trim, side * (w + 0.46), 12.88, 1.596, 1.648, 2.412)
    for (const y of [1.16, 4.71, 8.04, 10.43, 19.62, 26.45, 31.67]) box(trim, x, y, 2.544, 0.395, 3.343)
    for (const face of [-1, 1]) {
      const u = s + face * 1.381
      k.box(ink, pos(u, x, 15.277), [0.99, 7.7, 0.11], [0, yaw, 0])
      lit.box('#ffdf8d', pos(u + face * 0.069, x, 15.277), [0.42, 6.98, 0.06], [0, yaw, 0])
      k.box(trim, pos(u, x, 23.108), [0.681, 5.722, 0.123], [0, yaw, 0])
    }
    box(ivory, x, 32.679, 2.414, 0.594, 3.09)
    k.tube(iron, pos(s, x, 33.635), 0.25, 1.258, 1.501, 8, [0, yaw, 0])
    lit.ball('#ff9c45', pos(s, x, 34.546), [0.282, 0.281, 0.282])
  }
  // The lower edge tracks the road grade, even on the steeper southern crossing.
  const edge = (u: number) => 12.14 + (1 - u * u) * 6.07
  for (let i = 0; i < 18; i++) {
    const a = i / 9 - 1,
      b = (i + 1) / 9 - 1
    const arc = (dir: number, u: number, h = 0) => pos(s + dir * 1.122, u * w, edge(u) + h)
    k.quad(arc(-1, a), arc(-1, b), arc(1, b), arc(1, a), trim)
    k.quad(arc(1, a, 1.37), arc(1, b, 1.37), arc(-1, b, 1.37), arc(-1, a, 1.37), iron)
    for (const dir of [-1, 1]) {
      k.quad(arc(dir, a), arc(dir, b), arc(dir, b, 1.37), arc(dir, a, 1.37), i % 2 ? stone : ivory)
      lit.beam('#ffe5a3', arc(dir * 1.045, a, 0.23), arc(dir * 1.045, b, 0.23), 0.089)
    }
    if (i % 3 === 0) k.beam(iron, pos(s, a * w, edge(a) + 1.18), pos(s, a * w, 26.4), 0.347)
  }
  box(iron, 0, 26.51, 2 * reach, 1.41, 2.36)
  box(trim, 0, 27.192, 2 * reach, 0.291, 2.421)
  for (const side of [-1, 1]) {
    k.beam(trim, pos(s, side * reach, 31.668), pos(s, 0, 26.73), 0.515)
    k.beam(iron, pos(s, side * reach, 19.64), pos(s, 0, 26.02), 0.673)
  }
  for (const dir of [-1, 1]) {
    const axis: V3 = [Math.PI / 2, yaw, 0]
    k.tube(trim, pos(s + dir * 1.19, 0, 26.47), 1.25, 1.25, 0.126, 12, axis)
    lit.tube('#ffd169', pos(s + dir * 1.258, 0, 26.47), 0.752, 0.752, 0.022, 12, axis)
  }
}

function valleySpan(k: Kit, lit: Kit, pos: Position, from: number, length: number, w: number, style: number) {
  const { iron, trim, rise } = crossingsOfDale[style]
  const n = 30
  const height = (f: number) => {
    const arc = 4 * f * (1 - f)
    return rise * (style === 1 ? Math.sqrt(arc) : style === 2 ? Math.min(1, arc * 1.372) : arc)
  }
  for (const side of [-1, 1]) {
    const u = side * (w + 0.82)
    const point = (i: number, scale: number) => pos(from + (length * i) / n, u, 1.27 + height(i / n) * scale)
    const seat = (i: number) => pos(from + (length * i) / n, u, -0.105)
    for (let i = 0; i < n; i++) {
      const a = point(i, 1),
        b = point(i + 1, 1)
      k.beam(iron, a, b, 0.576)
      k.beam(trim, point(i, 0.884), point(i + 1, 0.884), 0.248)
      k.beam(iron, seat(i), a, style === 2 ? 0.247 : 0.154)
      if (style === 2) k.beam(iron, point(i, i % 2 ? 0 : 1), point(i + 1, i % 2 ? 1 : 0), 0.161)
      else if (i !== 0 && i !== n - 1) k.beam(iron, point(i, 0.884), b, 0.108)
      if (i % 3 === 0) lit.ball('#ffdf82', a, [0.378, 0.381, 0.377])
    }
    k.beam(iron, seat(n), point(n, 0), 0.247)
  }
}

// Each suspended deck, curb and rail uses the road's longitudinal height profile.
export function crossings() {
  const objects: T.Object3D[] = []
  bridges.forEach((road, id) => {
    const style = riverBridges.indexOf(road.id),
      valley = crossingsOfDale[style],
      c = valley?.iron ?? deckPaint[id % deckPaint.length],
      len = road.length,
      w = road.width / 2
    const pos = (d: number, u: number, h: number): V3 => {
      const q = road.at(d, u)
      return [q.x, pavementY(q.x, q.z) + h, q.z]
    }
    const yaw = -road.at(0).h
    const spans = len > 800 ? 5 : 3
    const length = (len - 64) / spans
    if (valley) {
      const vault = valleyVault(road, pos, valley.stone)
      if (vault) objects.push(vault)
    }
    const cable = (side: number, f: number, span: number): V3 => {
      const sag = 1 - 4 * f * (1 - f)
      const start = span === 0,
        end = span === spans - 1
      const height = (start ? f * f : end ? (1 - f) ** 2 : sag) * 28 + 4.51
      return pos(32 + (span + f) * length, side * (w + 0.813), height)
    }
    for (let j = 0; j < spans; j++) {
      const from = 32 + j * length
      const base = road.at(from + length / 2)
      const k = new Section(base),
        lit = new Section(base)
      const total = 30
      if (valley) {
        valleySpan(k, lit, pos, from, length, w, style)
        if (j > 0) valleyPortal(k, lit, pos, from, w, yaw, style)
      } else
        for (let i = 0; i < total; i++) {
          const s = from + (length * i) / total,
            t = from + (length * (i + 1)) / total
          for (const v of [-1, 1]) {
            const x = (w + 0.38) * v
            const a = cable(v, i / total, j),
              b = cable(v, (i + 1) / total, j)
            k.beam(c, a, b, 0.311)
            k.beam(ivory, a, pos(s, x, 1.23), 0.069)
            if (i % 3 === 0) lit.ball('#ffe98c', a, [0.235, 0.24, 0.24])
          }
          if (j > 0 && i === 0) {
            for (const v of [-1, 1]) {
              const x = (w + 1.46) * v
              const y = pavementY(road.at(s, x).x, road.at(s, x).z)
              const p = pos(s, x, 0)
              k.box(ink, [p[0], y / 2 - 1, p[2]], [3.27, y + 5, 5.046], [0, yaw, 0])
              k.box(c, pos(s, x, 16.41), [2.516, 35.44, 3.112], [0, yaw, 0], 0.18)
              k.box(shade(c, 1.314), pos(s, x, 34.259), [2.92, 0.715, 3.67], [0, yaw, 0])
              lit.box('#ff5842', pos(s, x, 34.844), [0.515, 0.67, 0.516])
              for (const dir of [-1, 1]) {
                lit.box(ivory, pos(s + 1.59 * dir, x, 18.78), [0.106, 28.841, 0.11], [0, yaw, 0])
                k.box(
                  shade(c, 0.58),
                  pos(s + 1.574 * dir, x + 0.541 * v, 18.78),
                  [0.293, 28.841, 0.057],
                  [0, yaw, 0]
                )
              }
              for (const h of [2.21, 12.845, 25.519]) k.box(ink, pos(s, x, h), [2.686, 0.341, 3.361], [0, yaw, 0])
              k.beam(c, pos(s, x, 6.51), pos(s, x * 0.526, 12.412), 0.853, 1.439)
              k.beam(c, pos(s, x, 17.211), pos(s, -x, 24.851), 0.637, 1.18)
            }
            for (const h of [12.561, 25.741, 31.851]) {
              k.box(c, pos(s, 0, h), [2 * w + 2, 1.387, 2.535], [0, yaw, 0])
              k.box(ink, pos(s, 0, h - 0.744), [2 * w + 2, 0.18, 2.54], [0, yaw, 0])
            }
          }
          if (i % 10 === 3)
            for (const v of [-1, 1]) {
              const x = (w + 1) * v
              const p = pos((s + t) / 2, x, 0)
              k.box(ink, [p[0], p[1] * 0.5 - 1, p[2]], [1.381, p[1] + 3, 2.047], [0, yaw, 0])
              k.beam(shade(c, 0.72), pos(s, x, -2), pos(t, x, -5), 0.389)
            }
        }
      objects.push(k.group(lit))
    }
    const parts = Math.ceil((len - 32) / 96)
    for (let j = 0; j < parts; j++) {
      const a = mix(16, len - 16, j / parts),
        b = mix(16, len - 16, (j + 1) / parts)
      const p = road.at((a + b) / 2)
      const k = new Section(p),
        lit = new Section(p)
      for (let i = 0; i < 24; i++) {
        const s = mix(a, b, i / 24),
          t = mix(a, b, (i + 1) / 24)
        k.quad(pos(s, -w - 1, -0.084), pos(s, w + 1, -0.084), pos(t, w + 1, -0.084), pos(t, -w - 1, -0.084), ink)
        k.quad(pos(s, -w - 1, -1.954), pos(s, w + 1, -1.954), pos(t, w + 1, -1.954), pos(t, -w - 1, -1.954), ink)
        if ((i === 0 && j === 0) || (i === 23 && j === parts - 1)) {
          const end = i === 0 ? s : t
          k.quad(
            pos(end, -w - 1, -0.084),
            pos(end, w + 1, -0.084),
            pos(end, w + 1, -1.954),
            pos(end, -w - 1, -1.954),
            ink
          )
        }
        for (const side of [-1, 1]) {
          const x = side * (w + 0.376)
          k.quad(pos(s, x, -0.136), pos(t, x, -0.136), pos(t, x, 0.588), pos(s, x, 0.588), i % 4 ? ivory : c)
          k.beam(c, pos(s, x, 0.621), pos(t, x, 0.621), 0.483, 0.129)
          k.beam(c, pos(s, x, 1.29), pos(t, x, 1.29), 0.17, 0.132)
          k.beam(ink, pos(s, x, 0.905), pos(t, x, 0.905), 0.074)
          k.box(ink, pos(s, x, 0.775), [0.218, 1.329, 0.238], [0, yaw, 0])
          const outer = side * (w + 1)
          k.quad(pos(s, outer, -0.084), pos(t, outer, -0.084), pos(t, outer, -1.954), pos(s, outer, -1.954), ink)
          k.beam(c, pos(s, outer, -1.582), pos(t, outer, -1.582), 0.227, 0.52)
          lit.box(gold, pos(s, x - 0.138 * side, 0.94), [0.052, 0.232, 0.093], [0, yaw, 0])
          if (i % 8 === 4) {
            if (valley) {
              lit.box('#ffe9a2', pos(s, x, 1.397), [0.273, 0.222, 0.461], [0, yaw, 0])
              continue
            }
            const top = pos(s, x, 6.149)
            k.beam(ink, pos(s, x, 0.193), top, 0.133)
            k.beam(ink, top, pos(s, x * 0.768, 6.67), 0.137)
            k.box(ink, pos(s, x * 0.72, 6.68), [1.029, 0.19, 0.444], [0, yaw, 0])
            lit.box('#fff2bf', pos(s, x * 0.72, 6.546), [0.89, 0.089, 0.41], [0, yaw, 0])
          }
        }
      }
      objects.push(k.group(lit))
    }
    for (const dir of [-1, 1]) {
      const s = dir > 0 ? 42 : len - 42
      const k = new Kit()
      // Set the lintel and panel from the same road-centre datum as their
      // collision box. Only the post lengths vary with the approach camber.
      const centre = pos(s, 0, 0)
      const portal = (x: number, h: number, d = s): V3 => {
        const q = road.at(d, x)
        return [q.x, centre[1] + h, q.z]
      }
      for (const side of [-1, 1])
        k.beam(ink, pos(s, side * (w + 0.366), 0), portal(side * (w + 0.366), 8.034), 0.24)
      k.beam(ink, portal(-w - 0.388, 7.451), portal(w + 0.388, 7.451), 0.463, 0.61)
      k.box('#292b40', portal(0, 7.433), [10.16, 2.244, 0.676], [0, yaw, 0])
      const mesh = k.mesh(),
        origin = road.at(s)
      mesh.geometry.translate(-origin.x, 0, -origin.z)
      mesh.position.set(origin.x, 0, origin.z)
      objects.push(mesh)
      const label = sign(
        destination(road, dir > 0),
        portal(0, 7.433, s - dir * 0.355),
        9.995,
        2.104,
        yaw + (dir < 0 ? Math.PI : 0)
      )
      objects.push(label)
    }
  })
  return objects
}
