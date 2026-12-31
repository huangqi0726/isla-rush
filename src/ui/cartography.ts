import { blueIce } from '../core/backcountry'
import { blockType } from '../core/city'
import { buildLand, grid } from '../core/land'
import { clamp, randomSeed, TAU } from '../core/math'
import { crater, highland, ravine, saltFlat, saltRadius, springs, tidePool, volcano } from '../core/outer-islands'
import { roads } from '../core/roads'
import { EDGE, regionAt } from '../core/world'

type Ctx = CanvasRenderingContext2D
const bands = [
  [0xd3d98c, 0xa9ca7e, 0x7ab37b, 0x559673, 0x3f7b66],
  [0x95c9cf, 0xb7dbdf, 0xf7fbf2, 0xe0eff5, 0xb7d6e7],
  [0xffdc8c, 0xf6be69, 0xe49a5c, 0xce754b, 0xa84f3c],
  [0xdac1a5, 0xd4ccba, 0xa4afba, 0xb7b3bf, 0x95c1ac, 0x83b887],
  [0x96cb89, 0x66b587, 0x389d79, 0x25866f, 0x24615d, 0x79b461, 0xcbd975],
  [0x65b09c, 0xafcc79, 0xcdd777, 0xe7ca67, 0xacc561, 0x759c63, 0x547663],
  [0xf4ad70, 0xec935e, 0xd06b51, 0xb04f45, 0x8b414e, 0x703451, 0x412e49],
]
const canyon = [0xd88e6a, 0xc47a60, 0xba6553, 0xa2544e]
const intervals = [13, 45, 8, 0, 14, 30, 55]

function blend(a: number, b: number, t: number) {
  const r = (a >> 16) + ((b >> 16) - (a >> 16)) * t
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t
  const blue = (a & 255) + ((b & 255) - (a & 255)) * t
  return (r << 16) | (g << 8) | blue
}

function heightInk(colors: number[], h: number) {
  const level = clamp(h, 0, colors.length - 1)
  const i = Math.floor(level)
  return i === colors.length - 1 ? colors[i] : blend(colors[i], colors[i + 1], level - i)
}

function paint(id: number, x: number, z: number, h: number, shore: number) {
  // Use the same shore field as the playable terrain, including inland lakes.
  if (shore < -460) return 0x225776
  if (shore < -93) return blend(0x225776, 0x2a82a0, (shore + 460) / 367)
  if (shore < -32) return blend(0x308ca6, 0x4ab6bb, (shore + 93) / 61)
  if (shore < -1) return blend(0x62c6c4, 0x9fe4cc, (shore + 32) / 31)
  if (shore < 5) return 0xfff6d5
  if (shore < 15) return 0xf2cb8b
  switch (id) {
    case 0:
      if (
        x + Math.cos(0.021 * z) * 27 + Math.sin(0.051 * z + 0.031 * x) * 14 + Math.cos(0.149 * z) * 5 >
        226 - z * 0.178
      )
        return heightInk(canyon, h / 12)
      break
    case 1:
      if (blueIce(x, z) < 64) return 0x67b8d8
      break
    case 2:
      return heightInk(bands[id], (h - 8) / intervals[id])
    case 3:
      return bands[id][blockType({ x, z })]
    case 6: {
      const u = x - volcano.x,
        v = z - volcano.z
      const salt = saltRadius(u, v)
      if (salt < 248) return 0xf4efda
      if (salt < 278) return 0xbadacb
      if (Math.hypot((x - tidePool.x) * 0.71, z - tidePool.z) < 286 && h < 6) return 0xffd990
      if (Math.hypot(x - springs.x, z - springs.z) < 107) return 0xe9c382
      if (shore < 37) return 0x7a5b67
      break
    }
  }
  return heightInk(bands[id], h / intervals[id])
}

// Mean relief across 72 m, first across rows and then columns, suppresses
// the fine corrugations felt by the suspension without blurring the coast.
function average(samples: Float32Array, n: number, step: number) {
  const line = new Float32Array(n)
  for (let start = 0; start < n; start++) {
    const offset = step === 1 ? start * n : start
    for (let k = 0; k < n; k++) line[k] = samples[offset + k * step]
    let sum = 0
    for (let k = -4; k <= 4; k++) sum += line[Math.max(0, k)]
    for (let k = 0; k < n; k++) {
      samples[offset + k * step] = sum / 9
      sum += line[Math.min(n - 1, k + 5)] - line[Math.max(0, k - 4)]
    }
  }
}

// Two sweeps across the water mask give a continuous distance from the
// nearest land, even where the simulation switches island height functions.
function shoreDistance(depth: Float32Array, n: number, step: number) {
  for (let j = 1; j < n - 1; j++) {
    let q = step > 0 ? j * n + 1 : (n - j) * n - 2
    for (let i = 1; i < n - 1; i++, q += step) {
      if (!depth[q]) continue
      const above = q - step * n
      depth[q] = Math.min(
        depth[q],
        1 + Math.min(depth[above], depth[q - step]),
        Math.SQRT2 + Math.min(depth[above - 1], depth[above + 1])
      )
    }
  }
}

