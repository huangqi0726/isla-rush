import * as T from 'three/webgpu'
import { angle, smooth } from '../core/math'
import type { Road } from '../core/roads'

// Eight bytes per pavement vertex. Surface attributes are independent of
// the world position and of the tile at which a curve happens to be split.
export const crossScale = 16
export const stationScale = 2048
const full = 32767

export function roadSection(road: Road, s: number) {
  const lanes = road.bridge || (road.region === 3 && road.width >= 17) ? 2 : 1
  const laneWidth = (road.width * 0.5) / lanes
  const turn = angle(road.at(s - 15).h - road.at(s + 15).h)
  const bend = road.dirt ? 0 : turn * 0.53
  const end = smooth(0, 16, Math.min(s, road.length - s))
  return {
    along: Math.round((s / stationScale) * full),
    pitch: Math.round(((road.dirt ? -laneWidth : laneWidth) / crossScale) * full),
    weight: Math.round(full * end * (0.71 + 0.29 * smooth(0.026, 0.34, Math.abs(turn)))),
    bend,
  }
}
type Section = ReturnType<typeof roadSection>

/** Only road tops receive coordinates. Zero pitch leaves crossing paint,
 * reflectors, shoulders and sidewalks on the ordinary surface material. */
export class Ribbon {
  private strip = new Int16Array(65536)
  private end = 0
  reset() {
    this.strip.fill(0, 0, this.end)
    this.end = 0
  }
  private reserve(length: number) {
    if (length <= this.strip.length) return
    const next = new Int16Array(Math.max(length, this.strip.length * 2))
    next.set(this.strip)
    this.strip = next
  }
  private write(index: number, across: number, s: Section) {
    this.strip[index] = Math.round(((across - s.bend) / crossScale) * full)
    this.strip[index + 1] = s.along
    this.strip[index + 2] = s.pitch
    this.strip[index + 3] = s.weight
  }
  quad(vertex: number, left: number, right: number, from: Section, to: Section) {
    const i = vertex * 4
    this.end = i + 24
    this.reserve(this.end)
    this.write(i, left, from)
    this.write(i + 4, right, from)
    this.write(i + 8, right, to)
    this.write(i + 12, left, from)
    this.write(i + 16, right, to)
    this.write(i + 20, left, to)
  }
  attribute(vertices: number) {
    this.reserve(vertices * 4)
    return new T.BufferAttribute(this.strip.slice(0, vertices * 4), 4, true)
  }
}
