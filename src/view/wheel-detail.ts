import * as T from 'three/webgpu'
import { TAU, type V3 } from '../core/math'
import { Kit, blend, canvasMap, shade, sign, type Paint } from './kit'

// One profile per model. X is the hub axis. Build the detailed face on +X,
// then turn the entire assembly around Y on the left side of the vehicle.
const profiles = [
  {
    half: 0.243,
    rim: 0.727,
    spokes: 5,
    split: true,
    rake: 0.13,
    alloy: '#ebdfc3',
    trim: '#f4b54b',
    label: 'SPORT  GT',
  },
  {
    half: 0.237,
    rim: 0.661,
    spokes: 10,
    split: false,
    rake: 0,
    alloy: '#fff2ce',
    trim: '#24d6bd',
    label: 'GRAVEL  RS',
  },
  {
    half: 0.289,
    rim: 0.58,
    spokes: 8,
    split: false,
    rake: 0.03,
    alloy: '#bc7141',
    trim: '#ff8942',
    label: 'ALL  TERRAIN',
  },
  {
    half: 0.237,
    rim: 0.784,
    spokes: 5,
    split: true,
    rake: -0.24,
    alloy: '#a9b6ce',
    trim: '#ffe481',
    label: 'SPORT  X',
  },
  {
    half: 0.25,
    rim: 0.683,
    spokes: 5,
    split: false,
    rake: 0.03,
    alloy: '#eee6d7',
    trim: '#e43d35',
    label: 'TOURING  V8',
  },
  {
    half: 0.294,
    rim: 0.606,
    spokes: 6,
    split: false,
    rake: 0.14,
    alloy: '#f6a542',
    trim: '#fd7435',
    label: 'GRAVEL  RX',
  },
  {
    half: 0.234,
    rim: 0.699,
    spokes: 7,
    split: true,
    rake: 0.11,
    alloy: '#dfe6ef',
    trim: '#35eac3',
    label: 'GRAND  TOUR',
  },
  {
    half: 0.239,
    rim: 0.805,
    spokes: 12,
    split: false,
    rake: -0.36,
    alloy: '#bedaf5',
    trim: '#53f9ef',
    label: 'VECTOR  EP',
  },
]
const graphite = '#1b1c27',
  barrel = '#2b2b38',
  edge = '#636777',
  steel = '#a7adba'
const axle: V3 = [0, 0, Math.PI / 2]
const ring = (x: number, r: number, theta: number): V3 => [x, r * Math.cos(theta), r * Math.sin(theta)]
type Band = [x: number, r: number, color: Paint]
function revolve(k: Kit, profile: Band[], steps: number) {
  // The circumference is continuous, but adjacent chamfers keep their own
  // normal so the polished lip catches a separate line of sky.
  for (let j = 1; j < profile.length; j++) {
    const [x0, r0, c0] = profile[j - 1],
      [x1, r1, c1] = profile[j]
    const length = Math.hypot(x1 - x0, r1 - r0)
    const nx = (r0 - r1) / length,
      nr = (x1 - x0) / length
    for (let i = 0; i < steps; i++) {
      const a = (TAU * i) / steps,
        b = (TAU * (i + 1)) / steps
      let ix = k.n.length
      k.quad(ring(x0, r0, a), ring(x0, r0, b), ring(x1, r1, b), ring(x1, r1, a), c0, c0, c1, c1)
      for (const t of [a, b, b, a, b, a]) {
        k.n[ix++] = nx
        k.n[ix++] = nr * Math.cos(t)
        k.n[ix++] = nr * Math.sin(t)
      }
    }
  }
}

