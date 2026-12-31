import * as T from 'three/webgpu'
import { Batch, Kit, blend, canvasMap, shade, type Paint } from './kit'
import { randomSeed, TAU, type V3, mod, type Point } from '../core/math'
import type { ObjectMap } from '../core/objects'
import { Facade, awning } from './facade'
import { marquee, displayInterior, glazing } from './facade-display'

const coal = '#24273d',
  iron = '#445066',
  glass = '#293b56',
  white = '#ecf0df',
  warm = '#ffebaa',
  gold = '#ffbb3c',
  melon = '#fc5d66',
  mint = '#57ffe0'
export const towerHeight = [38, 57, 71, 98, 35, 52, 108, 88, 61, 40, 77, 31]
const colors = [
  '#e4a184',
  '#67869b',
  '#bd726d',
  '#3e6884',
  '#eab692',
  '#8f8b94',
  '#487897',
  '#455774',
  '#9885a0',
  '#729295',
  '#797386',
  '#d8b693',
]
const lights = [
  '#ff6564',
  '#5ac2ff',
  '#fbc43d',
  '#74f3fc',
  '#7bf4bd',
  '#ff68a9',
  '#68bfff',
  '#fa61c5',
  '#ed8e60',
  '#83f0e7',
  '#978aff',
  '#ffca63',
]
const names = [
  '朝の珈琲',
  '星海書店',
  '月光シネマ',
  '風のホテル',
  'みどり茶房',
  '花火食堂',
  '青いガレージ',
  '港ラジオ',
  '夕日百貨店',
  '中央駅',
  '海風劇場',
  '七番商店',
]
function tower(i: number) {
  const k = new Kit(),
    lit = new Kit(),
    h = towerHeight[i],
    c = colors[i],
    trim = lights[i],
    rng = randomSeed(3063 + i)
  const classic = i % 4 === 0,
    hotel = i % 3 === 2
  // A street-level arcade with display windows and striped fabric, and a stepped silhouette above.
  k.box('#584c55', [0, -0.71, 0], [26.561, 2.321, 24.7])
  k.box(coal, [0, 3.324, 0], [25.99, 6.519, 23.99])
  k.box(c, [0, h / 2 + 2.894, 0], [25.46, h - 5.789, 23.42], [0, 0, 0], 0.261)
  k.box(white, [0, 6.761, 0], [26.428, 0.439, 24.399])
  k.box(shade(c, 0.61), [0, h + 0.358, 0], [26.11, 0.815, 24.112])
  k.box(c, [0, h + 1.804, 1.46], [20.584, 3.124, 16.432])
  k.box(iron, [4.265, h + 4.593, -0.982], [7.195, 2.727, 8.674])
  // The central roof covers both sides of the tower.
  if (i === 3 || i === 6 || i === 7) {
    k.box(iron, [0, h + 6.437, 0], [16.778, 11.116, 14.115])
    k.box(c, [0, h + 12, 0], [12.49, 4.27, 11.036])
    lit.box(trim, [0, h + 11.939, 0], [16.926, 0.634, 14.264])
    for (let n = -2; n <= 2; n++) k.box(white, [n * 2.951, h + 7.186, 0], [0.417, 8.76, 14.243])
  } else {
    for (const z of [-4.67, 1.29]) {
      k.tube(iron, [-4.636, h + 4.179, z], 1.998, 1.998, 2.168, 8)
      k.tube(coal, [-4.636, h + 5.31, z], 1.851, 1.851, 0.239, 8)
    }
  }
  for (const side of [-1, 1]) {
    const front = side === 1 ? 'front' : 'rear'
    const window = new Facade(k, 12, front),
      strip = new Facade(lit, 12, front)
    for (const x of [-10, -5, 0, 5, 10]) {
      window.panel(iron, x, 2.71, 0.046, 4.75, 4.119)
      window.glass(blend(glass, c, 0.318), x, 2.621, 0.136, 4.434, 3.867)
      for (const s of [-1, 1]) k.box(coal, [x + s * 2.27, 2.523, side * 12.263], [0.194, 4.099, 0.155])
      window.panel(white, x, 2.581, 0.202, 0.071, 3.951)
      strip.panel(rng() < 0.5 ? trim : warm, x, 4.403, 0.274, 4.1, 0.113)
    }
    k.box('#504353', [0, 5.451, side * 12.22], [25.896, 1.72, 0.471])
    k.box(white, [0, 4.47, side * 12.73], [25.816, 0.214, 1.736])
    lit.box(trim, [0, 4.347, side * 13.556], [25.751, 0.082, 0.096])
    if (classic || hotel) awning(k, 0, 4.524, side * 12.912, 24.85, side * 1.449, 0.508, 17, white, trim, hotel)
    else
      for (const x of [-9.593, -4.844, 4.844, 9.593]) {
        window.panel(iron, x, 5.479, 0.472, 3.677, 1.327)
        for (let j = -1; j <= 1; j++) window.panel(coal, x, 5.479 + j * 0.277, 0.491, 3.247, 0.109)
      }
    const flank = new Facade(k, 13, side === 1 ? 'right' : 'left')
    for (const z of [-9, -3, 3, 9]) {
      flank.panel(iron, z, 3.414, 0.046, 5.174, 4.615)
      flank.glass(glass, z, 3.411, 0.093, 4.691, 4.087)
      flank.panel(iron, z, 3.411, 0.134, 0.117, 4.105)
      flank.panel(white, z, 4.616, 0.139, 4.651, 0.114)
      k.box(c, [side * 13.09, 3.421, z + 2.422], [0.254, 5.857, 0.239])
    }
    const roof = 8.331 + rng() * 10
    k.tube(iron, [side * 6.743, h + roof * 0.5, 3.414], 0.097, 0.311, roof, 6)
    lit.ball('#ff3563', [side * 6.743, h + roof, 3.414], [0.286, 0.463, 0.286])
  }
  const storeys = Math.floor((h - 7) / 3.778)
  for (let face = 0; face < 4; face++) {
    const t = (face * TAU) / 4,
      cs = Math.cos(t),
      sn = Math.sin(t)
    const half = face % 2 ? 11.71 : 12.73,
      edge = face % 2 ? 12.73 : 11.71
    const p = (x: number, y: number, bias = 0.095): V3 => [
      cs * x + sn * (edge + bias),
      y,
      cs * (edge + bias) - sn * x,
    ]
    const line = (mesh: Kit, x: number, y: number, w: number, l: number, depth: number, a: Paint, b: Paint = a) => {
      mesh.quad(
        p(x - w / 2, y - l / 2, depth),
        p(x + w / 2, y - l / 2, depth),
        p(x + w / 2, y + l / 2, depth),
        p(x - w / 2, y + l / 2, depth),
        a,
        a,
        b,
        b
      )
    }
    const columns = i % 2 ? 6 : 5,
      spacing = (2 * half - 1.169) / columns
    const paneW = spacing * (classic ? 0.719 : hotel ? 0.768 : 0.941),
      paneH = classic ? 2.45 : 3.106
    for (let j = 0; j < storeys; j++) {
      const y = 8.986 + (j * (h - 7)) / storeys
      if (!classic) line(k, 0, y, half * 2, paneH + 0.184, 0.041, coal)
      if (hotel && j % 2 === 0) k.box(shade(c, 0.81), p(0, y - 1.625, 0.414), [half * 2, 0.214, 1.344], [0, t, 0])
      for (let q = 0; q < columns; q++) {
        const x = (q - (columns - 1) * 0.5) * spacing,
          brightness = rng()
        const tint = blend('#253454', i % 2 ? '#8ed1dc' : '#c8aac7', 0.12 + brightness * 0.37 + (0.24 * y) / h)
        if (brightness > 0.782) {
          const lamp = rng() > 0.74 ? trim : warm
          line(lit, x, y, paneW, paneH, 0.097, shade(lamp, 0.357), shade(lamp, 0.915))
        } else line(k, x, y, paneW, paneH, 0.098, shade(tint, 0.621), tint)
        if (j < 4 || classic) {
          line(k, x, y, 0.082, paneH, 0.137, iron)
          line(k, x, y + 0.756, paneW, 0.081, 0.138, iron)
          if (j < 3) {
            if (brightness > 0.782)
              line(k, x - paneW * 0.339, y, paneW * 0.104, paneH, 0.119, shade(iron, 0.53), iron)
            else
              k.quad(
                p(x - 0.451 * paneW, y - 0.313 * paneH, 0.122),
                p(x - 0.271 * paneW, y - 0.313 * paneH, 0.122),
                p(x + 0.216 * paneW, y + 0.493 * paneH, 0.122),
                p(x + 0.035 * paneW, y + 0.493 * paneH, 0.122),
                shade(tint, 0.951),
                tint,
                shade(tint, 1.582),
                shade(tint, 1.537)
              )
          }
        }
      }
    }
    for (const u of [-1, 1]) {
      k.box(white, p(u * (half - 0.26), h * 0.5 + 3.483, 0.148), [0.406, h - 6.781, 0.367], [0, t, 0])
      if (i % 2 || i === 6)
        lit.box(trim, p(u * (half - 0.26), h * 0.5 + 3.483, 0.373), [0.168, h - 7.441, 0.106], [0, t, 0])
    }
    lit.box(trim, p(0, h + 0.164, 0.386), [2 * half, 0.25, 0.264], [0, t, 0])
    if (classic)
      for (let q = 1; q < columns; q++)
        k.box(
          shade(c, 0.77),
          p((q - columns * 0.5) * spacing, h * 0.5 + 3.441, 0.321),
          [0.473, h - 6.527, 0.413],
          [0, t, 0]
        )
  }
  return { k, lit }
}
function needle() {
  // A red-and-ivory lattice lookout with a pair of glazed decks.
  const k = new Kit(),
    lit = new Kit(),
    vermillion = '#de4025',
    yellow = '#ffcb63'
  const levels = [0, 6, 14, 23, 32, 43, 54, 66, 77, 88, 99, 112, 123, 134, 144, 153, 161, 169]
  const width = (n: number) => 3.514 + 21.431 * Math.exp(-n * 0.031) - 0.016 * Math.max(0, n - 95)
  for (let face = 0; face < 4; face++) {
    const t = (face * TAU) / 4
    const p = (u: number, y: number): V3 => {
      const r = width(y)
      return [r * (Math.cos(t) * u + Math.sin(t)), y, r * (-Math.sin(t) * u + Math.cos(t))]
    }
    for (let i = 0; i < levels.length - 1; i++) {
      const lo = levels[i],
        hi = levels[i + 1],
        beam = lo < 67 ? 1.418 : 0.681
      const color = i < 6 || Math.floor(i / 2) % 2 ? vermillion : white
      k.beam(color, p(-1, lo), p(-1, hi), beam)
      k.beam(color, p(-1, hi), p(1, hi), beam * 0.561)
      if (i > 2) {
        for (const j of [-1, 1]) k.beam(color, p(j, lo), p(-j, hi), beam * 0.346)
      } else
        for (const j of [-1, 1]) {
          k.beam(color, p(j, lo), p(j * 0.661, hi), beam * 0.56)
          k.beam(color, p(j * 0.773, lo), p(j, hi), beam * 0.312)
        }
      if (i < 12) lit.beam(i < 6 ? '#ff751e' : color, p(-1.038, lo), p(-1.038, hi), 0.25)
    }
  }
  k.box('#b35b43', [0, 6, 0], [38.56, 15.624, 38.2])
  for (const [y, w] of [
    [74, 31],
    [146, 14],
  ]) {
    k.box(vermillion, [0, y, 0], [w, 9.819, w])
    k.box(glass, [0, y, 0], [w + 0.26, 6.471, w + 0.26])
    for (const f of [-1, 1]) {
      k.box(white, [0, y + f * 4.865, 0], [w + 0.831, 0.249, w + 0.83])
      lit.box(yellow, [0, y + f * 3.57, 0], [w + 0.413, 0.536, w + 0.422])
      for (let j = 0; j < 12; j++) {
        const v = ((j + 0.5) / 12 - 0.5) * w
        for (const t of [-1, 1]) {
          lit.box('#ffe295', [v, y + 1.487 * f, t * (w * 0.5 + 0.212)], [w * 0.074, 2.463, 0.081])
          lit.box('#ffe295', [t * (w * 0.5 + 0.212), y + 1.487 * f, v], [0.081, 2.463, w * 0.074])
        }
      }
    }
  }
  for (let j = 0; j < 8; j++)
    k.tube(j % 2 ? white : vermillion, [0, 170 + j * 4.325, 0], 1.78 - j * 0.201, 2.01 - j * 0.207, 4.419, 12)
  lit.ball(melon, [0, 202, 0], [0.73, 0.975, 0.717])
  return { k, lit }
}

