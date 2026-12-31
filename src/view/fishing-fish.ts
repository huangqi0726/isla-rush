import * as T from 'three/webgpu'
import { attribute } from 'three/tsl'
import { clamp, mix, TAU, type V3 } from '../core/math'
import { Kit, blend, shade, type Paint } from './kit'
import { nightLight } from './surfaces'

// Side profile, thickness, dorsal height, tail span and ice-to-belly colours.
// These are independent meshes in metres, subsequently scaled to the catch.
const species = [
  [0.223, 0.121, 0.126, 0.181, '#9f3951', '#fb573a', '#ffc47d', '#fff0dd', '#e73b42', '#ffd65d'],
  [0.144, 0.096, 0.082, 0.153, '#133b57', '#137568', '#9cdeb5', '#ecf4dd', '#146272', '#a8fadb'],
  [0.261, 0.094, 0.12, 0.134, '#ed9121', '#ffbd21', '#ffe43d', '#fffbd5', '#f89221', '#142544'],
  [0.263, 0.238, 0.082, 0.103, '#965e2c', '#d89830', '#efd761', '#fcf6e1', '#fa9927', '#41273a'],
  [0.107, 0.093, 0.082, 0.181, '#124264', '#228ac1', '#62e6fc', '#f6f8ee', '#1760a2', '#bdfaff'],
  [0.119, 0.077, 0.271, 0.212, '#1f235e', '#52469e', '#7a9cf7', '#f5dfff', '#47328f', '#fd8a74'],
] as const
const dark = '#112137'
const pearl = '#fff6cf'
const axial: V3 = [Math.PI / 2, 0, 0]

/** A fusiform body, a separately articulated caudal fin and swept paired fins.
 * Local +X is the mouth, ±Z are the two visible flanks, Y is the back. */
