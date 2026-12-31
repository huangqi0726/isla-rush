import { TAU, clamp, mix, type V3 } from '../core/math'
import { blend, shade, type Paint } from './kit'
import { form } from './resident-model'
import { Cut, skin } from './jiyao-shape'
import { locks, goggles } from './jiyao-hair'

const ink = '#302029',
  brow = '#45262a'
type Row = [number, number, number, Paint, number]
// Same faceted cheek planes and warm vertex colours as the island residents.
// The broader chin, eyebrow notch and single group of sun freckles are his.
const rows: Row[] = [
  [-0.114, 0.032, 0.049, shade(skin, 0.72), -0.027],
  [-0.108, 0.045, 0.059, shade(skin, 0.83), -0.022],
  [-0.088, 0.063, 0.072, shade(skin, 0.935), -0.011],
  [-0.053, 0.079, 0.081, skin, -0.002],
  [-0.028, 0.086, 0.086, blend(skin, '#ec865e', 0.217), 0.002],
  [0.005, 0.086, 0.089, skin, 0.005],
  [0.049, 0.084, 0.091, skin, 0.006],
  [0.085, 0.071, 0.077, shade(skin, 0.93), 0.013],
  [0.112, 0.043, 0.052, shade(skin, 0.75), 0.021],
]
function plane(x: number, y: number, pad = 0) {
  let j = 1
  while (j < rows.length - 1 && rows[j][0] < y) j++
  const a = rows[j - 1],
    b = rows[j],
    t = clamp((y - a[0]) / (b[0] - a[0]))
  const radius = mix(a[1], b[1], t)
  const theta = (Math.round((Math.asin(clamp(Math.abs(x) / radius)) / TAU) * 16) * TAU) / 16
  return (
    mix(a[4], b[4], t) -
    (mix(a[2], b[2], t) * (Math.cos(TAU / 32) - (Math.abs(x) / radius) * Math.sin(theta))) / Math.cos(theta) -
    pad
  )
}
function skinAt(x: number, y: number, pad: number): V3 {
  return [x, y, plane(x, y, pad)]
}

