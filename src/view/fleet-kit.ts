import { Kit, blend, shade, type Paint } from './kit'
import { TAU, type V3 } from '../core/math'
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
export type WheelStyle = 'classic' | 'trail' | 'touring' | 'aero'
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
 * The rounded edges are flat facets, to match the original fleet. */
type Section = [number, number, number, number, number]
export function loft(k: Kit, paint: Paint, profile: Section[]) {
  const flank = shade(paint, 0.82),
    edge = blend(paint, ivory, 0.135)
  const colours = [shade(paint, 0.43), flank, paint, edge, paint, edge, paint, flank, shade(paint, 0.43), coal]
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
    if (last) {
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
}

export function wheelHouses({ body: k, size: { wheelZ, width: w, radius: r }, low }: Panels, edge: Paint) {
  const steps = low ? 8 : 13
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
    for (const [pos, tilt] of pillars) k.beam(tyre, a(pos), b(pos + tilt), 0.078, 0.121)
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

// All wheels rotate about local X; the two faces share geometry for both sides.
export function fleetWheel(style: WheelStyle, r: number, low: boolean) {
  const k = new Kit()
  const offroad = style === 'trail',
    classic = style === 'classic',
    aero = style === 'aero'
  const half = offroad ? 0.234 : aero ? 0.178 : 0.174
  const segments = low ? 12 : 24,
    metal = classic ? chrome : offroad ? amber : aero ? '#899ec4' : '#b6cbdb'
  k.tube(tyre, [0, 0, 0], r - 0.022, r - 0.022, half * 1.84, segments, axle)
  if (offroad && !low) {
    const n = 24
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n
      for (const side of sides)
        k.box(
          i % 2 ? coal : '#1b1c2d',
          [half * 0.54 * side, (r - 0.03) * Math.sin(a), (r - 0.03) * Math.cos(a)],
          [half * 1.047, 0.126, 0.052],
          [-a, 0, side * 0.187]
        )
    }
  } else k.tube('#1e1e30', [0, 0, 0], r, r, half * (offroad ? 1.92 : 1.33), segments, axle)
  for (const side of sides) {
    const disk = (x: number, radius: number, c: Paint, depth = 0.013, facets = segments) =>
      k.tube(c, [side * x, 0, 0], r * radius, r * radius, depth, facets, axle)
    if (low) {
      disk(half + 0.015, aero ? 0.78 : 0.67, metal)
      disk(half + 0.035, 0.54, tyre)
      for (let j = 0; j < 3; j++)
        k.box(metal, [side * (half + 0.048), 0, 0], [0.023, 0.067, r * 1.16], [(j * Math.PI) / 3, 0, 0])
      continue
    }
    disk(half * 0.91, 0.928, tyre, 0.055)
    disk(half + 0.009, classic ? 0.722 : aero ? 0.843 : 0.717, classic ? ivory : slate)
    disk(half + 0.019, classic ? 0.66 : aero ? 0.781 : 0.676, metal)
    disk(half + 0.03, aero ? 0.712 : 0.59, tyre)
    const n = classic ? 5 : offroad ? 6 : aero ? 11 : 8
    if (aero) disk(half + 0.039, 0.644, '#393249')
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        position = aero ? 0.477 : 0.385
      k.box(
        metal,
        [side * (half + 0.041), r * position * Math.sin(a), r * position * Math.cos(a)],
        [0.035, classic ? 0.089 : offroad ? 0.081 : 0.042, r * (aero ? 0.387 : 0.529)],
        [-a + (aero ? 0.35 : 0.07), 0, 0]
      )
      if (offroad) diskBolt(k, side * (half + 0.045), a, r * 0.635)
    }
    disk(half + 0.061, 0.267, metal, 0.028, 12)
    disk(half + 0.078, 0.18, aero ? '#6efffc' : classic ? '#9f3d31' : tyre, 0.021, 10)
    for (let i = 0; i < 5; i++) diskBolt(k, side * (half + 0.086), (i * TAU) / 5, r * 0.199)
  }
  return k.geometry()
}
function diskBolt(k: Kit, x: number, a: number, r: number) {
  k.tube(ivory, [x, Math.sin(a) * r, Math.cos(a) * r], 0.014, 0.014, 0.019, 5, axle)
}
