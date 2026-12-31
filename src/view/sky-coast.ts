import * as T from 'three/webgpu'
import { clamp, randomSeed, smooth, TAU, type V3 } from '../core/math'
import { Kit } from './kit'

// Keep the offshore shelf and the intertidal height field in a single R8 map.
// Land stops at -3 m. Below that value we encode distance offshore, which
// lets a deep channel and a shallow cove differ even at the same view angle.
export const waterline = 200
export const unitsPerMetre = 32
export function coastMap(heights: Float32Array, shore: Float32Array) {
  const pixels = new Uint8Array(heights.length)
  for (let i = 0; i < pixels.length; i++) {
    const level = waterline + unitsPerMetre * Math.max(-3, heights[i])
    const offshore = heights[i] > -3 ? 0 : Math.max(0, -shore[i] - 5) * 0.8
    pixels[i] = Math.round(clamp(level - offshore, 0, 255))
  }
  return pixels
}

// Three broken ridgelines beyond the streamed terrain. Broad forms leave
// open sea between headlands, with a lower fold catching light at the crest.
export const horizonParallax = 0.965
export function distantIslands() {
  const kit = new Kit()
  const rand = randomSeed(922)
  for (let layer = 0; layer < 3; layer++) {
    const count = 384 - 32 * layer,
      radius = 1880 - layer * 280,
      phase = [1.74, 4.21, 0.668][layer]
    const profile: [V3, V3, V3][] = []
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count
      const shore =
        0.47 * Math.sin(a * (4 + layer) + phase) +
        0.33 * Math.cos(a * 9 - phase * 2) +
        0.28 * Math.sin(a * 16 + phase) +
        0.12 * Math.sin(a * 25 - phase)
      const mass = smooth(-0.46 + layer * 0.217, 0.66, shore)
      const fold = Math.abs(Math.sin(a * 13 + phase * 5) + Math.cos(a * 31 - phase) * 0.44)
      const top = -18 + mass * (99 - layer * 22 + fold * 49 + rand() * 12)
      const w = radius + 31 * Math.sin(a * 9 - phase)
      const at = (azimuth: number, d: number, y: number): V3 => [Math.sin(azimuth) * d, y, -Math.cos(azimuth) * d]
      profile.push([
        at(a, w - 78, -33),
        at(a + (rand() - 0.5) * 0.009, w - 33, top * (0.49 + 0.31 * rand()) - 9),
        at(a, w + 31 * rand(), top),
      ])
    }
    // Vertex channels store haze, sunlit rock and ambient exposure. The
    // material applies a single shared sky palette at render time.
    const haze = [0.476, 0.284, 0.094][layer]
    const foot = new T.Color(haze + 0.253, 0, 0.797)
    for (let i = 0; i < count; i++) {
      const [a, b, c] = profile[i],
        [d, e, f] = profile[(i + 1) % count]
      if (c[1] < 0 && f[1] < 0) continue
      const face = new T.Color(haze + 0.061, 0.036, 0.86 + rand() * 0.154)
      const ridge = new T.Color(haze, 0.263 + rand() * 0.381, 0.953 + rand() * 0.143)
      kit.quad(d, e, b, a, foot, face, face, foot)
      kit.tri(e, c, b, face, ridge, face)
      kit.tri(f, c, e, ridge, ridge, face)
    }
  }
  return kit.geometry()
}
