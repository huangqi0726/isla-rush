import * as T from 'three/webgpu'
import { randomSeed, TAU, type Point, type V3 } from '../core/math'
import type { Prop } from '../core/objects'
import { Kit, blend, shade, solids, type Paint } from './kit'

const cream = '#fff2cc',
  chalk = '#f7e4bb',
  slate = '#394761',
  glass = '#315772'
const bark = '#633a34',
  oak = '#a35b39',
  pine = '#205856',
  sage = '#84a255'
const vermilion = '#d84232',
  honey = '#ffc452',
  copper = '#c47636',
  iron = '#352938'
const forward: V3 = [Math.PI / 2, 0, 0]
const sides = [-1, 1]

// All buildings face local +Z. Windows share one casement with a separate
// warm pane for the existing day/night emission batches.
function windowAt(k: Kit, lit: Kit, pos: V3, yaw: number, w: number, h: number, on: boolean, shutters?: Paint) {
  const [x, y, z] = pos
  const panel = (
    kit: Kit,
    color: Paint,
    u: number,
    v: number,
    d: number,
    width: number,
    height: number,
    depth: number
  ) =>
    kit.box(
      color,
      [x + u * Math.cos(yaw) + d * Math.sin(yaw), y + v, z - u * Math.sin(yaw) + d * Math.cos(yaw)],
      [width, height, depth],
      [0, yaw, 0]
    )
  panel(k, slate, 0, 0, 0.035, w + 0.22, h + 0.22, 0.26)
  panel(on ? lit : k, on ? '#ffbe67' : glass, 0, 0, 0.18, w, h, 0.041)
  panel(k, cream, 0, 0, 0.232, 0.077, h, 0.072)
  panel(k, cream, 0, 0.14 * h, 0.235, w, 0.083, 0.072)
  panel(k, cream, 0, -h * 0.5 - 0.108, 0.132, w + 0.413, 0.155, 0.414)
  if (shutters)
    for (const f of sides) {
      panel(k, shutters, f * (w * 0.5 + 0.316), 0, 0.121, 0.355, h + 0.19, 0.153)
      for (const v of sides)
        panel(k, shade(shutters, 0.61), f * (w * 0.5 + 0.316), v * h * 0.31, 0.212, 0.366, 0.097, 0.064)
    }
}

// Build the walls, gables and folded metal roof from the same half-profile.
// The last roof course extends past the walls, leaving a shaded eave.
function gable(k: Kit, wall: Paint, roof: Paint, depth: number, profile: [number, number][]) {
  const [width, eave] = profile[profile.length - 1]
  const ridge = profile[0][1]
  k.box('#8b7766', [0, -0.46, 0], [width * 2 + 0.19, 1.856, depth * 2 + 0.2], [0, 0, 0], 0.39)
  k.box(wall, [0, (eave + 0.404) / 2, 0], [width * 2, eave - 0.404, depth * 2], [0, 0, 0], 0.22)
  for (let i = 1; i < profile.length; i++) {
    const [a, b] = profile[i - 1],
      [c, d] = profile[i]
    const length = Math.hypot(c - a, d - b),
      angle = Math.atan2(d - b, c - a)
    const overhang = i === profile.length - 1 ? 0.494 : 0
    const x = (a + c + Math.cos(angle) * overhang) * 0.5,
      y = (b + d + Math.sin(angle) * overhang) * 0.5
    for (const f of sides) {
      const tilt: V3 = [0, 0, f * angle]
      const span = length + overhang + 0.065
      k.box(i === 1 ? roof : shade(roof, 0.79), [f * x, y, 0], [span, 0.278, 2 * depth + 0.97], tilt, 0.17)
      for (const s of sides) {
        k.tri([0, eave, s * depth], [f * a, b, s * depth], [f * c, d, s * depth], wall)
        k.box(cream, [f * x, y - 0.067, s * (depth + 0.488)], [span, 0.282, 0.141], tilt)
      }
      for (let j = -3; j <= 3; j++) {
        const seam: V3 = [
          f * (x - 0.148 * Math.sin(angle)),
          y + 0.148 * Math.cos(angle),
          (j * (depth + 0.388)) / 3.5,
        ]
        k.box(shade(roof, 0.68), seam, [span - 0.031, 0.067, 0.088], tilt)
      }
    }
  }
  k.box(shade(roof, 0.672), [0, ridge + 0.105, 0], [0.369, 0.268, 2 * depth + 1.15])
}