function tread(k: Kit, r: number, w: number, rough: boolean) {
  const steps = rough ? 32 : 48
  const base = rough ? 0.936 : 0.986
  const tyre = '#242430',
    apex = '#343541'
  const bands: Band[] = [
    [-w * 0.95, r * 0.63, graphite],
    [-w * 0.99, r * 0.795, tyre],
    [-w * 0.975, r * 0.895, apex],
    [-w * 0.855, r * base * 0.98, tyre],
    [-w * 0.697, r * base, apex],
  ]
  if (!rough)
    for (const stripe of [-0.48, 0, 0.48]) {
      bands.push(
        [w * (stripe - 0.052), r * base, tyre],
        [w * (stripe - 0.026), r * 0.957, graphite],
        [w * (stripe + 0.026), r * 0.957, graphite],
        [w * (stripe + 0.052), r * base, tyre]
      )
    }
  bands.push(
    [w * 0.697, r * base, apex],
    [w * 0.855, r * base * 0.98, tyre],
    [w * 0.955, r * 0.914, apex],
    [w * 0.99, r * 0.869, tyre],
    [w * 0.993, r * 0.823, barrel]
  )
  revolve(k, bands, steps)
  // Staggered shoulders and alternating lugs are cut radially; no block
  // extends past the rolling radius, even on the two tall off-road tyres.
  const count = rough ? 28 : 40
  const arc = TAU / count
  for (let j = 0; j < count; j++)
    for (const side of [-1, 1]) {
      const theta = arc * (j + (side > 0 ? 0.41 : 0))
      const lug = rough ? 0.665 : 0.858
      const sweep = arc * (rough ? 0.21 : 0.31)
      const outer = side * w * (rough ? 0.923 : 0.845),
        inner = side * w * (rough ? 0.018 : 0.082)
      const corners = [
        ring(outer, r * (rough ? 0.968 : 0.988), theta),
        ring(outer, r * (rough ? 0.968 : 0.988), theta + arc * lug),
        ring(inner, r, theta + arc * lug + sweep),
        ring(inner, r, theta + sweep),
      ]
      const lower = corners.map(([x, y, z]): V3 => [
        x * 0.984,
        y * (rough ? 0.903 : 0.962),
        z * (rough ? 0.903 : 0.962),
      ])
      k.quad(corners[0], corners[1], corners[2], corners[3], tyre, apex, tyre, barrel)
      for (let l = 0; l < 4; l++) {
        const next = (l + 1) % 4
        k.quad(corners[l], corners[next], lower[next], lower[l], l === 0 ? barrel : graphite)
      }
      if (rough) {
        const t = theta + arc * 0.32
        k.box(
          j % 2 ? graphite : barrel,
          [side * w * 0.929, 0.909 * r * Math.cos(t), 0.909 * r * Math.sin(t)],
          [w * 0.139, r * 0.119, r * 0.113],
          [t, 0, 0.19 * side]
        )
      }
    }
}

// An inset brake disc and a distinct six-sided head on each lug. Recessed
// holes follow two staggered bolt circles, separate from the cast spokes.
function rotor(k: Kit, w: number, r: number, rough: boolean) {
  const face = w * 0.737
  k.tube(graphite, [w * 0.514, 0, 0], r * 0.992, r * 0.992, w * 0.135, 36, axle)
  k.tube('#737887', [face - 0.013, 0, 0], r * 0.858, r * 0.858, 0.025, 40, axle)
  k.tube('#393c4a', [face, 0, 0], r * 0.502, r * 0.502, 0.019, 28, axle)
  revolve(
    k,
    [
      [face, r * 0.803, '#888d9b'],
      [face + 0.001, r * 0.833, steel],
      [face - 0.007, r * 0.862, edge],
    ],
    40
  )
  for (let i = 0; i < (rough ? 12 : 18); i++)
    for (const radial of [0.622, 0.75]) {
      const theta = (i * TAU) / (rough ? 12 : 18) + radial * 1.7
      k.tube(graphite, ring(face + 0.001, r * radial, theta), 0.009, 0.009, 0.004, 5, axle)
    }
}

