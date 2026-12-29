import * as T from 'three/webgpu'
import { type Paint, Kit, shade, blend, glow, canvasMap, sign } from './kit'
import { TAU, type V3 } from '../core/math'

const black = '#181423',
  liner = '#251c2b',
  carbon = '#37283a',
  edge = '#514150',
  bolt = '#9c8a85',
  cream = '#fff2c7',
  amber = '#ff992e',
  glass = '#170f26'
const axis: V3 = [0, 0, Math.PI * 0.5],
  nose: V3 = [Math.PI * 0.5, 0, 0]
const zWheel = 1.53

function wheels(low: boolean) {
  const k = new Kit()
  k.tube(black, [0, 0, 0], 0.594, 0.594, 0.514, 20, axis)
  const count = low ? 15 : 22
  for (let i = 0; i < count; i++) {
    const t = (i / count) * TAU
    for (const s of [-1, 1]) {
      k.box(
        '#231d2b',
        [s * 0.137, Math.sin(t) * 0.599, Math.cos(t) * 0.599],
        [0.292, low ? 0.181 : 0.134, 0.073],
        [-t, 0, -s * 0.25]
      )
      if (!low)
        k.box(
          '#2a212e',
          [s * 0.254, Math.sin(t + 0.04) * 0.556, Math.cos(t + 0.04) * 0.556],
          [0.103, 0.09, 0.108],
          [-t - 0.04, 0, -s * 0.14]
        )
    }
  }
  for (const s of [-1, 1]) {
    const disk = (x: number, r: number, c: Paint, depth = 0.029, segments = 20) =>
      k.tube(c, [s * x, 0, 0], r, r, depth, segments, axis)
    disk(0.247, 0.547, '#221a29', 0.064)
    disk(0.281, 0.478, '#332633')
    disk(0.292, 0.411, black)
    disk(0.307, 0.361, '#895347')
    disk(0.315, 0.337, '#ed8243')
    disk(0.329, 0.307, '#5c3f41')
    disk(0.341, 0.271, liner)
    disk(0.366, 0.134, '#6b4950', 0.064, 10)
    disk(0.413, 0.097, black, 0.074, 10)
    disk(0.457, 0.058, '#f39740', 0.021, 8)
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * TAU
      k.box(
        '#ab6446',
        [s * 0.363, Math.sin(t) * 0.208, Math.cos(t) * 0.208],
        [0.057, 0.072, 0.146],
        [-t + 0.16, 0, 0]
      )
      if (!low) {
        k.tube(bolt, [s * 0.407, Math.sin(t) * 0.119, Math.cos(t) * 0.119], 0.014, 0.014, 0.026, 6, axis)
        for (const a of [t, t + 0.39])
          k.tube(bolt, [s * 0.346, Math.sin(a) * 0.32, Math.cos(a) * 0.32], 0.013, 0.013, 0.028, 5, axis)
        k.box('#4b3841', [s * 0.302, Math.sin(t) * 0.444, Math.cos(t) * 0.444], [0.012, 0.173, 0.022], [-t, 0, 0])
      }
    }
  }
  return k.geometry()
}

