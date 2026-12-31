import * as T from 'three/webgpu'
import { clamp } from '../core/math'
import { carSpecs } from '../game/data'
import type { Driver } from '../game/drive'
import { Kit, type Paint } from './kit'
import { axial, bezel, bone, charcoal, metal, stroke, type Trim } from './cockpit-trim'

const segments = [
  [0, 1, 1, 1],
  [1, 1, 1, 0.5],
  [1, 0.5, 1, 0],
  [1, 0, 0, 0],
  [0, 0, 0, 0.5],
  [0, 0.5, 0, 1],
  [0, 0.5, 1, 0.5],
  [0, 1, 1, 0],
  [0, 0.5, 1, 0],
  [0, 0.5, 1, 1],
  [0, 0, 1, 1],
  [0.5, 0, 0.5, 1],
  [0, 1, 0.69, 1],
  [0.69, 1, 1, 0.8],
  [1, 0.8, 1, 0.2],
  [1, 0.2, 0.69, 0],
  [0.69, 0, 0, 0],
  [0, 1, 0.5, 0.55],
  [1, 1, 0.5, 0.55],
  [0.5, 0.55, 0.5, 0],
]
const glyphs: Record<string, number[]> = {
  '0': [0, 1, 2, 3, 4, 5],
  '1': [1, 2],
  '2': [0, 1, 3, 4, 6],
  '3': [0, 1, 2, 3, 6],
  '4': [1, 2, 5, 6],
  '5': [0, 2, 3, 5, 6],
  '6': [0, 2, 3, 4, 5, 6],
  '7': [0, 1, 2],
  '8': [0, 1, 2, 3, 4, 5, 6],
  '9': [0, 1, 2, 3, 5, 6],
  R: [0, 1, 4, 5, 6, 8],
  N: [1, 2, 4, 5, 7],
  D: [4, 5, 12, 13, 14, 15, 16],
  P: [0, 1, 4, 5, 6],
  I: [0, 3, 11],
  S: [0, 2, 3, 5, 6],
  L: [3, 4, 5],
  A: [0, 1, 2, 4, 5, 6],
  H: [1, 2, 4, 5, 6],
  M: [1, 2, 4, 5, 17, 18],
  K: [4, 5, 8, 9],
  '/': [10],
  T: [0, 11],
  E: [0, 3, 4, 5, 6],
  X: [7, 10],
  G: [0, 2, 3, 4, 5, 6],
  V: [17, 18, 19],
  B: [0, 1, 2, 3, 4, 5, 6],
  O: [0, 1, 2, 3, 4, 5],
}
export function lettering(k: Kit, label: string, x: number, y: number, z: number, h: number, color: Paint) {
  const w = 0.615 * h,
    stride = w * 1.427
  let start = x - (label.length - 1) * stride * 0.5 - w * 0.5
  for (const c of label) {
    for (const line of glyphs[c] ?? []) {
      const [a, b, p, q] = segments[line]
      stroke(k, color, start + w * a, y + (b - 0.5) * h, start + w * p, y + (q - 0.5) * h, z, h * 0.107)
    }
    start += stride
  }
}
const face = '#0c131e'
const hot = '#ff4437'
const bright = '#d6f5ff'
const dialAngle = (amount: number) => 2.41 * (clamp(amount) * 2 - 1)

// Static tick marks sit on a real face behind each pivoting needle.
function dial(k: Kit, lights: Kit, x: number, rpm: boolean, trim: Trim) {
  const classic = trim.kind === 'classic',
    trail = trim.kind === 'trail'
  const radius = classic ? 0.066 : 0.061
  const ring = classic ? bone : trail ? '#7b7773' : metal
  const ink = classic ? '#412821' : bright
  k.tube(charcoal, [x, 0, 0.012], radius + 0.012, radius + 0.019, 0.044, 36, axial)
  bezel(k, ring, [x, 0, 0.033], radius + 0.003, 0.0051, 40)
  k.tube(classic ? '#fff1cd' : face, [x, 0, 0.035], radius, radius, 0.005, 40, axial)
  const count = rpm ? 8 : 6
  const markings = classic ? k : lights
  for (let i = 0; i <= count * 5; i++) {
    const a = dialAngle(i / (count * 5)),
      major = i % 5 === 0
    const outside = radius - 0.004,
      inside = radius - (major ? 0.015 : 0.01)
    const tone = rpm && i > count * 4 ? hot : ink
    stroke(
      markings,
      tone,
      x + Math.sin(a) * inside,
      Math.cos(a) * inside,
      x + Math.sin(a) * outside,
      Math.cos(a) * outside,
      0.039,
      major ? 0.0029 : 0.00137
    )
    const d = radius - 0.025
    if (major)
      lettering(markings, String(rpm ? i / 5 : i * 10), x + Math.sin(a) * d, Math.cos(a) * d, 0.039, 0.0093, tone)
  }
  lettering(markings, rpm ? 'RPM' : 'KM/H', x, -0.031, 0.04, 0.0089, ink)
  k.tube(ring, [x, 0, 0.047], 0.0071, 0.009, 0.006, 16, axial)
  const tip = radius - 0.012
  const pointer = new Kit()
  pointer.quad(
    [-0.0035, -0.014, 0],
    [0.0035, -0.014, 0],
    [0.0014, tip, 0],
    [-0.0014, tip, 0],
    classic ? hot : trim.accent
  )
  return pointer
}