function blade(
  k: Kit,
  w: number,
  r: number,
  angle: number,
  opening: number,
  rake: number,
  metal: Paint,
  wide: number
) {
  const point = (u: number, depth: number, t: number) =>
    ring(depth * w, r * u, angle + rake * (u - 0.2) + opening * Math.max(0, u - 0.36) + t)
  const high = blend(metal, '#fff9e9', 0.44),
    shadow = shade(metal, 0.395)
  const throat = wide * 0.194,
    tip = wide * 0.084
  const ring1 = [
    point(0.18, 0.92, -throat),
    point(0.55, 0.979, -wide * 0.107),
    point(0.955, 1, -tip),
    point(0.955, 1, tip),
    point(0.55, 0.979, wide * 0.107),
    point(0.18, 0.92, throat),
  ]
  const ring2 = ring1.map(([x, y, z]): V3 => [x - 0.033, y, z])
  for (let j = 0; j < 6; j++) {
    const n = (j + 1) % 6
    k.quad(ring1[j], ring2[j], ring2[n], ring1[n], j < 3 ? shadow : edge)
  }
  const a = point(0.18, 0.964, 0),
    b = point(0.55, 1.012, 0),
    c = point(0.955, 1.014, 0)
  k.quad(ring1[0], ring1[1], b, a, metal, metal, high, high)
  k.quad(ring1[1], ring1[2], c, b, metal, metal, high, high)
  k.quad(a, b, ring1[4], ring1[5], high, metal, shadow, metal)
  k.quad(b, c, ring1[3], ring1[4], metal, high, shadow, shadow)
}

function machining(model: number, r: number) {
  const { half: w, rim, spokes, split, rake, alloy, trim } = profiles[model]
  const k = new Kit(),
    rough = model === 2 || model === 5,
    classic = model === 4
  const rimR = r * rim
  tread(k, r, w, rough)
  const tyre = '#232431'
  revolve(
    k,
    [
      [0.993 * w, 0.823 * r, barrel],
      [0.988 * w, (rim + 0.02) * r, tyre],
      [0.964 * w, rimR, graphite],
      [0.993 * w, rimR, classic ? '#fff0c9' : edge],
      [1.023 * w, rimR * 0.974, rough ? trim : '#eef2f7'],
      [1.015 * w, rimR * 0.941, alloy],
      [0.946 * w, rimR * 0.905, edge],
      [0.442 * w, rimR * 0.888, barrel],
      [-0.961 * w, rimR * 0.876, graphite],
      [-0.958 * w, rimR * 0.995, edge],
      [-0.95 * w, r * 0.63, graphite],
    ],
    48
  )
  rotor(k, w, rimR, rough)
  const arms = split ? [-0.161, 0.161] : [0]
  for (let i = 0; i < spokes; i++) {
    const t = (TAU * i) / spokes
    for (const opening of arms)
      blade(k, w, rimR, t, opening, rake, alloy, split ? 0.568 : classic ? 1.31 : model === 7 ? 0.83 : 1)
    if (rough)
      for (let j = 0; j < 3; j++) {
        const a = t + (TAU * j) / (spokes * 3)
        k.tube(steel, ring(1.029 * w, rimR * 0.944, a), 0.011, 0.011, 0.014, 6, axle)
      }
  }
  if (model === 7 || model === 3 || classic) {
    const pinstripe = classic ? '#fff0c9' : trim
    revolve(
      k,
      [
        [w * 0.996, rimR * 1.012, pinstripe],
        [w * 0.996, rimR * (classic ? 1.068 : 1.031), pinstripe],
      ],
      48
    )
  }
  k.tube(shade(alloy, 0.61), [w * 0.89, 0, 0], rimR * 0.289, rimR * 0.303, w * 0.217, 20, axle)
  k.tube(graphite, [w * 0.991, 0, 0], rimR * 0.16, rimR * 0.169, 0.024, 24, axle)
  k.tube(trim, [w * 1.05, 0, 0], rimR * 0.105, rimR * 0.112, 0.01, 12, axle)
  for (let j = 0; j < (rough ? 6 : 5); j++) {
    const a = (j * TAU) / (rough ? 6 : 5)
    k.tube('#252432', ring(w, rimR * 0.223, a), 0.022, 0.022, 0.012, 10, axle)
    k.tube('#ece4c9', ring(w * 1.033, rimR * 0.223, a), 0.014, 0.014, 0.015, 6, axle)
  }
  const brake = new Kit()
  // The brake calliper is fixed to the steering knuckle, not the disc.
  const color = model === 7 ? '#00cfb1' : model === 3 ? '#ffb41c' : '#f64526'
  brake.bevel(
    color,
    [w * 0.788, 0.015, -rimR * 0.675],
    [w * 0.116, rimR * 0.72, rimR * 0.276],
    0.021,
    [-0.125, 0, 0]
  )
  brake.box('#fff2d7', [w * 0.852, 0.01, -rimR * 0.687], [0.006, rimR * 0.317, rimR * 0.046], [-0.125, 0, 0])
  return { tyre: k.geometry(), brake: brake.geometry(), width: w }
}