export function metroProps() {
  const kit: Record<string, Kit> = {},
    emission: Record<string, Kit> = {}
  for (let i = 0; i <= 12; i++) {
    const name = i === 12 ? 'needle' : 'tower' + i
    const model = i === 12 ? needle() : tower(i)
    kit[name] = model.k
    emission[name] = model.lit
  }
  kit.railPier = new Kit()
    .box(iron, [0, 5.244, 0], [1.646, 12.341, 2.214])
    .box('#728394', [0, 10.437, 0], [4.436, 1.24, 2.535])
    .box(coal, [0, 0.595, 0], [1.884, 1.782, 2.568])
  kit.hydrant = new Kit()
    .tube('#be363a', [0, 0.413, 0], 0.176, 0.228, 0.941)
    .tube(white, [0, 0.808, 0], 0.194, 0.19, 0.075)
    .ball('#e8423e', [0, 0.966, 0], [0.195, 0.148, 0.196])
    .tube(melon, [0, 0.661, 0], 0.098, 0.099, 0.699, 8, [0, 0, Math.PI / 2])
  kit.seat = new Kit()
    .box(iron, [0, 0.276, 0], [2.42, 0.536, 0.764])
    .box('#b47753', [0, 0.58, 0], [2.547, 0.184, 0.879])
    .box('#a55538', [0, 0.991, -0.367], [2.447, 0.597, 0.153], [-0.172, 0, 0])
  kit.planter = new Kit()
    .box('#697581', [0, 0.361, 0], [4.643, 0.818, 1.585])
    .box(white, [0, 0.755, 0], [4.748, 0.175, 1.661])
    .box('#493b40', [0, 0.859, 0], [4.421, 0.114, 1.401])
  kit.metroLamp = new Kit()
    .tube(coal, [0, 3.355, 0], 0.074, 0.15, 6.973)
    .tube(iron, [0, 0.379, 0], 0.25, 0.327, 0.789)
    .beam(iron, [0, 6.69, 0], [0, 7.339, 2.618], 0.126)
    .box(coal, [0, 7.343, 2.899], [0.611, 0.243, 1.588])
    .box(melon, [-0.706, 4.599, 0], [1.007, 2.314, 0.101])
    .box(white, [-0.704, 4.934, 0], [0.781, 0.316, 0.142], [0, 0, -0.31])
    .box(white, [-0.704, 4.389, 0], [0.781, 0.316, 0.142], [0, 0, -0.31])
  emission.metroLamp = new Kit().box('#e3faff', [0, 7.194, 2.899], [0.523, 0.081, 1.381])
  kit.busStop = new Kit()
    .box(iron, [0, 1.569, -0.915], [5.744, 3.172, 0.192])
    .box('#60718d', [0, 1.596, -0.788], [5.44, 2.316, 0.103])
    .box('#514861', [0, 3.27, 0], [6.081, 0.211, 2.036])
    .box('#ef934d', [0, 0.561, 0], [4.74, 0.246, 0.725])
  emission.busStop = new Kit()
    .box(mint, [0, 3.247, 1.035], [5.941, 0.151, 0.061])
    .box('#f4ca78', [-1.852, 1.686, -0.669], [1.409, 1.814, 0.078])
  for (const s of [-1, 1]) {
    kit.busStop
      .box(coal, [s * 2.72, 1.611, 0], [0.147, 3.217, 0.169])
      .box(iron, [s * 2.171, 0.246, 0], [0.271, 0.491, 0.456])
  }
  const trees = (kit.cityTree = new Kit().tube('#5c3541', [0, 2.7, 0], 0.133, 0.293, 5.75))
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5,
      x = Math.sin(a) * 1.126,
      z = Math.cos(a) * 1.126
    trees.beam('#593b37', [0, 2.458, 0], [x, 4.582, z], 0.132)
    trees.ball(
      j % 2 ? '#709f48' : '#9fb943',
      [x, 4.985 + Math.sin(j) * 0.493, z],
      [1.392, 1.426, 1.448],
      [0, a, 0.26],
      1,
      0.334
    )
  }
  trees.ball('#9dbe54', [0, 6.171, 0], [1.88, 1.669, 1.89], [0, 0, 0], 1, 0.334)
  return { kit, emission }
}

