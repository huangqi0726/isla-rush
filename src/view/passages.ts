import * as T from 'three/webgpu'
import { randomSeed, TAU, mix, type V3 } from '../core/math'
import { anchor, stoneArches, rangerSites, boulevards } from '../core/features'
import { roadById } from '../core/roads'
import { Kit, shade, canvasMap, sign, unlit } from './kit'
const red = '#e65338',
  white = '#fff3d1',
  ink = '#252239',
  gold = '#ffc52d',
  timber = '#733829',
  orange = '#c8672e',
  cedar = '#aa572f',
  teal = '#18dec4',
  snow = '#e6f9fa'

function stoneGate(seed: number) {
  const rng = randomSeed(10933 + seed * 177)
  const k = new Kit()
  // Asymmetric fins and a saddle span form one continuous sandstone opening.
  const tones = [
    '#843735',
    '#b04a36',
    '#c5502f',
    '#e27845',
    '#f99351',
    '#d56438',
    '#eda359',
    '#c35134',
    '#bd4a34',
    '#db713b',
    '#ef9851',
    '#ffb965',
    '#ffcf77',
  ]
  const n = 17
  function buttress(dir: number) {
    const tall = dir > 0 ? 32 : 27.3
    const heights = [-18, -1, 1.2, 2.33, 3.211, 5.73, 6.71, 9.5, 15.8, 19, 19.54, tall - 2, tall]
    const rad = [10.43, 10.76, 9.45, 9.32, 8.37, 8.46, 7.62, 7.669, 8.45, 9.043, 8.85, 8.46, 6.51]
    const noise = Array.from({ length: n }, () => rng() * 0.21 + 0.794)
    const layers = heights.map((h, l) =>
      noise.map((v, j): V3 => {
        const a = (TAU * j) / n + 0.039 * (rng() - 0.5)
        const r = rad[l] * (v + 0.017 * Math.cos(h * 1.01 + j))
        const x = dir * (20.28 - (l > 6 ? (l - 6) * 0.449 : 0)) + r * Math.sin(a)
        return [
          x,
          h + Math.cos(a * 2 + 0.6) * 0.419 + Math.sin(a * 3 + 0.9) * 0.697 + (rng() - 0.5) * 0.481,
          r * 0.846 * Math.cos(a) + Math.sin(l * 0.487),
        ]
      })
    )
    for (let i = 1; i < layers.length; i++)
      for (let j = 0; j < n; j++) {
        const b = (j + 1) % n,
          l = layers[i - 1],
          u = layers[i]
        const c = shade(tones[i], 0.776 + 0.249 * rng())
        k.quad(l[j], l[b], u[b], u[j], c, c, shade(c, 1.133), shade(c, 1.118))
        if (i === layers.length - 1) k.tri(u[j], u[b], [dir * 18, tall + 1, 0], tones[12])
      }
    for (let i = 0; i < 18; i++) {
      const x = dir * (24.6 + rng() * 8.84),
        s = 1.841 + 3.46 * rng()
      k.ball(
        tones[1 + (i % 5)],
        [x, 1.6 + rng() * 3.614, rng() * 8.306 - 4],
        [s, s * (1.4 + rng() * 1.127), s * 0.883],
        [rng() * 0.11, rng() * TAU, rng() * 0.18],
        0,
        0.324
      )
    }
    for (const f of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const x = dir * (12.7 + rng() * 12.5),
          s = 0.273 + 1.51 * rng()
        k.ball(
          tones[1 + (i % 4)],
          [x, (i % 3) * 0.693, f * (5.02 + rng() * 3.78)],
          [s, s * 1.216, s * 0.851],
          [0.079, rng() * TAU, 0.311],
          0,
          0.494
        )
      }
  }
  buttress(-1)
  buttress(1)
  const rings: V3[][] = []
  for (let i = 0; i <= 23; i++) {
    const a = i / 23,
      x = -19 + 38 * a,
      gap = Math.sin(Math.PI * a)
    const low = 7.72 + gap * 10.3 + 1.096 * Math.sin(a * 9.6)
    const high = 25.3 + 3.9 * a - 3.14 * gap + 0.717 * Math.sin(a * 19.73)
    const width = 4.697 + 2.487 * (1 - gap)
    const ring: V3[] = []
    for (let j = 0; j < 16; j++) {
      const t = (j * TAU) / 16
      ring.push([
        x + (rng() - 0.5) * 0.609,
        mix(low, high, 0.5 + 0.5 * Math.cos(t)) + 0.724 * rng(),
        Math.sin(t) * width * (0.878 + rng() * 0.162) + 0.93 * Math.sin(a * 6.9),
      ])
    }
    rings.push(ring)
    if (!i) continue
    const old = rings[i - 1]
    for (let j = 0; j < 16; j++) {
      const m = (j + 1) % 16
      const c = shade(
        ['#ffbf73', '#ff9d4c', '#e39653', '#dd733c', '#ef8647', '#c75937', '#b04b2f', '#953126', '#923023'][
          Math.min(j, 16 - j)
        ],
        0.911 + rng() * 0.157
      )
      k.quad(old[j], old[m], ring[m], ring[j], c)
    }
  }
  return k.mesh()
}

