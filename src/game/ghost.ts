import type { Driver } from './drive'
import { angle, clamp, mix } from '../core/math'
import { EDGE } from '../core/world'
import { carSpecs } from './data'

/** Solo time trials store 10 samples per second as centimetres and milliradians.
 * The sampler uses race time, so rewinding replaces the discarded part of a run. */
export interface Ghost {
  model: number
  points: number[]
  splits: number[]
  end?: number
}
export const GHOST_LIMIT = 1500
const stride = 6,
  rate = 10
export function ghostAt(g: Ghost, time: number) {
  if (!Number.isFinite(time) || (g.end !== undefined && time > g.end)) return null
  const frame = Math.max(0, time * rate),
    n = Math.floor(frame)
  const i = n * stride,
    p = g.points
  if (i + stride > p.length) return null
  const j = Math.min(p.length - stride, i + stride)
  const delta = Math.hypot(p[i] - p[j], p[i + 2] - p[j + 2])
  // The last interval may only be a few hundredths of a second.
  const span = g.end !== undefined && j + stride === p.length && j !== i ? g.end * rate - n : 1
  const f = delta > 1041 && time !== g.end ? 0 : clamp((frame - n) / span)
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
export function recordGhost(g: Ghost, d: Driver, time: number, finished = false) {
  if (!Number.isFinite(time) || time < 0 || time > GHOST_LIMIT) return
  const n = Math.round(time * 100)
  if (n % 10 !== 0 && !finished) return
  // Include the starting grid at t=0. A reset that moves the car is a discontinuity.
  const index = finished ? Math.ceil(time * rate - 1e-6) : n / 10
  g.points.length = Math.min(g.points.length, index * stride)
  if (finished) g.end = time
  else if (g.end !== undefined) delete g.end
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
export function parseGhost(value: unknown, duration?: number): Ghost | null {
  if (!value || typeof value !== 'object') return null
  const g = value as Omit<Ghost, 'points'> & { points: number[] | Int32Array }
  if (!Number.isInteger(g.model) || clamp(g.model, 0, carSpecs.length - 1) !== g.model) return null
  if (
    (!Array.isArray(g.points) && !(g.points instanceof Int32Array)) ||
    g.points.length < 2 * stride ||
    g.points.length % stride ||
    g.points.length > stride * (rate * GHOST_LIMIT + 1)
  )
    return null
  // Legacy runs contain only full tenths, newer recordings include the finish.
  if (g.end !== undefined) {
    if (!Number.isFinite(g.end) || g.end <= 0 || g.end > GHOST_LIMIT) return null
    if (duration !== undefined && duration !== g.end) return null
    if (g.points.length !== stride * (Math.ceil(g.end * rate - 1e-6) + 1)) return null
  } else if (duration !== undefined && g.points.length !== stride * (Math.floor(duration * rate + 1e-6) + 1))
    return null
  if (!Array.isArray(g.splits) || g.splits.length > 2 * GHOST_LIMIT) return null
  for (const t of g.splits) if (!Number.isFinite(t) || t < 0 || t > GHOST_LIMIT) return null
  for (let i = 0; i < g.points.length; i++) {
    const n = g.points[i]
    const limit = i % stride < 3 ? EDGE * 100 : 3142
    if (!Number.isSafeInteger(n) || Math.abs(n) > limit) return null
  }
  const result: Ghost = { model: g.model, points: Array.from(g.points), splits: g.splits.slice() }
  if (g.end !== undefined) result.end = g.end
  return result
}
