import { waysideRadii } from '../core/wayside'
import { TAU } from '../core/math'
import { type Kit, shade } from './kit'
import {
  Craft,
  verge,
  both,
  across,
  front,
  cream,
  glass,
  gold,
  blue,
  honey,
  iron,
  red,
  oak,
  leaf,
} from './wayside-craft'

function harbour(k: Craft) {
  for (const side of both) {
    const x = side * 0.756
    k.tube(oak, [x, 0.791, -0.19], 0.112, 0.139, 1.966, 9, [0, 0, 0], 0.37)
    k.tube(honey, [x, 1.786, -0.19], 0.117, 0.118, 0.043, 9)
    for (let i = 0; i < 3; i++) k.tube('#e7b370', [x, 1.074 + i * 0.061, -0.19], 0.127, 0.13, 0.052, 9)
  }
  k.garland(0.756, 1.682, -0.19)
  k.rope([-0.762, 1.19, -0.19], [0.762, 1.19, -0.19], 0.166, 0.044)
  k.rope([-0.762, 0.737, -0.19], [0.762, 0.737, -0.19], 0.261, 0.034)
  k.loop(-0.416, 0.761, 0.018, 0.294, 0.122, red, cream)
  k.beam(cream, [-0.417, 1.107, -0.17], [-0.417, 1.034, 0.042], 0.05)
  k.case(0.351, -0.029, 0.118, 0.751, blue)
  k.lamp(0.475, 0.445, 0.116)
  for (let i = 0; i < 3; i++) {
    const x = -0.71 + i * 0.161
    k.ball(i % 2 ? cream : red, [x, 0.168, 0.319], [0.099, 0.173, 0.096], [0.21, 0.12, i * 0.133])
    k.tube(iron, [x, 0.343, 0.307], 0.026, 0.041, 0.11, 6)
  }
}
function alpine(k: Craft) {
  k.seat('#815744')
  k.cloth(0.204, '#b73034', cream)
  k.lamp(-0.519, 0.522, -0.048, '#244a5a')
  k.flask(0.287, 0.54, 0.113, red)
  for (const s of both) {
    const x = s * 0.329
    k.beam('#b88653', [x, -0.084, -0.406], [x * -0.83, 1.596, -0.347], 0.129, 0.066)
    k.beam('#28748a', [x * -0.83, 1.596, -0.347], [x * -0.91, 1.717, -0.269], 0.127, 0.068)
    k.box('#314662', [x * 0.354, 0.579, -0.397], [0.141, 0.216, 0.11])
  }
  k.box('#19416a', [0.58, 0.608, -0.061], [0.308, 0.145, 0.331])
  k.box(cream, [0.58, 0.663, -0.061], [0.324, 0.029, 0.347])
}
function caravan(k: Craft) {
  k.seat()
  k.cloth(-0.146, '#be422e', '#ffc451')
  for (const [x, y, z, r] of [
    [-0.521, 0.526, 0.016, 0.214],
    [0.156, 0.54, 0.064, 0.161],
    [0.386, 0.524, -0.169, 0.112],
  ]) {
    const tone = x < 0 ? blue : '#c45a40'
    k.tube(tone, [x, y + r, z], r, r * 0.611, 2 * r, 10)
    k.tube(tone, [x, y + 2.36 * r, z], r * 0.437, r, r * 0.748, 10)
    k.tube(gold, [x, y + 2.864 * r, z], r * 0.494, r * 0.453, 0.358 * r, 10)
    k.tube(iron, [x, y + 3.05 * r, z], r * 0.337, r * 0.337, 0.021, 10)
    k.tube(cream, [x, y + 1.666 * r, z], r * 0.973, r * 0.913, r * 0.215, 10)
  }
  k.lamp(0.587, 0.53, 0.139, '#93613c')
  for (const side of both)
    k.tube(side > 0 ? '#e8ad36' : '#3d759f', [side * 0.414, 0.094, 0.488], 0.115, 0.115, 0.721, 9, across)
}
function records(k: Craft) {
  k.case(-0.271, -0.045, 0.057, 0.984, '#473b58')
  k.box(oak, [-0.271, 0.558, 0.044], [0.894, 0.301, 0.452])
  for (let i = 0; i < 4; i++) {
    const z = i * 0.067 - 0.101
    k.tube('#262336', [-0.29 + i * 0.056, 0.749, z], 0.254, 0.254, 0.039, 14, front)
    k.tube(i === 3 ? red : gold, [-0.29 + i * 0.056, 0.749, z + 0.021], 0.085, 0.086, 0.018, 8, front)
  }
  k.box(cream, [-0.329, 0.639, 0.287], [0.81, 0.087, 0.03])
  k.box(iron, [0.679, 0.712, -0.167], [0.083, 1.751, 0.081])
  k.box(iron, [0.396, 1.516, -0.167], [0.817, 0.076, 0.072])
  k.lit.tube('#f85f49', [0.251, 1.222, -0.169], 0.182, 0.182, 0.473, 12)
  for (let i = 0; i < 7; i++)
    k.tube(
      i === 0 || i === 6 ? iron : '#feb85a',
      [0.251, 0.985 + i * 0.079, -0.169],
      0.19,
      0.19,
      i === 0 || i === 6 ? 0.05 : 0.012,
      12
    )
  k.box(blue, [0.51, 0.167, 0.065], [0.451, 0.525, 0.416])
  k.box(cream, [0.51, 0.432, 0.065], [0.472, 0.042, 0.424])
}
function nursery(k: Craft) {
  k.case(0.489, -0.024, -0.016, 0.648, '#398879')
  k.lamp(0.505, 0.452, -0.023, '#865534')
  for (let j = 0; j < 3; j++) k.board(-0.371, 0.105 + 0.128 * j, 0.234, 0.906, 0.093, j % 2 ? oak : honey)
  k.box('#5f4336', [-0.36, 0.121, -0.012], [0.814, 0.44, 0.461])
  for (const x of [-0.681, -0.409, -0.123]) {
    k.tube('#c66941', [x, 0.394, 0.024], 0.141, 0.103, 0.261, 8)
    k.tube('#ec935e', [x, 0.506, 0.024], 0.152, 0.152, 0.044, 8)
    k.beam(leaf, [x, 0.49, 0.022], [x + 0.033, 0.998, 0.053], 0.023)
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8,
        y = 0.611 + 0.04 * i
      const u = Math.cos(a),
        v = Math.sin(a)
      k.quad(
        [x, y, 0.04],
        [x + 0.124 * u + 0.058 * v, y + 0.034, 0.04 + 0.124 * v - 0.058 * u],
        [x + 0.232 * u, y + 0.186, 0.04 + 0.232 * v],
        [x + 0.124 * u - 0.058 * v, y + 0.086, 0.04 + 0.124 * v + 0.058 * u],
        '#428655',
        leaf,
        '#c3d946',
        leaf
      )
    }
  }
  k.tube('#5ba0a1', [0.224, 0.157, 0.436], 0.147, 0.122, 0.384, 8)
  k.loop(0.366, 0.209, 0.438, 0.113, 0.024, iron)
  k.beam('#6ab3ad', [0.177, 0.106, 0.433], [-0.148, 0.354, 0.494], 0.071)
}
function honeyStand(k: Craft) {
  k.seat()
  k.cloth(0.244, cream, blue)
  k.lamp(-0.611, 0.524, 0.019)
  for (let i = 0; i < 5; i++) {
    const x = i < 3 ? -0.231 + i * 0.338 : -0.049 + (i - 3) * 0.334,
      z = i < 3 ? 0.152 : -0.148,
      y = 0.538
    k.tube('#b95923', [x, y + 0.126, z], 0.122, 0.113, 0.241, 9)
    k.tube('#f9ab24', [x, y + 0.174, z], 0.128, 0.125, 0.126, 9)
    k.tube(i % 2 ? red : blue, [x, y + 0.262, z], 0.112, 0.147, 0.061, 10)
    k.tube(gold, [x, y + 0.307, z], 0.113, 0.111, 0.039, 10)
    k.box(cream, [x, y + 0.154, z + 0.121], [0.124, 0.099, 0.013])
    k.box('#fff6be', [x + 0.086, y + 0.178, z + 0.096], [0.014, 0.111, 0.015])
  }
  for (const x of both) k.box(oak, [x * 0.715, 0.768, -0.266], [0.058, 0.519, 0.071])
  k.rope([-0.71, 1.013, -0.246], [0.71, 1.013, -0.246], 0.083, 0.015)
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.233
    k.tri([x - 0.069, 0.963, -0.247], [x + 0.069, 0.963, -0.247], [x, 0.817, -0.216], i % 2 ? gold : cream)
  }
}
function minerals(k: Craft) {
  k.case(0.277, -0.024, 0.029, 1.09, '#d16937')
  k.box(iron, [0.277, 0.456, 0.029], [0.987, 0.052, 0.486])
  k.box(iron, [0.267, 0.735, -0.17], [1.026, 0.57, 0.065], [-0.185, 0, 0])
  k.box('#55767b', [0.267, 0.745, -0.136], [0.912, 0.443, 0.037], [-0.185, 0, 0])
  for (let i = 0; i < 6; i++) {
    const x = -0.101 + i * 0.154
    k.ball(
      [glass, gold, '#82405c'][i % 3],
      [x, 0.566, 0.061],
      [0.081, 0.149 + 0.038 * (i % 3), 0.109],
      [0.161 * i, 0.123 * i, 0.387]
    )
  }
  k.box('#6d5049', [-0.529, 0.048, 0.053], [0.624, 0.53, 0.62])
  k.lamp(-0.535, 0.31, 0.056, '#804735')
  k.beam(honey, [-0.807, -0.194, -0.268], [-0.373, 1.219, -0.219], 0.083)
  k.beam(iron, [-0.628, 1.292, -0.221], [-0.099, 1.114, -0.221], 0.107)
}
function photograph(k: Craft) {
  k.case(-0.461, -0.035, -0.012, 0.739, '#885337')
  k.case(-0.441, 0.443, -0.012, 0.681, '#207f84')
  k.lamp(-0.455, 0.917, 0.015)
  for (let j = 0; j < 3; j++) {
    const a = (j * TAU) / 3
    const x = 0.416 + 0.47 * Math.sin(a),
      z = 0.45 * Math.cos(a)
    k.beam(iron, [x, -0.126, z], [0.416, 1.172, 0], 0.051)
    k.beam(honey, [x, 0.016, z], [x * 0.57 + 0.176, 0.608, z * 0.57], 0.066)
  }
  k.box(iron, [0.416, 1.17, 0], [0.24, 0.115, 0.244])
  k.box('#483744', [0.416, 1.336, 0], [0.472, 0.298, 0.277])
  k.box('#c9b78f', [0.416, 1.489, 0], [0.491, 0.053, 0.292])
  k.box(iron, [0.416, 1.553, 0], [0.169, 0.103, 0.141])
  k.tube(gold, [0.416, 1.344, 0.163], 0.139, 0.139, 0.103, 12, front)
  k.tube(iron, [0.416, 1.344, 0.233], 0.12, 0.118, 0.081, 12, front)
  k.tube('#284160', [0.416, 1.344, 0.281], 0.09, 0.09, 0.037, 12, front)
  k.box(glass, [0.447, 1.38, 0.302], [0.058, 0.024, 0.011], [0, 0, -0.41])
  k.rope([0.217, 1.424, -0.055], [0.608, 1.423, -0.046], 0.435, 0.023, red)
}
function repairs(k: Craft) {
  k.box(iron, [-0.695, 0.772, -0.366], [0.069, 1.831, 0.069])
  k.box(red, [-0.695, 1.421, -0.366], [0.083, 0.143, 0.084])
  k.lit.box(shade('#ffb13d', 1.78), [-0.695, 1.606, -0.366], [0.108, 0.224, 0.118])
  k.box(iron, [-0.695, 1.742, -0.366], [0.137, 0.053, 0.148])
  k.case(-0.436, -0.029, 0.047, 0.778, '#168889')
  k.lamp(-0.449, 0.45, 0.06)
  k.tube(iron, [0.421, 0.173, 0.01], 0.358, 0.363, 0.421, 16)
  k.tube('#9c9189', [0.421, 0.388, 0.01], 0.229, 0.229, 0.03, 12)
  k.tube('#21192a', [0.421, 0.407, 0.01], 0.174, 0.173, 0.018, 10)
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12
    k.box(
      '#282434',
      [0.421 + 0.359 * Math.sin(a), 0.184, 0.01 + 0.359 * Math.cos(a)],
      [0.119, 0.384, 0.058],
      [0, a, 0.17]
    )
  }
  k.tube(red, [0.126, 0.423, -0.338], 0.084, 0.101, 1.02, 9)
  k.tube('#d5c7ab', [0.126, 1.039, -0.338], 0.037, 0.037, 0.298, 8)
  k.box(iron, [0.126, 1.191, -0.338], [0.407, 0.077, 0.071])
  k.rope([0.127, 0.877, -0.33], [0.353, 0.362, 0.097], 0.324, 0.041, iron)
}
function picnic(k: Craft) {
  k.seat()
  for (const s of both) k.box(oak, [s * 0.797, 0.766, -0.346], [0.076, 1.891, 0.077], [0, 0, 0], 0.36)
  k.garland(0.8, 1.642, -0.346)
  k.cloth(-0.29, blue, cream)
  k.lamp(0.582, 0.53, -0.076)
  k.flask(-0.581, 0.53, -0.127, red)
  for (const x of both) {
    k.tube(cream, [x * 0.177, 0.631, 0.149], 0.091, 0.076, 0.179, 9)
    k.tube('#5b3432', [x * 0.177, 0.723, 0.149], 0.075, 0.075, 0.01, 9)
    k.loop(x * 0.259, 0.642, 0.148, 0.052, 0.014, cream)
  }
  k.tube('#9c4745', [-0.021, 0.657, -0.177], 0.103, 0.105, 0.681, 9, across)
  for (const x of both) k.tube(cream, [x * 0.208, 0.657, -0.177], 0.115, 0.115, 0.048, 9, across)
}

const builds: Record<string, (k: Craft) => void> = {
  wayHarbour: harbour,
  wayAlpine: alpine,
  wayCaravan: caravan,
  wayRecords: records,
  wayNursery: nursery,
  wayHoney: honeyStand,
  wayMinerals: minerals,
  wayCamera: photograph,
  wayRepairs: repairs,
  wayPicnic: picnic,
}
export function waysideModels() {
  const kit: Record<string, Kit> = {},
    emission: Record<string, Kit> = {}
  const ranges: Record<string, number> = {},
    shadows: Record<string, number> = {}
  for (const [kind, build] of Object.entries(builds)) {
    const k = new Craft()
    build(k)
    kit[kind] = k
    emission[kind] = k.lit
    ranges[kind] = 108
    shadows[kind] = waysideRadii[kind] * 2.76
  }
  for (const [i, kind] of ['wayDaisies', 'wayHeather', 'waySucculent', 'wayPetals', 'wayFern'].entries()) {
    kit[kind] = verge(kind, 1311 + i * 7)
    ranges[kind] = 64
  }
  return { kit, emission, ranges, shadows }
}