function signboard(i: number) {
  const map = canvasMap(768, 164, c => marquee(c, names[i], i, lights[i]))
  return new T.MeshBasicMaterial({ map })
}
// Draw shop interiors at atlas resolution. Each front has a different window rhythm,
// merchandise, pendant lamps and a doorway. One instanced plane covers a full arcade.
function shopWindows(variant: number) {
  const tex = canvasMap(1024, 176, c => {
    const rng = randomSeed(151 + variant)
    c.fillStyle = '#241f34'
    c.fillRect(0, 0, 1024, 176)
    for (let bay = 0; bay < 5; bay++) {
      const x = bay * 207,
        door = bay === 2,
        tone = lights[variant]
      c.save()
      c.beginPath()
      c.rect(x, 0, 193, 176)
      c.clip()
      const bg = c.createLinearGradient(0, 0, 0, 176)
      bg.addColorStop(0, variant % 2 ? '#445272' : '#966355')
      bg.addColorStop(0.49, variant % 2 ? '#33395b' : '#5e3c42')
      bg.addColorStop(1, '#1e2137')
      c.fillStyle = bg
      c.fillRect(x, 0, 193, 176)
      for (let j = 0; j < 3; j++) {
        const a = x + 31 + 65 * j,
          b = 18 + rng() * 19
        c.fillStyle = '#1c1d33'
        c.fillRect(a, 0, 3, b)
        c.fillStyle = '#ffd081'
        c.beginPath()
        c.arc(a, b, 9, Math.PI, 2 * Math.PI)
        c.fill()
        c.fillStyle = '#fff5b7'
        c.fillRect(a - 11, b, 22, 3)
        const light = c.createRadialGradient(a, b, 2, a, b, 48)
        light.addColorStop(0, '#ffeda6a1')
        light.addColorStop(1, '#ff906100')
        c.fillStyle = light
        c.fillRect(a - 48, b - 48, 96, 96)
      }
      if (!door && !displayInterior(c, variant, x, bay, tone)) {
        const shelves = variant % 3 === 1 || variant >= 8
        if (shelves) {
          for (let row = 0; row < 3; row++) {
            const y = 86 + row * 27
            c.fillStyle = '#c97446'
            c.fillRect(x + 9, y, 173, 4)
            for (let j = 0; j < 13; j++) {
              const h = 9 + rng() * 14
              c.fillStyle = ['#71d9d2', '#c98543', '#bf4652', '#eaca74', '#6393cb', '#efe6cd'][
                Math.floor(rng() * 6)
              ]
              c.fillRect(x + 13.7 + j * 13, y - h, 8.1, h)
            }
          }
        } else {
          c.fillStyle = '#291f2d'
          c.fillRect(x + 13, 51, 71, 49)
          c.fillRect(x + 96, 51, 70, 49)
          c.fillStyle = tone
          for (let j = 0; j < 4; j++) {
            c.fillRect(x + 22, 58 + j * 10, 51 - j * 3, 3)
            c.fillRect(x + 104, 58 + j * 10, 52, 3)
          }
          c.fillStyle = '#9d5938'
          c.fillRect(x + 4, 136, 181, 38)
          c.fillStyle = '#f1a65a'
          c.fillRect(x + 4, 129, 179, 7)
          for (let j = 0; j < 4; j++) {
            c.fillStyle = j === 0 ? tone : '#f5e1b9'
            c.fillRect(x + 12 + j * 40, 116, 17, 12)
          }
        }
      } else if (door) {
        c.fillStyle = '#11303f99'
        c.fillRect(x, 0, 193, 176)
        c.fillStyle = '#201f34'
        c.fillRect(x + 48, 61, 97, 35)
        c.textAlign = 'center'
        c.fillStyle = tone
        c.font = '900 23px sans-serif'
        c.fillText('OPEN', x + 96, 87)
        c.fillStyle = '#ffe8ab'
        c.fillRect(x + 80, 103, 3, 23)
        c.fillRect(x + 109, 103, 3, 23)
      }
      glazing(c, x)
      c.fillStyle = '#bbecff1f'
      c.beginPath()
      c.moveTo(x + 103, 0)
      c.lineTo(x + 158, 0)
      c.lineTo(x + 46, 174)
      c.lineTo(x - 14, 174)
      c.fill()
      c.fillStyle = '#22263c'
      c.fillRect(x + 94, 0, 6, 176)
      c.fillRect(x, 41, 193, 6)
      c.restore()
    }
  })
  return new T.MeshBasicMaterial({ map: tex })
}
export function shopBatches(scene: T.Scene, map: ObjectMap) {
  const signs = colors.map((_, i) => new Batch(new T.PlaneGeometry(8.34, 1.797), signboard(i), 165, false, false))
  const windows = colors.map(
    (_, i) => new Batch(new T.PlaneGeometry(24.655, 3.814), shopWindows(i), 111, false, false)
  )
  for (const p of map.props)
    if (p.kind.startsWith('tower')) {
      const i = Number(p.kind.slice(5)),
        w = 12.493 * p.s
      for (const s of [-1, 1]) {
        const depth = 12.367 * p.s
        windows[i].add(
          [p.x - s * Math.sin(p.h) * depth, p.y + 2.446 * p.s * (p.vertical ?? 1), p.z + s * Math.cos(p.h) * depth],
          -p.h + (s < 0 ? Math.PI : 0),
          [p.s, p.s * (p.vertical ?? 1), 1]
        )
      }
      for (const s of [-1, 1])
        signs[i].add(
          [p.x - s * Math.sin(p.h) * w, p.y + 5.491 * p.s * (p.vertical ?? 1), p.z + s * Math.cos(p.h) * w],
          -p.h + (s < 0 ? Math.PI : 0),
          [p.s, p.s * (p.vertical ?? 1), 1]
        )
    }
  for (const b of [...signs, ...windows]) b.build(scene)
  return [...signs, ...windows]
}

