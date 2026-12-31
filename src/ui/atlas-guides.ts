import { bearing, clamp, dist, type Point } from '../core/math'
import type { Path } from '../core/roads'

type Ctx = CanvasRenderingContext2D

// Walk forward from the *current* pass through a junction. A bearing to the
// destination would point through mountains or onto the wrong side of a loop.
export function routeExit(path: Path, car: Point, progress: number, radius: number) {
  const from = clamp(progress, 0, path.length)
  let a = path.at(from)
  const gap = dist(car, a)
  if (gap > radius) {
    // Outside the route corridor (e.g. a missed gate), point back onto it.
    return {
      x: car.x + ((a.x - car.x) * radius) / gap,
      z: car.z + ((a.z - car.z) * radius) / gap,
      h: bearing(car, a),
      s: from,
    }
  }
  for (let i = path.index(from) + 1; i < path.points.length; i++) {
    const b = path.points[i]
    const x = b.x - car.x,
      z = b.z - car.z
    if (x * x + z * z > radius * radius) {
      const dx = b.x - a.x,
        dz = b.z - a.z
      const length = dx * dx + dz * dz
      const ax = a.x - car.x,
        az = a.z - car.z
      const dot = ax * dx + az * dz
      const t = (Math.sqrt(Math.max(0, dot * dot + length * (radius * radius - ax * ax - az * az))) - dot) / length
      const s = a.s + t * (b.s - a.s)
      return { x: a.x + t * dx, z: a.z + t * dz, s, h: bearing(path.at(s - 8), path.at(s + 8)) }
    }
    a = b
  }
  return undefined
}

// Keep a small piece of the travelled line behind the arrow. Only trace
// the next visible section, even on a race that doubles back or repeats laps.
export function radarRoute(c: Ctx, path: Path, car: Point, progress: number, radius: number, color: string) {
  let cue = routeExit(path, car, progress, radius * 0.79)
  // North has a fixed badge on the outer rim.
  if (cue && dist(cue, { x: car.x, z: car.z - radius * 0.834 }) < radius * 0.264)
    cue = routeExit(path, car, progress, radius * 0.568)
  const from = Math.max(0, progress - radius * 0.21)
  const to = Math.min(path.length, (cue?.s ?? path.length) + radius * 0.41)
  const start = path.at(from),
    end = path.at(to)
  c.beginPath()
  c.moveTo(start.x, start.z)
  for (let i = path.index(from) + 1; i < path.points.length && path.points[i].s < to; i++) {
    const p = path.points[i]
    c.lineTo(p.x, p.z)
  }
  c.lineTo(end.x, end.z)
  c.strokeStyle = '#25243d'
  c.lineWidth = radius * 0.124
  c.stroke()
  c.strokeStyle = color
  c.lineWidth = radius * 0.079
  c.stroke()
  return cue
}

export function chevron(c: Ctx, point: Point & { h: number }, size: number, color: string) {
  c.save()
  c.translate(point.x, point.z)
  c.rotate(point.h)
  c.scale(size, size)
  c.beginPath()
  c.moveTo(-0.79, 0.44)
  c.lineTo(0, -0.41)
  c.lineTo(0.79, 0.44)
  c.lineWidth = 0.84
  c.strokeStyle = '#272339'
  c.stroke()
  c.lineWidth = 0.38
  c.strokeStyle = color
  c.stroke()
  c.restore()
}

export function directions(c: Ctx, path: Path, width: number, frame: Point & { span: number }, laps = 1) {
  // Align repeated laps. Otherwise their chevrons pile up at the start.
  const length = path.length / laps
  const step = width * 9
  const size = width * 0.51
  for (let i = Math.min(length * 0.5, step * 0.62); i < length - width * 1.4; i += step) {
    const p = path.at(i)
    if (Math.max(Math.abs(p.x - frame.x), Math.abs(p.z - frame.z)) < frame.span * 0.5)
      chevron(c, p, size, '#fffdeb')
  }
}