function barn(k: Kit, lit: Kit) {
  gable(k, '#b8653b', vermilion, 4.455, [
    [0, 8.61],
    [4.41, 7.37],
    [5.963, 4.671],
  ])
  for (const f of sides) {
    const face = f * 4.481
    k.box(bark, [0, 0.521, face], [12.018, 0.219, 0.152])
    k.box(cream, [0, 4.651, face], [12.02, 0.244, 0.222])
    for (let i = -9; i <= 9; i++) {
      const x = i * 0.609,
        top = Math.min(8.55 - 0.282 * Math.abs(x), 7.36 - 1.72 * (Math.abs(x) - 4.4))
      k.box('#91472e', [x, (top + 0.51) / 2, face], [0.069, top - 0.51, 0.078])
    }
    for (const s of sides) {
      k.box(cream, [s * 5.89, 2.615, face], [0.263, 4.356, 0.249])
      k.beam(cream, [s * 4.84, 4.699, face + f * 0.136], [s * 1.236, 7.79, face + f * 0.136], 0.139)
      windowAt(k, lit, [s * 4.316, 2.651, face], f > 0 ? 0 : Math.PI, 1.851, 1.392, s * f > 0)
    }
    k.box(cream, [f * 5.979, 2.64, 0], [0.112, 0.18, 8.877])
    for (const z of [-2.83, 0, 2.83]) {
      windowAt(k, lit, [f * 5.977, 3.585, z], (f * Math.PI) / 2, 1.694, 1.084, z === 0)
      k.box(oak, [f * 5.967, 1.47, z], [0.163, 1.804, 2.239])
      k.beam(cream, [f * 6.104, 0.665, z - 1.116], [f * 6.104, 2.316, z + 1.116], 0.144)
    }
    windowAt(k, lit, [0, 6.41, face], f > 0 ? 0 : Math.PI, 1.736, 1.65, true, pine)
    // Sliding doors with ivory cross-braces, black rollers and a brass latch.
    k.box(iron, [0, 4.378, face + f * 0.183], [6.866, 0.122, 0.128])
    for (const s of sides) {
      const x = 1.285 * s
      k.box('#762f23', [x, 2.199, face + f * 0.112], [2.569, 3.997, 0.218])
      for (let j = -2; j <= 2; j++)
        k.box(j % 2 ? '#b83e2d' : '#c84d32', [x + j * 0.484, 2.208, face + f * 0.236], [0.451, 3.814, 0.044])
      for (const a of sides) {
        k.box(cream, [x, 2.19 + a * 1.899, face + f * 0.291], [2.571, 0.171, 0.107])
        k.box(cream, [x + a * 1.17, 2.19, face + f * 0.291], [0.156, 3.94, 0.106])
        k.beam(chalk, [x - a * 1.114, 0.344, face + f * 0.29], [x + a * 1.114, 4.01, face + f * 0.29], 0.146)
        k.tube(iron, [x + a * 0.787, 4.297, face + f * 0.309], 0.111, 0.111, 0.101, 8, forward)
      }
      k.box(honey, [s * 0.264, 2.189, face + f * 0.395], [0.104, 0.417, 0.102])
    }
  }
  // Brass bell below a small hood and milk cans beside the front door.
  k.box(pine, [0, 5.164, 4.763], [1.074, 0.135, 0.587], [0.213, 0, 0])
  lit.tube(honey, [0, 4.927, 4.818], 0.128, 0.23, 0.304, 8)
  for (const [x, h] of [
    [3.143, 0.937],
    [3.981, 0.773],
  ]) {
    k.tube('#99a9a4', [x, h * 0.5, 4.763], 0.317, 0.343, h, 9)
    k.tube('#dae5d9', [x, h + 0.085, 4.763], 0.176, 0.319, 0.186, 9)
    k.tube(slate, [x, h + 0.226, 4.763], 0.207, 0.193, 0.096, 9)
  }
}

