import { blueIce } from '../core/backcountry'
import { buildLand, grid } from '../core/land'
import { clamp, randomSeed, TAU } from '../core/math'
import { crater, highland, ravine, saltFlat, saltRadius, springs, tidePool, volcano } from '../core/outer-islands'
import { EDGE, regionAt } from '../core/world'

type Ctx = CanvasRenderingContext2D
const bands = [
  [0xc2ce87, 0xadc779, 0x94b679, 0x81a66a, 0x749063],
  [0xb0cdd0, 0xc6dfe0, 0xeef7ee, 0xcedfe8, 0xa3bed3],
  [0xf8d18c, 0xefb974, 0xe0975e, 0xc97551, 0xb55842],
  [0x90bea2, 0xb9b3b7, 0xbbbacc, 0xaaa7c0, 0x9999b3],
  [0x92c987, 0x76b783, 0x58a279, 0x518d74, 0x3d7b70],
  [0x70b899, 0xaccc72, 0xc7d472, 0xe0c665, 0xadc265, 0x7ea360, 0x60876c],
  [0xe49a6c, 0xd9855e, 0xc56c58, 0xae5752, 0x944e54, 0x784559, 0x5c405a],
]
const canyon = [0xd88e6a, 0xc47a60, 0xba6553, 0xa2544e]

function paint(id: number, x: number, z: number, h: number, shore: number) {
  if (shore < -96) return 0x438eaa
  if (shore < -44) return 0x4699af
  if (shore < -17) return 0x53afbb
  if (shore < -4) return 0x79ccbf
  if (shore < 3) return 0xfff8d7
  if (shore < 14) return 0xe9c88c
  switch (id) {
    case 0:
      if (
        x + Math.cos(0.021 * z) * 27 + Math.sin(0.051 * z + 0.031 * x) * 14 + Math.cos(0.149 * z) * 5 >
        226 - z * 0.178
      )
        return canyon[clamp(Math.floor(h / 12), 0, 3)]
      break
    case 1:
      if (blueIce(x, z) < 64) return 0x67b8d8
      return bands[id][clamp(Math.floor(h / 42), 0, 4)]
    case 2:
      return bands[id][clamp(Math.floor((h - 8) / 6), 0, 4)]
    case 3:
      return bands[id][Math.max(Math.abs(x), Math.abs(z - 1940)) < 610 ? 2 : 0]
    case 5:
      return bands[id][clamp(Math.floor(h / 28), 0, 6)]
    case 6: {
      const u = x - volcano.x,
        v = z - volcano.z
      const salt = saltRadius(u, v)
      if (salt < 248) return 0xf4efda
      if (salt < 278) return 0xbadacb
      if (Math.hypot((x - tidePool.x) * 0.71, z - tidePool.z) < 286 && h < 6) return 0xffd990
      if (Math.hypot(x - springs.x, z - springs.z) < 107) return 0xe9c382
      if (shore < 37) return 0x7a5b67
      return bands[id][clamp(Math.floor(h / 53), 0, 6)]
    }
  }
  return bands[id][clamp(Math.floor(h / 11), 0, 4)]
}

// Sample the existing heightfield at the centre of each 8 m cell. A cell covers
// three map pixels exactly, avoiding both repeated coast evaluations and grid seams.
export const atlasPixels = 3456
export function relief(c: Ctx) {
  buildLand()
  const { step, res, heights, shore } = grid
  const cell = 8,
    stride = cell / step,
    count = (EDGE * 2) / cell
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = count
  const base = sheet.getContext('2d')!,
    image = base.createImageData(count, count)
  let index = 0
  for (let j = 0; j < count; j++) {
    const z = (j + 0.5) * cell - EDGE
    let k = (j + 0.5) * stride * res + stride * 0.5
    for (let i = 0; i < count; i++, k += stride) {
      const x = (i + 0.5) * cell - EDGE
      const ink = paint(regionAt(x, z), x, z, heights[k], shore[k])
      const slope = heights[k + 1] + heights[k + res] - heights[k - 1] - heights[k - res]
      const tint = shore[k] > 23 ? 1 + clamp(slope * 0.009, -0.076, 0.067) : 1
      image.data[index++] = (ink >> 16) * tint
      image.data[index++] = ((ink >> 8) & 255) * tint
      image.data[index++] = (ink & 255) * tint
      image.data[index++] = 255
    }
  }
  base.putImageData(image, 0, 0)
  c.imageSmoothingEnabled = false
  c.drawImage(sheet, -EDGE, -EDGE, 2 * EDGE, 2 * EDGE)
  c.imageSmoothingEnabled = true
}

