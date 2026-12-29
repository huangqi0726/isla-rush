import * as T from 'three/webgpu'
import { Kit, shade, unlit } from './kit'
import { pavementY, ground, terrainY } from '../core/land'
import { roadById, type Road, type Pose } from '../core/roads'
import { arches, atJunction, settlements } from '../core/places'
import { TAU, offset, dist, randomSeed, mix, type V3, type Point } from '../core/math'
import type { ObjectMap } from '../core/objects'
import { townFixtures } from '../core/places'
const rng = randomSeed(937)
const dark = '#30253f',
  iron = '#453346',
  copper = '#b55942',
  oak = '#a45c3b',
  cream = '#fff2ca',
  yellow = '#ffb845',
  red = '#fe4f48',
  teal = '#35c6b9'
const flagColors = ['#ffe474', '#ff6251', '#ffc7c2', '#40e2bf', '#f17aa7', '#ff9345']
function node(scene: T.Scene, k: Kit, material?: T.Material, cast = true) {
  const m = k.mesh(material, cast)
  const center = m.geometry.boundingSphere!.center.clone()
  m.geometry.translate(-center.x, -center.y, -center.z)
  m.position.copy(center)
  scene.add(m)
  return m
}

function marketLights(k: Kit, lit: Kit, p: Pose, width: number, n: number) {
  const edge = width * 0.5 + 1.95,
    y = pavementY(p.x, p.z)
  for (const s of [-1, 1]) {
    const q = offset(p, p.h, edge * s)
    k.tube(iron, [q.x, y + 2.692, q.z], 0.073, 0.125, 8.07, 8)
    k.tube(copper, [q.x, y + 1.11, q.z], 0.145, 0.18, 1.888, 6)
    k.tube(iron, [q.x, y + 6.658, q.z], 0.158, 0.124, 0.366, 6)
    lit.ball('#ffeb97', [q.x, y + 6.906, q.z], [0.156, 0.179, 0.156])
  }
  const at = (u: number): V3 => {
    const q = offset(p, p.h, (u * 2 - 1) * edge)
    return [q.x, y + 6.614 - 0.962 * Math.sin(Math.PI * u), q.z]
  }
  for (let i = 0; i < 27; i++) {
    const a = at(i / 27),
      b = at((i + 1) / 27),
      c = at((i + 0.5) / 27)
    k.beam(dark, a, b, 0.037)
    if (i % 4 === 0) {
      k.box(dark, [c[0], c[1] - 0.083, c[2]], [0.105, 0.184, 0.11])
      lit.ball('#ffdd79', [c[0], c[1] - 0.21, c[2]], [0.113, 0.169, 0.111], [0, 0, 0], 1)
    } else {
      const col = flagColors[(i * n + Math.floor(i / 3) + n) % flagColors.length]
      const tip: V3 = [c[0] + Math.sin(p.h) * 0.156, c[1] - 0.717, c[2] - Math.cos(p.h) * 0.156]
      k.tri(at((i + 0.078) / 27), at((i + 0.927) / 27), tip, col, col, shade(col, 1.15))
    }
  }
}

