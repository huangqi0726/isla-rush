import { Kit } from './kit'
import { TAU, type V3 } from '../core/math'

const iron = '#2c3447',
  silver = '#98b0ae',
  white = '#f9eccf',
  red = '#ec552e'
const gold = '#edac36',
  wood = '#935033',
  teal = '#138a92',
  aqua = '#64dfed'
const axis: V3 = [Math.PI / 2, 0, 0],
  across: V3 = [0, 0, Math.PI / 2]
const both = [-1, 1]

export function tool(i: number) {
  const k = new Kit()
  switch (i) {
    case 1:
      k.box(iron, [0, 0.038, 0], [0.08, 0.186, 0.054])
      k.box(aqua, [0, 0.086, -0.031], [0.059, 0.034, 0.009])
      k.tube(iron, [0.022, 0.186, 0], 0.006, 0.008, 0.126, 6)
      k.tube(red, [-0.019, 0.136, 0], 0.012, 0.013, 0.021, 6)
      break
    case 2:
      k.box(white, [0, 0, 0], [0.491, 0.316, 0.012])
      for (const s of both) k.tube('#efbf7c', [s * 0.245, 0, 0], 0.024, 0.024, 0.361, 7)
      for (let j = 0; j < 7; j++) k.box('#d69958', [(j - 3) * 0.067, 0, 0], [0.002, 0.316, 0.014])
      for (const s of both) {
        const z = s * 0.011
        k.tri([-0.201, 0.076, z], [-0.144, 0.127, z], [-0.062, 0.076, z], '#468565')
        k.tri([0.038, -0.086, z], [0.142, -0.01, z], [0.211, -0.086, z], '#de8054')
        for (let j = -4; j < 4; j++) {
          const p = (v: number): V3 => [v * 0.052, 0.034 * Math.sin(v * 0.834), z]
          k.beam(teal, p(j), p(j + 1), 0.012)
        }
      }
      break
    case 3:
      k.tube(iron, [0, 0.023, 0], 0.029, 0.022, 0.214, 8)
      k.box('#b04b4b', [0, 0.117, 0], [0.103, 0.082, 0.096])
      for (const j of [-1, 0, 1]) k.box(white, [j * 0.02, 0.119, -0.05], [0.01, j ? 0.032 : 0.056, 0.006])
      k.ball(iron, [0, 0.198, 0], [0.06, 0.078, 0.06], [0, 0, 0], 1)
      k.tube(silver, [0, 0.194, 0], 0.059, 0.059, 0.011, 10)
      break
    case 4:
      for (const s of both) {
        const x = s * 0.077
        k.tube(iron, [x, 0, 0], 0.044, 0.069, 0.221, 8, axis)
        k.tube('#576748', [x, 0, -0.069], 0.073, 0.074, 0.081, 9, axis)
        k.tube('#578697', [x, 0, -0.116], 0.063, 0.063, 0.015, 8, axis)
        k.tube(iron, [x, 0, 0.103], 0.041, 0.043, 0.057, 8, axis)
      }
      k.box(iron, [0, 0, 0], [0.125, 0.061, 0.063])
      break
    case 5:
      k.tube('#ffa820', [0, 0.066, 0], 0.061, 0.061, 0.139, 9)
      k.tube(white, [0, 0.067, 0], 0.064, 0.064, 0.073, 9)
      k.tube(wood, [0, 0.144, 0], 0.064, 0.064, 0.033, 9)
      k.tube(gold, [0, 0.064, -0.065], 0.028, 0.028, 0.008, 6, axis)
      break
    case 6:
      k.ball('#514859', [0, 0.049, 0], [0.112, 0.073, 0.08])
      for (let j = -1; j <= 1; j++)
        k.tube(j ? gold : aqua, [j * 0.042, 0.139, 0], 0.004, 0.034, j ? 0.143 : 0.211, 5, [
          0.13 * j,
          0.261,
          -j * 0.26,
        ])
      break
  }
  return k
}

function box(k: Kit, c: string, w: number, h: number, d: number) {
  k.box(c, [0, h * 0.476, 0], [w, h * 0.95, d], [0, 0, 0], 0.26)
  k.box(white, [0, h, 0], [w + 0.024, 0.064, d + 0.024])
  for (const f of both) {
    k.box(iron, [w * f * 0.326, h - 0.022, -d * 0.512], [0.057, 0.092, 0.024])
    k.box(silver, [w * f * 0.326, h - 0.017, -d * 0.534], [0.038, 0.041, 0.017])
  }
}

