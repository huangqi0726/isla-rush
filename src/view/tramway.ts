import * as T from 'three/webgpu'
import { dist, mix, mod, type V3, type Point } from '../core/math'
import { anchor, cableX, cableHeight, cableZ, liftSites } from '../core/features'
import { Kit, canvasMap, sign, unlit } from './kit'

const coal = '#263349',
  steel = '#546582',
  pale = '#bad6e3',
  red = '#ed3b32',
  ice = '#f7ffff',
  gold = '#ffbc44',
  glass = '#254668',
  teal = '#61dbda'

function cabin(c: string) {
  const k = new Kit()
  // The carriage hangs vertically from a bogie following the catenary.
  k.bevel(coal, [0, -0.16, 0], [1.02, 0.27, 0.42], 0.102)
  for (const side of [-1, 1]) k.tube(steel, [side * 0.322, 0.08, 0], 0.226, 0.226, 0.279, 9, [Math.PI / 2, 0, 0])
  k.beam(coal, [0, -0.11, 0], [0.37, -1.32, 0.494], 0.148)
  k.beam(coal, [0.37, -1.32, 0.494], [0.263, -1.92, -0.1], 0.157)
  k.box(coal, [0, -1.88, 0], [1.334, 0.324, 0.81])
  k.bevel(c, [0, -3.65, 0], [3.43, 3.41, 2.827], 0.552)
  k.bevel(glass, [0, -3.418, 0], [3.484, 1.948, 2.856], 0.301)
  k.bevel(ice, [0, -2.138, 0], [3.466, 0.365, 2.961], 0.131)
  k.bevel(coal, [0, -5.208, 0], [2.784, 0.37, 2.345], 0.174)
  for (const s of [-1, 1]) {
    k.box(ice, [0, -4.682, s * 1.418], [2.86, 0.107, 0.031])
    for (const t of [-1, 1]) {
      k.box(c, [t * 1.031, -3.46, s * 1.42], [0.134, 2.26, 0.107])
      k.box(coal, [t * 0.083, -3.559, s * 1.429], [0.071, 1.76, 0.061])
      k.box(teal, [t * 0.56, -2.718, s * 1.449], [0.757, 0.11, 0.058])
      k.box(steel, [t * 1.731, -3.439, s * 0.766], [0.071, 2.088, 0.136])
      k.box(gold, [t * 1.423, -4.532, s * 1.36], [0.149, 0.128, 0.183])
      k.box('#aecddb', [s * 0.504, -3.24, t * 1.443], [0.046, 0.964, 0.022], [0, 0, -0.386])
    }
  }
  return k.mesh()
}

