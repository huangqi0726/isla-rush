import * as T from 'three/webgpu'
import { randomSeed } from '../core/math'

// One repeating map, sampled once per material. Grass blades and loose
// gravel share ground space. Sealed patches and tyre polish share road space.
const size = 512
let cached: T.DataTexture

export function surfacePattern() {
  if (cached) return cached
  const pixels = new Uint8Array(size * size * 4).fill(128)
  const r = randomSeed(92791)
  const grass = 0,
    tar = 1,
    rubber = 2,
    stone = 3
  function dab(x: number, y: number, channel: number, value: number) {
    const i = ((Math.round(y) & 511) * size + (Math.round(x) & 511)) * 4
    pixels[i + channel] = value
  }
  // Projected tufts with a dark foot and a sunlit tip. Paint across the
  // wrapping boundary to keep every filtered mip level seamless.
  for (let j = 0; j < 3140; j++) {
    const x = r() * size,
      y = r() * size,
      dir = 0.37 + r() * 0.96
    for (let k = -1; k <= 1; k++) {
      const a = dir + k * 0.59,
        dx = Math.sin(a),
        dy = Math.cos(a),
        steps = 2 + r() * 6
      for (let n = 0; n < steps; n++) {
        const u = x + dx * n,
          v = y + dy * n
        dab(u, v + 1, grass, 67 + r() * 27)
        dab(u, v, grass, 123 + (n / steps) * 114)
      }
    }
  }
  for (let j = 0; j < 4788; j++) {
    const x = r() * size,
      y = r() * size,
      w = 0.57 + r() ** 3 * 2.887
    for (let v = -3; v <= 3; v++)
      for (let u = -3; u <= 3; u++) {
        if (u * u + v * v * 1.76 > w * w) continue
        dab(x + u, y + v + 1, stone, 58 + r() * 47)
        dab(x + u, y + v, stone, 133 + r() * 86 - v * 7)
      }
    dab(x, y, stone, j % 8 === 1 ? 255 : 129 + r() * 72)
  }

  // Distinct resurfaced stretches and short, wandering sealant joints.
  // Avoid a perfectly rectangular outline or a regular grid of repairs.
  for (let j = 0; j < 13; j++) {
    const x = 39 + r() * 434,
      y = r() * size
    const width = 15 + r() * 33,
      len = 11 + r() * 26,
      tilt = (r() - 0.5) * 0.19
    const tone = j % 3 ? 101 : 149
    for (let n = 0; n < len; n++) {
      const edge = 1.42 * Math.sin(n * 0.39) + n * tilt
      const start = edge + r() * 1.68,
        end = edge + width - r() * 2.34
      for (let u = start; u < end; u++) {
        const rim = Math.min(u - start, end - u, n, len - n)
        dab(x + u, y + n, tar, rim < 1 ? 48 + r() * 36 : tone + r() * 12)
      }
    }
  }
  for (let j = 0; j < 33; j++) {
    let x = r() * size,
      y = r() * size
    const len = 9 + r() * 53,
      drift = (r() - 0.48) * 1.21
    for (let n = 0; n < len; n++) {
      dab(x, y, tar, 55 + r() * 44)
      x += j % 2 ? drift + r() - 0.5 : 1
      y += j % 2 ? 1 : (drift + r() - 0.5) * 0.56
    }
  }
  for (let j = 0; j < 1460; j++) {
    const x = r() * size,
      y = r() * size,
      l = 4 + r() * 42
    const tint = (r() - 0.52) * 157
    for (let n = 0; n < l; n++) dab(x + n * 0.024, y + n, rubber, 128 + tint * Math.sin((n * Math.PI) / l))
  }
  const tex = (cached = new T.DataTexture(pixels, size, size))
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}
