import type { V3 } from '../core/math'
import { markPanel } from './vehicle-cut'
import { shade, blend, type Paint } from './kit'
import {
  loft,
  outlet,
  nose,
  sides,
  tyre,
  coal,
  slate,
  steel,
  chrome,
  ivory,
  amber,
  ruby,
  type Panels,
} from './fleet-kit'

// The Kestrel is a mid-engined sand rail. Follow the actual front and rear
// axle positions with exposed wishbones, coils and four half-length mudguards.
export function kestrel(p: Panels) {
  const { body: k, glass: g, headlights: light, brakes, paint, size, low } = p
  const { wheelZ: z, radius: r, roof: h, deck: y } = size
  const safety = '#ff6430',
    frame = '#1e2733',
    dark = shade(paint, 0.61)
  k.bevel(tyre, [0, 0.57, 0], [1.357, 0.198, 3.738], 0.079)
  k.box(steel, [0, 0.469, 0], [0.982, 0.101, 3.441])
  k.box(steel, [0, 0.566, -1.872], [0.915, 0.08, 0.492], [0.459, 0, 0])
  loft(k, paint, [
    [-2.012, 0.687, 0.821, 0.894, 0.494],
    [-1.619, 0.667, 1.011, 1.093, 0.588],
    [-1.022, 0.588, 1.069, y, 0.792],
    [-0.708, 0.527, 1.037, y - 0.069, 0.938],
    [0.645, 0.531, 0.981, 1.04, 0.937],
    [1.058, 0.68, 0.989, 1.19, 0.687],
  ])
  k.bevel(coal, [0, 1.045, -1.709], [0.513, 0.127, 0.442], 0.043, [-0.263, 0, 0])
  light.box(amber, [0, 1.087, -1.885], [0.399, 0.032, 0.028])
  k.bevel(frame, [0, 1.043, -0.16], [1.396, 0.131, 1.194], 0.056)
  k.bevel(coal, [0, 1.169, -0.651], [1.287, 0.159, 0.434], 0.055)
  // Tube cage and cross-bracing.
  for (const [yy, zz, size] of [
    [0.701, -2.153, 0.083],
    [1.101, -0.983, 0.09],
    [1.78, -0.514, 0.09],
    [1.8, 0.623, 0.089],
    [1.153, 1.094, 0.073],
    [0.681, 2.076, 0.098],
  ]) {
    const x = Math.abs(zz) > 1.7 ? 0.69 : 0.739
    k.beam(frame, [-x, yy, zz], [x, yy, zz], size)
  }
  for (const sign of sides) {
    const u = (x: number, y: number, z: number): V3 => [x * sign, y, z]
    const start = u(0.697, 0.662, -0.973),
      A = u(0.688, y, -1.022),
      B = u(0.656, h - 0.091, -0.483)
    const C = u(0.663, h - 0.091, 0.581),
      D = u(0.683, 1.264, 1.229),
      end = u(0.629, 0.711, 1.932)
    k.beam(frame, start, A, 0.089)
      .beam(frame, A, B, 0.093)
      .beam(frame, B, C, 0.096)
      .beam(frame, C, D, 0.103)
      .beam(frame, D, end, 0.091)
    k.beam(frame, C, u(0.739, 0.657, 0.711), 0.096)
    k.beam(frame, u(0.833, 0.598, -0.731), u(0.837, 1.104, 0.743), 0.069)
    k.beam(frame, u(0.843, 1.091, -0.721), u(0.838, 0.668, 0.714), 0.068)
    k.beam(frame, u(0.641, 0.524, 0.892), u(0.629, 0.698, 2.115), 0.082)
    k.beam(frame, u(0.667, 0.899, -2.025), u(0.663, 0.701, -2.152), 0.098)
    k.beam(safety, u(0.725, 0.696, -2.171), u(0.754, 0.696, -1.981), 0.106)
    k.beam(safety, u(0.695, 0.751, 2.102), u(0.719, 0.851, 1.713), 0.093)
    k.beam(coal, u(0.961, 0.546, 0.801), u(0.961, 0.546, -0.811), 0.083)
    k.beam(safety, u(0.952, 0.627, 0.826), u(0.959, 0.627, -0.824), 0.072)
    k.quad(u(0.962, 0.7, -0.771), u(0.965, 1.106, -0.751), u(0.965, 0.95, 0.742), u(0.963, 0.69, 0.694), dark)
    k.quad(u(0.968, 0.731, -0.721), u(0.971, 1.077, -0.717), u(0.971, 0.929, 0.67), u(0.968, 0.72, 0.513), paint)
    k.quad(u(0.975, 0.697, 0.36), u(0.975, 0.962, 0.56), u(0.975, 0.941, 0.709), u(0.975, 0.693, 0.535), safety)
    // Recessed dark bucket seats, headrest and contrasting harness webbing.
    const seat = sign * 0.345
    k.bevel(coal, [seat, 1.214, 0.37], [0.489, 0.661, 0.174], 0.068, [-0.18, 0, 0])
    k.bevel(frame, [seat, 1.573, 0.429], [0.31, 0.22, 0.196], 0.051)
    for (const side of sides)
      k.beam(safety, [seat + side * 0.117, 1.501, 0.329], [seat + side * 0.087, 1.112, 0.167], 0.054, 0.043)
    k.beam(frame, u(0.873, 1.11, -0.721), u(0.844, 1.05, 0.63), 0.048)
    k.beam(chrome, u(0.683, 1.241, -0.924), u(0.94, 1.357, -0.712), 0.039)
    k.bevel(frame, u(0.943, 1.367, -0.701), [0.237, 0.121, 0.145], 0.042)
    k.box(steel, u(0.951, 1.367, -0.627), [0.199, 0.093, 0.029])
    for (const dir of sides) {
      const axleZ = dir * z
      for (const h of [-1, 1]) {
        k.beam(slate, u(0.451, r + 0.055 * h, axleZ + 0.291), u(1.023, r + 0.105 * h, axleZ), 0.07)
        k.beam(frame, u(0.45, r + 0.045 * h, axleZ - 0.278), u(1.026, r + 0.103 * h, axleZ), 0.069)
      }
      // Protective wing spans only the wheel's upper arc.
      const point = (a: number, w: number, add: number): V3 =>
        u(w, r + Math.sin(a) * (r + add), axleZ + Math.cos(a) * (r + add))
      const n = low ? 4 : 8
      for (let i = 0; i < n; i++) {
        const a = 0.63 + (1.91 * i) / n,
          b = 0.63 + (1.91 * (i + 1)) / n
        k.quad(
          point(a, 0.793, 0.095),
          point(a, 1.329, 0.095),
          point(b, 1.329, 0.095),
          point(b, 0.793, 0.095),
          paint
        )
        k.quad(
          point(a, 1.337, 0.095),
          point(a, 1.35, 0.043),
          point(b, 1.35, 0.043),
          point(b, 1.337, 0.095),
          i === n - 1 ? safety : frame
        )
        k.quad(point(a, 0.779, 0.052), point(a, 0.808, 0.089), point(b, 0.808, 0.089), point(b, 0.779, 0.052), dark)
      }
      k.beam(frame, u(0.568, 1.053, axleZ - 0.103), u(0.956, 1.245, axleZ), 0.058)
      const shockA = u(0.679, 1.353, axleZ + 0.14),
        shockB = u(0.905, 0.532, axleZ)
      k.beam(frame, u(0.433, 0.861, axleZ - 0.199), shockA, 0.084).beam(chrome, shockA, shockB, 0.082)
      if (!low) {
        const coil = (a: number): V3 => {
          const f = a / (7 * Math.PI * 2)
          return u(
            0.679 + f * 0.226 + 0.089 * Math.cos(a),
            1.353 - f * 0.821,
            axleZ + 0.14 * (1 - f) + 0.087 * Math.sin(a)
          )
        }
        for (let i = 0; i < 33; i++) k.beam(amber, coil(i * 0.917), coil((i + 1) * 0.917), 0.035)
        k.bevel(coal, shockA, [0.142, 0.106, 0.152], 0.026)
      }
    }
    // Front running lamp, rear brake cluster and top-mounted rally spotlights.
    k.bevel(tyre, u(0.349, 0.843, -2.021), [0.34, 0.192, 0.099], 0.051)
    light.box(ivory, u(0.323, 0.859, -2.077), [0.184, 0.087, 0.037])
    light.box(amber, u(0.46, 0.859, -2.079), [0.043, 0.086, 0.032])
    k.bevel(frame, u(0.697, 1.048, 1.987), [0.283, 0.271, 0.218], 0.052)
    brakes.tube(ruby, u(0.697, 1.071, 2.114), 0.102, 0.092, 0.055, 12, nose)
    brakes.box(amber, u(0.696, 0.965, 2.105), [0.166, 0.033, 0.043])
    outlet(k, sign * size.outletX, size.outletY, size.outletZ)
    for (let i = 0; i < 2; i++) {
      const x = 0.141 + 0.286 * i
      k.tube(frame, u(x, 1.992, -0.595), 0.131, 0.13, 0.152, 12, nose)
      k.tube(chrome, u(x, 1.992, -0.68), 0.112, 0.117, 0.052, 12, nose)
      light.tube(i ? ivory : amber, u(x, 1.992, -0.71), 0.091, 0.099, 0.024, 12, nose)
    }
  }
  // A half windscreen below the open roof. The shaded rear bulkhead has
  // two diagonal supports rather than a flat window covering the cockpit.
  g.quad(
    [-0.665, 1.16, -0.993],
    [0.665, 1.16, -0.993],
    [0.639, 1.528, -0.71],
    [-0.639, 1.528, -0.71],
    '#162134',
    '#182238',
    '#425475',
    '#435476'
  )
  k.beam(frame, [-0.661, 1.529, -0.708], [0.661, 1.529, -0.708], 0.047)
  k.beam(frame, [-0.659, 1.777, 0.62], [0.622, 1.164, 0.721], 0.063)
  k.beam(frame, [0.659, 1.777, 0.62], [-0.622, 1.164, 0.721], 0.059)
  k.bevel(paint, [0, 1.854, 0.015], [1.502, 0.084, 1.315], 0.036)
  k.box(safety, [0, 1.903, -0.588], [1.314, 0.041, 0.125])
  // Upright spare attached to a tubular carrier, with ratchet tie-down.
  k.bevel(slate, [0, 0.824, 1.608], [1.128, 0.501, 0.83], 0.064)
  k.tube(tyre, [0, 1.234, 1.911], 0.46, 0.46, 0.327, 19, nose)
  k.tube(coal, [0, 1.234, 2.085], 0.309, 0.309, 0.065, 15, nose)
  k.tube(amber, [0, 1.234, 2.135], 0.261, 0.261, 0.054, 15, nose)
  k.tube(tyre, [0, 1.234, 2.174], 0.218, 0.218, 0.033, 15, nose)
  const n = low ? 12 : 24
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n
    k.box(coal, [Math.sin(a) * 0.456, 1.234 + Math.cos(a) * 0.456, 1.923], [0.087, 0.071, 0.342], [0, 0, -a])
  }
  for (const a of [0, 2.08, 4.19]) {
    k.beam(safety, [0, 1.234, 2.202], [Math.sin(a) * 0.491, 1.234 + Math.cos(a) * 0.491, 2.109], 0.076, 0.029)
  }
  k.bevel(chrome, [0, 1.234, 2.216], [0.141, 0.146, 0.047], 0.017)
  k.box(frame, [0, 0.653, 2.111], [0.68, 0.224, 0.084])
  if (!low) {
    for (let i = 0; i < 7; i++) k.box(steel, [0, 0.931, 1.115 + i * 0.093], [0.983, 0.173, 0.033], [0.51, 0, 0])
    k.bevel(safety, [0, 0.708, -2.176], [0.4, 0.129, 0.102], 0.033)
    k.box(tyre, [0, 0.708, -2.232], [0.223, 0.051, 0.015])
    k.beam(frame, [-0.35, 1.168, -0.631], [-0.35, 1.25, -0.33], 0.046)
    const rim = (a: number): V3 => [
      -0.35 + Math.sin(a) * 0.16,
      1.256 + Math.cos(a) * 0.135,
      -0.334 - Math.cos(a) * 0.057,
    ]
    for (let j = 0; j < 12; j++) {
      k.beam(tyre, rim((j * Math.PI) / 6), rim(((j + 1) * Math.PI) / 6), 0.038)
      if (j % 4 === 1) k.beam(steel, rim((j * Math.PI) / 6), [-0.35, 1.256, -0.334], 0.023)
    }
    k.tube(frame, [-0.35, 1.256, -0.334], 0.048, 0.048, 0.057, 10, nose)
  }
}