// Geometry is paint-independent. Share it across repaints and repeated
// garage visits. The material is deliberately less glossy than the body.
const catalog = new Map<number, ReturnType<typeof machining>>()
export function wheelDetail(model: number, r: number) {
  let item = catalog.get(model)
  if (!item) {
    item = machining(model, r)
    item.tyre.userData.sharedWheel = item.brake.userData.sharedWheel = true
    catalog.set(model, item)
  }
  return item
}

const decals: T.Texture[] = []
export function tyreScript(model: number, r: number, w: number) {
  const { label, rim } = profiles[model]
  const rough = model === 2 || model === 5
  const map = (decals[model] ??= canvasMap(512, 512, ctx => {
    ctx.translate(256, 256)
    ctx.font = '900 ' + (rough ? 23 : model === 7 ? 13 : 16) + 'px Arial,sans-serif'
    ctx.fillStyle = rough ? '#e2d3ad' : '#a6aab2'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const distance = 256 * (rim * 0.43 + 0.498)
    for (const [i, word] of ['ISLA  RUSH', label].entries()) {
      for (let j = 0; j < word.length; j++) {
        ctx.save()
        ctx.rotate((j - (word.length - 1) * 0.5) * (rough ? 0.111 : 0.078) + i * Math.PI)
        ctx.fillText(word[j], 0, -distance)
        ctx.restore()
      }
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        ctx.save()
        ctx.rotate(side * 1.57 + (i - 1.5) * 0.053)
        ctx.fillRect(-2, -distance - 5, 4, 10)
        ctx.restore()
      }
  }))
  const decal = sign(map, [w * 1.001, 0, 0], 2 * r, 2 * r, Math.PI * 0.5)
  decal.material.side = T.FrontSide
  return decal
}

// Other cars use a 16-sided carcass and a pressed face. These are seen at
// road distance and retain the rolling radius, track and alloy of the lead car.
export function wheelGeometry(model: number, r: number, low: boolean) {
  if (!low) return wheelDetail(model, r).tyre
  const k = new Kit(),
    { half: w, rim, alloy, spokes } = profiles[model]
  k.tube(graphite, [0, 0, 0], r, r, w * 1.94, 16, axle)
  k.tube(alloy, [w * 0.97, 0, 0], r * rim, r * rim, 0.022, 16, axle)
  k.tube(barrel, [w * 1.015, 0, 0], r * rim * 0.87, r * rim * 0.87, 0.014, 16, axle)
  const paired = spokes % 2 === 0
  for (let i = 0; i < (paired ? spokes / 2 : spokes); i++) {
    const t = (TAU * i) / spokes
    k.box(
      alloy,
      ring(w * 1.047, paired ? 0 : r * rim * 0.43, t),
      [0.016, r * rim * (paired ? 1.74 : 0.88), 0.053],
      [t, 0, 0]
    )
  }
  k.tube(steel, [w * 1.057, 0, 0], r * 0.14, r * 0.14, 0.018, 8, axle)
  return k.geometry()
}