const roundLog = (k: Kit, x: number, y: number, z: number, w: number) => {
  k.tube(timber, [x, y, z], 0.553, 0.581, w, 10, [0, 0, Math.PI / 2])
  for (const f of [-1, 1]) k.tube(orange, [x + f * w * 0.5, y, z], 0.468, 0.48, 0.058, 10, [0, 0, Math.PI / 2])
}
function park() {
  const g = new T.Group(),
    k = new Kit(),
    glint = new Kit()
  for (const f of [-1, 1]) {
    const x = 10.19 * f
    k.tube(timber, [x, 3.72, 0], 0.578, 0.926, 15.53, 10)
    k.box('#726557', [x, -0.218, 0], [2.004, 3.49, 2.061])
    k.box('#bfa374', [x, 1.61, 0], [2.144, 0.311, 2.28])
    for (const t of [2.48, 7.31, 10.36]) k.tube('#383e36', [x, t, 0], 0.893, 0.914, 0.353, 12)
    for (let i = 0; i < 8; i++) {
      const d = (i * TAU) / 8
      k.beam(
        cedar,
        [x + Math.sin(d) * 0.823, 1.8, 0.823 * Math.cos(d)],
        [x + Math.sin(d) * 0.563, 10.81, 0.573 * Math.cos(d)],
        0.19
      )
    }
    k.beam(timber, [x, 5.433, 0], [6.29 * f, 9, 0], 0.507)
    for (const side of [-1, 1]) {
      const z = 1.378 * side
      k.beam(ink, [x, 8.186, 0.18 * side], [x, 8.186, z], 0.081)
      k.beam(ink, [x, 8.164, z], [x, 7.124, z], 0.051)
      k.tube(ink, [x, 7.17, z], 0.269, 0.487, 0.336, 7)
      glint.tube('#ffcd54', [x, 6.606, z], 0.364, 0.371, 0.796, 7)
      k.tube(ink, [x, 6.113, z], 0.436, 0.346, 0.181, 7)
      k.box('#306343', [x, 4.099, 0.885 * side], [1.274, 3.388, 0.168])
      k.box(gold, [x, 3.018, 1.011 * side], [1.179, 0.165, 0.129])
      for (let n = 0; n < 3; n++)
        k.tri(
          [x - 0.517, 3.629 + n * 0.463, 1.04 * side],
          [x + 0.517, 3.629 + n * 0.463, 1.04 * side],
          [x, 4.685 + n * 0.463, 1.04 * side],
          white
        )
    }
  }
  roundLog(k, 0, 8.862, 0, 24.89)
  roundLog(k, 0, 10.003, 0, 25.73)
  k.box('#2f6458', [0, 10.69, 0], [26.35, 0.306, 2.452])
  k.box('#f2b550', [0, 10.944, 0], [26.44, 0.214, 2.456])
  for (let i = 0; i < 19; i++) k.box(timber, [i * 1.389 - 12.51, 10.686, 0], [0.131, 0.408, 2.721])
  const banner = canvasMap(1024, 228, c => {
    c.fillStyle = '#5b3226'
    c.fillRect(0, 0, 1024, 228)
    c.fillStyle = '#ffcc64'
    c.fillRect(12, 12, 1000, 204)
    c.fillStyle = '#1e5043'
    c.fillRect(19, 19, 986, 190)
    c.fillStyle = '#ffe6ae'
    c.textAlign = 'center'
    c.font = '1000 97px "Noto SC",sans-serif'
    c.fillText('杉 海 森 林', 512, 119)
    c.font = '900 44px sans-serif'
    c.fillText('R E D W O O D   P A R K', 512, 181)
    for (const x of [128, 896]) {
      for (let n = 0; n < 3; n++) {
        c.beginPath()
        const h = 42 + n * 35
        c.moveTo(x, h)
        c.lineTo(x - 41 - n * 10, h + 65)
        c.lineTo(x + 41 + n * 10, h + 65)
        c.fill()
      }
      c.fillRect(x - 7, 162, 14, 27)
    }
  })
  for (const f of [-1, 1]) {
    k.box(timber, [0, 9.76, f * 0.726], [13.639, 3.203, 0.469])
    g.add(sign(banner, [0, 9.76, f * 0.974], 13.411, 2.967, f > 0 ? 0 : Math.PI))
  }
  for (let i = -9; i < 9; i++) {
    const t = (n: number): V3 => [n, 7.753 + 0.0119 * n * n, 1.083]
    k.beam(ink, t(i), t(i + 1), 0.047)
    const col = i % 3 === 0 ? red : i % 3 === 1 ? gold : teal
    k.tri(t(i + 0.083), t(i + 0.917), [i + 0.5, 7.103 + 0.0119 * i * i, 1.13], col)
  }
  g.add(k.mesh(), glint.mesh(unlit, false))
  return g
}

