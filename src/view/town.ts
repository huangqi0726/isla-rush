import * as T from 'three/webgpu'
import { builtHeights } from '../core/city'
import { randomSeed, type V3, TAU } from '../core/math'
import { Batch, Kit, blend, canvasMap, shade } from './kit'
import type { ObjectMap } from '../core/objects'
const ink = '#222338',
  iron = '#585763',
  silver = '#94989a',
  cream = '#fff0cf',
  white = '#f5f6ec',
  rice = '#e2d5c2',
  bark = '#5e332e',
  red = '#dc3933',
  gold = '#ffca47',
  wood = '#a4623d',
  teal = '#2aa698',
  night = '#334059',
  lime = '#80ae48',
  rose = '#ff99ba'
const axis: V3 = [1.571, 0, 0]
const facades = ['#ad7357', '#cec8b2', '#a3bac1', '#c68b5f', '#889da9', '#ebd6be', '#68564c', '#918a89']
const commerce = [
  ['小春食堂', '焼き鳥', 'KOHARU', '#db4331'],
  ['つばめ珈琲', '喫茶店', 'TSUBAME', '#086a6b'],
  ['青空書店', '古本市', 'AOZORA', '#2574aa'],
  ['金色レコード', '音楽堂', 'VINYL', '#cd682b'],
  ['光のシネマ', '映画館', 'CINEMA', '#c63558'],
  ['海風ラジオ', '生放送', 'FM 84.0', '#0b848f'],
  ['桜通り百貨店', '桜通り', 'SAKURA', '#912b60'],
  ['夜空飯店', 'らーめん', 'YOZORA', '#ca3a2e'],
  ['港の焼鳥', '炭火焼', 'MINATO', '#ca3b2a'],
  ['すし海月', '寿司', 'UMITSUKI', '#133e4a'],
  ['そば処 山吹', '蕎麦', 'YAMABUKI', '#34284a'],
  ['こまち茶屋', 'お茶', 'KOMACHI', '#22644a'],
] as const
const jp = '"Yu Gothic",Meiryo,"Microsoft YaHei","Noto SC",sans-serif'
function ac(k: Kit, x: number, y: number, z: number) {
  k.box('#bdc0b2', [x, y, z], [1.341, 0.763, 0.537])
  k.tube(iron, [x - 0.152, y, z + 0.29], 0.327, 0.327, 0.068, 12, axis)
  for (let i = -2; i <= 2; i++) k.box(silver, [x - 0.151, y + i * 0.111, z + 0.339], [0.512, 0.029, 0.028])
  k.box(cream, [x + 0.411, y, z + 0.284], [0.231, 0.668, 0.076])
}
function vending() {
  const k = new Kit(),
    lit = new Kit()
  k.box(red, [0, 0.995, 0], [1.48, 2.154, 0.886])
  k.box(cream, [0, 1.434, 0.454], [1.341, 1.052, 0.069])
  lit.box('#c0effd', [0, 1.454, 0.497], [1.265, 0.93, 0.03])
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 7; i++) {
      const y = 1.146 + 0.313 * j,
        x = (i - 3) * 0.162
      k.tube([teal, red, gold, '#2977cb'][(j + i) % 4], [x, y, 0.558], 0.064, 0.063, 0.191, 7)
      k.tube(white, [x, y + 0.111, 0.558], 0.041, 0.041, 0.043, 6)
      k.box(night, [x, y - 0.139, 0.533], [0.152, 0.051, 0.044])
      lit.box('#72f7ff', [x, y - 0.132, 0.571], [0.097, 0.033, 0.027])
    }
  k.box(ink, [0, 0.268, 0.461], [1.174, 0.313, 0.113])
  k.box(iron, [0, 0.259, 0.527], [0.987, 0.16, 0.04])
  k.box(white, [0.427, 0.73, 0.445], [0.346, 0.37, 0.094])
  k.box(ink, [0.447, 0.725, 0.521], [0.243, 0.206, 0.081])
  k.box(white, [-0.234, 0.656, 0.464], [0.675, 0.067, 0.073], [0, 0, 0.236])
  return { k, lit }
}
function tree() {
  const k = new Kit(),
    rng = randomSeed(7801)
  k.tube(bark, [0, 1.563, 0], 0.156, 0.367, 4.28, 8, [0, 0, 0.114])
  for (let i = 0; i < 12; i++) {
    const t = i * 2.398,
      r = 1.523 + rng() * 0.82
    const a: V3 = [Math.cos(t) * r, 3.946 + 0.937 * Math.sin(i * 2.36) + rng() * 1.327, Math.sin(t) * r]
    k.beam(bark, [-0.126, 2.386, 0], a, 0.163)
    k.ball(blend('#e2749e', '#ffbcd5', rng()), a, [1.491, 1.088, 1.583], [0.14, t, 0.115], 1, 0.428)
    for (let n = 0; n < 6; n++) {
      const x = a[0] + (rng() - 0.5) * 2.77,
        z = a[2] + (rng() - 0.5) * 2.416
      k.ball(n % 2 ? '#ffb7d1' : '#ffdbdc', [x, a[1] + rng() * 0.716, z], [0.401, 0.39, 0.467], [0.24, t, 0.417])
    }
  }
  k.ball('#ffc8cd', [0, 5.981, 0], [2.479, 1.281, 2.295], [0, 0.034, 0.096], 1, 0.372)
  return k
}
function cablePole() {
  const k = new Kit()
  k.tube('#777079', [0, 4.816, 0], 0.132, 0.215, 11.111, 9)
  k.tube('#292335', [0, 1.237, 0], 0.237, 0.257, 2.46, 8)
  for (let i = 0; i < 4; i++) k.tube(gold, [0, 0.733 + i * 0.432, 0], 0.25, 0.275, 0.178, 8)
  for (const y of [8.46, 9.966]) {
    k.box(iron, [0, y, 0], [0.161, 0.152, 2.296])
    for (const f of [-1, 0, 1]) k.tube(white, [0, y + 0.161, 0.908 * f], 0.071, 0.082, 0.259, 7)
  }
  for (const f of [-1, 1]) {
    k.tube(silver, [0.194, 7.532, 0.421 * f], 0.337, 0.337, 1.062, 10)
    k.tube(iron, [0.194, 8.047, 0.421 * f], 0.351, 0.354, 0.127, 10)
  }
  k.box(white, [0, 4.128, 0.417], [0.313, 0.098, 1.04])
  k.box(ink, [0, 3.962, 0.853], [0.476, 0.243, 0.839])
  return k
}
function lantern(k: Kit, lit: Kit, x: number, y: number, z: number, i: number) {
  lit.tube(i % 3 ? '#ff512f' : '#ffce80', [x, y, z], 0.204, 0.21, 0.578, 10)
  for (const f of [-1, 1]) k.tube(ink, [x, y + f * 0.323, z], 0.167, 0.169, 0.071, 8)
  k.box(ink, [x, y, z + 0.209], [0.15, 0.036, 0.025])
  k.box(ink, [x, y + 0.046, z + 0.215], [0.031, 0.168, 0.026])
}
function home(i: number) {
  const k = new Kit(),
    lit = new Kit(),
    c = [rice, '#e3b387', '#bac6bd', '#a68267', '#e6cbab'][i]
  const roof = [night, '#526060', '#596780', '#4a4f59', '#82504b'][i]
  const h = i === 2 ? 9.3 : 6.8
  k.box('#77726b', [0, -1.18, 0], [9.192, 3.302, 9.751])
  k.box(c, [0, h * 0.5, 0], [8.964, h, 9.673], [0, 0, 0], 0.228)
  for (const f of [-1, 1]) {
    k.box(roof, [f * 2.475, h + 0.852, 0], [5.367, 0.417, 10.87], [0, 0, -0.409 * f])
    for (let j = 0; j < 10; j++)
      k.box(
        shade(roof, j % 2 ? 0.822 : 1.057),
        [f * (0.274 + j * 0.507), h + 2.062 - j * 0.219, 0],
        [0.54, 0.079, 10.984],
        [0, 0, -0.402 * f]
      )
    k.tri([-4.54, h, f * 4.84], [0, h + 1.986, f * 4.84], [4.54, h, f * 4.84], c)
    k.box(ink, [f * 4.127, h * 0.46, 4.863], [0.16, h + 0.583, 0.224])
    k.box(iron, [f * 4.95, h - 0.103, 0], [0.141, 0.139, 10.826])
    for (const j of [-2, 1.7]) {
      k.box('#465465', [f * 4.497, 4.469, j], [0.12, 1.578, 2.361])
      k.box(white, [f * 4.589, 4.469, j], [0.08, 1.619, 0.083])
      k.box(roof, [f * 4.665, 5.361, j], [0.712, 0.127, 2.724])
    }
  }
  k.box(roof, [0, h + 2.128, 0], [0.349, 0.156, 11.03])
  k.box(bark, [-2.846, 1.676, 4.84], [2.193, 3.144, 0.233])
  for (let l = 0; l < 9; l++) k.box(wood, [-3.68 + l * 0.213, 1.783, 4.981], [0.071, 2.591, 0.045])
  k.box(silver, [-2.822, 1.575, 5.076], [0.311, 0.092, 0.11])
  k.box(roof, [-2.817, 3.173, 5.189], [3.146, 0.157, 1.344], [0.109, 0, 0])
  for (const x of [-2.071, 1.978])
    for (let f = 0; f < (h > 8 ? 3 : 2); f++) {
      if (f === 0 && x < 0) continue
      const y = 1.95 + f * 2.621
      k.box(bark, [x, y, 4.918], [3.038, 2.186, 0.161])
      k.box('#456076', [x, y, 5.019], [2.911, 2.047, 0.113])
      if ((i + f) % 3 === 0) lit.box('#ffc894', [x + 0.618, y, 5.084], [1.341, 1.969, 0.033])
      for (const sx of [-1, 0, 1]) k.box(cream, [x + sx * 1.31, y, 5.111], [0.068, 2.119, 0.062])
      k.box(cream, [x, y + 0.482, 5.117], [2.997, 0.066, 0.061])
      k.box(roof, [x, y + 1.18, 5.257], [3.343, 0.124, 0.749], [0.107, 0, 0])
    }
  k.box(iron, [0, 3.564, 5.287], [7.717, 0.149, 0.874])
  k.box(iron, [0, 4.247, 5.741], [7.717, 0.092, 0.092])
  for (let j = 0; j < 21; j++) k.box(iron, [j * 0.378 - 3.76, 3.91, 5.741], [0.057, 0.674, 0.065])
  if (i === 0 || i === 3) {
    for (let j = 0; j < 3; j++)
      k.box([cream, teal, rose][j], [j * 0.79 - 1, 4.471, 5.725], [0.609, 0.922, 0.017], [0.037, 0, 0.035])
  }
  k.box('#5e645c', [1.484, 0.376, 5.252], [4.426, 0.817, 0.519])
  for (let x = 0; x < 7; x++)
    k.ball(
      x % 2 ? '#589337' : lime,
      [x * 0.634 - 0.348, 0.974, 5.252],
      [0.446, 0.543, 0.39],
      [0, x, 0.075],
      0,
      0.33
    )
  ac(k, 3.646, 0.721, 5.092)
  k.box(red, [-4.052, 1.589, 5.287], [0.516, 0.498, 0.343])
  k.tube(iron, [2.65, h + 1.928, -0.777], 0.033, 0.041, 4.361, 6)
  k.box(silver, [2.65, h + 4.022, -0.777], [1.793, 0.039, 0.042])
  for (const x of [-0.72, -0.36, 0, 0.36, 0.72]) k.box(silver, [2.65 + x, h + 4.019, -0.777], [0.032, 0.031, 0.889])
  return { k, lit }
}
const heights = [6.328, 0, 7.616, 5.004, 10.616, 6.438, 0, 7.349]
function shop(i: number, under = false) {
  const k = new Kit(),
    lit = new Kit(),
    w = under ? 4.213 : 5.784,
    h = under ? 9.33 : builtHeights[i],
    d = under ? 3.136 : 5.76
  const c = under ? '#603631' : facades[i],
    trim = commerce[i][3]
  k.box('#625757', [0, -1.037, 0], [w * 2, 2.688, d * 2 + 0.024])
  k.box(c, [0, h * 0.5, 0], [w * 2 - 0.22, h, d * 2], [0, 0, 0], 0.276)
  k.box(ink, [0, 2.153, d], [w * 2 - 0.212, 4.328, 0.217])
  k.box('#513636', [0, 1.776, d + 0.165], [w * 2 - 0.48, 3.465, 0.106])
  for (const x of [-1, 1]) {
    const hu = under ? 1.946 : 2.47
    lit.box(
      under ? '#ff973b' : i % 3 ? '#edbd82' : '#73a3a9',
      [x * w * 0.46, 1.856, d + 0.229],
      [w * 0.759, hu, 0.044]
    )
    for (let u = -2; u <= 2; u++)
      k.box(under ? bark : iron, [x * w * 0.46 + u * w * 0.18, 1.795, d + 0.303], [0.108, 2.933, 0.078])
    for (let j = 0; j < 3; j++) {
      const ex = x * w * 0.46 + (j - 1) * w * 0.258
      if (i % 3 === 1) {
        k.box(ink, [ex, 1.948, d + 0.279], [w * 0.222, 1.018, 0.03])
        for (let row = 0; row < 4; row++)
          lit.box('#fed998', [ex, 2.278 - 0.183 * row, d + 0.297], [w * (0.179 - 0.022 * row), 0.053, 0.028])
      } else if (i % 3 === 2) {
        for (let f = 0; f < 3; f++) {
          const h = 1.383 + f * 0.316
          k.box(bark, [ex, h, d + 0.281], [w * 0.246, 0.052, 0.041])
          for (let slot = 0; slot < 4; slot++)
            k.box(
              [wood, teal, red, bark, cream][(f + slot + j) % 5],
              [ex + 0.271 * (slot - 1.5), h + 0.137, d + 0.302],
              [0.217, 0.217, 0.052]
            )
        }
      } else {
        k.box(wood, [ex, 1.417, d + 0.294], [w * 0.159, 0.353, 0.164])
        k.tube(cream, [ex, 1.751, d + 0.399], 0.133, 0.11, 0.217, 7)
        k.box(ink, [ex, 2.271, d + 0.336], [0.382, 0.219, 0.217])
      }
    }
    k.box(wood, [x * w * 0.46, 1.137, d + 0.434], [w * 0.849, 0.216, 0.476])
    k.box(ink, [x * (w - 0.228), 2.142, d + 0.25], [0.361, 4.362, 0.619])
    k.box(cream, [x * (w - 0.228), 0.829, d + 0.578], [0.214, 0.941, 0.133])
  }
  k.box('#34304b', [0, 4.747, d + 0.213], [w * 2, 1.992, 0.554])
  if (under || i % 2 === 0) {
    for (let j = 0; j < 8; j++) {
      const x = (j - 3.5) * w * 0.239
      k.box(
        j % 2 ? shade(trim, 0.863) : trim,
        [x, 3.046, d + 0.313],
        [w * 0.228, 0.973, 0.058],
        [0.073, 0, 0.024 * Math.sin(j)]
      )
      k.box(cream, [x, 3.14, d + 0.374], [0.127, 0.459, 0.057], [0.091, 0, -0.32])
    }
    for (let j = 0; j < 6; j++) lantern(k, lit, (j - 2.5) * (w * 0.32), 3.157, d + 1.187, j + i)
  } else {
    for (let j = 0; j < 14; j++)
      k.box(j % 2 ? trim : white, [(j - 6.5) * (w / 7), 3.491, d + 0.827], [w / 7, 0.118, 1.643], [0.292, 0, 0])
  }
  k.box(ink, [0, 3.913, d + 0.664], [2 * w, 0.209, 1.441])
  lit.box('#fff4ae', [0, 3.788, d + 1.306], [w * 1.897, 0.065, 0.064])
  if (under) {
    k.box(ink, [0, 6.163, d + 0.157], [w * 2, 0.221, 0.371])
    for (let j = -8; j <= 8; j++) k.box('#965131', [j * 0.473, 7.517, d + 0.143], [0.172, 2.742, 0.193])
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++) k.box(wood, [s * 2.893, 0.217 + 0.399 * j, d + 0.694], [1.041, 0.377, 0.764])
    return { k, lit }
  }
  const floors = Math.floor((h - 5.268) / 3.396)
  const step = (h - 5.514) / floors
  const rng = randomSeed(i * 462 + 12)
  for (let f = 0; f < floors; f++) {
    const y = 5.731 + (f + 0.5) * step
    k.box(shade(c, 0.671), [0, y + step * 0.401, d + 0.091], [2 * w, 0.234, 0.491])
    for (let j = -1; j <= 1; j++) {
      const x = j * 3.324
      k.box(iron, [x, y, d + 0.073], [3.162, step * 0.681, 0.171])
      const bright = rng() > 0.407
      const tone = bright ? shade(i % 3 === 0 ? '#85b3d4' : '#ffdda0', 0.416 + rng() * 0.42) : '#395169'
      const pane = bright ? lit : k
      pane.box(tone, [x, y, d + 0.187], [2.977, step * 0.615, 0.086])
      k.box(silver, [x, y, d + 0.269], [0.08, step * 0.624, 0.051])
      k.box(iron, [x, y + 0.571, d + 0.256], [3.127, 0.113, 0.052])
    }
    for (const s of [-1, 1]) {
      k.box(iron, [s * (w - 0.083), y, -0.617], [0.093, step * 0.562, d * 1.375])
      k.box(rice, [s * w, y, 0.371], [0.108, step * 0.697, 0.185])
      k.box(ink, [s * w, y - step * 0.425, 0.841], [0.184, 0.171, 6.387])
    }
    if (f % 2 === 0) ac(k, 4.518, y - 0.868, d + 0.515)
  }
  k.box(cream, [0, h + 0.161, 0], [2 * w, 0.367, d * 2 + 0.329])
  k.box(iron, [0.253, h + 0.987, -1.134], [5.154, 2.137, 4.554])
  k.box(silver, [0.253, h + 2.114, -1.134], [5.462, 0.317, 4.842])
  if (i % 2 === 1) {
    k.tube(iron, [-3.53, h + 2.362, 3.084], 1.214, 1.146, 2.095, 12)
    k.tube(rice, [-3.53, h + 3.474, 3.084], 0.321, 1.39, 0.485, 12)
    for (const s of [-1, 1]) k.box(iron, [-3.53 + s * 0.794, h + 0.989, 3.08], [0.119, 2.346, 0.149])
  }
  k.box(cream, [0, h - 0.238, d + 0.143], [w * 2 - 0.844, 0.259, 0.44])
  const depth = heights[i]
  if (depth) {
    k.box(ink, [-w + 0.586, 6.239 + depth * 0.5, d + 1.168], [0.542, depth, 2.132])
    for (let n = 0; n < 2; n++)
      k.box(iron, [-w + 0.575, n ? 6.214 + depth : 6.217, d + 0.917], [0.762, 0.114, 2.513])
  } else {
    k.tube(trim, [-w + 0.586, 8.031, d + 1.579], 1.46, 1.46, 0.632, 24, [0, 0, 1.571])
    lit.tube(cream, [-w + 0.586, 8.031, d + 1.579], 1.191, 1.191, 0.644, 24, [0, 0, 1.571])
    k.tube(trim, [-w + 0.586, 8.031, d + 1.579], 0.734, 0.736, 0.657, 18, [0, 0, 1.571])
    k.box(ink, [-w + 0.586, 8.031, d + 0.322], [0.413, 0.421, 0.887])
  }
  return { k, lit }
}