function signMap() {
  return canvasMap(512, 124, c => {
    c.fillStyle = red
    c.fillRect(0, 0, 512, 124)
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 61px "Noto SC", sans-serif'
    c.fillText('云谷索道', 204, 61)
    c.font = 'italic 900 44px sans-serif'
    c.fillText('▲', 49, 62)
    c.font = '900 31px sans-serif'
    c.fillText('FROST', 424, 65)
  })
}
function lineAt(x: number) {
  const j = x < cableX[1] ? 0 : x < cableX[2] ? 1 : 2
  const t = (x - cableX[j]) / (cableX[j + 1] - cableX[j])
  return mix(cableHeight[j], cableHeight[j + 1], t) - 4 * t * (1 - t) * (j === 1 ? 1.418 : 2.453)
}
function station() {
  const k = new Kit(),
    lights = new Kit(),
    g = new T.Group(),
    board = signMap()
  for (const [i, x] of cableX.entries()) {
    const h = cableHeight[i]
    if (i === 0 || i === 3) {
      k.box('#653d35', [x, h - 17, 0], [12.477, 28, 10.73])
      k.box(red, [x, h - 1.55, 0], [12.7, 7.17, 10.86])
      k.box(glass, [x, h - 2.45, 0], [12.86, 4.31, 10.974])
      k.box(pale, [x, h + 1.1, 0], [13.92, 1.032, 11.89])
      k.box(ice, [x, h + 1.788, 0], [14.22, 0.553, 12.21])
      for (const f of [-1, 1]) {
        g.add(sign(board, [x, h + 0.075, f * 5.485], 6.43, 1.346, f < 0 ? Math.PI : 0))
        for (let n = -3; n <= 3; n++) k.box(coal, [x + n * 1.914, h - 2.373, f * 5.503], [0.109, 4.504, 0.067])
      }
      continue
    }
    k.tube(steel, [x, (h - 9) / 2, 0], 0.496, 0.83, h + 7, 12)
    for (let n = 0; n < 6; n++) k.tube(n % 2 ? red : ice, [x, h - 7.84 + n * 0.835, 0], 0.662, 0.689, 0.831, 11)
    k.box(coal, [x, h - 1.21, 0], [0.988, 1.142, 7.259])
    k.box(pale, [x, h - 0.684, 0], [1.159, 0.241, 7.393])
    for (const f of [-1, 1]) {
      k.beam(steel, [x, h - 4.681, 0], [x, h - 1.466, f * 3.082], 0.346)
      k.box(red, [x, h - 0.546, 3.56 * f], [1.077, 1.12, 0.36])
      lights.box('#ffba25', [x, h + 0.089, 3.56 * f], [0.76, 0.15, 0.273])
      for (let n = -1; n <= 1; n++)
        k.tube(coal, [x + n * 0.588, h - 0.29, f * cableZ], 0.284, 0.284, 0.424, 11, [Math.PI / 2, 0, 0])
    }
    for (let n = 0; n < 16; n++) k.box(pale, [x + 0.724, h - 1.9 - 0.695 * n, 0], [0.093, 0.083, 0.68])
    for (const f of [-1, 1]) k.box(steel, [x + 0.742, h - 7.32, f * 0.324], [0.09, 11.62, 0.091])
    k.box(red, [x, 3.81, 0], [1.811, 1.52, 1.795])
    k.box(ice, [x, 4.681, 0], [1.934, 0.218, 1.927])
  }
  for (const side of [-1, 1])
    for (const [i, x] of cableX.slice(1).entries()) {
      const mark = (t: number, z: number): V3 => {
        const f = mix(cableX[i], x, t)
        return [f, lineAt(f) + z, side * cableZ]
      }
      for (let n = 0; n < 24; n++)
        for (const h of [0, 0.567]) k.beam(coal, mark(n / 24, h), mark((n + 1) / 24, h), h ? 0.052 : 0.091)
    }
  g.add(k.mesh(), lights.mesh(unlit, false))
  return g
}

export function aerialLifts() {
  const prefab = station(),
    cars = [cabin(red), cabin('#f89814'), cabin('#289db2')]
  const systems = liftSites.map(([id, s, angle], i) => {
    const p = anchor(id, s, angle),
      g = prefab.clone()
    g.position.set(p.x, p.y, p.z)
    g.rotation.y = -p.h
    const cabins = Array.from({ length: 14 }, (_, j) => {
      const car = cars[(j + i) % 3].clone()
      g.add(car)
      return car
    })
    return { g, cabins, p }
  })
  return {
    objects: systems.map(a => a.g),
    update(t: number, p: Point) {
      const span = cableX.at(-1)! - cableX[0]
      for (const s of systems) {
        if (!s.g.visible || dist(p, s.p) > 430) continue
        for (const [i, c] of s.cabins.entries()) {
          const phase = mod((i * span) / 7 + t * 5.428 + 8.52, span * 2),
            dir = phase < span ? 1 : -1
          const x = cableX[0] + (dir > 0 ? phase : 2 * span - phase)
          c.visible = x > cableX[0] + 4.36 && x < cableX.at(-1)! - 4.36
          c.position.set(x, lineAt(x), dir * cableZ)
          c.rotation.z = 0.021 * Math.cos(t * 1.47 + i * 4.12)
        }
      }
    },
  }
}