function cottage(k: Kit, lit: Kit) {
  const blue = '#2d77a4'
  gable(k, '#faf0d6', '#376c94', 3.933, [
    [0, 7.661],
    [4.647, 4.526],
  ])
  for (const f of sides) {
    for (const s of sides) {
      windowAt(k, lit, [s * 2.827, 2.465, f * 3.948], f > 0 ? 0 : Math.PI, 1.393, 1.685, s + f !== -2, blue)
      windowAt(k, lit, [s * 4.65, 2.477, f * 1.851], (s * Math.PI) / 2, 1.518, 1.702, s === f)
      for (let j = 0; j < 6; j++) {
        k.box(
          j % 2 ? '#b8ada0' : '#d7ccaf',
          [s * 4.461, 0.803 + j * 0.605, f * 3.745],
          [j % 2 ? 0.617 : 0.513, 0.554, j % 2 ? 0.509 : 0.619]
        )
      }
    }
    k.tube(blue, [0, 5.664, 3.97 * f], 0.808, 0.808, 0.149, 12, forward)
    lit.tube('#ffd686', [0, 5.664, 4.053 * f], 0.633, 0.633, 0.053, 12, forward)
    k.box(cream, [0, 5.664, 4.123 * f], [0.089, 1.32, 0.092])
    k.box(cream, [0, 5.664, 4.121 * f], [1.32, 0.091, 0.094])
    k.box(blue, [f * 2.819, 1.324, 4.228], [1.936, 0.399, 0.527])
    k.box(chalk, [f * 2.819, 1.519, 4.228], [2.047, 0.083, 0.556])
    for (let j = -2; j <= 2; j++) {
      const x = f * 2.819 + 0.365 * j
      k.ball('#67914c', [x, 1.615, 4.298], [0.279, 0.216, 0.252])
      k.ball(j % 2 ? vermilion : honey, [x, 1.779, 4.416], [0.142, 0.154, 0.129])
    }
  }
  windowAt(k, lit, [0, 2.487, -3.945], Math.PI, 1.152, 1.61, false)
  k.box(slate, [0, 1.977, 3.983], [2.091, 3.159, 0.185])
  k.box(blue, [0, 1.966, 4.095], [1.791, 2.996, 0.123])
  k.box(chalk, [0, 2.717, 4.183], [1.377, 0.991, 0.114])
  lit.box('#ffce80', [0, 2.719, 4.26], [1.161, 0.818, 0.054])
  k.box(cream, [0, 2.719, 4.309], [0.094, 0.864, 0.076])
  k.ball(honey, [0.624, 1.72, 4.244], [0.112, 0.112, 0.116])
  for (const f of sides) k.box('#25517a', [0.376 * f, 1.348, 4.173], [0.59, 1.126, 0.067])
  for (let i = 0; i < 3; i++) k.box('#aa9481', [0, 0.311 - i * 0.159, 4.253 + i * 0.216], [2.47, 0.294, 0.456])
  k.box(blue, [0, 3.855, 4.254], [2.931, 0.191, 1.083], [0.243, 0, 0])
  k.box(cream, [0, 3.674, 4.737], [2.958, 0.188, 0.159])
  k.box('#986653', [2.388, 6.823, -1.925], [0.982, 2.385, 1.053])
  k.box(cream, [2.388, 7.947, -1.925], [1.198, 0.225, 1.265])
  k.box(slate, [2.388, 8.099, -1.925], [0.896, 0.131, 0.937])
}