function eye(k: Cut, eyes: Cut, side: number) {
  const x = 0.0345 * side
  const inner = skinAt(side * 0.014, 0.021, 0.0029)
  const mid = skinAt(side * 0.041, 0.029, 0.0038)
  const end = skinAt(side * 0.057, 0.027, 0.0035)
  const tail = skinAt(side * 0.066, 0.022, 0.0038)
  // A tapered, straight eyebrow. The left one has a small old rally scar.
  k.sweep(brow, [inner, mid], [0.00385, 0.00455], 0.52, 5, 2, [0, 1, 0])
  k.sweep(brow, [mid, end], [0.00453, 0.00327], 0.53, 5, 2, [0, 1, 0])
  k.sweep(brow, [end, tail], [0.00328, 0.0007], 0.56, 5, 2, [0, 1, 0])
  if (side < 0 && !k.low)
    k.sweep(
      '#f8b883',
      [skinAt(-0.049, 0.033, 0.006), skinAt(-0.052, 0.024, 0.006)],
      [0.00093, 0.00078],
      0.88,
      4,
      2,
      [1, 0, 0]
    )
  const span = 0.0188
  const top = (t: number) => 0.00184 * t + 0.00877 * (1 - t * t)
  const bottom = (t: number) => 0.00184 * t - 0.0083 * (1 - t * t)
  const patch = (t: number, v: number, pad: number): V3 => {
    const dx = x + t * span * side
    const y = mix(bottom(t), top(t), v)
    return [dx, y, plane(dx, 0, pad + 0.001 * (1 - t * t))]
  }
  // A softly curved enamel eye, inset over the cheek plane. All elements
  // blink about the same pivot, including the highlight and tapered upper lid.
  eyes.grid(
    k.low ? 6 : 12,
    3,
    (u, v) => patch(u * 1.993 - 0.996, v, 0.0024),
    (_u, v) => blend('#fff5cf', '#dda884', v * v * 0.57)
  )
  const disk = (color: Paint, cx: number, cy: number, rx: number, ry: number, pad: number, n: number) => {
    eyes.grid(
      n,
      2,
      (u, v) => {
        const t = u * TAU,
          dx = cx + Math.sin(t) * rx * (0.002 + 0.998 * v)
        return [dx, cy + Math.cos(t) * ry * (0.002 + 0.998 * v), plane(dx, 0, pad)]
      },
      color,
      true
    )
  }
  disk('#35212a', x * 0.983, 0, 0.0089, 0.00864, 0.00457, k.low ? 9 : 16)
  disk('#925031', x * 0.983, -0.001, 0.00738, 0.00679, 0.00493, k.low ? 8 : 14)
  disk('#201922', x * 0.983, 0.001, 0.0057, 0.00654, 0.00529, k.low ? 7 : 14)
  const glint = x * 0.983 + 0.00265
  eyes.ball(
    '#fffbdc',
    [glint, 0.00334, plane(glint, 0, 0.00597)],
    [0.00239, 0.00242, 0.00165],
    [0, -side * 0.392, 0],
    eyes.low ? 0 : 1
  )
  if (!k.low) disk('#ffbc63', x * 0.983 - 0.00322, -0.00434, 0.00138, 0.00092, 0.00552, 7)
  const rim = [-1, -0.54, -0.08, 0.38, 0.83, 1.063].map(t => patch(t, 1, 0.00547))
  eyes.sweep(ink, rim, [0.00054, 0.00159, 0.00178, 0.00194, 0.00177, 0.00068], 0.53, 5, 1, [0, 1, 0])
  if (!k.low) {
    eyes.sweep(
      '#945339',
      [0.18, 0.64, 1].map(t => patch(t, 0, 0.00356)),
      [0.00038, 0.00077, 0.00053],
      0.6,
      4,
      1,
      [0, 1, 0]
    )
  }
}
function grin(k: Cut, id: number) {
  const broad = id === 1,
    width = broad ? 0.031 : id === 0 ? 0.0279 : 0.026
  const line = (t: number) => 0.0005 + (broad ? 0.009 : id === 0 ? 0.0067 : 0.0043) * t * t + 0.00157 * t
  const point = (t: number, height: number, pad: number): V3 => {
    const x = t * width,
      y = line(t) + height * (1 - t * t)
    return [x, y, plane(x, -0.068, pad)]
  }
  const n = k.low ? 8 : 15
  k.grid(
    n,
    3,
    (u, v) => point(u * 1.993 - 0.996, mix(broad ? -0.011 : id === 0 ? -0.00736 : -0.00428, 0.00294, v), 0.0026),
    (_u, v) => blend('#964330', '#5a2830', v)
  )
  if (broad || id === 0)
    k.grid(
      n,
      2,
      (u, v) =>
        point(
          u * (broad ? 1.72 : 1.52) - (broad ? 0.86 : 0.76),
          mix(broad ? -0.00543 : -0.00382, 0.0013, v),
          0.00314
        ),
      '#ffedce'
    )
  if (!k.low)
    k.sweep(
      '#cb7951',
      [-0.46, 0, 0.52].map(t => point(t, broad ? -0.0134 : -0.0073, 0.0023)),
      [0.0003, 0.00108, 0.0003],
      0.63,
      4,
      2,
      [0, 1, 0]
    )
}
export function portraitSmile(id: number) {
  const k = new Cut()
  grin(k, id)
  return k
}
export function jiYaoHead(low: boolean) {
  const face = new Cut(low),
    eyes = new Cut(low),
    mouth = new Cut(low),
    lens = new Cut(low)
  form(face, 16, rows)
  for (const f of [-1, 1]) {
    face.ball(skin, [f * 0.084, -0.02, 0.009], [0.0163, 0.031, 0.019], [0.16, 0, -f * 0.104], low ? 0 : 1)
    face.ball('#c87850', [f * 0.094, -0.02, 0.003], [0.006, 0.017, 0.011], [0.18, 0, 0.05 * f])
    eye(face, eyes, f)
  }
  // Short sunlit bridge, warm triangular tip, a shadow under the chin.
  const tip = blend(skin, '#ce744b', 0.41)
  face.ball(tip, [0, -0.0348, -0.0865], [0.01055, 0.0097, 0.01106], [0.284, 0, 0], 1)
  face.grid(
    4,
    3,
    (u, v) => {
      const dist = Math.sin(Math.PI * u)
      return [(u - 0.5) * (0.0136 - 0.0023 * v), mix(-0.032, -0.001, v), -0.0833 - dist * (0.0113 - 0.01 * v)]
    },
    (u, v) => blend(tip, skin, Math.min(1, u * 0.852 + v * 0.631))
  )
  if (!low)
    for (const [x, y, r] of [
      [0.049, -0.019, 0.0022],
      [0.058, -0.021, 0.0019],
      [0.054, -0.029, 0.00159],
      [-0.052, -0.025, 0.00142],
    ]) {
      face.ball('#ad643e', skinAt(x, y, 0.00091), [r * 0.81, r * 0.81, 0.00075], [0, -Math.sign(x) * 0.76, 0])
    }
  grin(mouth, -1)
  locks(face)
  goggles(face, lens)
  return { face, eyes, mouth, lens }
}