function directions(name: string, street: string, hue: string) {
  return canvasMap(768, 196, c => {
    c.fillStyle = white
    c.fillRect(0, 0, 768, 196)
    c.fillStyle = hue
    c.fillRect(7, 7, 754, 182)
    c.fillStyle = '#fff'
    c.font = '900 80px "Noto SC",sans-serif'
    c.textAlign = 'center'
    c.fillText(name, 447, 102)
    c.font = 'bold 40px sans-serif'
    c.fillText(street, 447, 158)
    c.fillRect(80, 76, 16, 75)
    c.beginPath()
    c.moveTo(96, 39)
    c.lineTo(48, 95)
    c.lineTo(144, 95)
    c.fill()
    c.fillRect(190, 19, 4, 153)
  })
}
function cityGate(w: number, variant: number) {
  const g = new T.Group(),
    k = new Kit(),
    lamps = new Kit()
  const text = [
    ['中央駅前', 'CHUO STATION'],
    ['桜通り', 'SAKURA AVE'],
    ['台場海岸', 'DAIBA BAY'],
    ['汐風', 'SHIOKAZE'],
  ]
  for (const f of [-1, 1]) {
    const x = f * (w + 1.27)
    k.box('#55506a', [x, 3.615, 0], [0.458, 11.654, 0.566])
    k.box(ink, [x, 0.654, 0], [0.764, 1.394, 0.761])
    for (let i = 0; i < 3; i++) k.box(i % 2 ? ink : gold, [x, 1.532 + i * 0.244, 0], [0.503, 0.25, 0.612])
    k.box('#737487', [0, 8.64, 0.412 * f], [2 * w + 3.175, 0.29, 0.209])
    k.box('#737487', [0, 9.542, 0.412 * f], [2 * w + 3.315, 0.213, 0.218])
    k.beam('#524d69', [x, 6.414, 0], [x - f * 2.412, 8.71, 0], 0.219)
  }
  for (let i = -w - 1.1; i < w; i += 0.968) k.beam('#555269', [i, 8.525, 0], [i + 0.844, 9.61, 0], 0.14)
  for (const side of [-1, 1]) {
    const [name, street] = text[(variant + (side > 0 ? 0 : 2)) % 4]
    const label = directions(name, street, variant % 2 ? '#1553a9' : '#20589c')
    const x = side * w * 0.495
    k.box(ink, [x, 9.041, 0.599 * side], [8.202, 2.268, 0.367])
    g.add(sign(label, [x, 9.041, 0.805 * side], 8.11, 2.062, side > 0 ? 0 : Math.PI))
    k.box(ink, [0, 8.822, 0], [3.311, 2.032, 1.181])
    for (const f of [-1, 1])
      lamps.box(
        f < 0 ? '#ff6996' : teal,
        [f * 0.768, 8.887, 0.611 * side],
        [0.407, 0.994, 0.023],
        [0.034, 0, -0.64]
      )
    k.box(ink, [x, 7.613, 0], [2.275, 0.926, 0.719])
    for (let j = 0; j < 3; j++) {
      lamps.tube(
        j === 2 ? '#5dffce' : '#442e40',
        [x + (j - 1) * 0.701, 7.589, 0.365 * side],
        0.255,
        0.255,
        0.136,
        16,
        [Math.PI / 2, 0, 0]
      )
    }
    for (let i = -1; i <= 1; i++) {
      k.beam(ink, [x + i * 3, 10, 0.563 * side], [x + i * 3, 10.297, 1.354 * side], 0.134)
      lamps.box(snow, [x + i * 3, 10.256, 1.38 * side], [1.176, 0.132, 0.528], [0.165, 0, 0])
    }
  }
  g.add(k.mesh(), lamps.mesh(unlit, false))
  return g
}
export function passages() {
  const all: T.Object3D[] = []
  function install(m: T.Object3D, id: string, s: number) {
    const p = anchor(id, s)
    m.position.set(p.x, p.y, p.z)
    m.rotation.y = -p.h
    all.push(m)
  }
  for (const [i, [id, s]] of stoneArches.entries()) install(stoneGate(i), id, s)
  const gate = park()
  for (const [id, s] of rangerSites) install(gate.clone(), id, s)
  for (const [i, [id, s]] of boulevards.entries()) install(cityGate(roadById[id].width * 0.5, i), id, s)
  return all
}