const hubY = 14.95,
  hubZ = 4.61
function mill(k: Kit, lit: Kit) {
  const turn: V3 = [0, Math.PI / 12, 0]
  const ring = (c: Paint, y: number, top: number, bottom: number, h: number) =>
    k.tube(c, [0, y, 0], top, bottom, h, 12, turn, 0.097)
  ring('#8d8171', 0.007, 4.063, 4.329, 2.154)
  ring(cream, 8.698, 2.591, 4.017, 15.603)
  ring('#cda577', 1.059, 4.163, 4.193, 0.308)
  ring(vermilion, 5.349, 3.739, 3.792, 0.536)
  ring(bark, 6.011, 4.399, 4.322, 0.365)
  ring(oak, 6.245, 4.446, 4.449, 0.167)
  ring(bark, 16.395, 3.074, 2.805, 0.677)
  ring('#20495a', 17.111, 3.137, 3.397, 0.846)
  ring('#2e7777', 18.538, 1.889, 3.163, 2.138)
  ring('#459283', 20.111, 0.371, 1.909, 1.069)
  ring(honey, 17.51, 3.171, 3.203, 0.158)
  k.tube(bark, [0, 20.882, 0], 0.082, 0.114, 0.96)
  k.ball(honey, [0, 21.423, 0], [0.273, 0.329, 0.273])
  const radial = (a: number, y: number, r: number): V3 => [r * Math.sin(a), y, r * Math.cos(a)]
  for (let i = 0; i < 12; i++) {
    const a = (TAU * (i + 0.5)) / 12,
      b = a + TAU / 12
    k.beam(bark, radial(a, 4.941, 3.521), radial(a, 5.978, 4.29), 0.148)
    k.beam(cream, radial(a, 6.228, 4.283), radial(a, 7.337, 4.283), 0.114)
    for (const y of [6.688, 7.312]) k.beam(y > 7 ? pine : cream, radial(a, y, 4.279), radial(b, y, 4.279), 0.108)
    k.beam('#164356', radial(a, 17.594, 3.162), radial(a, 19.623, 1.89), 0.062)
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    if (i !== 0) windowAt(k, lit, radial(a, 3.228, 3.731), a, 1.378, 1.799, true)
    windowAt(k, lit, radial(a, 9.274, 3.265), a, 1.136, 1.763, i !== 1, pine)
    if (i !== 0) windowAt(k, lit, radial(a, 13.743, 2.855), a, 1.167, 1.687, false)
  }
  k.box(bark, [0, 1.707, 3.801], [2.483, 3.408, 0.631])
  k.box(pine, [0, 1.644, 4.128], [2.097, 3.261, 0.133])
  for (let j = -2; j <= 2; j++) k.box('#398075', [0.39 * j, 1.624, 4.211], [0.316, 3.177, 0.087])
  for (const y of [0.75, 2.66]) k.box(iron, [0, y, 4.27], [2.01, 0.148, 0.083])
  k.tube(copper, [0.637, 1.684, 4.385], 0.156, 0.151, 0.199, 8, forward)
  k.box('#8e4a32', [0, 3.477, 3.958], [2.844, 0.216, 0.944], [0.166, 0, 0])
  k.tube('#583331', [0, hubY, 3.48], 0.41, 0.618, 2.396, 12, forward)
  k.tube(copper, [0, hubY, 2.788], 0.792, 0.855, 0.552, 12, forward)
}

