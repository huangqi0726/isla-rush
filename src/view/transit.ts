import * as T from 'three/webgpu'
import { squareBuildings } from './square'
import { Kit, canvasMap, sign, unlit } from './kit'
import { dist, offset, type V3 } from '../core/math'
import { pavementY } from '../core/land'
import type { ObjectMap } from '../core/objects'
import { crossingSpot, signalPoints, alley } from '../core/city'
import { signalPhase } from '../game/commute'
import { roads } from '../core/roads'
const metal = '#475161',
  green = '#3d7469',
  white = '#eef2e7',
  warm = '#ffe3a1',
  ink = '#292437',
  concrete = '#a09991',
  red = '#e64d34'
const jp = '"Yu Gothic",Meiryo,"Microsoft YaHei","Noto SC",sans-serif'
function passenger(k: Kit, x: number, y: number, z: number, variant: number) {
  const color = ['#f9bf2a', '#446684', '#ee7866', '#654e65', '#53b6ae', '#ece7cb'][variant % 6]
  const skin = ['#fcbb89', '#f7cb97', '#ce895c', '#b78064'][variant % 4]
  for (const s of [-1, 1]) {
    k.box(ink, [x, y + 0.329, z + s * 0.133], [0.194, 0.654, 0.183])
    k.box('#433047', [x - 0.041, y + 0.076, z + s * 0.131], [0.319, 0.146, 0.207])
    k.tube(color, [x, y + 0.916, z + s * 0.287], 0.076, 0.1, 0.614, 6, [0.172 * s, 0, -0.139])
    k.ball(skin, [x - 0.066, y + 0.574, z + s * 0.36], [0.108, 0.131, 0.12])
  }
  k.tube(color, [x, y + 0.933, z], 0.268, 0.301, 0.729, 8)
  k.ball(skin, [x, y + 1.588, z], [0.319, 0.344, 0.302], [0, 0, 0], 1)
  k.ball(variant % 3 ? ink : '#633832', [x + 0.039, y + 1.76, z], [0.326, 0.234, 0.348], [0, 0.14, 0.1], 1)
  if (variant % 2 === 0) k.box('#733b33', [x + 0.26, y + 0.994, z], [0.248, 0.532, 0.428])
  if (variant % 3 === 0) k.tube(color, [x, y + 1.889, z], 0.196, 0.336, 0.148, 8)
  for (const s of [-1, 1]) k.ball(ink, [x - 0.283, y + 1.573, z + 0.118 * s], [0.029, 0.056, 0.033])
}
function station() {
  const g = new T.Group(),
    k = new Kit(),
    lit = new Kit()
  const texture = canvasMap(1024, 256, c => {
    c.fillStyle = white
    c.fillRect(0, 0, 1024, 256)
    c.fillStyle = green
    c.fillRect(0, 171, 1024, 56)
    c.fillStyle = ink
    c.font = '900 114px ' + jp
    c.textAlign = 'center'
    c.fillText('中央みなと駅', 512, 123)
    c.font = 'bold 30px sans-serif'
    c.fillText('CHUO-MINATO  STATION', 511, 157)
    c.font = '900 39px ' + jp
    c.fillStyle = white
    c.fillText('M 04      湾岸線      BAY LINE      →', 497, 217)
  })
  // Passenger platform beside the elevated track, clear of the through train.
  k.box(concrete, [4.812, -0.393, 0], [5.648, 1.074, 119.72])
  k.box('#ebbe47', [2.633, 0.19, 0], [0.722, 0.031, 119.72])
  k.box(green, [4.833, 5.453, 0], [6.363, 0.329, 121.433])
  k.box(white, [4.985, 5.167, 0], [6.249, 0.162, 121.554])
  for (let i = 0; i <= 14; i++) {
    const z = -59.6 + i * 8.497
    k.box(green, [4.573, 2.646, z], [0.296, 5.477, 0.297])
    k.beam(green, [4.573, 4.212, z], [2.262, 5.179, z], 0.179)
    k.beam(green, [4.573, 4.212, z], [7.041, 5.179, z], 0.179)
    lit.box(warm, [2.081, 5.065, z + 1.814], [0.176, 0.163, 4.49])
    k.box('#476b7b', [7.547, 2.407, z], [0.143, 4.636, 7.584])
    for (let j = -1; j < 2; j++) k.box('#8bb9bf', [7.41, 2.817, z + j * 2.286], [0.117, 2.107, 2.02])
    if (i < 14) {
      passenger(k, 3.526, 0.267, z + 2.146, i)
      if (i % 2) passenger(k, 3.144, 0.267, z + 3.653, i + 3)
      passenger(k, 5.596, 0.267, z + 5.715, 10 + i)
    }
    if (i % 3 === 0 && i < 14) g.add(sign(texture, [3.556, 3.456, z + 3.743], 7.226, 1.698, -Math.PI / 2))
  }
  const streetSign = sign(texture, [-2.663, -2.013, 0], 13.6, 3.39, -Math.PI / 2)
  k.box(green, [-2.437, -2.013, 0], [0.381, 3.684, 13.762])
  for (const z of [-5, 5]) k.box(green, [-2.26, -1.346, z], [0.242, 3.44, 0.172])
  g.add(streetSign, k.mesh(), lit.mesh(unlit, false))
  g.position.set(157, 19.31, 1657)
  return g
}
function overpass() {
  const k = new Kit(),
    lit = new Kit(),
    g = new T.Group()
  const x = 140,
    z = 1699,
    y = pavementY(x, z)
  k.box(green, [0, 10.97, 0], [29.994, 0.78, 3.74])
  k.box(white, [0, 11.39, 0], [30.061, 0.13, 3.79])
  for (const f of [-1, 1]) {
    k.box(ink, [0, 12.733, f * 1.791], [30.117, 0.164, 0.152])
    lit.box('#9cf6f1', [0, 10.64, f * 1.882], [29.912, 0.064, 0.075])
    for (let i = -35; i <= 35; i++) {
      k.box(concrete, [i * 0.423, 12.077, f * 1.793], [0.038, 1.29, 0.057])
    }
    k.box(white, [f * 14.847, 13.963, 0], [0.149, 5.31, 3.854])
    k.box(green, [f * 13.247, 16.557, 0], [3.765, 0.241, 4.093])
    k.box(metal, [f * 12.26, 9.964, 0], [0.477, 2.068, 0.621])
    k.beam(metal, [f * 12.26, 9.21, 0], [f * 9.897, 10.613, 0], 0.31)
    for (let i = 0; i < 4; i++) {
      const m = f * (i * 2.278 + 3.7)
      passenger(k, m, 11.489, f * 0.846, i + (f > 0 ? 1 : 3))
    }
    k.box(white, [0, 14.582, f * 1.743], [0.155, 2.876, 0.187])
    lit.box('#ffda83', [0, 15.947, f * 1.743], [0.987, 0.153, 0.187])
  }
  g.add(k.mesh(), lit.mesh(unlit, false))
  g.position.set(x, y, z)
  return g
}
function cityUtility(map: ObjectMap) {
  const groups: T.Object3D[] = []
  let last: (typeof map.electric)[number] | undefined
  let k = new Kit(),
    anchor: typeof last
  const flush = () => {
    if (!anchor || !k.p.length) return
    const m = k.mesh(undefined, false)
    m.geometry.translate(-anchor.x, 0, -anchor.z)
    m.position.set(anchor.x, 0, anchor.z)
    groups.push(m)
    k = new Kit()
  }
  for (const p of map.electric) {
    if (!anchor || dist(p, anchor) > 125) {
      flush()
      anchor = p
    }
    if (last && last.id === p.id && dist(p, last) < 48) {
      const a = last,
        b = p
      for (const lateral of [-0.91, 0, 0.91, 1.16]) {
        const d = lateral === 1.16 ? 8.59 : 10.178
        const curve = (t: number): V3 => [
          a.x + (b.x - a.x) * t + lateral * Math.cos(a.h),
          a.y + (b.y - a.y) * t + d - t * (1 - t) * (lateral === 1.16 ? 3.784 : 2.38),
          a.z + (b.z - a.z) * t + lateral * Math.sin(a.h),
        ]
        for (let j = 0; j < 9; j++) k.beam(ink, curve(j / 9), curve((j + 1) / 9), lateral === 1.16 ? 0.059 : 0.031)
      }
    }
    last = p
  }
  flush()
  return groups
}
function stationSquare() {
  const g = new T.Group(),
    k = new Kit(),
    lit = new Kit(),
    x = crossingSpot.x,
    z = crossingSpot.z,
    y = pavementY(x, z)
  // Paired diagonal pedestrian crossings and turning arrows, in the same
  // height plane as the station's broad intersecting avenues.
  for (const s of [-1, 1]) {
    for (let j = -11; j <= 11; j++) {
      const d = j * 1.423
      k.box(white, [0.707 * d, 0.119, 0.707 * d * s], [0.688, 0.018, 3.216], [0, (-s * Math.PI) / 4, 0])
    }
    for (const f of [-1, 1]) {
      k.box(white, [s * 8.1, 0.093, f * 21.141], [5.466, 0.019, 0.293])
      k.box(white, [s * 21.141, 0.093, f * 5.83], [0.281, 0.023, 5.303])
    }
  }
  const a = [
    [-8.12, 30.5, 0],
    [-2.668, 30.5, 0],
    [8.12, -30.5, Math.PI],
    [2.668, -30.5, Math.PI],
    [-29, -4.26, -Math.PI * 0.5],
    [29, 4.26, Math.PI * 0.5],
  ]
  for (const [hx, hz, h] of a) {
    const v = (u: number, w: number): V3 => [
      hx + u * Math.cos(h) + w * Math.sin(h),
      0.109,
      hz + u * Math.sin(h) - w * Math.cos(h),
    ]
    k.quad(v(-0.19, 1.02), v(0.19, 1.02), v(0.19, -2), v(-0.19, -2), white)
    k.tri(v(0, 2.381), v(0.826, 0.432), v(-0.826, 0.432), white)
  }
  for (const s of [-1, 1])
    for (const f of [-1, 1]) {
      const dx = s * 16.2,
        dz = f * 14.448
      for (let j = 0; j < 3; j++) k.box('#fabe34', [dx + s * j * 0.488, 0.224, dz], [0.453, 0.03, 1.36])
      for (let i = 0; i < 2; i++) {
        const poleX = dx + s * i * 1.73
        k.tube(metal, [poleX, 2.128, dz], 0.113, 0.149, 4.102)
        k.box(metal, [poleX, 4.141, dz], [0.428, 0.791, 0.276])
        lit.box(i === 0 ? '#65ffcb' : '#ff252c', [poleX, 4.119, dz - f * 0.156], [0.291, 0.544, 0.06])
      }
    }
  g.add(k.mesh(undefined, false), lit.mesh(unlit, false))
  g.position.set(x, y, z)
  return g
}
function signals() {
  const list: T.Group[] = [],
    lights: T.Mesh[][] = [[], [], []],
    sideLights: T.Mesh[][] = [[], [], []]
  const labels = ['北  口', '中央駅前', '桜通り', '南  口']
  const textures = labels.map((name, i) =>
    canvasMap(512, 116, c => {
      c.fillStyle = white
      c.fillRect(0, 0, 512, 116)
      c.fillStyle = '#224981'
      c.textAlign = 'center'
      c.font = '900 68px ' + jp
      c.fillText(name, 256, 67)
      c.font = 'bold 28px sans-serif'
      c.fillText(['North Exit', 'Chuo Station', 'Sakura Avenue', 'South Exit'][i], 256, 102)
    })
  )
  for (const p of signalPoints) {
    const g = new T.Group(),
      k = new Kit(),
      a = p.a * p.b,
      arm = a * 6.44
    k.tube(metal, [0, 3.189, 0], 0.109, 0.218, 7.548)
    k.tube(ink, [0, 0.763, 0], 0.241, 0.274, 1.486)
    k.beam(metal, [0, 6.075, 0], [arm, 6.075, 0], 0.16)
    k.beam(metal, [0, 6.822, 0], [arm * 0.446, 6.071, 0], 0.094)
    k.box(ink, [arm, 5.952, 0], [2.251, 0.926, 0.49])
    k.box(white, [arm, 6.45, 0], [2.251, 0.137, 0.556])
    const branch = 4.75
    k.beam(metal, [0, 6.075, 0], [0, 6.075, branch], 0.158)
    k.beam(metal, [0, 6.822, 0], [0, 6.075, branch * 0.57], 0.085)
    k.box(ink, [0, 5.952, branch], [0.51, 0.81, 2.071])
    k.box(white, [0, 6.41, branch], [0.57, 0.105, 2.071])
    for (let j = -1; j <= 1; j++)
      k.tube('#322e33', [a * 0.235, 5.94, branch + j * 0.619], 0.285, 0.285, 0.242, 12, [0, 0, 1.57])
    for (let j = -1; j <= 1; j++)
      k.tube('#322e33', [arm + 0.673 * j, 5.93, 0.217], 0.305, 0.305, 0.262, 11, [1.57, 0, 0])
    for (let n = 0; n < 3; n++) {
      const m = new Kit()
        .tube(
          ['#52ffd6', '#f92c47', '#ffbb3e'][n],
          [arm + [-0.671, 0.671, 0][n], 5.936, 0.378],
          0.261,
          0.261,
          0.081,
          12,
          [1.57, 0, 0]
        )
        .mesh(unlit, false)
      lights[n].push(m)
      g.add(m)
      const lens = new Kit()
        .tube(
          ['#52ffd6', '#f92c47', '#ffbb3e'][n],
          [a * 0.375, 5.94, branch - a * [-0.619, 0.619, 0][n]],
          0.234,
          0.234,
          0.067,
          12,
          [0, 0, 1.57]
        )
        .mesh(unlit, false)
      sideLights[n].push(lens)
      g.add(lens)
    }
    k.box('#d2d8d7', [a * 2.314, 5.574, 0], [3.811, 0.876, 0.167])
    g.add(sign(textures[p.i], [a * 2.314, 5.574, 0.098], 3.773, 0.855))
    k.box(ink, [0, 3.68, 0.249], [0.519, 1.08, 0.436])
    k.box(red, [0, 3.862, 0.471], [0.316, 0.326, 0.049])
    g.add(k.mesh())
    g.position.set(p.x, pavementY(p.x, p.z), p.z)
    g.rotation.y = p.h
    list.push(g)
  }
  return {
    list,
    update(t: number) {
      for (let i = 0; i < 3; i++)
        for (const [j, m] of lights[i].entries()) {
          m.visible = signalPhase(j >> 2, t) === i
          sideLights[i][j].visible = signalPhase(j >> 2, t, true) === i
        }
    },
  }
}
function paintStreet() {
  const list: T.Object3D[] = []
  const marking = canvasMap(144, 512, c => {
    c.fillStyle = '#fffdfa'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 107px ' + jp
    ;['止', 'ま', 'れ'].forEach((text, i) => c.fillText(text, 73, 113 + 139 * i))
    c.fillRect(6, 12, 130, 13)
  })
  for (const r of roads.filter(alley)) {
    const k = new Kit(),
      g = new T.Group(),
      q = r.at(r.length / 2)
    for (const f of [-1, 1]) {
      const p = r.at(f > 0 ? r.length - 16 : 16, -f * 1.872),
        y = pavementY(p.x, p.z)
      const m = sign(marking, [p.x - q.x, y + 0.076, p.z - q.z], 1.27, 5.384)
      m.rotation.set(-Math.PI * 0.5, -p.h + (f > 0 ? 0 : Math.PI), 0, 'YXZ')
      g.add(m)
      const line = (side: number, a: number): V3 => {
        const w = offset(p, p.h, side, a)
        return [w.x - q.x, pavementY(w.x, w.z) + 0.078, w.z - q.z]
      }
      k.quad(line(-2.19, 3.43 * f), line(2.05, 3.43 * f), line(2.05, 3.806 * f), line(-2.19, 3.806 * f), white)
    }
    g.add(k.mesh(undefined, false))
    g.position.set(q.x, 0, q.z)
    list.push(g)
  }
  return list
}
export function transit(map: ObjectMap) {
  const signalsSet = signals()
  return {
    objects: [
      ...squareBuildings(),
      station(),
      overpass(),
      stationSquare(),
      ...cityUtility(map),
      ...signalsSet.list,
      ...paintStreet(),
    ],
    update: signalsSet.update,
  }
}