export const atlasPixels = 3456
export function relief(c: Ctx) {
  buildLand()
  const { step, res, heights, shore, verge } = grid
  const cell = 8,
    stride = cell / step,
    count = (EDGE * 2) / cell
  const profile = new Float32Array(count * count)
  const depth = new Float32Array(count * count)
  for (let j = 0; j < count; j++) {
    let k = (j + 0.5) * stride * res + stride * 0.5
    for (let i = 0; i < count; i++, k += stride) {
      const q = j * count + i
      profile[q] = heights[k]
      depth[q] = shore[k] < 0 ? 1000 : 0
    }
  }
  average(profile, count, 1)
  average(profile, count, count)
  shoreDistance(depth, count, 1)
  shoreDistance(depth, count, -1)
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
      const area = regionAt(x, z)
      const q = j * count + i
      const elevation = profile[q] * 0.91 + heights[k] * 0.09
      const ink = paint(area, x, z, elevation, depth[q] ? -cell * (depth[q] - 0.5) : shore[k])
      let tint = 1
      if (shore[k] > 24 && intervals[area] && j > 0 && j < count - 1) {
        const slope = profile[q + 1] + profile[q + count] - profile[q - 1] - profile[q - count]
        const level = profile[q] / intervals[area]
        const line = clamp(1 - Math.abs(level - Math.round(level)) * 12)
        tint += clamp(slope * 0.018, -0.16, 0.13)
        if (verge[k] > 8) tint -= line * clamp(Math.abs(slope), 0, 1) * 0.143
      }
      image.data[index++] = (ink >> 16) * tint
      image.data[index++] = ((ink >> 8) & 255) * tint
      image.data[index++] = (ink & 255) * tint
      image.data[index++] = 255
    }
  }
  base.putImageData(image, 0, 0)
  c.save()
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  c.drawImage(sheet, -EDGE, -EDGE, 2 * EDGE, 2 * EDGE)
  c.restore()
}

function ellipse(c: Ctx, x: number, z: number, w: number, h: number, ink: string) {
  c.fillStyle = ink
  c.beginPath()
  c.ellipse(x, z, w, h, 0, 0, TAU)
  c.fill()
}

// Interpolate the sea-level crossing between the terrain samples. This keeps
// the surf line crisp at 3× without allocating a larger world texture.
function coastline(c: Ctx) {
  const { shore, res, step } = grid
  const cell = step * 2
  c.beginPath()
  for (let j = 0; j < res - 2; j += 2) {
    const z = j * step - EDGE
    for (let i = 0; i < res - 2; i += 2) {
      const k = j * res + i
      const a = shore[k]
      if (Math.abs(a) > 20) continue
      const b = shore[k + 2],
        d = shore[k + res * 2],
        e = shore[k + res * 2 + 2]
      const top = a < 0 !== b < 0,
        bottom = d < 0 !== e < 0
      const left = a < 0 !== d < 0,
        right = b < 0 !== e < 0
      if (!top && !bottom && !left) continue
      const x = i * step - EDGE
      if (top) c.moveTo(x + (cell * a) / (a - b), z)
      else if (left) c.moveTo(x, z + (cell * a) / (a - d))
      else c.moveTo(x + cell, z + (cell * b) / (b - e))
      if (bottom) c.lineTo(x + (cell * d) / (d - e), z + cell)
      else if (right) c.lineTo(x + cell, z + (cell * b) / (b - e))
      else c.lineTo(x, z + (cell * a) / (a - d))
    }
  }
  c.lineCap = 'round'
  c.strokeStyle = '#c0fff0a4'
  c.lineWidth = 13
  c.stroke()
  c.strokeStyle = '#fff4cd'
  c.lineWidth = 5
  c.stroke()
}

// City blocks follow their street's angle and leave the station forecourt,
// waterfront, intersections and tower park clear.
function cityBlocks(c: Ctx) {
  const rng = randomSeed(413)
  const { step, res, shore, verge } = grid
  for (const road of roads) {
    if (road.region !== 3 || road.bridge || road.dirt) continue
    for (const side of [-1, 1]) {
      for (let s = 24; s < road.length - 20; s += 22 + 18 * rng()) {
        const p = road.at(s, side * (road.width * 0.5 + 19))
        const k = Math.round((p.x + EDGE) / step) + res * Math.round((p.z + EDGE) / step)
        if (shore[k] < 32 || verge[k] < 13 || blockType(p) >= 4) continue
        c.save()
        c.translate(p.x, p.z)
        c.rotate(p.h)
        c.fillStyle = rng() > 0.29 ? '#44436444' : '#fff7e05a'
        c.fillRect(-10, -9, 15 + rng() * 9, 13 + rng() * 12)
        c.restore()
      }
    }
  }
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
  coastline(c)
  cityBlocks(c)
  valley(c)
  caldera(c)
  c.restore()
}