function ellipse(c: Ctx, x: number, z: number, w: number, h: number, ink: string) {
  c.fillStyle = ink
  c.beginPath()
  c.ellipse(x, z, w, h, 0, 0, TAU)
  c.fill()
}
function windmill(c: Ctx, x: number, z: number) {
  c.save()
  c.translate(x, z)
  ellipse(c, 11, 48, 62, 14, '#355d5569')
  c.fillStyle = '#fff4c7'
  c.beginPath()
  c.moveTo(-36, 47)
  c.lineTo(-21, -18)
  c.lineTo(21, -18)
  c.lineTo(36, 47)
  c.fill()
  c.fillStyle = '#245a59'
  c.fillRect(-8, 19, 16, 28)
  c.beginPath()
  c.moveTo(-31, -13)
  c.lineTo(0, -44)
  c.lineTo(31, -13)
  c.fill()
  c.translate(0, -18)
  c.rotate(-0.65)
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    c.fillStyle = '#764238'
    c.fillRect(-3, 0, 6, 58)
    c.fillStyle = '#e85e39'
    c.fillRect(0, 14, 14, 44)
    c.fillStyle = '#ffecbd'
    c.fillRect(0, 39, 14, 7)
  }
  ellipse(c, 0, 0, 9, 9, '#feb33c')
  c.restore()
}
function valley(c: Ctx) {
  const rng = randomSeed(8408)
  c.save()
  c.translate(highland.x, highland.z)
  // Long strokes along the gorge leave the positions of all three bridges clear.
  for (let j = 0; j < 45; j++) {
    const v = j * 45 - 993,
      u = 110 * Math.sin(v * 0.0039) - 65 + v * 0.09
    const width = -ravine(u, v)
    const x = u + (rng() - 0.5) * width
    c.fillStyle = '#f9ffe693'
    c.fillRect(x - 8, v, 16, 4)
    c.fillRect(x - 2, v + 8, 15, 3)
    for (const side of [-1, 1]) {
      const lip = u + side * (width + 22)
      c.fillStyle = '#265b5673'
      c.beginPath()
      c.moveTo(lip, v)
      c.lineTo(lip + side * (13 + rng() * 28), v + 9)
      c.lineTo(lip + side * 8, v + 31)
      c.fill()
    }
  }
  // Lavender, barley and rows of dark cypresses.
  for (const [x, z, w, h, r] of [
    [-1022, -386, 252, 178, -0.43],
    [422, 333, 255, 156, 0.423],
    [-746, 821, 340, 221, -0.38],
    [-1063, 461, 194, 138, 0.53],
    [771, -563, 261, 186, -0.2],
  ]) {
    c.save()
    c.translate(x, z)
    c.rotate(r)
    for (let i = 0; i < 10; i++) {
      c.lineWidth = h * 0.081
      c.strokeStyle = i < 5 ? (i % 2 ? '#a96fadc7' : '#916aadbf') : i % 2 ? '#ecaa40dc' : '#ffdb61da'
      c.beginPath()
      const y = (i / 10 - 0.5) * h
      c.moveTo(-w * 0.5, y)
      c.quadraticCurveTo(0.16 * w, y + h * 0.21, 0.5 * w, y)
      c.stroke()
    }
    for (let i = -2; i <= 2; i++) {
      const tx = i * w * 0.213,
        tz = h * 0.69
      c.fillStyle = '#644433ad'
      c.fillRect(tx - 3, tz, 6, 18)
      ellipse(c, tx, tz - 14, 10, 31 + rng() * 12, '#2e7154cf')
    }
    c.restore()
  }
  windmill(c, -1081, 517)
  windmill(c, -928, -402)
  windmill(c, 706, -438)
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9
    const x = -838 + Math.sin(a) * 95,
      z = -848 + Math.cos(a) * 61
    ellipse(c, x + 6, z + 6, 21, 9, '#49504f80')
    c.fillStyle = '#646378'
    c.fillRect(x - 13, z - 27, 26, 32)
    c.fillStyle = '#bdca71'
    c.fillRect(x - 14, z - 35, 28, 9)
  }
  c.restore()
}

