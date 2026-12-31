import { Kit, shade } from './kit'
import { van } from './van'
import { TAU, type V3 } from '../core/math'
import { Facade, awning } from './facade'
import { disc } from './facade-town'
const wine = '#a22c39',
  red = '#ee4a33',
  yellow = '#ffc839',
  green = '#299369',
  mint = '#64ddd3',
  cream = '#fff1c9',
  white = '#faf4e6',
  ink = '#292139',
  indigo = '#344767',
  silver = '#9eabb5',
  timber = '#84412a',
  wood = '#cc7638',
  pink = '#f48ca8'
const axis: V3 = [1.571, 0, 0],
  side: V3 = [0, 0, 1.571]
export const marketKinds = new Set([
  'folding',
  'mailbox',
  'bikePair',
  'produce',
  'ramenCart',
  'coffee',
  'parasolSet',
  'taxiWait',
  'milkVan',
  'localBus',
  'bollards',
  'flowerBox',
  'smallMoped',
  'trafficMirror',
  'foodTruck',
  'meter',
  'lightbox',
  'stack',
  'bannerPole',
])
export const parked = (key: string) => ['milkVan', 'localBus', 'taxiWait', 'foodTruck'].includes(key)
function tyres(k: Kit, x: number, z: number, r: number) {
  for (const s of [-1, 1])
    for (const v of [-1, 1]) {
      k.tube(ink, [s * x, r, z * v], r, r, 0.252, 14, side)
      k.tube(silver, [s * (x + 0.153), r, z * v], r * 0.681, r * 0.681, 0.068, 11, side)
      k.tube(ink, [s * (x + 0.189), r, z * v], r * 0.347, r * 0.347, 0.037, 8, side)
    }
}
export function bus() {
  const k = new Kit(),
    lit = new Kit()
  k.bevel(white, [0, 1.641, 0], [2.479, 2.584, 8.427], 0.156)
  k.box(indigo, [0, 1.929, 0], [2.506, 1.421, 8.467])
  k.box(green, [0, 0.964, 0], [2.522, 0.432, 8.433])
  k.box('#82bf41', [0, 0.887, 0], [2.546, 0.147, 8.456])
  k.box(yellow, [0, 1.254, 0], [2.533, 0.092, 8.484])
  k.box(silver, [0, 2.967, 0], [1.71, 0.194, 5.112])
  for (const f of [-1, 1]) {
    k.box(ink, [0, 0.437, 4.231 * f], [2.31, 0.226, 0.14])
    k.box(ink, [0, 2.611, 4.247 * f], [2.167, 0.354, 0.104])
    for (let j = 0; j < 8; j++) lit.box(yellow, [(j - 3.5) * 0.187, 2.597, f * 4.309], [0.12, 0.147, 0.046])
    for (const v of [-1, 1]) {
      k.box('#517288', [0.584 * v, 1.889, 4.246 * f], [1.089, 1.016, 0.037])
      lit.box(f === -1 ? cream : red, [v * 0.962, 0.768, 4.234 * f], [0.376, 0.166, 0.091])
    }
    for (let j = -3; j <= 3; j++) {
      const z = j * 1.131
      k.box('#6f91a5', [f * 1.259, 1.977, z], [0.056, 1.089, 0.997])
      k.box(silver, [f * 1.307, 2.207, z], [0.036, 0.045, 1.081])
      if (j === -3 || j === 1) {
        k.box(ink, [f * 1.264, 1.367, z], [0.112, 2.202, 1.103])
        for (const v of [-1, 1]) k.box('#6083a1', [f * 1.331, 1.638, z + v * 0.254], [0.043, 1.354, 0.397])
      }
    }
  }
  tyres(k, 1.139, 2.431, 0.435)
  return { k, lit }
}
function truck(food: boolean) {
  const k = new Kit(),
    lit = new Kit(),
    c = food ? red : cream
  const z = food ? 2.91 : 2.39,
    u = food ? 1.244 : 1.069
  k.box(ink, [0, 0.482, 0], [u * 1.97, 0.291, z * 2])
  k.bevel(c, [0, 1.353, -z + 0.911], [u * 2, 1.873, 1.819], 0.193)
  k.box(indigo, [0, 1.78, -z + 0.878], [u * 2 + 0.016, 0.713, 1.81])
  k.box(ink, [0, 0.868, -z], [1.084, 0.262, 0.108])
  k.box(white, [0, 1.643, 0.93], [u * 2, 2.384, z * 2 - 1.872])
  k.box(c, [0, 1.05, 0.914], [u * 2 + 0.029, 0.689, z * 2 - 1.783])
  k.box(food ? yellow : mint, [0, 2.728, 0.953], [u * 2 + 0.061, 0.31, z * 2 - 1.721])
  for (const s of [-1, 1]) {
    lit.box(cream, [s * u * 0.732, 0.939, -z - 0.026], [0.453, 0.252, 0.118])
    k.box(ink, [u * s, 1.787, -z + 0.961], [0.068, 0.936, 0.064])
    k.box(ink, [s * 0.557, 2.284, -z + 0.24], [0.137, 0.115, 0.227])
    lit.box(red, [s * u * 0.841, 0.698, z + 0.018], [0.34, 0.191, 0.093])
    if (food) {
      k.box(timber, [s * (u + 0.035), 1.889, 0.867], [0.18, 1.122, 3.767])
      lit.box('#ffc568', [s * (u + 0.149), 1.897, 0.92], [0.021, 0.914, 3.537])
      for (let j = 0; j < 7; j++) {
        k.box(
          j % 2 ? red : cream,
          [s * (u + 0.342), 2.484, j * 0.568 - 0.81],
          [0.977, 0.094, 0.556],
          [0, 0, s * -0.327]
        )
        k.tube(j % 3 ? mint : red, [s * (u + 0.193), 1.587, j * 0.452 - 0.347], 0.117, 0.113, 0.291, 8)
      }
      k.box(wood, [s * (u + 0.133), 1.371, 0.822], [0.58, 0.116, 3.813])
    } else {
      k.box(indigo, [u * s, 1.986, 0.969], [0.073, 0.042, 2.354])
      for (let j = 0; j < 4; j++)
        k.box(green, [u * s, 1.728, 0.214 + 0.433 * j], [0.074, 0.35, 0.286], [0.179, 0, 0])
    }
  }
  tyres(k, u - 0.124, z - 0.842, 0.414)
  return { k, lit }
}
function bicycle(moped: boolean) {
  const k = new Kit()
  for (let n = 0; n < (moped ? 1 : 2); n++) {
    const at = (x: number, y: number, z = 0): V3 => [
      x + (moped ? 0 : n * 0.381 - 0.196),
      y,
      z + (moped ? 0 : n * 0.49 - 0.246),
    ]
    const c = moped ? red : n ? yellow : mint
    for (const x of [-0.594, 0.594]) {
      if (moped) {
        k.tube(ink, at(x, 0.289), 0.278, 0.279, 0.151, 12, axis)
        k.tube(silver, at(x, 0.289, 0.09), 0.151, 0.151, 0.039, 9, axis)
      } else {
        const p = (j: number) => at(x + Math.sin((j * TAU) / 12) * 0.337, 0.337 + Math.cos((j * TAU) / 12) * 0.337)
        for (let j = 0; j < 12; j++) k.beam(ink, p(j), p(j + 1), 0.048)
        for (let j = 0; j < 3; j++) k.beam(silver, p(j * 2), p(j * 2 + 6), 0.017)
      }
      k.beam(c, at(x, 0.326), at(x * 0.674, 0.996), 0.063)
      k.beam(c, at(x, 0.348), at(-0.12, 0.342), 0.064)
    }
    k.beam(c, at(-0.142, 0.362), at(0.453, 0.867), 0.057)
    k.beam(c, at(-0.449, 0.854), at(0.453, 0.867), 0.053)
    k.box(ink, at(-0.397, 0.972), [0.342, 0.104, 0.168])
    k.beam(ink, at(0.412, 1.101, -0.259), at(0.412, 1.101, 0.259), 0.047)
    if (moped) {
      k.ball(c, at(-0.29, 0.57), [0.609, 0.342, 0.281], undefined, 1, 0.34)
      k.box(ink, at(-0.304, 0.82), [0.851, 0.168, 0.418])
      k.ball(c, at(0.496, 0.827), [0.271, 0.43, 0.232])
      k.tube(cream, at(0.702, 1.041), 0.133, 0.136, 0.121, 9, side)
    } else k.box(wood, at(0.686, 0.814), [0.374, 0.273, 0.331])
  }
  return k
}
function stall(style: number) {
  const k = new Kit(),
    lit = new Kit(),
    shadeColor = [red, green, indigo][style]
  const counter = new Facade(k, 0.555)
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      const z = f * 0.512,
        top = 2.729 - (0.379 * (z + 1.026)) / 2.083
      k.box(timber, [s * 1.384, top * 0.5, z], [0.089, top, 0.106])
    }
    k.tube(ink, [s * 1.398, 0.303, -0.152], 0.272, 0.281, 0.112, 8, side)
    k.tube(silver, [s * 1.398, 0.303, -0.152], 0.139, 0.139, 0.119, 6, side)
    if (style === 0) {
      lit.tube('#ff8838', [s * 1.317, 1.966, 0.54], 0.184, 0.196, 0.568, 7)
      k.tube(ink, [s * 1.317, 1.63, 0.54], 0.133, 0.146, 0.113, 6)
    }
  }
  k.box(wood, [0, 0.656, 0], [2.793, 0.798, 1.116])
  k.box(cream, [0, 1.084, 0], [3.061, 0.127, 1.361])
  awning(k, 0, 2.729, -1.026, 3.079, 2.083, 0.379, 9, shadeColor, style === 0 ? wine : cream, style === 1)
  lit.box('#ffdb93', [0, 2.28, 0.445], [2.727, 0.076, 0.079])
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.294
    counter.panel(shade(timber, 0.71), x, 0.674, 0.019, 0.234, 0.616, timber)
    if (style === 0) {
      counter.panel(i % 2 ? wine : red, x, 2.124, 0.146, 0.273, 0.411)
      counter.panel(cream, x, 2.127, 0.163, 0.087, 0.194)
    }
  }
  if (style === 0) {
    // Hot counter, stockpot and three bowls ready for service.
    k.box(ink, [-0.798, 1.237, -0.032], [0.689, 0.18, 0.731])
    k.tube('#5e7181', [-0.798, 1.554, -0.032], 0.314, 0.285, 0.446, 8)
    k.tube(silver, [-0.798, 1.802, -0.032], 0.221, 0.331, 0.094, 8)
    k.box(ink, [-0.798, 1.874, -0.032], [0.172, 0.093, 0.115])
    for (let i = 0; i < 3; i++) {
      const x = -0.126 + 0.491 * i
      k.tube(i % 2 ? red : cream, [x, 1.259, 0.201], 0.211, 0.119, 0.204, 7)
      k.tube('#ed953c', [x, 1.373, 0.201], 0.187, 0.187, 0.027, 7)
      k.ball(cream, [x - 0.07, 1.399, 0.271], [0.061, 0.028, 0.068])
      for (const dx of [-0.03, 0.03]) k.beam(timber, [x + dx, 1.386, 0.076], [x + 0.123 + dx, 1.681, -0.021], 0.021)
    }
  } else if (style === 1) {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.883
      k.box(timber, [x, 1.208, 0], [0.836, 0.139, 1.096])
      k.box(wood, [x, 1.331, 0.538], [0.807, 0.229, 0.081])
      for (let j = 0; j < 8; j++) {
        const y = j < 6 ? 1.393 : 1.627
        const dx = j < 6 ? ((j % 3) - 1) * 0.256 : j === 6 ? -0.132 : 0.132
        const z = j < 6 ? (j < 3 ? -0.232 : 0.186) : 0.01
        k.ball([red, yellow, '#91be3c'][i + 1], [x + dx, y, z], [0.145, 0.156, 0.157])
      }
      k.ball('#438644', [x, 1.759, 0], [0.148, 0.048, 0.074], [0.03, 0.38, 0.27])
      counter.panel(cream, x, 1.313, 0.049, 0.284, 0.129)
      counter.panel(red, x, 1.312, 0.063, 0.183, 0.034)
    }
  }
  if (style === 2) {
    k.box(ink, [0.649, 1.826, -0.477], [1.221, 0.812, 0.115])
    for (let j = 0; j < 4; j++)
      lit.box(cream, [0.649, 1.591 + 0.151 * j, -0.393], [0.901 - 0.086 * j, 0.052, 0.021])
    k.box(silver, [-0.632, 1.374, -0.1], [0.882, 0.452, 0.444])
    k.box(red, [-0.632, 1.673, 0], [0.979, 0.221, 0.67])
    k.box(ink, [-0.632, 1.17, 0.277], [1.016, 0.109, 0.361])
    const gauge = new Facade(k, 0.344)
    disc(gauge, ink, -0.632, 1.68, 0.012, 0.103)
    disc(gauge, white, -0.632, 1.68, 0.027, 0.075)
    for (const x of [-0.853, -0.451]) k.tube(ink, [x, 1.493, 0.241], 0.075, 0.045, 0.132, 6)
    for (let i = 0; i < 4; i++) {
      const x = 0.071 + i * 0.289
      k.tube(i % 2 ? white : indigo, [x, 1.309, 0.334], 0.128, 0.096, 0.293, 7)
      k.tube(i % 2 ? ink : white, [x, 1.469, 0.334], 0.131, 0.131, 0.049, 7)
    }
  }
  return { k, lit }
}
export function streetDetails() {
  const kit: Record<string, Kit> = {},
    emission: Record<string, Kit> = {}
  function put(key: string, v: { k: Kit; lit: Kit }) {
    kit[key] = v.k
    emission[key] = v.lit
  }
  put('localBus', bus())
  put('milkVan', truck(false))
  put('foodTruck', truck(true))
  kit.taxiWait = new Kit().geom(van(1, '#f2bd29'), undefined)
  kit.smallMoped = bicycle(true)
  kit.bikePair = bicycle(false)
  put('ramenCart', stall(0))
  put('produce', stall(1))
  put('coffee', stall(2))
  const barriers = (kit.bollards = new Kit())
  for (const x of [-1.491, 0, 1.491]) barriers.tube(white, [x, 0.463, 0], 0.069, 0.091, 1.111, 7)
  for (const y of [0.576, 0.959]) barriers.box(white, [0, y, 0], [3.076, 0.085, 0.112])
  for (const x of [-0.774, 0.774]) barriers.box(green, [x, 0.977, 0], [0.391, 0.109, 0.136])
  kit.trafficMirror = new Kit()
    .tube(red, [0, 1.681, 0], 0.082, 0.1, 3.601, 8)
    .tube(red, [0, 3.39, 0], 0.537, 0.541, 0.144, 15, axis)
    .tube('#94d3d5', [0, 3.39, 0.108], 0.474, 0.476, 0.115, 15, axis)
    .box(cream, [0, 2.346, 0], [0.247, 0.763, 0.246])
  kit.mailbox = new Kit()
    .box('#ae3631', [0, 0.731, 0], [0.336, 1.613, 0.373])
    .box(red, [0, 1.307, 0], [0.899, 0.921, 0.598])
    .box(ink, [0, 1.472, 0.32], [0.689, 0.081, 0.063])
    .box(white, [0, 1.256, 0.307], [0.284, 0.048, 0.029])
    .box(white, [0, 1.158, 0.307], [0.284, 0.041, 0.025])
    .box(white, [0, 1.094, 0.312], [0.053, 0.166, 0.026])
  kit.meter = new Kit()
    .tube(silver, [0, 0.863, 0], 0.071, 0.105, 1.817, 8)
    .box('#2d5ba2', [0, 1.732, 0], [0.516, 0.742, 0.26])
    .box(white, [0, 1.776, 0.131], [0.264, 0.297, 0.061])
    .box(ink, [0, 1.614, 0.131], [0.233, 0.064, 0.066])
  kit.lightbox = new Kit()
    .box(ink, [0, 0.954, 0], [0.883, 1.903, 0.492])
    .box(white, [0, 0.302, 0], [0.921, 0.136, 0.59])
  const lettering = (emission.lightbox = new Kit())
  for (let j = 0; j < 4; j++)
    lettering.box(j % 2 ? pink : yellow, [0, 1.694 - j * 0.337, 0.266], [0.531, 0.196, 0.058])
  kit.bannerPole = new Kit()
    .tube(silver, [0, 1.571, 0], 0.045, 0.061, 3.631, 8)
    .box(wine, [0.369, 2.216, 0], [0.684, 2.166, 0.046])
  for (let j = 0; j < 4; j++)
    kit.bannerPole.box(cream, [0.392, 1.595 + j * 0.415, 0.051], [0.364, 0.109, 0.081], [0, 0, 0.341])
  kit.stack = new Kit()
  for (let j = 0; j < 3; j++)
    kit.stack
      .box(j % 2 ? wood : timber, [0, 0.207 + 0.397 * j, 0], [1.246, 0.384, 0.916])
      .box(cream, [0, 0.205 + 0.397 * j, 0.481], [0.431, 0.155, 0.033])
  const box = (kit.flowerBox = new Kit()
    .box('#a75e41', [0, 0.268, 0], [2.424, 0.551, 0.79])
    .box(wood, [0, 0.456, 0], [2.56, 0.183, 0.853]))
  for (let i = 0; i < 8; i++)
    box
      .ball(i % 2 ? green : '#87a02e', [i * 0.288 - 1.04, 0.65, 0], [0.366, 0.276, 0.351])
      .ball(i % 3 ? pink : yellow, [i * 0.29 - 1.037, 0.899, 0.078], [0.148, 0.112, 0.141])
  const menu = (kit.folding = new Kit().box(ink, [0, 0.723, 0], [0.842, 1.282, 0.114], [-0.172, 0, 0]))
  for (const x of [-0.46, 0.46])
    for (const f of [-1, 1]) menu.box(wood, [x, 0.709, -0.134], [0.077, 1.611, 0.071], [f * 0.254, 0, 0])
  for (let j = 0; j < 6; j++)
    menu.box(
      j === 0 ? yellow : cream,
      [0, 1.124 - j * 0.138, 0.029 + j * 0.024],
      [0.538 - 0.032 * j, j ? 0.034 : 0.093, 0.039]
    )
  const table = (kit.parasolSet = new Kit()
    .tube(ink, [0, 1.104, 0], 0.044, 0.051, 2.517)
    .tube(wood, [0, 0.859, 0], 0.613, 0.613, 0.085, 10)
    .tube(white, [0, 0.953, 0], 0.131, 0.089, 0.206, 8))
  for (let i = 0; i < 12; i++) {
    const p = (j: number): V3 => [1.425 * Math.sin((j * TAU) / 12), 2.196, 1.425 * Math.cos((j * TAU) / 12)]
    table.tri(p(i), p(i + 1), [0, 2.857, 0], i % 2 ? red : cream)
  }
  for (const f of [-1, 1])
    table
      .tube(timber, [f * 0.872, 0.329, 0], 0.287, 0.271, 0.625, 8)
      .box(red, [f * 0.881, 0.619, 0], [0.516, 0.103, 0.506])
  return { kit, emission }
}