function pod(k: Panels['body'], paint: Paint, sign: number) {
  // Trackside aerodynamic fairings are separate from the central monocoque.
  const sections = [
    [-2.25, 0.21, 0.437, 0.169],
    [-2.011, 0.187, 0.768, 0.272],
    [-1.481, 0.167, 0.942, 0.294],
    [-1.043, 0.181, 0.823, 0.297],
    [-0.671, 0.219, 0.657, 0.213],
    [0.411, 0.208, 0.631, 0.187],
    [0.995, 0.166, 0.859, 0.295],
    [1.483, 0.177, 0.991, 0.303],
    [1.987, 0.157, 0.818, 0.243],
    [2.28, 0.153, 0.681, 0.175],
  ]
  let prev: V3[] | undefined
  const tones = [shade(paint, 0.68), paint, blend(paint, ivory, 0.35), paint, shade(paint, 0.75), coal]
  for (const [z, low, top, width] of sections) {
    const x = 0.926
    const chain: V3[] = [
      [sign * (x - width), low, z],
      [sign * (x - width * 0.97), top - 0.112, z],
      [sign * (x - width * 0.68), top, z],
      [sign * (x + width * 0.77), top, z],
      [sign * (x + width), top - 0.117, z],
      [sign * (x + width), low, z],
    ]
    if (prev) {
      for (let i = 0; i < chain.length; i++)
        k.quad(prev[i], chain[i], chain[(i + 1) % chain.length], prev[(i + 1) % chain.length], tones[i])
    } else {
      k.quad(chain[0], chain[1], chain[4], chain[5], paint)
      k.quad(chain[1], chain[2], chain[3], chain[4], coal)
    }
    prev = chain
  }
  if (prev) {
    k.quad(prev[0], prev[1], prev[4], prev[5], coal)
    k.quad(prev[1], prev[2], prev[3], prev[4], coal)
  }
}