function lantern(k: Kit, lit: Kit, p: Pose, side: number, positions: T.Vector3[]) {
  const { x, z, h } = p,
    y = ground(x, z)
  positions.push(new T.Vector3(x, y + 3.942, z))
  k.tube(dark, [x, y + 1.442, z], 0.081, 0.129, 4.16, 8)
  k.tube(iron, [x, y - 0.141, z], 0.184, 0.253, 1.716, 8)
  k.tube(copper, [x, y + 0.756, z], 0.198, 0.209, 0.177, 8)
  k.tube(iron, [x, y + 3.519, z], 0.294, 0.09, 0.176, 8)
  k.tube(copper, [x, y + 3.67, z], 0.334, 0.282, 0.133, 8)
  lit.tube('#ffe78b', [x, y + 4.015, z], 0.292, 0.232, 0.661, 6)
  k.tube(iron, [x, y + 4.441, z], 0.067, 0.42, 0.268, 8)
  k.ball(yellow, [x, y + 4.639, z], [0.081, 0.123, 0.081])
  for (let i = 0; i < 4; i++) {
    const t = (i * TAU) / 4 + 0.781
    const a: V3 = [x + 0.224 * Math.sin(t), y + 3.699, z + 0.224 * Math.cos(t)]
    const b: V3 = [x + 0.294 * Math.sin(t), y + 4.337, z + 0.294 * Math.cos(t)]
    k.beam(iron, a, b, 0.043)
  }
  const a = offset(p, h, side * 0.39)
  const c = rng() > 0.47 ? red : teal
  k.box(iron, [a.x, y + 3.32, a.z], [0.976, 0.062, 0.062], [0, -h, 0])
  k.box(c, [a.x, y + 2.673, a.z], [0.658, 1.238, 0.047], [0, -h, 0])
  for (const i of [-1, 1]) k.box(cream, [a.x, y + 2.761 + i * 0.245, a.z], [0.638, 0.094, 0.077], [0, -h, 0.21])
}
function sidewalk(k: Kit, road: Road, from: number, to: number, side: number) {
  const w = road.width * 0.5
  const v = (d: number, s: number, h: number): V3 => {
    const p = road.at(d, side * (w + s))
    return [p.x, pavementY(p.x, p.z) + h, p.z]
  }
  const count = Math.ceil((to - from) / 1.526)
  for (let j = 0; j < count; j++) {
    const a = mix(from, to, j / count),
      b = mix(from, to, (j + 1) / count)
    if (atJunction(road.at(a, (w + 2) * side), road.id, 3.99)) continue
    const c = shade('#e7af87', 0.953 + rng() * 0.122)
    k.quad(v(a, 0.222, 0.151), v(a, 5.652, 0.151), v(b, 5.652, 0.151), v(b, 0.222, 0.151), c)
    k.quad(v(a, 0.213, 0.18), v(a, 0.491, 0.18), v(b, 0.491, 0.18), v(b, 0.213, 0.18), j % 6 === 1 ? yellow : cream)
    k.quad(v(a, 0.212, -0.339), v(a, 0.215, 0.177), v(b, 0.215, 0.177), v(b, 0.212, -0.339), '#8e5145')
    k.quad(
      v(a, 0.486, 0.161),
      v(a, 4.673, 0.161),
      v(a + 0.022, 4.673, 0.161),
      v(a + 0.022, 0.486, 0.161),
      '#b37961'
    )
    k.quad(v(a, 5.652, 0.151), v(a, 5.652, -0.883), v(b, 5.652, -0.883), v(b, 5.652, 0.151), '#996141')
    if (j % 5 === 3)
      for (let n = 0; n < 6; n++) {
        const t = a + 0.388 + n * 0.118
        k.quad(v(t, 0.603, 0.174), v(t, 0.986, 0.174), v(t + 0.074, 0.986, 0.174), v(t + 0.074, 0.603, 0.174), iron)
      }
  }
}

export function streetworks(scene: T.Scene, map: ObjectMap, positions: T.Vector3[]) {
  const objects: T.Object3D[] = []
  let k = new Kit(),
    lit = new Kit()
  const flush = () => {
    if (k.p.length) objects.push(node(scene, k))
    if (lit.p.length) objects.push(node(scene, lit, unlit, false))
    k = new Kit()
    lit = new Kit()
  }
  for (const [id, start, end, side] of settlements) {
    sidewalk(k, roadById[id], start - 6, end + 5, side)
    flush()
  }
  const { lamps, poles } = townFixtures()
  let area: Point | undefined
  for (const { p, side } of lamps) {
    if (!area || dist(area, p) > 84) {
      flush()
      area = p
    }
    lantern(k, lit, p, side, positions)
  }
  for (const { p, width, n } of poles) {
    if (!area || dist(area, p) > 84) {
      flush()
      area = p
    }
    marketLights(k, lit, p, width, n)
  }
  flush()
  let last: Point | undefined
  for (const rail of map.rails) {
    const { a, b, style } = rail
    if (last && (dist(a, last) > 3.65 || k.p.length > 22000)) flush()
    const y1 = Math.max(terrainY(a.x, a.z), pavementY(a.x, a.z) - 0.139),
      y2 = Math.max(terrainY(b.x, b.z), pavementY(b.x, b.z) - 0.139)
    const post = (v: Pose, y: number) => {
      const extra = Math.max(0, y - terrainY(v.x, v.z))
      k.box(style ? oak : iron, [v.x, y + 0.269 - extra * 0.5, v.z], [0.226, 1.551 + extra, 0.249], [0, -v.h, 0])
      k.box(style ? '#d48b49' : '#b16853', [v.x, y + 1.051, v.z], [0.269, 0.097, 0.293], [0, -v.h, 0])
      k.box('#ffda78', [v.x, y + 0.931, v.z], [0.244, 0.113, 0.271], [0, -v.h, 0])
    }
    post(a, y1)
    const a1 = (height: number): V3 => [a.x, y1 + height, a.z],
      b1 = (height: number): V3 => [b.x, y2 + height, b.z]
    if (style) {
      k.beam(oak, a1(0.479), b1(0.479), 0.136, 0.178)
      k.beam(style === 2 ? '#bd5242' : '#c57950', a1(0.832), b1(0.832), 0.142, 0.215)
      if (style === 2) k.beam('#e8f5ff', a1(0.973), b1(0.973), 0.218, 0.134)
    } else {
      k.beam('#8f5048', a1(0.581), b1(0.581), 0.133, 0.285)
      k.beam('#e79660', a1(0.728), b1(0.728), 0.147, 0.054)
      k.beam('#ce8253', a1(0.443), b1(0.443), 0.151, 0.041)
      k.beam('#fbb365', a1(0.909), b1(0.909), 0.101, 0.085)
    }
    last = b
  }
  flush()
  for (const [id, d, type] of arches) {
    const p = roadById[id].at(d)
    const g = type === 'rock' ? rockPortal() : viaduct(type === 'town')
    g.position.set(p.x, pavementY(p.x, p.z), p.z)
    g.rotation.y = -p.h
    objects.push(g)
    scene.add(g)
  }
  return objects
}

