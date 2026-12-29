import type { Driver } from './drive'
import { angle, clamp, mix } from '../core/math'
import { carSpecs } from './data'

/** Solo time trials store 10 samples per second as centimetres and milliradians.
 * The sampler uses race time, so rewinding replaces the discarded part of a run. */
export interface Ghost {
  model: number
  points: number[]
  splits: number[]
}
const stride = 6,
  rate = 10,
  limit = 600
export function ghostAt(g: Ghost, time: number) {
  const frame = Math.max(0, time * rate),
    n = Math.floor(frame)
  const i = n * stride,
    p = g.points
  if (i + stride > p.length) return null
  const j = Math.min(p.length - stride, i + stride)
  const delta = Math.hypot(p[i] - p[j], p[i + 2] - p[j + 2])
  const f = delta > 1041 ? 0 : frame - n
  const val = (k: number) => mix(p[i + k], p[j + k], f)
  return {
    x: val(0) / 100,
    y: val(1) / 100,
    z: val(2) / 100,
    h: p[i + 3] / 1000 + angle((p[j + 3] - p[i + 3]) / 1000) * f,
    pitch: val(4) / 1000,
    roll: val(5) / 1000,
  }
}
export function recordGhost(g: Ghost, d: Driver, time: number) {
  if (time > limit) return
  const n = Math.round(time * 100)
  if (n % 10 !== 0) return
  // Include the starting grid at t=0. A reset that moves the car is a discontinuity.
  g.points.length = Math.min(g.points.length, (n / 10) * stride)
  const integer = (x: number) => Math.round(x) || 0
  g.points.push(
    integer(d.x * 100),
    integer(d.y * 100),
    integer(d.z * 100),
    integer(angle(d.h) * 1000),
    integer(d.pitch * 1000),
    integer(d.roll * 1000)
  )
}
export function parseGhost(value: unknown): Ghost | null {
  if (!value || typeof value !== 'object') return null
  const g = value as Ghost
  if (!Number.isInteger(g.model) || clamp(g.model, 0, carSpecs.length - 1) !== g.model) return null
  if (
    !Array.isArray(g.points) ||
    g.points.length < 2 * stride ||
    g.points.length % stride ||
    g.points.length > stride * (rate * limit + 1)
  )
    return null
  if (
    !Array.isArray(g.splits) ||
    g.splits.length > 128 ||
    g.splits.some(n => !Number.isFinite(n) || n < 0 || n > limit)
  )
    return null
  if (g.points.some(n => !Number.isSafeInteger(n) || Math.abs(n) > 100000)) return null
  return g
}