export function localModels() {
  const kit: Record<string, Kit> = {},
    emission: Record<string, Kit> = {}
  const put = (key: string, p: { k: Kit; lit: Kit }) => {
    kit[key] = p.k
    emission[key] = p.lit
  }
  for (let i = 0; i < 5; i++) put('home' + i, home(i))
  for (let i = 0; i < 8; i++) put('shoten' + i, shop(i))
  for (let i = 0; i < 4; i++) put('izakaya' + i, shop(i + 8, true))
  put('vending', vending())
  kit.sakura = tree()
  kit.cablePole = cablePole()
  emission.cablePole = new Kit().box('#ffecad', [0, 3.904, 0.858], [0.383, 0.144, 0.817])
  kit.cityPot = new Kit()
    .tube(wood, [0, 0.308, 0], 0.419, 0.318, 0.729)
    .ball(lime, [0, 0.946, 0], [0.528, 0.661, 0.54], [0, 0, 0.142], 1, 0.327)
    .ball('#5b9a40', [0.262, 1.034, 0.142], [0.362, 0.449, 0.47])
  return { kit, emission }
}

function typography() {
  return canvasMap(1536, 2048, c => {
    for (const [n, [name, blade, roman, col]] of commerce.entries()) {
      c.save()
      c.translate((n % 3) * 512, Math.floor(n / 3) * 512)
      c.fillStyle = ink
      c.fillRect(0, 0, 512, 512)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      // Each cell combines a textile shop fascia, a two-sided blade sign
      // and a separate printed upper-storey advertisement.
      c.fillStyle = col
      c.fillRect(1, 1, 393, 105)
      c.fillStyle = cream
      c.fillRect(6, 6, 383, 95)
      c.fillStyle = n % 2 ? cream : col
      c.fillRect(10, 10, 375, 87)
      c.fillStyle = n % 2 ? col : cream
      c.font = '900 54px ' + jp
      c.fillText(name, 194, 46, 342)
      c.font = 'bold 15px sans-serif'
      c.fillText(roman + '    •    ' + String(n + 1).padStart(2, '0'), 194, 81)
      c.fillStyle = cream
      c.fillRect(404, 2, 108, 508)
      c.fillStyle = col
      c.fillRect(410, 8, 96, 496)
      const chars = Array.from(blade)
      c.fillStyle = cream
      c.font = '1000 74px ' + jp
      chars.forEach((s, i) => c.fillText(s, 457, 119 + (319 * (i + 0.5)) / chars.length, 88))
      c.beginPath()
      c.arc(458, 64, 33, 0, TAU)
      c.fill()
      c.fillStyle = col
      c.font = 'bold 38px ' + jp
      c.fillText(name[0], 458, 64)
      c.fillStyle = '#ffc13a'
      c.font = '900 33px sans-serif'
      c.fillText(['1F', '3F', '本店', 'LP', '5F', 'FM', '7F', '営業中'][n % 8], 458, 472, 79)
      c.fillStyle = col
      c.fillRect(1, 121, 393, 233)
      c.save()
      c.beginPath()
      c.rect(0, 120, 394, 234)
      c.clip()
      const aa = n % 2 ? '#81ffdf' : '#ffd351'
      c.fillStyle = aa
      c.beginPath()
      c.arc(105, 226, 87, 0, TAU)
      c.fill()
      if (n % 3 === 1) {
        c.fillStyle = ink
        c.beginPath()
        c.arc(103, 227, 72, 0, TAU)
        c.fill()
        c.lineWidth = 3
        c.strokeStyle = '#826e99'
        for (let j = 0; j < 5; j++) {
          c.beginPath()
          c.arc(103, 227, 33 + j * 7, 0, TAU)
          c.stroke()
        }
        c.fillStyle = col
        c.beginPath()
        c.arc(103, 227, 24, 0, TAU)
        c.fill()
      } else if (n % 3 === 2) {
        c.fillStyle = cream
        c.beginPath()
        c.moveTo(-31, 350)
        c.lineTo(93, 154)
        c.lineTo(228, 350)
        c.fill()
        c.fillStyle = '#28799c'
        c.beginPath()
        c.moveTo(-29, 338)
        c.lineTo(68, 192)
        c.lineTo(89, 215)
        c.lineTo(115, 192)
        c.lineTo(224, 345)
        c.fill()
      } else {
        c.fillStyle = ink
        c.beginPath()
        c.arc(102, 238, 70, 0, Math.PI)
        c.fill()
        c.fillStyle = col
        c.fillRect(25, 225, 154, 14)
        c.lineWidth = 5
        c.strokeStyle = ink
        for (let j = 0; j < 3; j++) {
          c.beginPath()
          c.moveTo(80 + 21 * j, 214)
          c.bezierCurveTo(57 + 21 * j, 193, 92 + 21 * j, 182, 80 + 21 * j, 160)
          c.stroke()
        }
      }
      c.fillStyle = cream
      c.font = 'italic 900 44px sans-serif'
      c.fillText(roman, 289, 191, 181)
      c.font = '900 41px ' + jp
      c.fillText(blade, 289, 246, 166)
      c.fillStyle = aa
      c.fillRect(218, 283, 144, 7)
      c.font = '900 17px sans-serif'
      c.fillText('T O K I W A   /   0' + (n + 1), 287, 319, 163)
      c.restore()
      c.fillStyle = '#f6c152'
      c.fillRect(0, 370, 393, 141)
      c.fillStyle = ink
      c.font = '900 47px ' + jp
      c.fillText('営業中', 198, 423)
      c.font = '900 26px sans-serif'
      c.fillText('11:00   –   23:30', 198, 474)
      c.restore()
    }
  })
}
function lettering(n: number) {
  const geom = new T.BufferGeometry(),
    xyz: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const slab = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    dir: number,
    rect: [number, number, number, number]
  ) => {
    const base = xyz.length / 3
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      xyz.push(x + (a - 0.5) * w * Math.cos(dir), y + (b - 0.5) * h, z - (a - 0.5) * w * Math.sin(dir))
      uv.push(
        ((n % 3) * 512 + rect[0] + a * rect[2]) / 1536,
        1 - (Math.floor(n / 3) * 512 + rect[1] + (1 - b) * rect[3]) / 2048
      )
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const under = n >= 8,
    d = under ? 3.136 : 5.76
  slab(0, 4.86, d + 0.536, under ? 7.763 : 10.888, 1.866, 0, [2, 2, 388, 101])
  if (!under) {
    if (heights[n])
      for (const side of [-1, 1])
        slab(
          -5.198 + side * 0.279,
          6.239 + heights[n] * 0.5,
          d + 1.168,
          2.13,
          heights[n] - 0.071,
          (side * Math.PI) / 2,
          [406, 5, 103, 501]
        )
    if (n !== 0 && n !== 3 && n !== 5)
      slab(0.698, builtHeights[n] - 3.282, d + 0.949, 8.681, 5.343, 0, [3, 123, 386, 226])
  } else slab(-1.22, 1.771, d + 0.38, 1.294, 0.52, 0, [3, 374, 386, 133])
  geom.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  geom.computeBoundingSphere()
  return geom
}
export function streetType(scene: T.Scene, map: ObjectMap) {
  const mat = new T.MeshBasicMaterial({ map: typography() })
  const signs = commerce.map((_, i) => new Batch(lettering(i), mat, i >= 8 ? 111 : 188, false, false))
  for (const p of map.props) {
    const n = p.kind.startsWith('shoten')
      ? Number(p.kind.slice(6))
      : p.kind.startsWith('izakaya')
        ? 8 + Number(p.kind.slice(7))
        : -1
    if (n >= 0) signs[n].add([p.x, p.y, p.z], -p.h, [p.s, p.s * (p.vertical ?? 1), p.s])
  }
  for (const b of signs) b.build(scene)
  return signs
}