function sails() {
  const k = new Kit()
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4,
      sn = Math.sin(a),
      cs = Math.cos(a)
    const at = (u: number, v: number, z = 0): V3 => [cs * u - sn * v, sn * u + cs * v, z + u * 0.126]
    k.beam(bark, at(0, 0.242), at(0, 7.077), 0.227, 0.221)
    // Split the canvas into courses, with an open lattice next to the shaft.
    const outer = (v: number) => 1.067 + 0.053 * v
    const seams = [1.82, 2.626, 3.444, 4.293, 5.142, 5.976, 6.241, 6.625, 6.874]
    for (let j = 0; j < seams.length; j++) {
      const v = seams[j]
      if (j) {
        const start = seams[j - 1]
        const fabric = j === 6 || j === 8 ? vermilion : j === 7 ? honey : j % 2 ? cream : '#ffe3a8'
        k.quad(at(0.087, start), at(outer(start), start), at(outer(v), v), at(0.087, v), fabric)
      }
      if (j < 6 || j === 8) k.beam(oak, at(-0.173, v, 0.074), at(outer(v) + 0.072, v, 0.074), 0.097)
    }
    k.beam(bark, at(outer(1.82), 1.82), at(outer(6.874), 6.874), 0.11)
    k.beam(copper, at(0.624, 1.82, 0.04), at(0.784, 5.976, 0.04), 0.057)
    k.beam(oak, at(0, 0.776), at(outer(1.82), 1.82), 0.112)
  }
  k.tube(pine, [0, 0, 0.076], 0.764, 0.745, 0.476, 12, forward)
  k.tube(honey, [0, 0, 0.353], 0.534, 0.61, 0.146, 12, forward)
  k.ball(vermilion, [0, 0, 0.424], [0.417, 0.417, 0.271], [0, 0, 0], 1)
  return k.geometry()
}

export function highlandMotion(props: Prop[]) {
  const objects: T.Object3D[] = []
  const rotors: { mesh: T.Mesh; phase: number; rate: number }[] = []
  let blades: T.BufferGeometry | undefined
  for (const prop of props) {
    if (prop.kind !== 'daleMill') continue
    const pivot = new T.Group()
    pivot.position.set(prop.x, prop.y, prop.z)
    pivot.rotation.y = -prop.h
    pivot.scale.setScalar(prop.s)
    const mesh = new T.Mesh((blades ??= sails()), solids)
    mesh.position.set(0, hubY, hubZ)
    mesh.castShadow = mesh.receiveShadow = true
    const phase = prop.x * 0.226 + prop.z * 0.117
    mesh.rotation.z = phase
    pivot.add(mesh)
    objects.push(pivot)
    rotors.push({ mesh, phase, rate: 0.399 + 0.053 * Math.sin(phase) })
  }
  return {
    objects,
    update(t: number, p: Point) {
      for (let i = 0; i < rotors.length; i++) {
        const { position } = objects[i]
        if (Math.abs(position.x - p.x) > 632 || Math.abs(position.z - p.z) > 632) continue
        const { mesh, phase, rate } = rotors[i]
        mesh.rotation.z = phase - rate * t + 0.058 * Math.sin(t * 0.387 + phase)
      }
    },
  }
}

// Keep the same irregular radial cuts through successive strata. Caps of turf
// follow the stone underneath, even at the lip of an overhanging ledge.
type Course = [height: number, radius: number, shift: number, color: Paint]
function facets(k: Kit, seed: number, x: number, z: number, aspect: number, segments: number, courses: Course[]) {
  const rng = randomSeed(seed)
  const cuts = Array.from({ length: segments }, (_, i) => {
    const a = (TAU * (i + 0.21 * rng())) / segments,
      r = 0.917 + 0.116 * rng()
    return { u: r * Math.sin(a), v: r * Math.cos(a), rise: rng() - 0.5 }
  })
  let previous: V3[] = []
  for (const [y, r, shift, color] of courses) {
    const ring: V3[] = cuts.map(({ u, v, rise }) => {
      const radius = r * (0.976 + 0.048 * rng())
      return [x + shift + u * radius, y + rise * Math.min(r * 0.225, 0.678), z + v * radius * aspect]
    })
    if (previous.length) {
      for (let i = 0; i < segments; i++) {
        const j = (i + 1) % segments
        const tint = shade(color, 0.813 + rng() * 0.276)
        k.quad(previous[i], previous[j], ring[j], ring[i], tint, tint, color, color)
      }
    }
    previous = ring
  }
  const [y, r, shift, color] = courses[courses.length - 1]
  for (let i = 0; i < segments; i++) {
    k.tri(
      previous[i],
      previous[(i + 1) % segments],
      [x + shift, y + 0.131 * r, z],
      color,
      color,
      shade(color, 1.151)
    )
  }
}

