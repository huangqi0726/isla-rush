import * as T from 'three/webgpu'
import { Kit, shade, canvasMap, unlit } from './kit'
import { TAU, type V3 } from '../core/math'
import { wheelSite } from '../core/places'
import { elevation } from '../core/land'
import { Facade, awning } from './facade'
import { showcase, shopBoard } from './facade-shops'

const white = '#fff1ce',
  oak = '#95523b',
  dark = '#40283d',
  black = '#2b2031',
  tile = '#dd6143',
  gold = '#ffc54c',
  teal = '#38b7a0'
const colors = [
  ['#f5b967', '#ca4d3c', '#216a78', '#ed513c'],
  ['#ffdaa4', '#368f8d', '#294e67', '#37ae9e'],
  ['#fc927d', '#bd4749', '#693346', '#ef6553'],
  ['#8accca', '#355f7c', '#43405e', '#ec9455'],
  ['#c68149', '#813c35', '#452137', '#b84632'],
]
export const stores = ['CAFÉ  84', 'HOTEL', 'FRUTAS', 'SURF CLUB', 'GARAGE']
const signs: T.Texture[] = []
export function shopSign(style: number) {
  if (!signs[style]) signs[style] = canvasMap(512, 96, c => shopBoard(c, style, stores[style]))
  return signs[style]
}
function panes(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  c: string,
  side: number,
  lit: boolean
) {
  const glass = lit ? '#ffcd7a' : '#396183'
  const f = new Facade(k, Math.abs(z), side > 0 ? 'front' : 'rear')
  k.box(c, [x, y, z], [w + 0.274, h + 0.316, 0.228])
  f.glass(glass, x * side, y, 0.134, w, h, lit)
  f.panel(white, x * side, y, 0.165, 0.062, h)
  f.panel(white, x * side, y + 0.23, 0.168, w, 0.058)
  k.box(white, [x, y - h / 2 - 0.09, z + 0.139 * side], [w + 0.481, 0.163, 0.533])
  for (const s of [-1, 1]) {
    const px = x + s * (w * 0.5 + 0.296)
    k.box(c, [px, y, z + 0.032 * side], [0.284, h + 0.191, 0.148])
    for (let j = -2; j <= 2; j++)
      f.panel(shade(c, 0.71), px * side, y + j * 0.29, 0.128, 0.228, 0.139, shade(c, 1.47))
  }
}
function planter(k: Kit, x: number, y: number, z: number, s: number) {
  k.tube('#be5037', [x, y + 0.362 * s, z], 0.46 * s, 0.294 * s, 0.856 * s, 8, [0, 0, 0], 0.343)
  k.tube(tile, [x, y + 0.79 * s, z], 0.493 * s, 0.483 * s, 0.117 * s, 8)
  k.tube(dark, [x, y + 0.849 * s, z], 0.387 * s, 0.387 * s, 0.101 * s, 8)
  for (let j = 0; j < 9; j++) {
    const t = j * 2.391
    const p: V3 = [x + 0.36 * s * Math.cos(t), y + s * (1.204 + 0.21 * Math.sin(t * 2)), z + 0.31 * s * Math.sin(t)]
    k.ball(j % 2 ? '#459745' : '#87b73b', p, [s * 0.258, s * 0.348, s * 0.302], [0.2, t, 0], 0, 0.26)
    if (j % 3 === 0) k.ball('#fe6989', [p[0], p[1] + 0.242 * s, p[2]], [0.188 * s, 0.184 * s, 0.194 * s])
  }
}
export function shop(style: number) {
  const [wall, roof, trim, tent] = colors[style],
    k = new Kit()
  const high = style === 1 ? 3 : style === 4 ? 1 : 2
  const w = 4.675,
    h = high * 3.32 + 0.533,
    z = 3.441
  k.box('#af6a52', [0, -0.807, 0], [10, 2.184, 8.728], [0, 0, 0], 0.219)
  k.box(wall, [0, h * 0.5, 0], [w * 2, h, 2 * z], [0, 0, 0], 0.279)
  k.box(shade(wall, 0.617), [0, 0.411, 0], [w * 2 + 0.068, 0.801, 2 * z + 0.063])
  k.box(white, [0, 1.01, 0], [w * 2 + 0.121, 0.134, 2 * z + 0.11])
  for (let i = 1; i <= high; i++) {
    const yy = i * 3.32 + 0.283
    k.box(white, [0, yy, 0], [w * 2 + 0.242, 0.206, z * 2 + 0.241])
    k.box(roof, [0, yy - 0.161, 0], [w * 2 + 0.193, 0.098, z * 2 + 0.197])
    for (const s of [-1, 1]) {
      const wallFace = new Facade(k, w, s === 1 ? 'right' : 'left')
      for (const xx of [-3.037, 0, 3.037]) {
        if (!(i === 1 && s === 1))
          panes(k, xx, yy - 1.487, s * z, 1.332, 1.638, trim, s, (i + style + Math.round(xx)) % 3 === 0)
        const u = -s * xx * 0.732
        wallFace.panel(trim, u, yy - 1.488, 0.074, 1.596, 1.873)
        wallFace.glass('#466881', u, yy - 1.487, 0.091, 1.384, 1.63)
        wallFace.panel(white, u, yy - 1.486, 0.136, 0.082, 1.674)
        wallFace.panel(white, u, yy - 1.124, 0.141, 1.37, 0.072)
        k.box(white, [s * (w + 0.156), yy - 2.414, xx * 0.732], [0.361, 0.14, 1.827])
      }
    }
    if (i !== 1 && style !== 4) {
      const floor = yy - 2.94
      k.box(white, [0, floor, z + 0.584], [8.962, 0.225, 1.215])
      k.box(roof, [0, floor + 0.951, z + 1.105], [8.936, 0.132, 0.152])
      for (let j = -9; j <= 9; j++) k.box(trim, [j * 0.465, floor + 0.46, z + 1.105], [0.073, 0.951, 0.073])
      for (const s of [-1, 1]) {
        k.beam(roof, [s * 3.649, floor - 0.649, z], [s * 3.649, floor - 0.115, z + 0.884], 0.129)
        planter(k, s * 3.885, floor + 0.141, z + 0.559, 0.78)
      }
    }
  }
  if (style === 4) {
    k.box(black, [0, 1.59, z + 0.062], [6.851, 3.21, 0.217])
    for (let j = 0; j < 10; j++) k.box('#635259', [0, 0.557 + j * 0.244, z + 0.177], [6.405, 0.211, 0.098])
    k.box(gold, [0, 1.657, z + 0.232], [6.422, 0.153, 0.062])
    k.box(roof, [0, h + 0.467, 0], [w * 2 + 0.569, 1.246, z * 2 + 0.57])
    const front = new Facade(k, z)
    for (let i = -2; i <= 2; i++) {
      front.panel(black, i * 1.182, 2.231, 0.251, 1.091, 0.451)
      front.glass('#36678a', i * 1.182, 2.231, 0.279, 0.934, 0.351)
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) front.panel(j % 2 ? gold : black, s * 3.717, 0.592 + j * 0.301, 0.382, 0.333, 0.3)
      k.box(black, [s * 2.891, 3.63, z + 0.216], [0.817, 0.511, 0.154])
      for (let j = -1; j <= 1; j++) front.panel('#9d7872', s * 2.891, 3.632 + j * 0.12, 0.311, 0.677, 0.054)
    }
    for (const s of [-1, 1]) {
      k.box(oak, [s * 3.714, 2, z + 0.141], [0.334, 5.492, 0.408])
      k.box(black, [s * 3.42, 4.02, z + 0.703], [0.667, 0.286, 0.842])
      k.box('#ffce60', [s * 3.42, 3.882, z + 0.71], [0.536, 0.109, 0.717])
    }
  } else {
    k.box(trim, [0, 1.639, z + 0.093], [1.765, 3.23, 0.198])
    const door = new Facade(k, z)
    door.glass('#385777', 0, 1.767, 0.234, 1.467, 2.42)
    door.panel('#3f3240', 0, 1.903, 0.278, 0.91, 0.319)
    door.panel('#f4c86a', 0, 1.924, 0.296, 0.663, 0.078)
    k.box(white, [0, 1.81, z + 0.314], [0.078, 2.44, 0.079])
    k.box(gold, [0.176, 1.565, z + 0.383], [0.102, 0.286, 0.079])
    for (const s of [-1, 1]) showcase(k, style, z, s, trim)
    k.box(white, [0, 0.204, z + 1.137], [9.764, 0.408, 2.756])
    k.box('#c0825f', [0, 0.061, z + 2.75], [9.981, 0.156, 0.574])
    awning(
      k,
      0,
      3.416,
      z + 0.007,
      9.109,
      1.927,
      0.638,
      style === 2 ? 11 : 15,
      tent,
      style === 1 ? roof : white,
      style === 0 || style === 2
    )
    k.box(style === 1 ? gold : trim, [0, 2.785, z + 1.942], [9.167, 0.072, 0.072])
    for (const s of [-1, 1]) {
      k.box(trim, [s * 4.377, 1.41, z + 1.866], [0.086, 2.795, 0.086])
      planter(k, s * 3.853, 0.391, z + 1.367, 0.985)
    }
    k.box(black, [0, 3.514, z + 1.931], [4.721, 0.995, 0.211])
    for (const s of [-1, 1]) {
      k.beam(trim, [s * 1.814, 3.819, z], [s * 1.814, 3.831, z + 1.928], 0.084)
      k.box(white, [s * 4.501, h * 0.5 + 0.532, z + 0.039], [0.133, h - 0.854, 0.158])
    }
    if (style !== 1) {
      for (const s of [-1, 1])
        k.box(roof, [0, h + 0.688, s * 1.894], [w * 2 + 0.764, 0.246, 4.223], [s * 0.347, 0, 0])
      k.box(roof, [0, h + 1.392, 0], [w * 2 + 0.888, 0.26, 0.435])
      for (const s of [-1, 1]) k.tri([s * w, h, -z], [s * w, h, z], [s * w, h + 1.298, 0], wall)
      for (let i = -8; i <= 8; i++)
        for (const s of [-1, 1])
          k.box(shade(roof, 1.128), [i * 0.551, h + 0.809, s * 1.897], [0.092, 0.136, 4.187], [s * 0.347, 0, 0])
      k.box(white, [2.895, h + 1.294, -1.691], [0.762, 1.918, 0.822])
      k.box(roof, [2.895, h + 2.253, -1.691], [0.894, 0.208, 0.981])
    } else {
      k.box(roof, [0, h, 0], [2 * w + 0.544, 0.46, z * 2 + 0.576])
      for (const s of [-1, 1]) {
        k.box(white, [s * w, h + 0.545, 0], [0.329, 1.022, 2 * z + 0.305])
        k.box(white, [0, h + 0.545, s * z], [w * 2 + 0.319, 1.022, 0.35])
      }
      k.box(wall, [1, h + 1.143, -0.51], [4.827, 2.597, 3.197])
      k.box(roof, [1, h + 2.488, -0.51], [5.156, 0.144, 3.604])
      k.tube('#8e534a', [-2.65, h + 1.337, -0.625], 1.183, 1.19, 2.124, 12)
      k.tube(roof, [-2.65, h + 2.662, -0.625], 0.06, 1.239, 0.712, 12)
    }
  }
  return k
}

