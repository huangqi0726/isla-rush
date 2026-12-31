import { CoachKit, Windscreen, coachSkin } from './coachwork'
import { drivingCabin, drivingPosition } from './cabin'
import { layoutFor, handleAt, VehicleDoor, type DoorParts } from './vehicle-door'
import { markPanel, panelRanges } from './vehicle-cut'
import { optics } from './optics'
import { enamel, glazed } from './enamel'
import { fox } from './fox'
import { wheelDetail, wheelGeometry, tyreScript } from './wheel-detail'
import { buildFleetBody, fleetShapes } from './fleet'
import type { BodySpec } from './fleet-kit'
import * as T from 'three/webgpu'
import { Kit, blend, canvasMap, contact, glow, shade, sign, unlit, solids, type Paint } from './kit'
import { type V3, TAU } from '../core/math'
import { carSpecs, paints } from '../game/data'

const black = '#17162b',
  ink = '#29253b',
  rim = '#b4bfce',
  glass = '#1c2846',
  warm = '#fff1c5'
const longitudinal: V3 = [Math.PI / 2, 0, 0]
const pos = (x: number, y: number, z: number): V3 => [x, y, z]

function rearPlate(num: number) {
  return canvasMap(256, 76, ctx => {
    ctx.fillStyle = '#15172b'
    ctx.fillRect(0, 0, 256, 76)
    ctx.fillStyle = '#fff5d3'
    ctx.fillRect(5, 5, 246, 66)
    ctx.fillStyle = '#3d2944'
    ctx.font = '1000 53px Arial'
    ctx.textAlign = 'center'
    ctx.fillText('ISLA  ' + String(num).padStart(2, '0'), 128, 58)
    ctx.fillStyle = '#ea473a'
    ctx.beginPath()
    ctx.arc(144, 37, 6, 0, Math.PI * 2)
    ctx.fill()
  })
}