let emblem: T.Texture, tag: T.Texture, badge: T.Texture, tyreLabel: T.Texture, tail: T.Texture
function hardware(k: Kit, lamps: Kit, brakes: Kit, group: T.Group, paint: Paint) {
  const chrome = '#bdc9d2',
    gold = '#ed9935',
    turquoise = '#60cabe',
    leather = '#854636'
  const bottle = '#b43e28'
  const stripe = blend(cream, paint, 0.064)
  // Thin enamel coachlines, a locking fuel cap, sill steps and rear recovery hardware.
  for (const s of [-1, 1]) {
    const q = (x: number, y: number, z: number): V3 => [s * x, y, z]
    k.box(stripe, q(0.128, 2.296, 0.012), [0.156, 0.012, 1.125])
    k.box(gold, q(0.244, 2.298, 0.015), [0.029, 0.014, 1.116])
    k.box(stripe, q(0.347, 1.671, -1.625), [0.133, 0.012, 0.716], [0.036, 0, 0])
    k.box(gold, q(0.442, 1.672, -1.632), [0.032, 0.013, 0.711], [0.036, 0, 0])
    k.box(stripe, q(0.681, 1.483, 2.224), [0.116, 0.011, 0.242])
    k.box(chrome, q(0.438, 2.343, 0.602), [0.072, 0.078, 0.073])
    for (let j = 0; j < 12; j++) k.box('#a67750', q(1.084, 0.623, -0.573 + 0.106 * j), [0.116, 0.016, 0.039])
    for (let j = 0; j < 5; j++)
      k.box(j % 2 ? gold : stripe, q(1.022, 1.407, 1.682 + j * 0.112), [0.012, 0.092, 0.049], [0.25, 0, 0])
    k.tube(black, q(1.033, 1.364, 1.049), 0.109, 0.109, 0.036, 16, axis)
    k.tube(chrome, q(1.056, 1.364, 1.049), 0.081, 0.081, 0.022, 16, axis)
    k.box(black, q(1.072, 1.365, 1.049), [0.017, 0.025, 0.119], [0.61, 0, 0])
    // Mudguards, pressed bead on the rear bumper and towing shackles.
    k.box(bottle, q(1.139, 0.559, 2.286), [0.493, 0.593, 0.059], [-0.096, 0, 0])
    k.box(black, q(1.139, 0.788, 2.321), [0.498, 0.131, 0.083])
    k.box(stripe, q(1.149, 0.336, 2.349), [0.314, 0.043, 0.016])
    k.box(chrome, q(0.786, 0.926, 2.517), [0.373, 0.037, 0.023])
    k.box(leather, q(0.613, 0.731, 2.504), [0.132, 0.135, 0.074])
    k.tube(amber, q(0.621, 0.669, 2.562), 0.079, 0.081, 0.051, 11, nose)
    k.tube(black, q(0.621, 0.669, 2.594), 0.045, 0.045, 0.023, 11, nose)
    k.box(cream, q(0.714, 0.995, 2.409), [0.349, 0.019, 0.013])
    for (let j = 0; j < 3; j++) {
      const x = 0.674 + 0.094 * j
      k.box(black, q(x, 1.248, 2.442), [0.013, 0.141, 0.009])
      k.box(bolt, q(0.913, 1.417, 1.21 + j * 0.357), [0.071, 0.078, 0.099])
      brakes.box('#ff452e', q(x - 0.043, 1.281, 2.447), [0.057, 0.044, 0.012])
    }
    for (let j = 0; j < 4; j++) {
      const x = 0.587 + j * 0.207
      k.box(bolt, q(x * 0.702, 1.452, -2.174), [0.046, 0.055, 0.081])
      k.box(black, q(x - 0.046, 1.191, -2.496), [0.029, 0.314, 0.028])
    }
    // Padded roll bar, ribbed spare wheel and compact expedition canisters.
    k.beam('#535464', q(0.73, 1.616, 0.839), q(0.861, 2.067, 0.847), 0.038)
    for (let j = 0; j < 7; j++) k.box('#4d3941', q(0.52 + j * 0.046, 1.557, 1.574), [0.023, 0.04, 1.102])
    k.bevel(s > 0 ? turquoise : bottle, q(0.714, 1.679, 1.852), [0.294, 0.364, 0.551], 0.051)
    k.box(black, q(0.703, 1.728, 1.852), [0.317, 0.058, 0.568])
    k.bevel(leather, q(0.72, 1.882, 1.85), [0.194, 0.106, 0.297], 0.033)
    k.box(chrome, q(0.708, 1.844, 2.038), [0.115, 0.1, 0.145])
    k.box(amber, q(0.708, 1.734, 2.141), [0.157, 0.111, 0.024])
    k.beam(cream, q(0.748, 1.559, 1.121), q(0.583, 1.688, 1.534), 0.032)
    k.beam(cream, q(0.748, 1.559, 2.11), q(0.583, 1.688, 1.534), 0.032)
    k.box(black, q(0.296, 1.621, -1.124), [0.076, 0.116, 0.041])
    k.beam(inkBlack, q(0.661, 2.145, -0.915), q(0.112, 2.145, -0.915), 0.021)
    k.box(gold, q(0.804, 1.224, -2.482), [0.081, 0.022, 0.029])
  }
  for (let j = 0; j < 22; j++) {
    const a = (j * TAU) / 22.0,
      r = 0.467
    k.box('#302937', [Math.sin(a) * r, 1.795, 1.549 + Math.cos(a) * r], [0.099, 0.046, 0.152], [0, a + 0.261, 0])
    if (j % 2 === 0)
      k.tube(chrome, [Math.sin(a) * 0.315, 1.839, 1.549 + Math.cos(a) * 0.315], 0.026, 0.029, 0.042, 7)
  }
  for (let j = -4; j <= 4; j++) k.box(inkBlack, [j * 0.108, 1.214, -2.495], [0.013, 0.171, 0.018])
  for (let j = -2; j <= 2; j++) {
    k.box('#312736', [j * 0.325, 2.417, -0.903], [0.015, 0.124, 0.021])
    lamps.box('#ffde9f', [j * 0.325, 2.447, -0.896], [0.084, 0.027, 0.012])
  }
  k.bevel(black, [0, 2.197, 0.818], [0.531, 0.085, 0.078], 0.026)
  brakes.box('#fe2e35', [0, 2.204, 0.868], [0.471, 0.057, 0.035])
  k.box(chrome, [0, 1.376, 2.375], [0.779, 0.022, 0.035])
  tail ??= canvasMap(512, 128, c => {
    c.beginPath()
    c.roundRect(4, 4, 504, 120, 18)
    c.fillStyle = black
    c.fill()
    c.lineWidth = 5
    c.strokeStyle = '#ffe8b6'
    c.stroke()
    c.textAlign = 'center'
    c.font = 'italic 900 97px Arial'
    c.fillStyle = '#ffebc2'
    c.fillText('F O X', 199, 96)
    c.fillStyle = '#ff9631'
    c.font = 'italic 900 68px Arial'
    c.fillText('R4', 419, 86)
  })
  group.add(sign(tail, [0, 1.154, 2.408], 0.646, 0.164))
  badge ??= canvasMap(448, 159, c => {
    c.fillStyle = '#ffe4a3'
    c.fillRect(0, 0, 448, 159)
    c.fillStyle = black
    c.fillRect(7, 8, 432, 143)
    c.fillStyle = '#ffbe3c'
    c.beginPath()
    c.moveTo(17, 109)
    c.lineTo(72, 32)
    c.lineTo(143, 109)
    c.fill()
    c.fillStyle = '#ff6841'
    c.beginPath()
    c.moveTo(89, 117)
    c.lineTo(133, 58)
    c.lineTo(193, 117)
    c.fill()
    c.font = 'italic 1000 68px Arial'
    c.fillStyle = cream
    c.fillText('ISLA', 213, 78)
    c.font = 'bold 40px Arial'
    c.fillText('RALLY', 212, 127)
  })
  for (const s of [-1, 1]) group.add(sign(badge, [s * 1.033, 1.081, 0.396], 0.255, 0.112, s * Math.PI * 0.5))
}
const inkBlack = '#1c1624'
export function tyreLetters() {
  tyreLabel ??= canvasMap(512, 512, c => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#f6e0b1'
    c.font = '900 26px sans-serif'
    c.translate(256, 256)
    for (const [n, word] of ['RUSH   TRAIL', 'ALL TERRAIN'].entries()) {
      for (let j = 0; j < word.length; j++) {
        c.save()
        c.rotate((j - word.length * 0.5) * 0.104 + n * Math.PI)
        c.fillText(word[j], 0, -191)
        c.restore()
      }
    }
    for (const f of [-1, 1])
      for (let j = 0; j < 3; j++) {
        c.save()
        c.rotate(f * 1.571 + 0.077 * (j - 1))
        c.fillStyle = '#ea9f59'
        c.fillRect(-4, -199, 8, 18)
        c.restore()
      }
  })
  return tyreLabel
}
function stickers(group: T.Group) {
  emblem ??= canvasMap(384, 290, c => {
    c.beginPath()
    c.roundRect(12, 14, 360, 262, 44)
    c.fillStyle = '#ffefd0'
    c.fill()
    c.beginPath()
    c.roundRect(16, 16, 352, 254, 38)
    c.lineWidth = 12
    c.strokeStyle = black
    c.stroke()
    c.fillStyle = black
    c.textAlign = 'center'
    c.font = 'italic 1000 213px Arial'
    c.fillText('84', 184, 202)
    c.font = '900 30px Arial'
    c.fillText('ISLA   •   MOTORSPORT', 192, 248)
  })
  tag ??= canvasMap(256, 86, c => {
    c.fillStyle = '#ffdf91'
    c.fillRect(0, 0, 256, 86)
    c.strokeStyle = black
    c.lineWidth = 4
    c.strokeRect(7, 7, 242, 72)
    c.textAlign = 'center'
    c.font = '1000 52px Arial'
    c.fillStyle = '#302133'
    c.fillText('RUSH 84', 128, 64)
  })
  for (const s of [-1, 1]) group.add(sign(emblem, [s * 1.024, 1.043, -0.168], 0.588, 0.45, (s * Math.PI) / 2))
  group.add(sign(tag, [0, 0.872, 2.469], 0.518, 0.173))
}