export function buildFish(index: number) {
  const [height, thickness, crest, span, back, top, side, belly, fin, flash] = species[index]
  const puff = index === 3,
    butterfly = index === 2,
    flying = index === 4,
    sail = index === 5
  const k = new Kit(),
    tail = new Kit()
  const nose = puff ? 0.39 : 0.444,
    hinge = puff ? -0.267 : -0.318
  const mouth = nose + (sail ? 0.284 : 0.014)
  const spanX = nose - hinge
  const point = (t: number, a: number, lift = 0): V3 => {
    const body = Math.pow(Math.max(0, Math.sin(Math.PI * t)), puff ? 0.461 : butterfly ? 0.583 : 0.71)
    const fullness = 0.093 + body * (1.16 - 0.528 * t)
    const swell = height * fullness
    return [
      nose - spanX * t,
      Math.cos(a) * (swell + lift) + swell * (puff ? -0.147 : butterfly ? 0.111 : 0.046),
      Math.sin(a) * (thickness * fullness + lift),
    ]
  }
  const pigment = (t: number, a: number): Paint => {
    const y = Math.cos(a)
    const tint =
      y > 0.521
        ? blend(top, back, (y - 0.521) / 0.479)
        : y > -0.137
          ? blend(side, top, (y + 0.137) / 0.658)
          : blend(side, belly, clamp((-y - 0.137) / 0.617))
    if (butterfly && (Math.abs(t - 0.194) < 0.047 || Math.abs(t - 0.58) < 0.063 || t > 0.892)) return dark
    if (index === 0 && y > -0.25 && (Math.abs(t - 0.327) < 0.027 || Math.abs(t - 0.63) < 0.024)) return '#ffe09f'
    if (index === 1 && Math.abs(y) < 0.061) return flash
    if (flying && Math.abs(y + 0.284) < 0.09) return pearl
    return tint
  }
  const sections = 32,
    circumference = 20
  for (let i = 0; i < sections; i++) {
    const u = i / sections,
      v = (i + 1) / sections
    for (let j = 0; j < circumference; j++) {
      const a = (TAU * j) / circumference,
        b = (TAU * (j + 1)) / circumference
      k.quad(
        point(u, a),
        point(u, b),
        point(v, b),
        point(v, a),
        pigment(u, a),
        pigment(u, b),
        pigment(v, b),
        pigment(v, a)
      )
      if (i === 0) k.tri(point(0, a), point(0, b), [nose + 0.007, 0, 0], side)
      if (i === sections - 1) k.tri(point(1, a), point(1, b), [hinge - 0.004, 0, 0], fin)
    }
  }
  const widthAt = (t: number) => point(t, Math.PI * 0.5, 0.005)[2]
  for (const s of [-1, 1]) {
    const t = puff ? 0.187 : 0.143
    const [x, y, z] = point(t, 1.124 * s)
    const eye = puff ? 0.051 : butterfly ? 0.034 : 0.028
    k.ball(shade(back, 0.51), [x, y, z], [eye * 1.246, eye * 1.228, 0.021])
    k.tube(pearl, [x, y, z + s * 0.021], eye, eye, 0.013, 16, axial)
    k.tube(dark, [x + s * 0.001, y, z + s * 0.029], eye * 0.73, eye * 0.73, 0.008, 16, axial)
    k.ball('#ffffff', [x + eye * 0.219, y + eye * 0.238, z + s * 0.036], [eye * 0.216, eye * 0.216, 0.005])
    // Curved gill cover and a separate lower jaw.
    for (let j = 0; j < 8; j++) {
      const g = (u: number) => point(0.219 + 0.075 * Math.sin(u * Math.PI), s * (0.772 + u * 1.396), 0.004)
      k.beam(shade(back, 0.85), g(j / 8), g((j + 1) / 8), 0.006)
    }
    k.beam(dark, [nose + 0.008, 0, s * 0.004], point(0.061, s * 1.827, 0.003), 0.006)
    const shoulder = point(0.313, s * 1.783, 0.004)
    const wing = flying ? 0.519 : 0.116
    const rear: V3 = [-0.129, shoulder[1] + (flying ? 0.152 : -0.076), s * (thickness + wing)]
    const elbow: V3 = [shoulder[0] - 0.063, shoulder[1] + 0.037, s * (thickness + wing * 0.737)]
    const tip: V3 = [
      flying ? -0.357 : -0.165,
      shoulder[1] - (flying ? 0.015 : 0.119),
      s * (thickness + wing * 0.65),
    ]
    k.quad(shoulder, elbow, rear, tip, fin, flash, fin, shade(fin, 0.74))
    for (let i = 1; i <= 6; i++) {
      const f = i / 7
      k.beam(
        i % 2 ? shade(fin, 1.21) : flash,
        shoulder,
        [mix(rear[0], tip[0], f), mix(rear[1], tip[1], f), mix(rear[2], tip[2], f)],
        flying ? 0.004 : 0.002
      )
    }
    const markings = puff ? 31 : butterfly ? 1 : 17
    for (let i = 0; i < markings; i++) {
      const t = butterfly ? 0.719 : 0.313 + 0.563 * ((i * 0.618) % 1)
      const a = butterfly ? 1.147 : 0.503 + 1.154 * ((i * 0.283) % 1)
      const radius = butterfly ? 0.048 : puff ? 0.011 + 0.006 * Math.sin(i) ** 2 : 0.0047
      const q = point(t, a * s, 0.003)
      if (butterfly) k.ball('#fff7cc', q, [0.057, 0.055, 0.012])
      k.ball(
        puff || butterfly ? dark : index === 1 ? '#185355' : pearl,
        [q[0], q[1], q[2] + s * (butterfly ? 0.011 : 0.001)],
        [radius, radius, butterfly ? 0.012 : 0.005]
      )
      if (puff && i % 2 === 0)
        k.tri([q[0] - 0.011, q[1], q[2]], [q[0] + 0.009, q[1], q[2]], [q[0], q[1] + 0.023, q[2] + s * 0.018], pearl)
    }
    if (!puff && !butterfly) k.beam(flash, point(0.344, s * 1.551, 0.008), point(0.571, s * 1.551, 0.01), 0.004)
  }
  // A bill for the sailfish and a high ribbon for the butterflyfish.
  if (sail) k.tube('#45325d', [nose + 0.127, 0.013, 0], 0.001, 0.019, 0.314, 9, [0, 0, -Math.PI / 2])
  else k.ball(shade(side, 0.681), [nose, -0.009, 0], [0.017, 0.009, 0.018])
  const n = sail ? 17 : 10
  const finPoint = (i: number, edge: boolean): V3 => {
    const u = i / n,
      t = 0.246 + u * (puff ? 0.372 : 0.584)
    const [x, y] = point(t, 0)
    const arch = Math.sin(Math.PI * u) ** 0.573
    const drop = butterfly ? 0.272 : sail ? 0.202 : 0.072
    return [
      x - (edge ? drop * arch : 0),
      y + (edge ? crest * (0.054 + arch * (1.187 - 0.342 * u)) * (i % 2 ? 1 : 0.857) : -0.024),
      0,
    ]
  }
  for (let i = 0; i < n; i++) {
    const a = finPoint(i, false),
      b = finPoint(i, true),
      c = finPoint(i + 1, true),
      d = finPoint(i + 1, false)
    k.quad(a, b, c, d, back, i % 2 ? fin : flash, fin, top)
    k.beam(flash, b, c, 0.006)
    if (sail || i % 2 === 1) k.beam(flash, b, a, 0.004)
  }
  k.tri(point(0.465, Math.PI), point(0.804, Math.PI), [-0.19, -height * 1.368, 0], side, fin, flash)
  const tailLength = puff ? 0.193 : sail ? 0.236 : 0.216
  const edge = (t: number): V3 => {
    const distance = puff ? 1 - 0.443 * t * t : 0.553 + 0.447 * Math.abs(t) ** 1.18
    return [-tailLength * distance, t * span * (flying && t < 0 ? 1.34 : 1), 0]
  }
  for (let j = 0; j < 14; j++) {
    const a = edge(j / 7 - 1),
      b = edge((j + 1) / 7 - 1)
    const start: V3 = [0.012, 0, 0]
    tail.tri(start, a, b, fin, j % 2 ? flash : fin, fin)
    if (j % 2 === 0) tail.beam(shade(fin, 0.753), start, a, 0.004)
    tail.beam(flash, a, b, 0.006)
  }
  tail.ball(fin, [0, 0, 0], [0.025, 0.025, Math.min(0.031, widthAt(1) * 1.28)])
  const material = new T.MeshPhongNodeMaterial({ side: T.DoubleSide, vertexColors: true, shininess: 23 })
  material.emissiveNode = attribute('color', 'vec3').mul(nightLight.mul(0.329).add(0.106))
  const root = new T.Group(),
    body = k.mesh(material, false),
    finMesh = tail.mesh(material, false)
  root.name = 'pier-fish-' + index
  finMesh.position.x = hinge
  root.add(body, finMesh)
  return { root, mouth, length: mouth - hinge + tailLength, tail: finMesh }
}