function cypress() {
  const k = new Kit()
  k.tube('#7d4738', [0, 1.103, 0], 0.156, 0.406, 3.311, 7)
  facets(k, 608, 0, 0, 0.954, 9, [
    [1.241, 0.423, 0, pine],
    [2.426, 1.507, 0.032, '#174538'],
    [4.044, 1.375, 0.063, '#2f644b'],
    [4.914, 1.469, 0.019, '#265d41'],
    [7.194, 1.141, -0.173, '#447c4a'],
    [9.496, 0.681, -0.277, '#6a953e'],
    [10.982, 0.104, -0.409, '#94b341'],
  ])
  for (let i = 0; i < 5; i++) {
    const t = i * 2.399
    k.ball(
      i % 2 ? '#417746' : '#2c6547',
      [1.056 * Math.sin(t), 3.614 + 0.636 * i, 1.029 * Math.cos(t)],
      [0.52, 1.826, 0.533],
      [0.129, t, 0.072],
      0,
      0.364
    )
  }
  return k
}

function beech() {
  const k = new Kit(),
    rng = randomSeed(912)
  k.tube('#764532', [0, 2.366, 0], 0.324, 0.581, 5.827, 8, [0, 0, -0.046], 0.34)
  for (let i = 0; i < 7; i++) {
    const t = i * 2.399,
      s = Math.sin(t),
      c = Math.cos(t)
    const h = 5.389 + rng() * 1.687,
      r = 1.49 + rng() * 0.541
    k.beam(bark, [0, 2.98 + i * 0.276, 0], [s * r, h, c * r], 0.227)
    k.tri([s * 0.506, 0.861, c * 0.506], [s * 1.113, -0.126, c * 1.113], [c * 0.456, 0, -s * 0.456], '#8c5838')
    const warm = i === 2 || i === 5 || i === 6
    const color = warm ? blend('#dd6329', '#ffa131', rng()) : blend('#589244', '#b0bd47', rng())
    k.ball(color, [s * r, h, c * r], [1.902, 1.886, 1.852], [0.071, t, 0.357], 0, 0.327)
    if (i % 2 === 0)
      k.ball(
        warm ? '#ffb136' : '#e78225',
        [s * 1.221, h + 1.59, c * 1.114],
        [1.816, 1.616, 1.889],
        [0.263, t, 0.283],
        0,
        0.334
      )
  }
  k.ball('#f5a735', [-0.138, 8.088, -0.314], [2.31, 2.048, 2.283], [0.076, 1, 0.256], 1, 0.309)
  return k
}