// Compact occupational details sit beside the actor on the same verge.
export function workbench(i: number) {
  const k = new Kit()
  switch (i) {
    case 0:
      box(k, teal, 0.562, 0.386, 0.423)
      k.tube(white, [0.417, 0.163, -0.06], 0.163, 0.128, 0.341, 9)
      k.tube(iron, [0.417, 0.343, -0.06], 0.156, 0.156, 0.018, 9)
      k.tube(red, [-0.091, 0.534, 0.032], 0.078, 0.087, 0.236, 8)
      k.tube(white, [-0.091, 0.673, 0.032], 0.073, 0.081, 0.051, 8)
      break
    case 1:
      box(k, red, 0.683, 0.381, 0.386)
      for (const f of both) {
        k.beam('#1f527d', [f * 0.149, 0.241, 0.226], [f * 0.264, 1.776, 0.248], 0.088, 0.055)
        k.beam(red, [f * 0.264, 1.776, 0.248], [f * 0.269, 1.932, 0.129], 0.088, 0.056)
      }
      k.box(white, [0, 0.163, -0.2], [0.192, 0.113, 0.013])
      k.box(red, [0, 0.163, -0.213], [0.048, 0.078, 0.017])
      k.tube(iron, [0, 0.519, 0], 0.089, 0.093, 0.559, 8, across)
      break
    case 2:
      for (let j = 0; j < 3; j++) {
        const a = (j * TAU) / 3
        k.beam(gold, [0.379 * Math.cos(a), -0.116, 0.379 * Math.sin(a)], [0, 1.202, 0], 0.049)
      }
      k.tube(iron, [0, 1.207, 0], 0.127, 0.127, 0.121, 9)
      k.box('#dd9a25', [0, 1.441, 0], [0.279, 0.363, 0.257])
      k.tube(iron, [0, 1.484, 0], 0.086, 0.09, 0.341, 9, axis)
      k.tube(aqua, [0, 1.484, -0.177], 0.074, 0.074, 0.022, 9, axis)
      break
    case 3:
      box(k, '#5b3949', 0.561, 0.49, 0.393)
      k.box(iron, [0, 0.666, 0], [0.517, 0.29, 0.254])
      k.tube(silver, [0, 0.67, -0.139], 0.095, 0.094, 0.021, 9, axis)
      k.tube(iron, [0, 0.67, -0.157], 0.074, 0.073, 0.016, 9, axis)
      k.beam(silver, [-0.172, 0.8, 0.06], [-0.341, 1.247, 0.086], 0.013)
      for (const f of both) k.tube(red, [f * 0.171, 0.689, -0.143], 0.032, 0.034, 0.039, 8, axis)
      break
    case 4:
      for (let j = 0; j < 6; j++) {
        const y = j > 4 ? 0.429 : j > 2 ? 0.267 : 0.094,
          x = ((j % 3) - 1) * 0.179 + (j > 2 ? 0.066 : 0)
        k.tube(wood, [x, y, 0.012], 0.083, 0.092, 0.694, 8, axis)
        for (const f of both) k.tube('#e9ac6e', [x, y, 0.356 * f], 0.069, 0.077, 0.021, 8, axis)
      }
      k.tube(teal, [0.267, 0.163, -0.107], 0.078, 0.084, 0.318, 8)
      k.tube(iron, [0.267, 0.341, -0.107], 0.08, 0.08, 0.063, 8)
      break
    case 5:
      for (let n = 0; n < 3; n++) {
        k.box([teal, white, gold][n], [0, n * 0.211 + 0.099, 0], [0.559, 0.196, 0.48])
        k.box(wood, [0, n * 0.211 + 0.091, -0.252], [0.198, 0.039, 0.036])
      }
      k.box(wood, [0, 0.657, 0], [0.619, 0.053, 0.544])
      k.tube(gold, [-0.134, 0.814, 0.096], 0.101, 0.096, 0.266, 8)
      k.tube(silver, [-0.134, 0.963, 0.096], 0.098, 0.101, 0.033, 8)
      break
    case 6:
      box(k, '#eb8537', 0.683, 0.32, 0.42)
      k.box(iron, [0, 0.524, 0.169], [0.641, 0.384, 0.061], [0.23, 0, 0])
      k.box('#8fb59a', [0, 0.52, 0.132], [0.514, 0.281, 0.019], [0.23, 0, 0])
      for (let j = 0; j < 5; j++) {
        const x = (j - 2) * 0.113
        k.ball(['#5a4658', gold, teal][j % 3], [x, 0.415, -0.084], [0.066, 0.071, 0.086])
      }
  }
  return k
}