function caldera(c: Ctx) {
  const rng = randomSeed(44004)
  c.save()
  c.translate(crater.x, crater.z)
  for (const [j, color] of ['#442f4e', '#b6453e', '#ff7631', '#ffd75d'].entries()) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < 40; i++) {
      const a = (i * TAU) / 40,
        r = (1 + 0.054 * Math.sin(a * 4) + rng() * 0.08) * [162, 137, 116, 78][j]
      c.lineTo(r * Math.sin(a), r * Math.cos(a))
    }
    c.closePath()
    c.fill()
  }
  for (let i = 0; i < 13; i++) {
    const a = (i * TAU) / 13
    c.save()
    c.rotate(a)
    c.fillStyle = i % 3 ? '#7a3944' : '#451e39'
    c.beginPath()
    c.moveTo(-21, 104)
    c.lineTo(-6, 52 + rng() * 36)
    c.lineTo(17, 73 + rng() * 42)
    c.lineTo(14, 124)
    c.fill()
    c.restore()
  }
  ellipse(c, -13, 1, 24, 18, '#ff7631')
  ellipse(c, -13, -5, 14, 11, '#fff0a2')
  c.restore()
  // A dry crystalline lakebed, distinct from the blue water and the thermal pools.
  c.save()
  c.translate(saltFlat.x, saltFlat.z)
  c.strokeStyle = '#74aea788'
  c.lineWidth = 3
  for (let i = -6; i <= 6; i++)
    for (let j = -6; j <= 6; j++) {
      const x = i * 45,
        z = (j + (i % 2) * 0.5) * 51.96
      if (Math.hypot(0.904 * x, z) > 217) continue
      c.beginPath()
      for (let u = 0; u < 6; u++) c.lineTo(x + Math.cos((u * TAU) / 6) * 30, z + Math.sin((u * TAU) / 6) * 30)
      c.closePath()
      c.stroke()
    }
  c.restore()
  for (const [dx, dz, r] of [
    [0, 0, 54],
    [49, 31, 23],
    [-51, -39, 16],
  ]) {
    ellipse(c, springs.x + dx, springs.z + dz, r * 1.29, r, '#ffde85')
    ellipse(c, springs.x + dx, springs.z + dz, r, r * 0.732, '#4dd5d2')
    ellipse(c, springs.x + dx, springs.z + dz, r * 0.62, r * 0.48, '#2e93ac')
  }
  // The headland is joined on both sides by a low, winding strip of sand.
  c.save()
  c.translate(tidePool.x, tidePool.z)
  c.lineWidth = 6
  c.strokeStyle = '#f2fce5ce'
  for (const side of [-1, 1])
    for (const x of [-133, 119]) {
      c.beginPath()
      const y = side * 113
      c.moveTo(x - 34, y)
      for (let i = -1; i <= 1; i++) c.quadraticCurveTo(x - 2 + i * 23, y - 13, x + 10 + i * 23, y)
      c.stroke()
    }
  c.restore()
}

export function islandArt(c: Ctx) {
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  valley(c)
  caldera(c)
  c.restore()
}