export function pulse(p: Panels) {
  const { body: k, glass: g, headlights: light, brakes, paint, size, low } = p
  const frost = '#82faff',
    mint = '#3eebc5',
    black = '#151329'
  loft(k, paint, [
    [-2.379, 0.179, 0.276, 0.334, 0.292],
    [-2.117, 0.128, 0.424, 0.49, 0.459],
    [-1.307, 0.137, 0.576, 0.663, 0.583],
    [-0.944, 0.156, 0.706, 0.773, 0.64],
    [0.641, 0.167, 0.726, 0.812, 0.643],
    [1.442, 0.142, 0.641, 0.737, 0.587],
    [2.166, 0.156, 0.52, 0.61, 0.537],
    [2.264, 0.157, 0.443, 0.526, 0.501],
  ])
  k.bevel(black, [0, 0.138, 0.007], [2.131, 0.117, 4.56], 0.046)
  k.bevel(coal, [0, 0.157, -2.263], [2.386, 0.093, 0.37], 0.039)
  k.box(mint, [0, 0.212, -2.433], [1.961, 0.025, 0.021])
  // Continuous canopy with alternating widths at the base and crown.
  const capStart = k.p.length
  const roof: [number, number, number, number][] = [
    [-1.408, 0.645, 0.704, 0.338],
    [-0.921, 0.703, 1.031, 0.51],
    [-0.394, 0.762, 1.205, 0.573],
    [0.318, 0.782, 1.211, 0.598],
    [0.691, 0.776, 1.143, 0.576],
    [1.215, 0.711, 0.908, 0.464],
    [1.593, 0.662, 0.727, 0.316],
  ]
  const crown = (i: number, side: number): V3 => [roof[i][3] * 0.65 * side, roof[i][2], roof[i][0]]
  const sill = (i: number, side: number): V3 => [roof[i][3] * side, roof[i][1], roof[i][0]]
  for (let i = 1; i < roof.length; i++) {
    const cap = i === 3
    const colour = cap ? paint : i < 3 ? '#34466f' : '#222537'
    const mat = cap ? k : g
    mat.quad(crown(i - 1, -1), crown(i - 1, 1), crown(i, 1), crown(i, -1), colour)
    for (const s of sides) {
      g.quad(sill(i - 1, s), crown(i - 1, s), crown(i, s), sill(i, s), '#171d33', '#3c4b72', '#323960', '#161a2e')
      k.beam(paint, sill(i - 1, s), sill(i, s), 0.049)
      k.beam(i < 4 ? paint : black, crown(i - 1, s), crown(i, s), 0.052)
    }
  }
  k.bevel(paint, [0, 1.216, -0.021], [0.728, 0.072, 0.763], 0.032)
  k.box(mint, [0, 1.255, -0.021], [0.113, 0.012, 0.714])
  if (!low) markPanel(k, capStart)
  for (const sign of sides) {
    pod(k, paint, sign)
    const a = (x: number, y: number, z: number): V3 => [x * sign, y, z]
    const braceStart = k.p.length
    k.beam(black, sill(3, sign), crown(3, sign), 0.064)
    k.beam(black, sill(1, sign), crown(1, sign), 0.039)
    if (!low) markPanel(k, braceStart)
    k.beam(frost, a(0.143, 0.35, -2.376), a(0.219, 0.505, -2.117), 0.036)
    k.beam(frost, a(0.219, 0.505, -2.117), a(0.308, 0.659, -1.412), 0.036)
    k.beam(mint, a(0.295, 0.684, -1.412), a(0.397, 0.887, -0.913), 0.029)
    // Open side tunnel with split sill and two staggered inlet vanes.
    k.bevel(black, a(0.943, 0.346, -0.006), [0.497, 0.331, 1.975], 0.123)
    k.bevel(coal, a(1.127, 0.186, 0.006), [0.254, 0.141, 2.12], 0.045)
    k.beam(frost, a(1.255, 0.221, -1.043), a(1.255, 0.221, 1.038), 0.022)
    k.quad(a(1.206, 0.681, 0.892), a(1.22, 0.289, 0.766), a(1.23, 0.29, -0.77), a(1.151, 0.502, -0.548), paint)
    k.beam(mint, a(1.229, 0.324, -0.778), a(1.225, 0.624, 0.692), 0.041)
    k.tube(black, a(1.242, 0.482, -0.04), 0.148, 0.148, 0.051, 20, [0, 0, Math.PI / 2])
    for (const wing of [0, 0.117]) {
      k.beam(coal, a(1.227, 0.268, 0.728 - wing), a(1.206, 0.727, 0.888 - wing), 0.066, 0.081)
      k.beam(black, a(1.03, 0.277, -2.341 + wing), a(1.21, 0.471, -2.066 + wing), 0.059, 0.166)
    }
    const r = size.radius
    for (const z of [-size.wheelZ, size.wheelZ]) {
      for (let i = 0; i < 10; i++) {
        const arc = (i: number, x: number, dr: number): V3 =>
          a(x, r + (r + dr) * Math.sin((i * Math.PI) / 10), z + (r + dr) * Math.cos((i * Math.PI) / 10))
        k.quad(arc(i, 1.21, 0.048), arc(i, 1.235, 0.107), arc(i + 1, 1.235, 0.107), arc(i + 1, 1.21, 0.048), coal)
        k.tri(a(1.239, r, z), arc(i, 1.239, 0.081), arc(i + 1, 1.239, 0.081), black)
      }
    }
    // Swept lamp blades live on the independent wheel fairings.
    k.beam(black, a(0.747, 0.431, -2.271), a(0.804, 0.787, -2.017), 0.225, 0.082)
    for (let j = 0; j < 3; j++) {
      const z0 = -2.294 + j * 0.069,
        y0 = 0.463 + j * 0.095
      light.beam(j === 2 ? frost : ivory, a(0.729, y0, z0), a(1.061, y0 + 0.02, z0 + 0.01), 0.033, 0.024)
    }
    k.beam(black, a(0.503, 0.835, -0.448), a(0.824, 1.015, -0.673), 0.033)
    k.bevel(paint, a(0.906, 1.037, -0.689), [0.218, 0.103, 0.194], 0.048)
    k.box(frost, a(0.918, 1.038, -0.589), [0.16, 0.042, 0.012])
    k.beam(black, a(0.722, 0.63, 2.039), a(0.759, 1.152, 2.212), 0.072, 0.115)
    k.bevel(paint, a(1.15, 1.109, 2.205), [0.083, 0.321, 0.53], 0.03, [0.07, 0, 0])
    k.box(mint, a(1.196, 1.179, 2.223), [0.017, 0.052, 0.401])
    // Turbine channels emit the boost stream from the rear diffuser.
    k.bevel(black, a(0.525, 0.338, 2.268), [0.421, 0.347, 0.132], 0.041)
    k.tube(mint, a(0.527, 0.282, 2.355), 0.121, 0.139, 0.062, 10, nose)
    k.tube(tyre, a(0.527, 0.282, 2.397), 0.092, 0.09, 0.031, 10, nose)
    brakes.box('#ff1754', a(0.954, 0.585, 2.318), [0.447, 0.072, 0.049])
    brakes.box('#ff6058', a(1.171, 0.493, 2.312), [0.039, 0.227, 0.054])
    k.box(coal, a(0.885, 0.432, 2.308), [0.149, 0.112, 0.082])
    if (!low) {
      for (let i = 0; i < 5; i++) {
        k.beam(
          slate,
          a(0.476, 0.974 - i * 0.048, 0.99 + i * 0.112),
          a(0.882, 0.833 - i * 0.018, 0.983 + i * 0.112),
          0.034,
          0.067
        )
        k.box(black, a(0.954, 0.948 - i * 0.036, -1.448 - i * 0.103), [0.223, 0.045, 0.053], [0.35, 0, 0])
      }
      k.beam(coal, a(0.41, 0.738, 1.531), a(0.845, 0.982, 1.462), 0.058, 0.122)
    }
  }
  k.bevel(black, [0, 1.197, 2.218], [2.327, 0.084, 0.402], 0.038, [-0.12, 0, 0])
  k.beam(mint, [-1.119, 1.252, 2.423], [1.119, 1.252, 2.423], 0.032)
  k.bevel(coal, [0, 0.591, 2.297], [2.29, 0.117, 0.082], 0.038)
  brakes.box('#ff164b', [0, 0.591, 2.349], [2.236, 0.049, 0.028])
  k.box(black, [0, 0.374, 2.297], [0.682, 0.236, 0.085])
  for (let j = -4; j <= 4; j++) k.box(coal, [j * 0.237, 0.164, 2.228], [0.026, 0.154, 0.359], [-0.17, 0, 0])
}
