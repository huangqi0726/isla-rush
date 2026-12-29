import * as T from 'three/webgpu'
import { Kit, canvasMap, sign, glow, shade, unlit } from './kit'
import { cornerBuildings } from '../core/city'
import { TAU, randomSeed } from '../core/math'
import { pavementY } from '../core/land'
const red = '#f55241',
  pink = '#f76597',
  mint = '#59eacf',
  gold = '#ffcb40',
  white = '#fcf1d0',
  ink = '#292943',
  dark = '#172241',
  silver = '#839092'
const jp = '"Yu Gothic",Meiryo,"Microsoft YaHei","Noto SC",sans-serif'
function poster(i: number) {
  return canvasMap(1024, 600, c => {
    const main = [pink, '#2c89db', '#25bfa8', '#f6582e'][i],
      bg = ['#5a2676', '#242052', '#124549', '#af2655'][i]
    const gradient = c.createLinearGradient(0, 0, 920, 640)
    gradient.addColorStop(0, bg)
    gradient.addColorStop(1, main)
    c.fillStyle = gradient
    c.fillRect(0, 0, 1024, 600)
    for (let f = 0; f < 21; f++) {
      c.fillStyle = f % 2 ? '#ffffff12' : '#35154121'
      c.beginPath()
      c.moveTo(f * 83, -10)
      c.lineTo(f * 83 - 479, 608)
      c.lineTo(f * 83 - 414, 608)
      c.lineTo(f * 83 + 63, -10)
      c.fill()
    }
    const disk = (x: number, y: number, r: number, tone: string) => {
      c.fillStyle = tone
      c.beginPath()
      c.arc(x, y, r, 0, TAU)
      c.fill()
    }
    const poly = (tone: string, p: number[][]) => {
      c.fillStyle = tone
      c.beginPath()
      for (const [x, y] of p) c.lineTo(x, y)
      c.fill()
    }
    disk(712, 304, 266, gold)
    for (let j = 0; j < 7; j++) {
      c.fillStyle = main
      c.fillRect(424, 328 + 36 * j, 581, 4 + j * 1.67)
    }
    if (i === 0) {
      // A graphic of the island's red pickup, drawn from basic shapes.
      c.save()
      c.translate(726, 303)
      c.rotate(-0.127)
      poly(ink, [
        [-258, 37],
        [-246, -28],
        [-76, -73],
        [-21, -160],
        [136, -166],
        [153, -57],
        [256, -41],
        [261, 80],
        [-262, 89],
      ])
      poly(red, [
        [-251, 47],
        [-239, -19],
        [-68, -61],
        [-10, -149],
        [126, -153],
        [146, -50],
        [244, -35],
        [251, 53],
      ])
      poly(dark, [
        [-54, -61],
        [0, -133],
        [97, -138],
        [105, -61],
      ])
      c.fillStyle = white
      c.fillRect(-242, -7, 107, 34)
      c.fillRect(-86, 11, 243, 13)
      c.fillStyle = gold
      c.fillRect(-83, -3, 240, 8)
      for (let j = 0; j < 5; j++) {
        c.fillStyle = white
        c.fillRect(-19 + j * 31, -181, 24, 21)
      }
      for (const x of [-141, 152]) {
        disk(x, 67, 83, ink)
        disk(x, 67, 47, main)
        disk(x, 67, 32, gold)
        disk(x, 67, 17, ink)
      }
      c.font = 'italic 1000 67px sans-serif'
      c.fillStyle = white
      c.fillText('84', -26, 24)
      c.restore()
    } else if (i === 1) {
      poly('#eafaff', [
        [334, 520],
        [688, 128],
        [1036, 502],
      ])
      poly('#348db0', [
        [342, 523],
        [552, 271],
        [633, 305],
        [677, 259],
        [769, 315],
        [813, 257],
        [1044, 503],
      ])
      for (let j = 0; j < 6; j++) disk(407 + j * 135, 529 - (j % 2) * 21, 93, j % 2 ? mint : '#6ce1ee')
    } else if (i === 2) {
      disk(734, 298, 218, dark)
      for (let j = 0; j < 11; j++) {
        c.strokeStyle = '#989aca'
        c.lineWidth = 2
        c.beginPath()
        c.arc(734, 298, 88 + j * 10, 0, TAU)
        c.stroke()
      }
      disk(734, 298, 76, main)
      disk(734, 298, 16, white)
    } else {
      const r = randomSeed(1547)
      for (let j = 0; j < 20; j++) {
        const x = 442 + r() * 552,
          h = r() * 277
        c.fillStyle = j % 3 ? ink : bg
        c.fillRect(x, 502 - h, 54, h)
        c.fillStyle = gold
        for (let k = 0; k < h - 18; k += 21) c.fillRect(x + 11, 503 - h + k, 22, 8)
      }
      poly(white, [
        [615, 523],
        [721, 55],
        [739, 55],
        [845, 523],
        [777, 523],
        [730, 299],
        [683, 523],
      ])
      c.fillStyle = red
      c.fillRect(659, 225, 142, 46)
    }
    c.fillStyle = white
    c.font = '1000 145px ' + jp
    c.fillText(['疾走', '雪国', '音楽', '夜景'][i], 59, 203, 376)
    c.font = 'italic 900 92px sans-serif'
    c.fillText(['RUSH', 'FROST', 'WAVE', 'NIGHT'][i], 60, 316, 384)
    c.font = '900 46px ' + jp
    c.fillText(['街を走ろう', '白い世界へ', '風とラジオ', 'みなと祭'][i], 63, 398, 393)
    c.fillStyle = gold
    c.fillRect(65, 462, 279, 12)
    c.font = '900 28px sans-serif'
    c.fillText('ISLA   /   TOKIWA', 64, 523)
    for (let y = 0; y < 600; y += 5) {
      c.fillStyle = '#35244813'
      c.fillRect(0, y, 1024, 1)
    }
  })
}
function frontage(i: number, h: number) {
  const g = new T.Group(),
    k = new Kit(),
    lit = new Kit(),
    rng = randomSeed(819 + i * 735)
  const color = [mint, pink, gold, red][i]
  const plate = poster(i)
  k.box(silver, [0, -1.213, 0], [23.179, 3.067, 21.621])
  k.bevel(i % 2 ? '#504457' : '#454c63', [0, h * 0.5, 0], [22.931, h, 21.436], 0.41)
  for (const s of [-1, 1]) {
    k.box(white, [11.459 * s, h * 0.5, 0], [0.344, h, 0.786])
    k.box(ink, [11.156 * s, h * 0.5, 10.664], [0.415, h, 0.284])
  }
  for (let j = 0; j < Math.floor(h / 3.189); j++) {
    const y = 1.967 + j * 3.189
    k.box(silver, [0, y + 1.388, 0], [23.296, 0.186, 21.805])
    for (let q = 0; q < 4; q++) {
      const a = q * Math.PI * 0.5
      const w = q % 2 ? 11.513 : 10.729
      for (let j = 0; j < 8; j++) {
        const x = (j - 3.5) * 2.623
        const shine = rng() > 0.736
        const panel = shine ? lit : k
        const c = shine ? (rng() < 0.74 ? white : color) : i % 2 ? '#425475' : '#295374'
        panel.box(
          shade(c, 0.643 + 0.277 * rng()),
          [Math.cos(a) * x + Math.sin(a) * w, y, w * Math.cos(a) - Math.sin(a) * x],
          [2.41, 2.442, 0.123],
          [0, a, 0]
        )
      }
    }
  }
  k.box(ink, [0, 5.414, 11.889], [22.89, 1.135, 2.83])
  for (const y of [4.879, 6.246]) lit.box(color, [0, y, 13.326], [22.961, 0.163, 0.202])
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      k.box(white, [s * (2.431 + i * 3.494), 2.356, 11.833], [0.427, 5.187, 0.428])
      lit.box(white, [s * (2.431 + i * 3.494), 4.648, 12.561], [1.778, 0.087, 0.721])
    }
  const y = 14.085
  k.bevel(ink, [0, y, 10.989], [23.437, 14.611, 0.851], 0.219)
  g.add(sign(plate, [0, y, 11.439], 22.684, 13.296))
  for (const f of [-1, 1]) {
    lit.box(color, [0, y + f * 7.212, 11.479], [23.331, 0.197, 0.17])
    for (let j = 0; j < 16; j++) lit.box(white, [f * 11.46, y - 6.672 + 0.887 * j, 11.47], [0.12, 0.379, 0.143])
  }
  if (i === 0 || i === 3) {
    const marquee = canvasMap(1024, 228, c => {
      c.fillStyle = ink
      c.fillRect(0, 0, 1024, 228)
      c.textAlign = 'center'
      c.font = '900 126px ' + jp
      c.fillStyle = color
      c.fillText(i === 0 ? 'みなと百貨店' : '桜通りホテル', 512, 135)
      c.font = 'bold 42px sans-serif'
      c.fillStyle = white
      c.fillText(i === 0 ? 'MINATO  /  DEPARTMENT STORE' : 'SAKURA    GRAND    HOTEL', 512, 202)
    })
    g.add(sign(marquee, [0, h - 4.117, 10.971], 22.132, 4.937))
  }
  k.box(ironShade, [0, h + 1.981, -0.301], [15.67, 4.541, 13.927])
  for (let q = 0; q < 4; q++) k.box(silver, [q * 3.066 - 4.76, h + 4.461, 2.833], [2.091, 0.682, 2.132])
  const glowStrip = glow(color, 10.65, 0.282)
  glowStrip.position.set(0, 9, 13.42)
  g.add(k.mesh(), lit.mesh(unlit, false), glowStrip)
  return g
}
const ironShade = '#5b5665'
export function squareBuildings() {
  return cornerBuildings.map(({ variant, height, x, z, h }) => {
    const g = frontage(variant, height)
    g.position.set(x, pavementY(x, z), z)
    g.rotation.y = -h
    return g
  })
}