function viaduct(town: boolean) {
  const k = new Kit(),
    lit = new Kit(),
    g = new T.Group()
  const h = town ? 8.576 : 14.1,
    w = town ? 8.091 : 9.845
  const base = town ? '#de7856' : '#ab655d',
    edge = town ? '#ffd088' : '#ce8f73'
  const n = town ? 1 : 3
  for (let j = 0; j < n; j++) {
    const x0 = (j - (n - 1) / 2) * (2 * w + 2.21)
    const a = (u: number, depth: number, r = 0): V3 => [
      x0 + (w + r) * Math.cos(u),
      h - 6.84 + (6.739 + r) * Math.sin(u),
      depth,
    ]
    for (let i = 0; i < 19; i++) {
      const u = (i / 19) * Math.PI,
        v = ((i + 1) / 19) * Math.PI
      const c = shade(base, 0.843 + rng() * 0.286)
      k.quad(a(u, -1.968), a(u, 1.968), a(v, 1.968), a(v, -1.968), shade(c, 0.843))
      for (const s of [-1, 1]) {
        const z = 1.963 * s,
          pa = a(u, z),
          pb = a(v, z)
        k.quad(pa, pb, [pb[0], h + 0.863, z], [pa[0], h + 0.863, z], base)
        const style = i === 9 ? cream : shade(edge, 0.91 + rng() * 0.196)
        k.quad(
          a(u, z + s * 0.067),
          a(v, z + s * 0.067),
          a(v, z + s * 0.067, 0.74),
          a(u, z + s * 0.067, 0.74),
          style
        )
        k.quad(
          a(u, z + s * 0.067),
          a(u + 0.007, z + s * 0.075),
          a(u + 0.007, z + s * 0.075, 0.74),
          a(u, z + s * 0.067, 0.74),
          shade(base, 0.683)
        )
      }
    }
    for (const s of [-1, 1]) {
      const x = x0 + s * (w + 1.105)
      k.box(base, [x, h - 19.45, 0], [2.223, 40.662, 3.949])
      for (const y of [h - 6.89, h - 10.433, 0.314]) k.box(edge, [x, y, 0], [2.532, 0.561, 4.199])
      if (!town) for (let i = 0; i < 8; i++) k.box(shade(base, 0.81), [x, i * 0.794, 0], [2.244, 0.067, 3.993])
      for (const f of [-1, 1]) {
        k.box(iron, [x, 4.928, f * 2.245], [0.64, 0.185, 0.728])
        lit.box('#ffcf83', [x, 4.462, f * 2.325], [0.395, 0.77, 0.434])
        k.box(iron, [x, 4.033, f * 2.313], [0.582, 0.097, 0.661])
      }
    }
    k.box(edge, [x0, h + 0.921, 0], [w * 2 + 2.22, 0.413, 4.514])
    k.box(base, [x0, h + 1.412, 0], [w * 2 + 2.22, 0.641, 4.214])
    for (const s of [-1, 1]) {
      k.box(edge, [x0, h + 2.776, s * 1.945], [w * 2 + 2.261, 0.241, 0.354])
      for (let i = 0; i < 16; i++)
        k.box(base, [x0 - w - 1.119 + (i * (2 * w + 2.21)) / 16, h + 2.123, s * 1.945], [0.296, 1.113, 0.266])
    }
  }
  if (town) {
    k.box(cream, [0, h + 1.433, 0], [5.244, 2.569, 4.46])
    k.box('#e45c3c', [0, h + 2.704, 0], [5.571, 0.269, 4.825])
    k.tube('#df5d3b', [0, h + 3.743, 0], 0.18, 3.543, 1.86, 4, [0, Math.PI / 4, 0])
    for (const s of [-1, 1]) {
      k.tube(dark, [0, h + 1.381, s * 2.304], 1.164, 1.164, 0.157, 24, [Math.PI / 2, 0, 0])
      lit.tube('#ffdf9a', [0, h + 1.381, s * 2.442], 1.021, 1.021, 0.132, 24, [Math.PI / 2, 0, 0])
      k.beam(dark, [0, h + 1.381, s * 2.534], [0.657, h + 1.831, s * 2.534], 0.086)
      k.beam(dark, [0, h + 1.381, s * 2.534], [-0.371, h + 1.59, s * 2.534], 0.133)
    }
  }
  g.add(k.mesh(), lit.mesh(unlit, false))
  return g
}