// All numerical readings and the two bars share one vertex buffer. Change
// only its small index list when a reading changes, with no canvas uploads.
function digits(trim: Trim, material: T.Material) {
  const k = new Kit(),
    electric = trim.kind === 'electric'
  const z = 0.047
  const digitHeight = electric ? 0.061 : 0.036
  const data: number[] = []
  const index = (draw: () => void) => {
    const start = k.p.length / 3
    draw()
    const end = k.p.length / 3
    const range = []
    for (let i = start; i < end; i++) range.push(i)
    return range
  }
  const speed = [-1, 0, 1].map(i =>
    Array.from({ length: 10 }, (_, n) =>
      index(() => {
        lettering(k, String(n), i * digitHeight * 0.907, 0.008, z, digitHeight, bright)
      })
    )
  )
  const gear = 'RN1234567D'.split('').map(c =>
    index(() => {
      lettering(k, c, electric ? 0.113 : 0, electric ? 0.005 : -0.031, z, electric ? 0.04 : 0.024, trim.accent)
    })
  )
  const revs = Array.from({ length: 26 }, (_, i) =>
    index(() => {
      const x = (i - 12.5) * (electric ? 0.0146 : 0.0044)
      stroke(
        k,
        i > 21 ? hot : trim.accent,
        x - 0.001,
        0.058,
        x + 0.001,
        0.064 + i * 0.00032,
        z,
        electric ? 0.011 : 0.00287
      )
    })
  )
  const boost = Array.from({ length: 14 }, (_, i) =>
    index(() => {
      const half = i < 7 ? -1 : 1
      const x = (i - 6.5) * (electric ? 0.012 : 0.005) + half * (electric ? 0.048 : 0.017)
      stroke(k, '#45eaf3', x, -0.036, x, -0.029, z, electric ? 0.008 : 0.0037)
    })
  )
  const geometry = k.geometry()
  const indices = new T.BufferAttribute(new Uint16Array(k.p.length / 3), 1).setUsage(T.DynamicDrawUsage)
  geometry.setIndex(indices)
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'cockpit-readings'
  let lastSpeed = -1,
    lastGear = -1,
    lastRevs = -1,
    lastBoost = -1
  return {
    mesh,
    update(d: Driver) {
      const kmh = clamp(Math.round(Math.abs(d.speed) * 3.6), 0, 999)
      const drive = d.gear < 0 ? 0 : !d.gear ? 1 : carSpecs[trim.model].directDrive ? 9 : 1 + d.gear
      const rpm = Math.ceil(clamp(d.rpm) * revs.length)
      const charge = Math.ceil(clamp(d.nitro) * boost.length)
      if (kmh === lastSpeed && drive === lastGear && rpm === lastRevs && charge === lastBoost) return
      data.length = 0
      data.push(
        ...speed[0][Math.floor(kmh / 100)],
        ...speed[1][Math.floor(kmh / 10) % 10],
        ...speed[2][kmh % 10],
        ...gear[drive]
      )
      for (let i = 0; i < rpm; i++) data.push(...revs[i])
      for (let i = 0; i < charge; i++) data.push(...boost[i])
      indices.set(data)
      indices.needsUpdate = true
      geometry.setDrawRange(0, data.length)
      lastSpeed = kmh
      lastGear = drive
      lastRevs = rpm
      lastBoost = charge
    },
  }
}

export function instruments(trim: Trim, solid: T.Material, lit: T.Material) {
  const group = new T.Group()
  group.name = 'cockpit-instruments'
  const panel = new Kit(),
    lights = new Kit()
  const classic = trim.kind === 'classic',
    electric = trim.kind === 'electric'
  const edge = classic ? '#b58c63' : trim.inset
  panel.bevel(edge, [0, 0.003, -0.035], [0.494, 0.208, 0.103], 0.049)
  panel.bevel(face, [0, 0, -0.006], [0.467, 0.185, 0.058], 0.026)
  const needles: T.Mesh[] = []
  if (!electric)
    for (const side of [-1, 1]) {
      const x = side * 0.124
      const needle = dial(panel, lights, x, side < 0, trim).mesh(lit, false)
      needle.receiveShadow = false
      needle.name = side < 0 ? 'cockpit-revs' : 'cockpit-speed'
      needle.position.set(x, 0, 0.044)
      needles.push(needle)
      group.add(needle)
    }
  else {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const x = side * (0.176 + 0.008 * j)
        stroke(lights, trim.accent, x, -0.017, x + 0.008 * side, 0.029, 0.044, 0.003)
      }
    }
    lettering(lights, 'EP', -0.129, 0.006, 0.045, 0.026, trim.accent)
  }
  lettering(lights, 'KM/H', 0, electric ? -0.036 : 0.038, 0.044, 0.009, trim.accent)
  const readout = digits(trim, lit)
  const emit = lights.mesh(lit, false)
  emit.receiveShadow = false
  group.add(panel.mesh(solid, false), emit, readout.mesh)
  group.position.set(0, -0.295, -0.761)
  group.rotation.x = -0.223
  return {
    group,
    update(d: Driver) {
      if (!electric) {
        needles[0].rotation.z = -dialAngle(d.rpm)
        needles[1].rotation.z = -dialAngle((Math.abs(d.speed) * 3.6) / 300)
      }
      readout.update(d)
    },
  }
}