function trainCar(first: boolean) {
  const k = new Kit()
  k.bevel(white, [0, 1.718, 0], [3.062, 3.267, 11.889], 0.379)
  k.bevel('#22273f', [0, 2.022, 0], [3.084, 1.672, 11.923], 0.217)
  k.box('#33877b', [0, 0.965, 0], [3.094, 0.437, 11.741])
  k.box('#e99825', [0, 0.762, 0], [3.12, 0.134, 11.794])
  for (const f of [-1, 1])
    for (const z of [-3.88, 0.379, 3.789]) {
      k.box(iron, [f * 1.556, 1.884, z], [0.087, 2.931, 1.17])
      k.box('#85bebe', [f * 1.615, 2.186, z], [0.063, 1.073, 0.963])
      k.box(coal, [f * 1.673, 1.818, z], [0.04, 2.744, 0.083])
    }
  k.box(iron, [0, 3.453, 0], [1.897, 0.31, 6.834])
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      k.box('#93cfd1', [s * 1.553, 2.14, i * 1.486], [0.031, 1.222, 1.192])
      k.box(coal, [s * 1.574, 2.14, i * 1.486], [0.028, 1.223, 0.052])
    }
    for (const z of [-3.913, 3.913]) k.box(iron, [s * 1.067, 0, z], [0.492, 0.57, 2.053])
    if (first) k.box(gold, [s * 0.814, 0.821, 5.978], [0.532, 0.18, 0.094])
  }
  return k.mesh()
}
export function metroLine() {
  const structures: T.Object3D[] = []
  for (let j = 0; j < 12; j++) {
    const k = new Kit(),
      x = 157,
      z = 1940 - 770 + (j + 0.5) * 128
    k.box('#456961', [0, -0.274, 0], [4.786, 1.429, 128.18])
    for (const side of [-1, 1]) {
      k.box('#24483e', [side * 2.4, -1.05, 0], [0.331, 0.217, 128.12])
      for (let i = 0; i < 32; i++) {
        const d = -64 + 4 * i
        for (const f of [-1, 1])
          k.beam(
            '#70a18c',
            [side * 2.421, -0.361 + f * 0.656, d],
            [side * 2.422, -0.361 - f * 0.656, d + 3.981],
            0.153
          )
      }
      k.box('#5b5552', [side * 1.31, 6.224, 0], [0.053, 0.053, 128])
    }
    for (let j = 0; j < 4; j++) {
      k.box(iron, [2.193, 3.511, j * 32 - 64], [0.178, 7.957, 0.18])
      k.box(iron, [0, 6.682, j * 32 - 64], [4.584, 0.121, 0.13])
    }
    for (const f of [-1, 1]) {
      k.box(iron, [f * 1.071, 0.512, 0], [0.192, 0.261, 128.112])
      k.box(white, [f * 2.424, 0.516, 0], [0.241, 0.871, 128.112])
      k.box(melon, [f * 2.546, 0.594, 0], [0.075, 0.261, 128.112])
    }
    for (let i = 0; i < 64; i++) k.box(coal, [0, 0.424, -63.77 + i * 2], [3.63, 0.136, 0.17])
    const m = k.mesh()
    m.position.set(x, 18.813, z)
    structures.push(m)
  }
  const trains = [0, 1].map(() => {
    const group = new T.Group()
    for (let i = 0; i < 4; i++) {
      const car = trainCar(i === 0)
      car.position.z = -i * 12.36
      group.add(car)
    }
    return group
  })
  const line = {
    structures,
    trains,
    lead: null as number | null,
    update: (time: number, p: Point) => {
      for (const [j, group] of trains.entries()) {
        if (line.lead !== null) {
          group.visible = j === 0
          group.position.set(157, 19.57, line.lead - 5.997)
          continue
        }
        const phase = mod(103 + j * 768 + time * 19.39, 1536)
        const z = phase - 770 + 1940
        group.position.set(157, 19.57, z)
        group.visible = phase > 45 && phase < 1528 && Math.abs(z - p.z) < 357 && Math.abs(157 - p.x) < 354
      }
    },
  }
  return line
}