function decal(n: number) {
  return canvasMap(256, 256, ctx => {
    ctx.fillStyle = '#fff3ce'
    ctx.beginPath()
    ctx.arc(128, 128, 111, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = ink
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(128, 128, 102, 0, TAU)
    ctx.stroke()
    ctx.font = 'italic 1000 121px Arial'
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.fillText(String(n).padStart(2, '0'), 126, 169)
  })
}
const plates: T.Texture[] = []
const decals: T.Texture[] = []
const shapes: BodySpec[] = [
  {
    width: 1.085,
    length: 2.26,
    wheelZ: 1.395,
    radius: 0.424,
    roof: 1.54,
    deck: 1.07,
    rearPillar: 1.54,
    rearRoof: 0.59,
    frontRoof: -0.46,
    frontPillar: -1.286,
  },
  {
    width: 1.01,
    length: 2.02,
    wheelZ: 1.264,
    radius: 0.417,
    roof: 1.79,
    deck: 1.15,
    rearPillar: 1.86,
    rearRoof: 1.27,
    frontRoof: -0.48,
    frontPillar: -1.22,
  },
  {
    width: 1.186,
    length: 2.46,
    wheelZ: 1.53,
    radius: 0.623,
    roof: 2.05,
    deck: 1.41,
    rearPillar: 0.78,
    rearRoof: 0.59,
    frontRoof: -0.57,
    frontPillar: -1.22,
  },
  {
    width: 1.153,
    length: 2.365,
    wheelZ: 1.485,
    radius: 0.402,
    roof: 1.374,
    deck: 0.997,
    rearPillar: 1.26,
    rearRoof: 0.46,
    frontRoof: -0.53,
    frontPillar: -1.706,
  },
]
export const vehicleDimensions: readonly BodySpec[] = [...shapes, ...fleetShapes]
const access = vehicleDimensions.map((shape, i) => layoutFor(i, shape, drivingPosition(i, shape)))
export const doorLayout = (model: number) => access[model]
export const doorHandleAt = (model: number, side: -1 | 1, open: number, inside = false) =>
  handleAt(model, doorLayout(model), vehicleDimensions[model], side, open, inside)
/** Hand-built longitudinal sections keep the arches, sill, canopy and rear panel distinct. */
function shell(
  k: Kit,
  windows: Kit,
  lights: Kit,
  brakes: Kit,
  group: T.Group,
  num: number,
  paint: Paint,
  low: boolean
) {
  const {
    width: w,
    length: l,
    wheelZ: z,
    radius: r,
    deck: y,
    roof: h,
    frontRoof: fr,
    frontPillar: fp,
    rearRoof: rr,
    rearPillar: rp,
  } = shapes[num]
  const rally = num === 1,
    supercar = num === 3,
    gt = num === 0
  const c = paint,
    side = shade(c, 0.91),
    accent = blend(c, '#fff0bb', 0.22),
    dark = shade(c, 0.54)
  const stripe = num === 1 ? warm : black
  const bottom = rally ? 0.271 : supercar ? 0.169 : 0.228
  const d = (q: number) => q * (w - 0.115)
  const cabin = (q: number) => q * (w - 0.3)
  const section = (zz: number, width: number, top: number, depth: number, hip: number) => {
    const verts: V3[] = []
    for (const [x, yy] of [
      [-0.8, depth],
      [-0.97, depth + 0.071],
      [-1, hip],
      [-0.955, top - 0.075],
      [-0.86, top],
      [0.86, top],
      [0.955, top - 0.075],
      [1, hip],
      [0.97, depth + 0.071],
      [0.8, depth],
    ]) {
      verts.push(pos(x * width, yy, zz))
    }
    return verts
  }
  const f = y - (supercar ? 0.314 : rally ? 0.097 : 0.16),
    b = y - 0.018
  const slices = [
    section(-l, w * (supercar ? 0.752 : 0.913), f - 0.024, bottom + 0.086, f - 0.18),
    section(-l + 0.19, w * 0.979, f + 0.041, bottom + 0.027, f - 0.124),
    section(-z, w, y - (supercar ? 0.091 : 0.008), bottom, y - 0.15),
    section(-0.86, w * 0.984, y, bottom, y - 0.146),
    section(0.73, w * 0.985, y, bottom, y - 0.146),
    section(z, w * 1.006, y + 0.012, bottom, y - 0.149),
    section(l - 0.2, w, b + 0.02, bottom + 0.018, b - 0.169),
    section(l, w * 0.943, b, bottom + 0.064, b - 0.182),
  ]
  const colours = [dark, side, c, accent, c, accent, c, side, dark, black]
  if (!low) coachSkin(k, slices, colours)
  else
    for (let i = 1; i < slices.length; i++) {
      const a = slices[i - 1],
        b = slices[i]
      for (let j = 0; j < a.length; j++) {
        const j1 = (j + 1) % a.length
        const tone = colours[j]
        k.quad(a[j], a[j1], b[j1], b[j], tone)
      }
    }
  k.box(c, [0, (b + bottom) / 2 + 0.024, l - 0.056], [w * 1.75, b - bottom - 0.065, 0.116])
  k.box(c, [0, (f + bottom) / 2 + 0.025, -l + 0.06], [w * 1.68, f - bottom - 0.073, 0.126])
  // Glazing sits behind a painted cage. Reflections are two-tone glass facets.
  const lowGlass = '#142039',
    upperGlass = '#38547a'
  const canopyY = y + 0.012
  const a = pos(-d(1), canopyY, fp),
    b1 = pos(d(1), canopyY, fp),
    t = pos(cabin(1), h - 0.055, fr),
    u = pos(-cabin(1), h - 0.055, fr)
  windows.quad(a, b1, t, u, glass, glass, '#506790', '#506790')
  const ar = pos(-d(1), canopyY, rp),
    br = pos(d(1), canopyY, rp),
    tr = pos(cabin(1), h - 0.055, rr),
    ur = pos(-cabin(1), h - 0.055, rr)
  windows.quad(ar, ur, tr, br, lowGlass, upperGlass, upperGlass, lowGlass)
  k.bevel(c, [0, h - 0.036, (fr + rr) / 2], [2 * cabin(1) + 0.106, 0.12, rr - fr + 0.136], 0.055)
  for (const signX of [-1, 1]) {
    const f1 = signX < 0 ? a : b1,
      f2 = signX < 0 ? u : t,
      r1 = signX < 0 ? ar : br,
      r2 = signX < 0 ? ur : tr
    windows.quad(f1, f2, r2, r1, glass, upperGlass, glass, lowGlass)
    k.beam(c, f1, f2, 0.098, 0.086).beam(c, r1, r2, 0.147, 0.139)
    k.beam(c, f2, r2, 0.081, 0.097).beam(ink, f1, r1, 0.076, 0.079)
    const p = rally ? 0.174 : 0.314
    const post = k.p.length
    k.beam(ink, [d(signX), y, p + 0.084], [cabin(signX), h - 0.06, p], 0.101, 0.098)
    if (!low) {
      markPanel(k, post, signX)
      k.beam(
        '#647492',
        [cabin(signX) * 1.02, h - 0.116, fr + 0.11],
        [cabin(signX) * 1.02, h - 0.116, p - 0.09],
        0.021,
        0.021
      )
      k.box(ink, [w * 0.995 * signX, y - 0.132, 0.459], [0.056, 0.062, 0.236])
      k.box(ink, [w * signX, y + 0.059, fp + 0.33], [0.27, 0.052, 0.083])
      k.bevel(c, [(w + 0.159) * signX, y + 0.105, fp + 0.34], [0.253, 0.145, 0.191], 0.05)
      k.box(glass, [(w + 0.159) * signX, y + 0.103, fp + 0.433], [0.186, 0.088, 0.018])
      k.beam(black, [w * signX, 0.32, -0.703], [w * signX, 0.32, 0.702], 0.043, 0.054)
    }
    // Fenders and separate cutouts make the wheels readable against the warm body.
    for (const zz of [z, -z]) {
      const trim = r + 0.138
      const sections = low ? 8 : 28
      for (let i = 0; i < sections; i++) {
        const polygon = (angle: number, rad: number, width: number) =>
          pos(signX * width, r + Math.sin(angle) * rad, zz + Math.cos(angle) * rad)
        const t = (i * Math.PI) / sections,
          t2 = ((i + 1) * Math.PI) / sections
        k.quad(
          polygon(t, trim, w + 0.035),
          polygon(t2, trim, w + 0.035),
          polygon(t2, trim - 0.108, w + 0.041),
          polygon(t, trim - 0.108, w + 0.041),
          supercar ? dark : ink
        )
        k.quad(
          polygon(t, trim, w + 0.035),
          polygon(t2, trim, w + 0.035),
          polygon(t2, trim - 0.033, w - 0.113),
          polygon(t, trim - 0.033, w - 0.113),
          rally ? ink : c
        )
        k.tri(
          polygon(t, r + 0.079, w + 0.028),
          polygon(t2, r + 0.079, w + 0.028),
          [signX * (w + 0.028), r, zz],
          black
        )
      }
      if (!low) k.box(ink, [signX * (w - 0.03), 0.286, zz + 0.445], [0.244, 0.429, 0.045], [-0.08, 0, 0])
    }
    k.box(ink, [signX * (w - 0.044), bottom + 0.023, 0], [0.237, 0.155, z * 2 - 1.001])
    k.box(accent, [signX * (w + 0.076), bottom + 0.125, 0], [0.02, 0.052, z * 2 - 1.05])
    if (!low) {
      const badge = sign(
        (decals[num] ??= decal(carSpecs[num].number)),
        [signX * (w + 0.011), y - 0.395, -0.081],
        0.61,
        0.61,
        signX * Math.PI * 0.5
      )
      group.add(badge)
    }
    if (!supercar) {
      const xx = signX * 0.166
      k.box(stripe, [xx, h + 0.028, (fr + rr) / 2], [0.229, 0.012, rr - fr + 0.046])
      k.box(stripe, [xx, b + 0.027, (rp + l) / 2 + 0.025], [0.225, 0.018, l - rp - 0.055])
      k.quad(
        [xx - 0.114, y + 0.026, fp],
        [xx + 0.114, y + 0.026, fp],
        [xx + 0.114, f + 0.063, -l + 0.165],
        [xx - 0.114, f + 0.063, -l + 0.165],
        stripe
      )
      k.box(stripe, [xx * 1.94, h + 0.029, (fr + rr) / 2], [0.029, 0.012, rr - fr + 0.043])
    }
  }
  {
    const spoilerH = rally ? h + 0.067 : b + (supercar ? 0.291 : 0.355),
      spoilerZ = rally ? rr + 0.32 : l - 0.169
    for (const s of [-1, 1]) {
      k.beam(
        ink,
        [s * 0.677, rally ? h - 0.033 : y, rally ? rr - 0.13 : l - 0.346],
        [s * 0.718, spoilerH, spoilerZ],
        0.105,
        0.088
      )
      k.box(black, [s * w * 0.968, spoilerH, spoilerZ], [0.063, 0.194, 0.424], [-0.085, 0, 0])
      k.box(c, [s * w * 0.968, spoilerH + 0.088, spoilerZ], [0.067, 0.039, 0.425], [-0.085, 0, 0])
    }
    k.bevel(ink, [0, spoilerH, spoilerZ], [w * 1.93, 0.094, 0.318], 0.035, [-0.124, 0, 0])
    k.box(black, [0, spoilerH + 0.049, spoilerZ + 0.141], [w * 1.93, 0.052, 0.036], [-0.124, 0, 0])
    if (gt) {
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          k.box(
            ink,
            [s * 0.655, y - 0.032 - i * 0.024, fp - 0.244 - i * 0.112],
            [0.326, 0.037, 0.056],
            [-0.22, 0, 0]
          )
    }
  }
  k.bevel(ink, [0, b - 0.185, l + 0.017], [w * 1.788, 0.331, 0.126], 0.057)
  k.bevel(ink, [0, bottom + 0.131, l + 0.046], [w * 1.867, 0.248, 0.178], 0.065)
  k.box(black, [0, bottom + 0.033, l + 0.036], [w * 1.798, 0.105, 0.211])
  k.bevel(black, [0, bottom + 0.302, l + 0.06], [0.752, 0.242, 0.07], 0.032)
  if (!low)
    group.add(sign((plates[num] ??= rearPlate(carSpecs[num].number)), [0, bottom + 0.299, l + 0.099], 0.57, 0.165))
  k.box(ink, [0, f - 0.148, -l - 0.004], [w * 1.771, 0.221, 0.074])
  k.bevel(black, [0, bottom + 0.144, -l + 0.01], [w * 1.858, 0.227, 0.17], 0.052)
  k.box(ink, [0, bottom - 0.02, -l + 0.013], [w * 1.919, 0.093, 0.279])
  for (let i = -2; i <= 2; i++) k.box('#323146', [i * 0.156, bottom + 0.005, l + 0.105], [0.036, 0.144, 0.177])
  for (const s of [-1, 1]) {
    const x = s * w * 0.65
    k.tube(rim, [x, bottom + 0.087, l + 0.15], 0.104, 0.104, 0.181, 12, longitudinal)
    k.tube(black, [x, bottom + 0.087, l + 0.244], 0.081, 0.081, 0.014, 12, longitudinal)
    if (gt) {
      for (let j = 0; j < 2; j++) {
        const xx = s * (w * 0.728 - j * 0.261)
        k.tube(black, [xx, b - 0.183, l + 0.078], 0.14, 0.14, 0.054, 16, longitudinal)
        brakes.tube('#ff223a', [xx, b - 0.183, l + 0.111], 0.113, 0.113, 0.027, 16, longitudinal)
        brakes.tube('#ffb366', [xx, b - 0.183, l + 0.128], 0.081, 0.081, 0.009, 16, longitudinal)
        brakes.tube('#e31a32', [xx, b - 0.183, l + 0.136], 0.06, 0.06, 0.009, 16, longitudinal)
      }
    } else {
      brakes.box('#ff2539', [s * w * 0.594, b - 0.16, l + 0.091], [0.638, 0.126, 0.039])
      brakes.box('#ffa068', [s * w * 0.594, b - 0.151, l + 0.116], [0.635, 0.038, 0.017])
    }
    if (!supercar) {
      lights.box(warm, [x, f - 0.128, -l - 0.048], [0.427, 0.109, 0.034])
      lights.box('#ffb42a', [s * w * 0.855, f - 0.128, -l - 0.044], [0.084, 0.106, 0.033])
    }
    if (!low) {
      const lamp = glow('#ff2227', 0.92, 0.53)
      lamp.position.set(s * 0.66, b - 0.164, l + 0.177)
      group.add(lamp)
      const front = glow('#ffd674', 1, 0.53)
      front.position.set(x, f - 0.127, -l - 0.099)
      group.add(front)
    }
  }
  const gold = '#ffbb47'
  const ruby = '#e63342'
  const livery = rally ? '#fff3ca' : gt ? '#2e2640' : '#9eefed'
  // Splitters, panel seams and inset louvres keep each car identifiable in the rear camera.
  for (const s of [-1, 1]) {
    const x = s * (w + 0.006)
    const panel = (z: number, y: number, u = 0): V3 => [x + s * u, y, z]
    k.quad(
      panel(-0.914, bottom + 0.121),
      panel(0.83, bottom + 0.121),
      panel(0.851, bottom + 0.25),
      panel(-0.823, bottom + 0.19),
      livery
    )
    k.beam(dark, panel(-0.687, y - 0.114), panel(-0.776, bottom + 0.21), 0.017)
    k.beam(dark, panel(0.594, y - 0.08), panel(0.553, bottom + 0.207), 0.016)
    for (let i = 0; i < 4; i++) {
      const z = 0.771 - 0.074 * i
      const rib = k.p.length
      k.box(gt ? ink : rally ? warm : livery, [x + s * 0.031, y - 0.252, z], [0.017, 0.161, 0.036], [-0.315, 0, 0])
      if (!low && !supercar && i >= 2) markPanel(k, rib, s, i === 3)
    }
    k.beam(black, [s * 0.157, y + 0.032, fp - 0.032], [s * 0.703, y + 0.051, fp - 0.059], 0.027)
    k.beam('#464052', [s * 0.099, y + 0.027, fp - 0.029], [s * 0.319, y + 0.047, fp - 0.056], 0.023)
    k.box(dark, [s * 0.851, bottom + 0.236, -l + 0.174], [0.249, 0.161, 0.738])
    if (!low)
      for (let j = 0; j < 3; j++)
        k.box('#6e5362', [s * 0.689, bottom + 0.063 + j * 0.037, -l - 0.077], [0.35, 0.017, 0.049])
    for (let j = 0; j < 3; j++) {
      k.box(black, [s * (0.72 + j * 0.091), bottom + 0.048, l + 0.094], [0.036, 0.153, 0.169], [-0.179, 0, 0])
    }
    k.box(livery, [s * 0.849, 0.323, l + 0.135], [0.204, 0.038, 0.033])
    if (gt) {
      k.box(black, [s * 0.77, y + 0.026, l - 0.413], [0.206, 0.032, 0.388], [0, s * 0.071, 0])
      for (let j = 0; j < 5; j++)
        k.box('#5a5061', [s * 0.77, y + 0.063, l - 0.567 + 0.068 * j], [0.201, 0.034, 0.024])
      k.box(c, [s * 0.697, bottom + 0.344, -l - 0.051], [0.468, 0.072, 0.083])
      k.box(black, [s * 0.844, 0.473, -l - 0.077], [0.203, 0.143, 0.042])
      lights.box('#fead3e', [s * 0.847, 0.507, -l - 0.112], [0.142, 0.051, 0.028])
    }
  }
  if (gt) {
    k.bevel(ink, [0, y + 0.046, -1.734], [0.598, 0.071, 0.456], 0.033, [0.069, 0, 0])
    k.bevel('#3e3446', [0, y + 0.087, -1.699], [0.523, 0.034, 0.397], 0.011, [0.039, 0, 0])
    k.box(black, [0, y + 0.059, -1.964], [0.475, 0.056, 0.033])
    k.bevel(ruby, [0.351, bottom + 0.21, -l - 0.132], [0.092, 0.122, 0.081], 0.033)
    for (let j = 0; j < 3; j++) k.box('#655265', [0, f - 0.191 + j * 0.061, -l - 0.06], [0.754, 0.018, 0.039])
    k.box('#d99132', [0, bottom - 0.055, -l - 0.058], [1.861, 0.026, 0.233])
    k.box(black, [0, b + 0.389, l - 0.146], [1.934, 0.047, 0.201], [-0.101, 0, 0])
    brakes.box('#fa3357', [0, b + 0.318, l + 0.004], [0.421, 0.026, 0.026])
  }
  if (rally) {
    k.bevel(ink, [0, h + 0.086, -0.169], [0.682, 0.203, 0.474], 0.059, [-0.147, 0, 0])
    k.box(glass, [0, h + 0.091, -0.411], [0.579, 0.112, 0.034])
    k.box(warm, [0, h + 0.183, -0.184], [0.612, 0.054, 0.362], [-0.147, 0, 0])
    k.beam(black, [-0.624, h + 0.032, 0.825], [-0.643, h + 0.552, 1.073], 0.019)
    k.bevel(ink, [0, 0.691, -l - 0.062], [1.266, 0.406, 0.217], 0.084)
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.296
      k.tube(black, [x, 0.741, -l - 0.158], 0.157, 0.157, 0.201, 16, longitudinal)
      k.tube(rim, [x, 0.741, -l - 0.263], 0.131, 0.131, 0.04, 16, longitudinal)
      lights.tube(i === 1 || i === 2 ? warm : gold, [x, 0.741, -l - 0.288], 0.115, 0.115, 0.021, 16, longitudinal)
      if (!low) for (const u of [-1, 1]) k.box(ink, [x + u * 0.06, 0.742, -l - 0.306], [0.009, 0.184, 0.009])
    }
    for (const s of [-1, 1]) {
      k.box(ruby, [s * 0.889, 0.277, z + 0.483], [0.374, 0.317, 0.064], [-0.074, 0, 0])
      k.box(warm, [s * 0.889, 0.187, z + 0.537], [0.248, 0.05, 0.027])
      for (let i = 0; i < 3; i++) {
        const y0 = y + 0.014 - i * 0.011
        k.box(ink, [s * 0.529, y0, fp - 0.198 - i * 0.081], [0.346, 0.047, 0.041], [-0.096, 0, 0])
      }
      k.box(ink, [s * 0.776, 1.274, l - 0.212], [0.181, 0.296, 0.101], [-0.707, 0, 0])
      brakes.box('#ff314a', [s * 0.774, 1.268, l - 0.146], [0.129, 0.226, 0.062], [-0.62, 0, 0])
    }
    k.beam(black, [0.024, 1.258, l - 0.088], [-0.52, 1.33, l - 0.139], 0.041)
    k.box(warm, [0, h + 0.081, rr + 0.415], [1.737, 0.056, 0.126], [-0.086, 0, 0])
  }
  if (supercar) {
    const lamp = blend('#41fafa', '#ffffff', 0.67)
    k.bevel(ink, [0, y + 0.032, 1.657], [1.182, 0.104, 0.938], 0.038)
    for (let i = 0; i < 8; i++)
      k.box('#544660', [0, y + 0.094, 1.355 + i * 0.104], [1.173, 0.046, 0.054], [-0.287, 0, 0])
    k.bevel('#292035', [0, bottom + 0.091, -l - 0.045], [1.895, 0.139, 0.27], 0.043)
    k.box(livery, [0, bottom + 0.014, -l - 0.13], [1.87, 0.02, 0.094])
    for (const s of [-1, 1]) {
      const a: V3 = [s * 0.481, 0.702, -l - 0.019],
        b: V3 = [s * 0.92, 0.771, -l + 0.1],
        c1: V3 = [s * 0.902, 0.927, -l + 0.529],
        e: V3 = [s * 0.556, 0.858, -l + 0.51]
      k.quad(a, b, c1, e, black)
      k.beam(black, [s * 0.709, 0.687, -l - 0.04], [s * 0.884, 0.785, -l + 0.416], 0.182, 0.041)
      for (let i = 0; i < 3; i++) {
        lights.box(
          lamp,
          [s * (0.599 + 0.053 * i), 0.704 + i * 0.057, -l - 0.039 + 0.136 * i],
          [0.32, 0.035, 0.053],
          [0.17, s * 0.183, 0]
        )
      }
      k.box(black, [s * (w + 0.019), 0.572, 0.588], [0.058, 0.317, 0.483], [0.236, 0, 0])
      k.beam(livery, [s * (w + 0.057), 0.403, 0.416], [s * (w + 0.058), 0.726, 0.794], 0.054)
      k.beam(livery, [s * 0.526, h + 0.039, fr], [s * 0.526, h + 0.039, rr], 0.041)
      k.beam(livery, [s * 0.511, y - 0.013, fp + 0.075], [s * 0.37, 0.718, -l + 0.05], 0.046)
      k.box(black, [s * 0.974, bottom + 0.075, -l + 0.518], [0.24, 0.149, 0.892], [0.028, s * 0.234, 0])
      brakes.box('#fa273a', [s * 0.379, y - 0.168, l + 0.116], [0.421, 0.046, 0.018])
      brakes.box('#ff3855', [s * 0.998, y - 0.227, l + 0.105], [0.061, 0.201, 0.037], [0, 0, s * 0.32])
    }
  }
  k.box(rim, [0, b - 0.172, l + 0.098], [0.099, 0.099, 0.021], [0, 0, 0.785])
  if (!low) {
    for (let i = -1; i <= 1; i++) k.box('#a2a7bf', [i * 0.121, b - 0.251, l + 0.085], [0.07, 0.014, 0.014])
  }
}