// An original short-bed desert truck. The shocks and inner fenders sit behind free-spinning wheels.
export function fox(k: Kit, windows: Kit, lights: Kit, brakes: Kit, group: T.Group, c: Paint, low: boolean) {
  const red = shade(c, 0.648),
    lower = shade(c, 0.405)
  const rack = '#271c2c'
  const plate = blend(c, '#ffb247', 0.17)
  k.bevel(black, [0, 0.55, 0], [1.53, 0.287, 4.39], 0.079)
  k.box(liner, [0, 0.793, 0], [1.496, 0.48, 4.335])
  for (const z of [-zWheel, zWheel]) {
    k.tube(black, [0, 0.609, z], 0.124, 0.124, 2.443, 9, axis)
    k.ball(edge, [0, 0.611, z], [0.273, 0.216, 0.228], [0, 0, 0], 1)
    for (const s of [-1, 1]) {
      k.beam(edge, [s * 0.385, 0.47, z - 0.251], [s * 1.131, 0.671, z], 0.103)
      k.beam('#ecab44', [s * 0.837, 1.156, z], [s * 1.14, 0.591, z], 0.097)
    }
  }
  // Narrow centre body, full-width doors, heavy front and rear shoulders.
  k.bevel(red, [0, 0.898, -0.124], [1.953, 0.685, 1.687], 0.064)
  k.bevel(c, [0, 1.325, -0.036], [2.008, 0.301, 4.554], 0.082)
  k.bevel(c, [0, 1.224, -2.153], [2.036, 0.441, 0.495], 0.085)
  k.bevel(red, [0, 1.12, 2.112], [2.043, 0.584, 0.481], 0.075)
  for (const s of [-1, 1]) {
    k.bevel(carbon, [s * 0.93, 0.521, -0.03], [0.369, 0.167, 1.535], 0.036)
    k.box(edge, [s * 1.117, 0.539, -0.032], [0.025, 0.057, 1.421])
    k.box(lower, [s * 0.988, 0.781, -0.034], [0.053, 0.342, 1.386])
    k.box(c, [s * 0.997, 1.099, -0.045], [0.046, 0.655, 1.342])
    k.box(cream, [s * 1.021, 0.781, -0.1], [0.009, 0.103, 1.249])
    k.box(amber, [s * 1.023, 0.858, -0.1], [0.011, 0.035, 1.249])
    k.box(lower, [s * 1.024, 1.132, 0.396], [0.025, 0.664, 0.021])
    k.box(black, [s * 1.036, 1.321, 0.184], [0.043, 0.064, 0.196])
    k.box(edge, [s * 1.064, 1.34, 0.184], [0.021, 0.017, 0.15])
    for (const z of [-zWheel, zWheel]) {
      const arch = [
        [-0.853, 0.711],
        [-0.805, 1.061],
        [-0.523, 1.366],
        [-0.373, 1.429],
        [0.411, 1.429],
        [0.794, 1.066],
        [0.85, 0.719],
      ]
      function p(i: number, width: number, dh = 0): V3 {
        return [s * width, arch[i][1] + dh, z + arch[i][0]]
      }
      for (let i = 1; i < arch.length; i++) {
        k.quad(p(i - 1, 0.876), p(i, 0.876), p(i, 1.354), p(i - 1, 1.354), i === 3 ? edge : carbon)
        k.quad(p(i - 1, 1.354), p(i, 1.354), p(i, 1.389, -0.077), p(i - 1, 1.389, -0.077), carbon)
        k.quad(p(i - 1, 1.389, -0.077), p(i, 1.389, -0.077), p(i, 1.389, -0.125), p(i - 1, 1.389, -0.125), liner)
        k.quad(p(i - 1, 1.389, -0.125), p(i, 1.389, -0.125), p(i, 0.882, -0.141), p(i - 1, 0.882, -0.141), black)
      }
      if (!low)
        for (let i = 1; i < arch.length - 1; i++) k.tube(bolt, p(i, 1.396, -0.073), 0.019, 0.019, 0.016, 6, axis)
      k.box(black, [s * 1.093, 0.831, z + 0.711], [0.534, 0.292, 0.076], [-0.122, 0, 0])
      k.box(red, [s * 1.098, 0.722, z + 0.77], [0.51, 0.069, 0.048], [-0.122, 0, 0])
    }
    k.box(c, [s * 0.934, 1.41, 1.484], [0.184, 0.145, 1.52])
    k.box(lower, [s * 1.019, 1.276, 1.455], [0.028, 0.119, 1.204])
  }
  // Engine cover has a raised centre pressing, recessed scoops, latches and hinge blocks.
  k.bevel(plate, [0, 1.483, -1.639], [1.797, 0.174, 1.174], 0.067, [0.052, 0, 0])
  k.bevel(c, [0, 1.597, -1.621], [1.063, 0.136, 0.843], 0.061, [0.036, 0, 0])
  k.bevel(rack, [0, 1.671, -1.539], [0.856, 0.143, 0.447], 0.045, [-0.057, 0, 0])
  k.box(black, [0, 1.678, -1.766], [0.711, 0.069, 0.034])
  k.box(edge, [0, 1.732, -1.566], [0.72, 0.028, 0.324])
  for (const s of [-1, 1]) {
    k.box(lower, [s * 0.679, 1.574, -1.583], [0.173, 0.027, 0.691], [0.056, 0, 0])
    for (let i = 0; i < 6; i++)
      k.box(liner, [s * 0.679, 1.586 - i * 0.005, -1.314 - i * 0.097], [0.153, 0.046, 0.047], [-0.174, 0, 0])
    k.box(black, [s * 0.751, 1.58, -2.054], [0.069, 0.054, 0.171])
    k.tube(bolt, [s * 0.751, 1.61, -2.048], 0.026, 0.026, 0.035, 6)
  }
  // Dark wraparound glazing with a sky-coloured reflection on its upper facets.
  const highGlass = '#493450',
    bottomGlass = '#160f21'
  windows.quad(
    [-0.912, 1.471, -1.162],
    [0.912, 1.471, -1.162],
    [0.843, 2.203, -0.871],
    [-0.843, 2.203, -0.871],
    glass,
    glass,
    highGlass,
    highGlass
  )
  windows.quad(
    [-0.883, 1.498, 0.74],
    [0.883, 1.498, 0.74],
    [0.839, 2.205, 0.633],
    [-0.839, 2.205, 0.633],
    bottomGlass,
    glass,
    highGlass,
    highGlass
  )
  k.bevel(c, [0, 2.214, -0.123], [1.941, 0.156, 1.635], 0.079)
  for (const s of [-1, 1]) {
    const v = (width: number, y: number, z: number): V3 => [s * width, y, z]
    windows.quad(
      v(0.983, 1.46, -1.105),
      v(0.983, 1.46, 0.72),
      v(0.915, 2.198, 0.643),
      v(0.915, 2.198, -0.883),
      bottomGlass,
      glass,
      highGlass,
      highGlass
    )
    k.beam(c, v(0.913, 1.443, -1.125), v(0.849, 2.22, -0.859), 0.185, 0.199)
    k.beam(red, v(0.919, 1.386, 0.697), v(0.879, 2.228, 0.592), 0.207, 0.255)
    k.beam(c, v(0.962, 1.413, 0.245), v(0.893, 2.197, 0.246), 0.138, 0.14)
    k.beam(c, v(0.931, 2.137, -0.874), v(0.929, 2.137, 0.586), 0.108, 0.092)
    k.beam(liner, v(0.972, 1.476, -1.079), v(0.975, 1.476, 0.624), 0.074, 0.068)
    k.beam(carbon, v(0.911, 1.628, -0.828), v(1.162, 1.64, -0.781), 0.079)
    k.bevel(black, v(1.174, 1.694, -0.786), [0.27, 0.226, 0.165], 0.053)
    k.box('#8b6f74', v(1.182, 1.691, -0.7), [0.197, 0.136, 0.022])
    // Roof rails, rear cross-braced cargo rack and winch.
    k.beam(rack, v(0.69, 2.331, -0.719), v(0.69, 2.331, 0.569), 0.093)
    k.beam(rack, v(0.913, 1.458, 1.946), v(0.913, 2.163, 0.785), 0.113)
    k.beam(rack, v(0.913, 1.445, 0.793), v(0.913, 2.192, 0.793), 0.116)
    k.box(edge, v(0.919, 1.507, 1.923), [0.194, 0.147, 0.19])
    if (!low) {
      k.beam(black, v(0.233, 1.625, -1.119), v(0.771, 1.612, -1.115), 0.033)
      k.beam(edge, v(0.221, 1.569, -1.156), v(0.521, 1.626, -1.114), 0.035)
      for (let j = 0; j < 2; j++) k.box(carbon, v(1.032, 1.258 - j * 0.315, -0.644), [0.045, 0.119, 0.066])
    }
    k.box(red, v(0.361, 2.296, -0.065), [0.094, 0.019, 1.329])
  }
  k.bevel(rack, [0, 2.39, -0.643], [1.705, 0.253, 0.288], 0.061)
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.32
    k.bevel(carbon, [x, 2.418, -0.765], [0.283, 0.236, 0.197], 0.036)
    lights.box('#ffbf4f', [x, 2.415, -0.873], [0.207, 0.148, 0.031])
    lights.box('#fff7b1', [x, 2.416, -0.895], [0.141, 0.104, 0.016])
  }
  if (!low) {
    k.beam(black, [-0.791, 2.254, 0.457], [-0.801, 2.91, 0.684], 0.021)
    k.ball(liner, [-0.801, 2.91, 0.684], [0.039, 0.053, 0.039])
    stickers(group)
    hardware(k, lights, brakes, group, c)
  }
  k.box(black, [0, 1.494, 1.537], [1.677, 0.085, 1.474])
  k.beam(rack, [-0.927, 2.156, 0.78], [0.927, 2.156, 0.78], 0.113)
  k.beam(rack, [-0.851, 1.469, 0.814], [0.85, 2.133, 0.816], 0.073)
  k.beam(rack, [0.85, 1.469, 0.824], [-0.85, 2.134, 0.825], 0.073)
  k.tube(black, [0, 1.656, 1.549], 0.562, 0.568, 0.257, 18)
  k.tube(carbon, [0, 1.796, 1.549], 0.385, 0.386, 0.066, 14)
  k.tube('#c35e39', [0, 1.836, 1.549], 0.278, 0.28, 0.048, 12)
  k.tube(liner, [0, 1.864, 1.549], 0.222, 0.225, 0.024, 12)
  for (let i = 0; i < 18; i++) {
    const t = (i * TAU) / 18
    k.box(liner, [Math.sin(t) * 0.547, 1.654, 1.549 + Math.cos(t) * 0.547], [0.139, 0.266, 0.081], [0, t, 0])
  }
  k.box(amber, [0, 1.899, 1.544], [0.099, 0.031, 1.157])
  k.box(edge, [0, 1.931, 1.531], [0.177, 0.039, 0.164])
  k.bevel(liner, [0, 1.193, -2.362], [2.101, 0.446, 0.174], 0.057)
  k.bevel(red, [0, 0.954, -2.305], [2.078, 0.196, 0.198], 0.039)
  k.bevel(carbon, [0, 0.762, -2.359], [2.335, 0.307, 0.265], 0.077)
  k.bevel(black, [0, 0.814, 2.298], [2.225, 0.263, 0.219], 0.047)
  k.box(edge, [0, 0.709, 2.424], [1.404, 0.057, 0.068])
  k.box(edge, [0, 0.527, -2.127], [1.463, 0.109, 0.705], [-0.436, 0, 0])
  for (const s of [-1, 1]) {
    for (const z of [-2.379, 2.376])
      k.bevel(black, [s * 0.856, z > 0 ? 0.833 : 0.703, z], [0.463, 0.336, 0.254], 0.069)
    for (const z of [-2.514, 2.515]) k.box(edge, [s * 0.856, z > 0 ? 0.827 : 0.756, z], [0.304, 0.047, 0.025])
    k.box(amber, [s * 0.531, 0.618, -2.515], [0.116, 0.112, 0.149])
    k.box(black, [s * 0.531, 0.618, -2.593], [0.056, 0.05, 0.019])
    k.box(edge, [s * 0.628, 0.776, 2.449], [0.157, 0.177, 0.116])
    k.bevel(liner, [s * 0.768, 1.195, 2.342], [0.408, 0.395, 0.145], 0.038)
    brakes.box('#fe1c31', [s * 0.768, 1.254, 2.417], [0.317, 0.137, 0.037])
    brakes.box('#ffb342', [s * 0.768, 1.107, 2.417], [0.316, 0.067, 0.033])
    lights.box('#ffab41', [s * 0.895, 1.209, -2.459], [0.208, 0.231, 0.031])
    lights.box('#ffe880', [s * 0.657, 1.209, -2.469], [0.202, 0.234, 0.041])
    k.tube(bolt, [s * 0.719, 0.584, 2.373], 0.107, 0.107, 0.201, 12, nose)
    k.tube(black, [s * 0.719, 0.584, 2.487], 0.086, 0.086, 0.045, 12, nose)
  }
  k.box(black, [0, 0.745, -2.517], [0.786, 0.164, 0.114])
  k.tube(bolt, [0, 0.744, -2.582], 0.05, 0.05, 0.507, 8, axis)
  k.box(black, [0, 0.871, 2.438], [0.602, 0.245, 0.055])
  for (const x of [-0.427, 0.427]) {
    k.box(liner, [x, 1.186, 2.384], [0.118, 0.32, 0.066])
    for (const h of [1.096, 1.29]) k.tube(bolt, [x, h, 2.426], 0.025, 0.023, 0.016, 8, nose)
  }
  k.box(red, [0, 1.233, 2.346], [1.009, 0.296, 0.034])
  k.box(liner, [0, 1.321, 2.381], [0.341, 0.069, 0.041])
  for (let i = -2; i <= 2; i++) k.box(cream, [0.119 * i, 1.159, 2.384], [0.059, 0.071, 0.035], [0, 0, -0.23])
  for (let i = -3; i <= 3; i++) k.box(edge, [i * 0.116, 0.663, 2.289], [0.026, 0.139, 0.234], [-0.29, 0, 0])
  lights.box('#ffcb4b', [0, 1.211, -2.459], [1.037, 0.219, 0.022])
  lights.box('#fff5c2', [0, 1.21, -2.478], [0.971, 0.149, 0.026])
  if (!low) {
    for (const s of [-1, 1]) {
      for (const [x, y, z, size, opacity] of [
        [0.614, 1.211, -2.55, 1.114, 0.706],
        [0.318, 1.201, -2.549, 1.27, 0.48],
        [0.431, 2.409, -0.938, 0.637, 0.61],
      ]) {
        const g = glow('#ff9b29', size, opacity)
        g.position.set(s * x, y, z)
        group.add(g)
      }
      const tail = glow('#ff2817', 0.943, 0.586)
      tail.position.set(s * 0.764, 1.249, 2.469)
      group.add(tail)
    }
  }
  return wheels(low)
}