function rockPortal() {
  const k = new Kit(),
    g = new T.Group()
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const x = (i === 0 ? 14.388 : 14.519 + rng() * 17.76) * side
      const z = i === 0 ? 0 : (rng() - 0.5) * 19.729
      const w = i === 0 ? 6.396 : rng() * 3.791 + 2.993
      const h = i === 0 ? 23.192 : 7 + rng() * 22
      const n = 5 + Math.floor(rng() * 3),
        theta = rng()
      const heights = [-0.44, 0.111, 0.243, 0.347, 0.701, 0.728, 0.924, 0.99]
      const widths = [1.174, 1, 0.834, 0.896, 0.786, 0.762, 0.666, 0.542]
      const tones = ['#a74a44', '#ca5b43', '#f29357', '#c85b42', '#ee9356', '#dd6946', '#ec8750']
      const ring = (j: number, t: number): V3 => [
        x + w * widths[j] * Math.cos(t + theta),
        h * heights[j] + Math.cos(t * 2) * 0.42,
        z + w * widths[j] * Math.sin(t + theta),
      ]
      for (let j = 0; j < heights.length - 1; j++)
        for (let q = 0; q < n; q++) {
          const a = (q / n) * TAU,
            b = ((q + 1) / n) * TAU
          const c = shade(tones[j], 0.921 + rng() * 0.191)
          k.quad(ring(j, a), ring(j, b), ring(j + 1, b), ring(j + 1, a), shade(c, 0.81), shade(c, 0.83), c, c)
          if (j === heights.length - 2) k.tri(ring(j + 1, b), ring(j + 1, a), [x, h, z], '#ff9e59')
        }
    }
  }
  const rows: V3[][] = []
  for (let i = 0; i <= 18; i++) {
    const x = (i - 9) * 1.694
    const y = 8.583 + 7.621 * Math.sqrt(Math.max(0, 1 - (x / 12) ** 2)) + 0.377 * (rng() - 0.5)
    const w = 2.483 + rng() * 0.841
    rows.push([
      [x, y, -w * 0.713],
      [x, y, w * 0.714],
      [x, y + 1.47, w],
      [x, y + 3, w * 0.89],
      [x, 20.757 + rng(), w * 0.651],
      [x, 21 + rng(), -w * 0.726],
      [x, y + 3, -w * 0.972],
      [x, y + 1.71, -w],
    ])
  }
  for (let i = 1; i < rows.length; i++)
    for (let j = 0; j < 8; j++) {
      const a = rows[i - 1],
        b = rows[i],
        j1 = (j + 1) % 8
      const tones = ['#833c40', '#a64b3b', '#db704a', '#dd7149', '#fe944e', '#dc7048', '#c4553d', '#a2473a']
      k.quad(a[j], b[j], b[j1], a[j1], shade(tones[j], 0.883 + rng() * 0.271))
    }
  g.add(k.mesh())
  return g
}