export class Vehicle {
  root = new T.Group()
  body = new T.Group()
  wheels: T.Group[] = []
  flames: T.Group[] = []
  brakeMat = new T.MeshBasicMaterial({ vertexColors: true })
  shadow = contact(3.53, 6.53, 0.74)
  shape: BodySpec
  private parts?: DoorParts
  private door?: VehicleDoor
  setDoor(side: -1 | 1, open: number) {
    if (!this.parts) return
    if (!(open > 0)) {
      this.door?.set(0)
      return
    }
    const entry = doorLayout(this.model)
    if (this.door && this.door.side !== side && entry.kind !== 'canopy') {
      this.door.dispose()
      this.door = undefined
    }
    this.door ??= new VehicleDoor(this.parts, entry, this.model, this.shape, this.paint, side)
    this.door.set(open)
  }
  constructor(
    public model = 0,
    public paint = paints[0],
    public low = false,
    public wrap = 0
  ) {
    const build = low ? Kit : CoachKit
    const k = new build(),
      lights = new build(),
      brakes = new build()
    const style = fleetShapes[model - shapes.length]
    this.shape = vehicleDimensions[model]
    const { length: l, width: w, wheelZ: z, radius: r } = this.shape
    const windows = low ? new Kit() : new Windscreen()
    const wheel = wheelGeometry(model, r, low)
    if (style) buildFleetBody(style, { body: k, glass: windows, headlights: lights, brakes, paint, low })
    else if (model === 2) fox(k, windows, lights, brakes, this.body, paint, low)
    else {
      shell(k, windows, lights, brakes, this.body, model, paint, low)
    }
    if (style && !low) {
      const {
        badge: [x, y, zz, size],
        plate: [py, pz],
        front,
        rear,
      } = style
      const number = carSpecs[model].number
      this.body.add(sign((plates[model] ??= rearPlate(number)), [0, py, pz], 0.547, 0.16))
      for (const s of [-1, 1]) {
        const mark = sign((decals[model] ??= decal(number)), [x * s, y, zz], size, size, s * Math.PI * 0.5)
        const head = glow(style.glow, 0.91, 0.5)
        const tail = glow('#ff2636', 0.89, 0.55)
        head.position.set(s * front[0], front[1], front[2])
        tail.position.set(s * rear[0], rear[1], rear[2])
        this.body.add(mark, head, tail)
      }
    }
    const paintMat = low
      ? new T.MeshPhongMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          shininess: 19,
          specular: new T.Color(0.052, 0.024, 0.033),
        })
      : enamel(paint, wrap)
    const glazing = windows.mesh(low ? paintMat : glazed(), false)
    this.body.add(glazing)
    let lining: DoorParts['cabin'] | undefined
    if (!low) {
      optics(model, this.shape, k, lights, brakes)
      const cabin = drivingCabin(model, this.shape, paint)
      lining = cabin.mesh(
        new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, shininess: 16, specular: 0x292431 }),
        false
      )
      this.body.add(lining)
    }
    const bright = new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.195, 1.426, 1.066) })
    const skin = k.mesh(paintMat)
    this.body.add(skin, lights.mesh(bright, false), brakes.mesh(this.brakeMat, false))
    if (lining && doorLayout(model).kind !== 'climb')
      this.parts = { body: this.body, paint: skin, glass: glazing, cabin: lining, panels: panelRanges(k) }
    this.root.add(this.body)
    const wheelMat = new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      shininess: 37,
      specular: new T.Color(0.064, 0.061, 0.07),
    })
    const detail = low ? undefined : wheelDetail(model, r)
    for (const dir of [-1, 1])
      for (const side of [-1, 1]) {
        const sus = new T.Group()
        const tyre = new T.Mesh(wheel, wheelMat)
        tyre.rotation.y = side < 0 ? Math.PI : 0
        sus.add(tyre)
        if (detail) {
          const brake = new T.Mesh(detail.brake, wheelMat)
          brake.rotation.y = tyre.rotation.y
          sus.add(brake)
          tyre.add(tyreScript(model, r, detail.width))
        }
        tyre.castShadow = true
        tyre.receiveShadow = true
        sus.position.set(side * (w - 0.081), r, dir * z)
        this.root.add(sus)
        this.wheels.push(sus)
      }
    for (const s of [-1, 1]) {
      const flame = new T.Group()
      if (style) flame.position.set(s * style.outletX, style.outletY, style.outletZ)
      else flame.position.set(s * w * 0.65, [0.315, 0.358, 0.584, 0.256][model], l + (model === 2 ? 0.043 : 0.239))
      const jet = new Kit()
        .tube('#2bbfff', [0, 0, 0.42], 0.01, 0.087, 0.84, 7, longitudinal)
        .tube('#e1fffb', [0, 0, 0.225], 0.015, 0.065, 0.45, 7, longitudinal)
      const flare = glow('#48cfff', 1.24, 0.96)
      flare.position.z = 0.25
      flame.add(jet.mesh(unlit, false), flare)
      flame.visible = false
      this.flames.push(flame)
      this.body.add(flame)
    }
    if (!low)
      for (const wheel of this.wheels) {
        const patch = contact(0.96, 1.796, 0.82)
        this.shadow.add(patch)
        patch.rotation.x = 0
        patch.position.set(wheel.position.x, -wheel.position.z, 0.007)
      }
    this.shadow.position.y = 0.045
    this.root.add(this.shadow)
  }
  tick(distance: number, steer: number, pitch: number, roll: number, boost: boolean, brake: boolean, air = 0) {
    this.body.rotation.set(pitch, 0, roll, 'YXZ')
    this.wheels.forEach((wheel, i) => {
      wheel.rotation.y = i < 2 ? -steer * 0.41 : 0
      wheel.children[0].rotation.x -= distance / this.shape.radius
    })
    this.brakeMat.color.setScalar(brake ? 2.8 : 0.92)
    for (const jet of this.flames) {
      jet.visible = boost
      jet.scale.z = 0.82 + Math.random() * 0.55
    }
    this.shadow.position.y = 0.041 - air
    this.shadow.visible = air < 1.7
    for (const patch of this.shadow.children) patch.visible = air < 0.17
  }
  dispose() {
    this.door?.dispose()
    this.root.removeFromParent()
    const mats = new Set<T.Material>()
    this.root.traverse(obj => {
      if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
        if (obj instanceof T.Mesh && !obj.geometry.userData.sharedWheel) obj.geometry.dispose()
        if (obj.material !== unlit && obj.material !== undefined && !Array.isArray(obj.material))
          mats.add(obj.material)
      }
    })
    for (const m of mats) if (m !== unlit && m !== solids) m.dispose()
  }
}