function stones(small = false) {
  const k = new Kit()
  if (small) {
    facets(k, 905, 0, 0, 0.976, 7, [
      [-0.386, 0.927, 0, slate],
      [0.221, 1.044, -0.042, '#727677'],
      [0.788, 0.681, 0.227, '#929287'],
      [0.923, 0.518, 0.314, sage],
    ])
    k.ball('#666771', [-0.638, 0.172, 0.461], [0.464, 0.517, 0.557], [0.252, 0.189, -0.178])
    k.ball('#a1a856', [-0.629, 0.533, 0.497], [0.352, 0.148, 0.384], [0.177, -0.112, -0.113])
  } else {
    const moss = '#7e9c43',
      lichen = '#abc450'
    facets(k, 641, 0, 0, 1.043, 10, [
      [-1.321, 6.471, 0, slate],
      [2.746, 6.239, -0.017, '#656675'],
      [3.226, 5.913, -0.085, '#827e78'],
      [3.826, 5.847, -0.134, moss],
      [4.095, 4.595, 0.087, lichen],
      [7.693, 4.334, 0.395, '#7d7981'],
      [8.091, 4.171, 0.235, '#b0977e'],
      [8.378, 4.137, 0.201, '#605961'],
      [8.823, 4.547, 0.158, '#827980'],
      [12.66, 4.315, -0.181, '#93877a'],
      [13.054, 4.465, -0.273, moss],
      [13.69, 3.776, -0.415, lichen],
    ])
    for (const [x, z, h, r] of [
      [-3.562, 2.927, 8.644, 2.564],
      [3.621, -2.72, 6.631, 2.581],
      [0.328, 4.41, 5.118, 1.878],
    ]) {
      facets(k, 419 + Math.floor(h * 57), x, z, 0.886, 7, [
        [-0.947, r * 1.13, 0, slate],
        [h * 0.57, r, 0, '#696874'],
        [h - 0.631, r * 0.868, -0.165, '#938a7d'],
        [h - 0.394, r * 0.892, -0.191, moss],
        [h, r * 0.788, -0.236, lichen],
      ])
    }
    for (let j = 0; j < 6; j++) {
      const t = j * 2.398
      k.ball(
        j % 2 ? '#94a849' : '#69893c',
        [Math.cos(t) * 2.672 - 0.396, 13.776, Math.sin(t) * 2.586],
        [0.676, 0.321 + 0.326 * Math.sin(t) ** 2, 0.785],
        [0.144, t, 0.047]
      )
    }
  }
  return k
}

function hay() {
  const k = new Kit()
  const point = (x: number, a: number, r = 1): V3 => [x, 1 + 0.999 * r * Math.cos(a), 1.371 * r * Math.sin(a)]
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      b = ((i + 1) * TAU) / 12
    k.quad(point(-1.409, a), point(-1.409, b), point(1.409, b), point(1.409, a), i % 2 ? '#eaa026' : '#ecaf34')
    for (const f of sides) {
      const x = 1.409 * f
      k.tri([x, 1, 0], point(x, a), point(x, b), '#d1882d', '#ffcb5c', '#ffc041')
      const u = 0.774 * f
      k.quad(
        point(u - 0.069, a, 1.021),
        point(u - 0.069, b, 1.021),
        point(u + 0.069, b, 1.021),
        point(u + 0.069, a, 1.021),
        chalk
      )
    }
  }
  for (const f of sides)
    for (let j = 0; j < 26; j++) {
      const a = (j * TAU) / 12,
        b = ((j + 1) * TAU) / 12,
        x = f * 1.43
      const r = 0.084 + 0.031 * j
      k.quad(point(x, a, r), point(x, b, r + 0.031), point(x, b, r + 0.112), point(x, a, r + 0.081), '#bb6f20')
    }
  return k
}

function lavender() {
  const k = new Kit(),
    rng = randomSeed(340)
  // Short triangular stalks keep dense rows affordable, with light tips that
  // remain visible between the green leaves at the low chase-camera angle.
  for (let j = 0; j < 19; j++) {
    const a = j * 2.399,
      r = 0.244 * Math.sqrt(j),
      u = Math.sin(a),
      v = Math.cos(a)
    const x = u * r,
      z = v * r,
      h = 0.917 - r * 0.238 - rng() * 0.164
    const leaf = blend('#407358', '#8eb058', rng())
    const flower = blend('#633aae', '#b285eb', rng() * 0.72)
    const p = (w: number, s: number, y: number): V3 => [x + u * s + v * w, y, z + v * s - u * w]
    const root = p(0, -0.136, -0.101),
      base = p(0, 0.051, h * 0.426)
    k.tri(root, p(-0.026, 0.056, h * 0.536), p(0.026, 0.056, h * 0.536), leaf)
    k.tri(root, p(0, 0.029, h * 0.536), p(0, 0.081, h * 0.536), leaf)
    k.tri(root, p(0.162, 0.047, 0.235), p(-0.052, 0.328, 0.427), leaf, leaf, shade(leaf, 1.456))
    k.tri(root, p(-0.145, 0.056, 0.212), p(0.113, -0.184, 0.389), leaf, leaf, shade(leaf, 1.418))
    k.tri(root, p(0.027, 0.015, 0.146), p(0.264, 0.199, 0.345), leaf, leaf, shade(leaf, 1.248))
    const tip = p(0, 0.159, h),
      mid = [p(-0.116, 0.035, h * 0.65), p(0.108, 0.034, h * 0.65), p(0, 0.205, h * 0.683)]
    for (let i = 0; i < 3; i++) {
      const a = mid[i],
        b = mid[(i + 1) % 3]
      k.tri(base, a, b, leaf, flower, flower)
      k.tri(a, tip, b, flower, '#eac4ff', flower)
    }
  }
  return k
}

