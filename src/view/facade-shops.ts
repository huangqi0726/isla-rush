import { TAU, type V3 } from '../core/math'
import { Kit, shade, type Paint } from './kit'
import { Facade } from './facade'

const ivory = '#fff1d2',
  wood = '#844636',
  brass = '#ffbc54',
  ink = '#222f44'
const colours = ['#542839', '#104c55', '#2f5844', '#103854', '#862c2b']
const stripes = ['#ffb14d', '#ffe999', '#ffc953', '#41edda', '#fff3cf']

/** A pictogram at the ends of each sign stays legible at oblique angles. */
export function shopBoard(c: CanvasRenderingContext2D, i: number, title: string) {
  const ground = colours[i],
    tone = stripes[i]
  const paint = c.createLinearGradient(0, 0, 0, 96)
  paint.addColorStop(0, ground)
  paint.addColorStop(0.69, ground)
  paint.addColorStop(1, '#191e36')
  c.fillStyle = paint
  c.fillRect(0, 0, 512, 96)
  c.strokeStyle = tone
  c.lineWidth = 3
  c.strokeRect(5, 5, 502, 86)
  c.fillStyle = ivory
  c.textAlign = 'center'
  c.font = [
    'italic 900 65px Georgia',
    'bold 58px Georgia',
    '900 58px Arial',
    'italic 900 58px Arial',
    'italic 900 62px Arial',
  ][i]
  c.fillText(i === 1 ? 'H O T E L' : title, 256, 69, 332)
  const disk = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.fill()
  }
  for (const x of [49, 463]) {
    c.save()
    c.translate(x, 48)
    c.fillStyle = tone
    if (i === 0) {
      disk(15, 3, 10, ivory)
      disk(15, 3, 6, ground)
      c.fillStyle = ivory
      c.beginPath()
      c.arc(-3, 0, 18, 0, Math.PI)
      c.fill()
      c.fillRect(-24, 19, 42, 4)
      for (let j = -1; j <= 1; j++) {
        c.beginPath()
        c.moveTo(j * 8 - 2, -5)
        c.bezierCurveTo(j * 8 + 7, -11, j * 8 - 10, -14, j * 8 - 1, -24)
        c.stroke()
      }
    } else if (i === 1) {
      for (let j = -1; j <= 1; j++) c.fillRect(j * 10 - 2, -21 + Math.abs(j) * 9, 4, 42 - Math.abs(j) * 18)
      c.rotate(Math.PI * 0.25)
      c.lineWidth = 3.5
      c.strokeRect(-18, -18, 36, 36)
    } else if (i === 2) {
      disk(0, 1, 24, ivory)
      disk(0, 1, 20, tone)
      for (let j = 0; j < 8; j++) {
        c.rotate(TAU / 8)
        c.fillStyle = ivory
        c.fillRect(-1.5, 0, 3, 22)
      }
    } else if (i === 3) {
      disk(-2, -4, 18, brass)
      c.lineWidth = 4.6
      for (let j = 0; j < 3; j++) {
        c.beginPath()
        c.moveTo(-26, 3 + 8 * j)
        c.bezierCurveTo(-5, -14 + 8 * j, 7, 19 + 8 * j, 26, 2 + 8 * j)
        c.stroke()
      }
    } else
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < 4; b++) if ((a + b) % 2 === 0) c.fillRect(a * 12 - 24, b * 12 - 24, 12, 12)
    c.restore()
  }
}

function surfboard(k: Kit, x: number, z: number, c: Paint, tilt: number) {
  const at = (dx: number, h: number): V3 => [x + dx + tilt * h, h + 0.52, z]
  const shape = [
    [0, 0.114],
    [0.55, 0.207],
    [0.718, 0.218],
    [1.41, 0.185],
    [1.733, 0.098],
    [1.819, 0.012],
  ]
  for (let j = 1; j < shape.length; j++) {
    const [low, a] = shape[j - 1],
      [high, b] = shape[j]
    k.quad(at(-a, low), at(a, low), at(b, high), at(-b, high), j === 2 ? ivory : c)
  }
  k.beam(wood, at(0, 0), at(0, 1.812), 0.024)
}

/** Merchandise sits between the display glass and the awning. The glass
 * is opaque and shaded, with no transparent draw call for each store. */
