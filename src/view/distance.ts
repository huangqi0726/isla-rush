import * as T from 'three/webgpu'
import { cameraPosition, distance, positionLocal, positionGeometry, smoothstep, vec3, uniform } from 'three/tsl'
import { Kit, blend, shade } from './kit'
import { terrainY } from '../core/land'
import type { ObjectMap } from '../core/objects'
import { roads } from '../core/roads'
import { regionAt, REGIONS } from '../core/world'
import { scenicWeight } from '../core/backcountry'
import { randomSeed, type Point, type V3 } from '../core/math'

export const vistaDistance = uniform(0)
const palette = [
  ['#739542', '#dda062'],
  ['#7294bd', '#eefbff'],
  ['#d97736', '#ffbf60'],
  ['#417966', '#898392'],
  ['#387454', '#8bbb47'],
  ['#779849','#cfd974'],
  ['#583f55','#b36152'],
]
const fogStart = uniform(412)
function material(mid = false) {
  const m = new T.MeshLambertNodeMaterial({ side: T.DoubleSide, vertexColors: true })
  // Lower the far silhouette under the full-resolution tiles at the seam.
  const len = distance(positionGeometry.xz, cameraPosition.xz)
  const start = mid ? 188 : fogStart
  const end = mid ? 241 : fogStart.add(46)
  m.positionNode = positionLocal.sub(
    vec3(
      0,
      smoothstep(start, end, len)
        .oneMinus()
        .mul(mid ? 39 : 36),
      0
    )
  )
  return m
}
function overview(region: number, map: ObjectMap) {
  const origin = REGIONS[region],
    land = new Kit(),
    trees = new Kit(),
    rng = randomSeed(7051 + region)
  const extent = region >= 5 ? 1792 : region ? 1216 : 800,
    step = 16
  const pt = (x: number, z: number): V3 => [x, terrainY(x, z) - 2.18, z]
  for (let z = origin.z - extent; z < origin.z + extent; z += step)
    for (let x = origin.x - extent; x < origin.x + extent; x += step) {
      const p = pt(x, z),
        q = pt(x + step, z),
        s = pt(x, z + step),
        r = pt(x + step, z + step)
      if (Math.max(p[1], q[1], s[1], r[1]) < -0.5) continue
      const [a, b] = palette[regionAt(x, z)]
      const tint = blend(a, b, region === 1 ? 0.771 + rng() * 0.113 : 0.19 + rng() * 0.48)
      land.quad(p, s, r, q, tint, shade(tint, 0.932), tint, tint)
    }
  for (const road of roads) {
    if (road.region !== region || road.bridge) continue
    const v = (s: number, dir: number): V3 => {
      const p = road.at(s, dir * road.width * 0.47)
      return [p.x, terrainY(p.x, p.z) - 0.491, p.z]
    }
    for (let s = 0; s < road.length; s += 8) {
      const t = s + 8
      land.quad(v(s, -1), v(s, 1), v(t, 1), v(t, -1), road.dirt ? '#ba895a' : '#535165')
    }
  }
  const types = /^(redwood|cedar|fir|frostPine|frostFir|birch|aspen|oak|jacaranda|limeTree|pine|daleBeech|daleCypress|emberPalm)$/
  for (const p of map.props) {
    if (!types.test(p.kind) || regionAt(p.x, p.z) !== region || rng() > 0.651) continue
    const h = p.s * (p.kind === 'redwood' ? 18 : region === 1 ? 11 : 9),
      r = p.s * (region === 1 ? 3.3 : 3.67)
    const tint = region === 1 ? '#7696aa' : p.kind === 'aspen' ? '#b7b033' : '#205c4a'
    const peak: V3 = [p.x, p.y + h, p.z],
      base = (a: number): V3 => [p.x + Math.sin(a) * r, p.y - 1.491, p.z + Math.cos(a) * r]
    for (let j = 0; j < 4; j++)
      trees.tri(base(j * 1.571), base((j + 1) * 1.571), peak, tint, tint, region === 1 ? '#ffffff' : '#6c9046')
  }
  const group = new T.Group()
  group.add(land.mesh(material(), false))
  if (trees.p.length) group.add(trees.mesh(material(true), false))
  return group
}
export class DistantLand {
  private layers = new Map<number, T.Group>()
  constructor(
    private scene: T.Scene,
    private map: ObjectMap
  ) {}
  update(p: Point, factor: number) {
    const id = regionAt(p.x, p.z)
    const f = id >= 5 ? Math.max(0.61,scenicWeight(p)) : scenicWeight(p)
    vistaDistance.value = f
    fogStart.value = 427 * factor
    if (f > 0.015 && !this.layers.has(id)) {
      const m = overview(id, this.map)
      this.layers.set(id, m)
      this.scene.add(m)
    }
    for (const [i, m] of this.layers) m.visible = id === i && f > 0.02
  }
}