export function parasol() {
  const k = new Kit()
  k.tube('#eee3cc', [0, 1.42, 0], 0.045, 0.061, 2.843)
  k.tube('#5d4754', [0, 0.046, 0], 0.366, 0.406, 0.141)
  k.tube(white, [0, 0.864, 0], 0.824, 0.822, 0.113, 12)
  const p = (t: number, r: number, y: number): V3 => [r * Math.sin(t), y, r * Math.cos(t)]
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      b = a + TAU / 12,
      c = i % 2 ? white : '#ff5449'
    k.tri([0, 3.184, 0], p(a, 1.886, 2.586), p(b, 1.886, 2.586), c)
    k.quad(p(a, 1.886, 2.586), p(b, 1.886, 2.586), p(b, 1.876, 2.375), p(a, 1.876, 2.375), c)
  }
  for (const s of [-1, 1]) {
    k.box(teal, [0, 0.464, s * 1.255], [0.671, 0.15, 0.656])
    k.box(teal, [0, 0.913, s * 1.56], [0.671, 0.699, 0.154])
    for (const f of [-1, 1]) k.box(white, [f * 0.269, 0.187, s * 1.233], [0.103, 0.694, 0.105])
  }
  return k
}

export function wheel() {
  const stand = new Kit(),
    ring = new Kit(),
    lights = new Kit(),
    wheel = new T.Group(),
    rotor = new T.Group()
  const seats: T.Mesh[] = []
  const R = 19.8,
    count = 16
  stand.box('#db9766', [0, -1.179, 0], [32, 3.785, 16])
  stand.box('#805243', [0, -7.019, 0], [31.694, 11.356, 15.68])
  for (const x of [-14, -7, 0, 7, 14])
    for (const s of [-1, 1]) stand.box('#b9734e', [x, -5.1, s * 7.67], [0.66, 11, 0.801])
  for (const s of [-1, 1]) {
    for (const x of [-1, 1]) {
      stand.beam('#fb784a', [x * 9.627, 0, s * 4.18], [0, 24, s * 3.668], 1.21, 1.14)
      stand.box('#ffc76d', [x * 9.625, 0.58, s * 4.167], [2.755, 1.807, 2.683])
    }
    stand.tube('#e64752', [0, 24, s * 3.734], 2.286, 2.283, 1.519, 12, [Math.PI / 2, 0, 0])
    stand.tube('#ffcf66', [0, 24, s * 4.534], 1.685, 1.681, 0.416, 12, [Math.PI / 2, 0, 0])
    stand.tube('#f05147', [0, 24, s * 4.827], 0.742, 0.732, 0.415, 8, [Math.PI / 2, 0, 0])
  }
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU,
      b = ((i + 1) / count) * TAU
    const p = (a: number, r: number, z: number): V3 => [Math.sin(a) * r, Math.cos(a) * r, z]
    for (const s of [-1, 1]) {
      const z = s * 1.418
      ring.beam(white, p(a, R, z), p(b, R, z), 0.453)
      ring.beam('#bc4b59', p(a, R - 0.981, z), p(b, R - 0.981, z), 0.286)
      ring.beam('#fff1bd', p(a, 0, z), p(a, R, z), 0.171)
      ring.beam('#f25348', p(a, R, z), p(b, R - 1, z), 0.078)
      ring.beam('#f25348', p(a, R - 1, z), p(b, R, z), 0.078)
      ring.beam(white, p(a, 5, z), p(b, R, z), 0.074)
      lights.beam('#ffca59', p(a, R - 1, z + s * 0.16), p(b, R - 1, z + s * 0.16), 0.089)
      for (let j = 0; j < 4; j++)
        lights.ball('#ffdc6e', p(a + ((b - a) * j) / 4, R - 0.07, z + s * 0.282), [0.15, 0.15, 0.15])
    }
    ring.beam(white, p(a, R, -1.5), p(a, R, 1.5), 0.323)
    const seat = new Kit(),
      c = ['#f75447', '#45cabe', '#ffbd33', '#e96b96'][i % 4]
    seat.box(c, [0, -2.17, 0], [2.302, 1.011, 2.345])
    seat.box(black, [0, -1.366, 0], [2.161, 1.371, 2.188])
    seat.box(c, [0, -0.645, 0], [2.538, 0.271, 2.632])
    for (const x of [-1, 1])
      for (const z of [-1, 1]) seat.box(white, [x * 1.057, -1.307, z * 1.094], [0.124, 1.177, 0.124])
    seat.box(white, [0, -0.303, 0], [0.299, 0.656, 0.299])
    const m = seat.mesh(undefined, false)
    m.position.set(...p(a, R, 0))
    rotor.add(m)
    seats.push(m)
  }
  rotor.add(ring.mesh(undefined, false), lights.mesh(unlit, false))
  rotor.position.y = 24
  wheel.add(stand.mesh(), rotor)
  wheel.position.set(wheelSite.x, elevation(wheelSite), wheelSite.z)
  wheel.rotation.y = -wheelSite.h
  return {
    wheel,
    update: (t: number) => {
      rotor.rotation.z = t * 0.106
      for (const seat of seats) seat.rotation.z = -rotor.rotation.z
    },
  }
}