export function showcase(k: Kit, style: number, z: number, side: number, trim: string) {
  const x = 2.745 * side,
    w = 2.697,
    f = new Facade(k, z)
  k.box(trim, [x, 1.605, z + 0.088], [w + 0.308, 2.343, 0.198])
  f.glass(style === 0 || style === 2 ? '#a26946' : '#3e7490', x, 1.63, 0.199, w, 2.031)
  k.box(wood, [x, 0.75, z + 0.338], [w + 0.169, 0.644, 0.613])
  k.box(ivory, [x, 1.082, z + 0.369], [w + 0.212, 0.101, 0.652])
  for (const sign of [-1, 1]) {
    k.box(wood, [x + sign * (w * 0.5 + 0.026), 1.698, z + 0.263], [0.158, 2.121, 0.211])
    k.box(ivory, [x + sign * (w * 0.5 - 0.076), 1.774, z + 0.268], [0.046, 2.061, 0.153])
  }
  if (style < 2) {
    for (const d of [-0.764, 0.764]) {
      k.box(ink, [x + d, 2.462, z + 0.347], [0.025, 0.395, 0.023])
      k.tube(wood, [x + d, 2.199, z + 0.35], 0.071, 0.225, 0.182, 6)
      k.tube('#ffe38e', [x + d, 2.113, z + 0.349], 0.218, 0.219, 0.047, 6)
    }
  }
  if (style === 0) {
    f.panel(ink, x - 0.512, 1.708, 0.228, 1.285, 0.741)
    for (let j = 0; j < 3; j++)
      f.panel(j ? ivory : brass, x - 0.53, 1.899 - j * 0.19, 0.244, 0.926 - j * 0.139, 0.043)
    k.box(wood, [x + 0.696, 1.546, z + 0.368], [1.011, 0.067, 0.304])
    for (let j = 0; j < 3; j++) {
      k.tube(j === 1 ? brass : ivory, [x + 0.359 + j * 0.321, 1.715, z + 0.409], 0.106, 0.088, 0.24, 6)
      k.tube(j === 0 ? '#b04834' : ivory, [x - 0.976 + j * 0.423, 1.283, z + 0.523], 0.128, 0.103, 0.272, 7)
    }
    k.box(ink, [x + 0.727, 1.334, z + 0.466], [0.694, 0.392, 0.399])
    k.box(brass, [x + 0.69, 1.348, z + 0.681], [0.438, 0.065, 0.049])
  } else if (style === 1) {
    // Brass key rack and two pieces of stacked leather luggage.
    f.panel(wood, x + 0.51, 1.648, 0.227, 1.237, 0.885)
    for (let j = 0; j < 4; j++)
      for (let l = 0; l < 2; l++) {
        f.panel(ink, x + 0.101 + j * 0.273, 1.504 + l * 0.322, 0.247, 0.237, 0.245)
        f.panel(brass, x + 0.101 + j * 0.273, 1.504 + l * 0.322, 0.261, 0.07, 0.15)
      }
    for (let j = 0; j < 2; j++) {
      const y = 1.307 + j * 0.333
      k.box(j ? '#bf6243' : '#3a6961', [x - 0.597, y, z + 0.427], [0.99 - 0.13 * j, 0.304, 0.386])
      k.box(wood, [x - 0.597, y + 0.163, z + 0.427], [0.317, 0.107, 0.194])
      for (const a of [-1, 1]) k.box(brass, [x - 0.597 + 0.299 * a, y, z + 0.631], [0.054, 0.321, 0.044])
    }
  } else if (style === 2) {
    for (let j = 0; j < 3; j++) {
      const xx = x + (j - 1) * 0.851
      k.box(wood, [xx, 1.231, z + 0.427], [0.768, 0.221, 0.493])
      k.box('#edb05f', [xx, 1.25, z + 0.691], [0.751, 0.128, 0.09])
      for (let a = 0; a < 3; a++) {
        const y = a === 1 ? 1.655 : 1.448
        k.ball(['#e53d39', '#ffab1f', '#9bd043'][j], [xx + (a - 1) * 0.164, y, z + 0.501], [0.191, 0.176, 0.195])
        k.ball(
          '#448144',
          [xx + (a - 1) * 0.164 + 0.034, y + 0.167, z + 0.478],
          [0.116, 0.041, 0.059],
          [0, 0.4, 0.335]
        )
      }
      f.panel(ivory, xx, 1.238, 0.749, 0.244, 0.141)
    }
  } else {
    for (let i = 0; i < 4; i++)
      surfboard(
        k,
        x + (i - 1.5) * 0.553,
        z + 0.452 + i * 0.021,
        ['#ef552e', '#65e0dd', '#ffbe32', '#ed775b'][i],
        (i - 1.5) * 0.068
      )
    k.box(wood, [x, 1.192, z + 0.583], [w, 0.114, 0.106])
  }
  f.panel(shade(trim, 0.48), x, 2.559, 0.235, w, 0.154)
}