function sheep() {
  const k = new Kit(),
    wool = '#fff1cf',
    nose = '#624442'
  for (const f of sides)
    for (const s of sides) {
      const x = f * 0.311 - 0.105,
        z = s * 0.234
      k.box(nose, [x, 0.264, z], [0.155, 0.494, 0.158])
      k.box(iron, [x + 0.017, 0.076, z], [0.184, 0.158, 0.186])
    }
  k.ball(wool, [-0.094, 0.741, 0], [0.726, 0.515, 0.488], [0.028, 0.04, 0.036], 1, 0.153)
  for (let j = 0; j < 8; j++) {
    const t = (j * TAU) / 8
    k.ball(
      j % 2 ? cream : wool,
      [-0.106 + 0.486 * Math.sin(t), 0.853 + 0.047 * Math.cos(3 * t), 0.336 * Math.cos(t)],
      [0.239, 0.298, 0.207],
      [0, t, 0.064],
      0,
      0.233
    )
  }
  k.ball(chalk, [-0.73, 0.857, 0.032], [0.145, 0.161, 0.166])
  k.tube(vermilion, [0.455, 0.822, 0], 0.313, 0.326, 0.14, 8, [0, 0, -0.826])
  k.tube(honey, [0.557, 0.559, 0], 0.059, 0.103, 0.137, 7)
  k.ball('#47383c', [0.586, 0.961, 0.042], [0.298, 0.321, 0.307], [0, 0, -0.14], 1)
  k.ball(nose, [0.799, 0.853, 0.048], [0.146, 0.128, 0.206])
  for (const f of sides) {
    k.ball(nose, [0.537, 1.059, 0.039 + 0.377 * f], [0.136, 0.094, 0.227], [f * 0.249, 0.132, 0])
    k.ball('#e89b85', [0.607, 1.075, 0.052 + 0.387 * f], [0.082, 0.055, 0.134], [f * 0.26, 0, 0])
    k.ball(iron, [0.786, 0.999, 0.053 + 0.186 * f], [0.073, 0.079, 0.068])
    k.ball(cream, [0.831, 1.034, 0.052 + 0.212 * f], [0.022, 0.026, 0.022])
    k.ball(iron, [0.912, 0.872, 0.041 + 0.074 * f], [0.024, 0.023, 0.03])
    k.ball(wool, [0.58, 1.197, 0.042 + 0.111 * f], [0.226, 0.154, 0.163])
  }
  return k
}

export function highlandModels(): { kit: Record<string, Kit>; emission: Record<string, Kit> } {
  const kit: Record<string, Kit> = {
    daleCypress: cypress(),
    daleBeech: beech(),
    daleHay: hay(),
    daleStones: stones(),
    daleRock: stones(true),
    daleFlowers: lavender(),
    daleSheep: sheep(),
  }
  const emission: Record<string, Kit> = {}
  for (const [key, build] of Object.entries({ daleBarn: barn, daleMill: mill, daleCottage: cottage })) {
    kit[key] = new Kit()
    emission[key] = new Kit()
    build(kit[key], emission[key])
  }
  return { kit, emission }
}
