import { CoachKit, coachSkin } from './coachwork'
import { markPanel } from './vehicle-cut'
import { Kit, blend, shade, type Paint } from './kit'
import { type V3 } from '../core/math'
export interface BodySpec {
  width: number
  length: number
  wheelZ: number
  radius: number
  roof: number
  deck: number
  rearPillar: number
  rearRoof: number
  frontRoof: number
  frontPillar: number
}
export interface Panels {
  body: Kit
  glass: Kit
  headlights: Kit
  brakes: Kit
  paint: Paint
  size: BodySpec & { outletX: number; outletY: number; outletZ: number }
  low: boolean
}
export const axle: V3 = [0, 0, Math.PI / 2]
export const nose: V3 = [Math.PI / 2, 0, 0]
export const tyre = '#171627'
export const coal = '#242134'
export const slate = '#413e52'
export const steel = '#82859a'
export const chrome = '#d6dce1'
export const ivory = '#fff0c3'
export const amber = '#ff9428'
export const ruby = '#ff1735'
export const sides = [-1, 1] as const

/** Cross-sections in [z, bottom, shoulder, top, half-width] order, front to rear.
 * Close-up cars have rolled edges and tangent-continuous panels. */
type Section = [number, number, number, number, number]
export function loft(k: Kit, paint: Paint, profile: Section[]) {
  const flank = shade(paint, 0.82),
    edge = blend(paint, ivory, 0.135)
  const colours = [shade(paint, 0.43), flank, paint, edge, paint, edge, paint, flank, shade(paint, 0.43), coal]
  const smooth = k instanceof CoachKit
  const sections: V3[][] = []
  let last: V3[] | undefined
  for (const [z, y, mid, h, w] of profile) {
    const low = y + Math.min(0.078, (mid - y) * 0.72),
      high = h - Math.min(0.063, (h - mid) * 0.74)
    const slice: V3[] = [
      [-w * 0.85, y, z],
      [-w * 0.97, low, z],
      [-w, mid, z],
      [-w * 0.98, high, z],
      [-w * 0.88, h, z],
      [w * 0.88, h, z],
      [w * 0.98, high, z],
      [w, mid, z],
      [w * 0.97, low, z],
      [w * 0.85, y, z],
    ]
    if (smooth) sections.push(slice)
    else if (last) {
      for (let j = 0; j < slice.length; j++) {
        const n = (j + 1) % slice.length
        k.quad(last[j], last[n], slice[n], slice[j], colours[j])
      }
    }
    if (!last || z === profile[profile.length - 1][0]) {
      for (let j = 0; j < 4; j++) {
        const l = slice[j],
          r = slice[9 - j],
          a = slice[j + 1],
          b = slice[8 - j]
        if (last) k.quad(l, r, b, a, paint)
        else k.quad(r, l, a, b, flank)
      }
    }
    last = slice
  }
  if (smooth) coachSkin(k, sections, colours)
}

export function wheelHouses({ body: k, size: { wheelZ, width: w, radius: r }, low }: Panels, edge: Paint) {
  const steps = low ? 8 : 28
  for (const side of sides)
    for (const z of [-wheelZ, wheelZ]) {
      const point = (v: number, dr: number, dx: number): V3 => [
        side * (w + dx),
        r + Math.sin(v) * (r + dr),
        z + Math.cos(v) * (r + dr),
      ]
      for (let i = 0; i < steps; i++) {
        const a = (i * Math.PI) / steps,
          b = ((i + 1) * Math.PI) / steps
        k.quad(point(a, 0.043, 0.069), point(b, 0.043, 0.069), point(b, 0.124, 0.058), point(a, 0.124, 0.058), edge)
        k.quad(
          point(a, 0.124, 0.058),
          point(b, 0.124, 0.058),
          point(b, 0.108, -0.112),
          point(a, 0.108, -0.112),
          edge
        )
        k.tri(point(a, 0.078, 0.022), point(b, 0.078, 0.022), [side * (w + 0.022), r, z], tyre)
        if (!low)
          k.quad(
            point(a, 0.044, 0.07),
            point(b, 0.044, 0.07),
            point(b, 0.047, -0.094),
            point(a, 0.047, -0.094),
            tyre
          )
      }
      if (!low)
        for (const s of sides) {
          k.box(tyre, [side * (w + 0.038), r - 0.063, z + s * (r + 0.084)], [0.09, 0.134, 0.081])
        }
    }
}

export function canopy(
  { body: k, glass: g, size, low }: Panels,
  pillars: [number, number][],
  upperWidth: number,
  trim: Paint,
  roof: Paint
) {
  const { width: w, frontPillar: fp, frontRoof: fr, rearRoof: rr, rearPillar: rp, roof: h, deck: y } = size
  const high = h - 0.067,
    base = y + 0.02,
    bw = w - 0.12
  const left = (z: number): V3 => [-bw, base, z],
    right = (z: number): V3 => [bw, base, z]
  const l = (z: number): V3 => [-upperWidth, high, z],
    r = (z: number): V3 => [upperWidth, high, z]
  const frost = '#4e6988',
    blue = '#243650',
    dark = '#131f35'
  g.quad(left(fp), right(fp), r(fr), l(fr), blue, blue, frost, frost)
  g.quad(left(rp), l(rr), r(rr), right(rp), dark, frost, frost, dark)
  k.bevel(roof, [0, h - 0.053, (rr + fr) / 2], [2 * upperWidth + 0.103, 0.105, rr - fr + 0.134], 0.045)
  for (const side of sides) {
    const a = side === -1 ? left : right,
      b = side === -1 ? l : r
    g.quad(a(fp), b(fr), b(rr), a(rp), dark, blue, frost, dark)
    k.beam(trim, a(fp), b(fr), 0.077, 0.087).beam(trim, b(fr), b(rr), 0.08, 0.086)
    k.beam(roof, a(rp), b(rr), 0.118, 0.111)
    k.beam(trim, a(fp), a(rp), 0.066, 0.063)
    for (const [pos, tilt] of pillars) {
      const post = k.p.length
      k.beam(tyre, a(pos), b(pos + tilt), 0.078, 0.121)
      if (!low && pos === pillars[0][0]) markPanel(k, post, side)
    }
    if (!low) {
      k.beam(steel, [side * 0.073, base + 0.032, fp + 0.011], [side * 0.733, base + 0.044, fp + 0.025], 0.021)
      k.beam(tyre, [side * 0.412, base + 0.039, fp + 0.05], [side * 0.257, base + 0.015, fp + 0.061], 0.031)
      const z = fp + 0.287,
        x = side * (w + 0.083)
      k.beam(coal, [side * (w - 0.119), base + 0.043, z + 0.076], [x, base + 0.118, z], 0.055)
      k.bevel(trim, [x, base + 0.131, z], [0.213, 0.119, 0.163], 0.035)
      k.box(blue, [x, base + 0.131, z + 0.085], [0.153, 0.087, 0.011])
    }
  }
}

export function outlet(k: Kit, x: number, y: number, z: number) {
  k.tube(steel, [x, y, z - 0.101], 0.104, 0.112, 0.183, 10, nose)
  k.tube(chrome, [x, y, z - 0.021], 0.108, 0.114, 0.033, 10, nose)
  k.tube(tyre, [x, y, z - 0.002], 0.083, 0.085, 0.014, 10, nose)
}
