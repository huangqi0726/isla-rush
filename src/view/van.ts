import { Kit, shade, type Paint } from './kit'
const ink = '#211d31',
  white = '#fff0c8',
  glass = '#29435a'
export function van(style: number, c: Paint) {
  const k = new Kit()
  const bus = style === 0,
    pickup = style === 2,
    taxi = style === 1
  const len = bus ? 2.25 : pickup ? 2.362 : 1.983
  k.box(ink, [0, 0.416, 0], [1.827, 0.339, len * 1.944])
  k.bevel(c, [0, 0.841, 0], [2.03, 0.879, len * 2], 0.119)
  const offset = bus ? 0 : pickup ? -0.499 : 0.181
  const h = bus ? 2.213 : pickup ? 1.934 : 1.806
  const length = bus ? 4.208 : pickup ? 1.616 : 2.354
  k.bevel(glass, [0, (1.113 + h) * 0.5, offset], [1.861, h - 1.113, length], 0.122)
  k.bevel(white, [0, h, offset], [1.94, 0.186, length + 0.076], 0.091)
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      k.box(white, [s * 0.879, (h + 1.172) * 0.5, offset + z * (length * 0.5 - 0.068)], [0.139, h - 1.174, 0.152])
      const p = z * (len - 0.651)
      k.tube(ink, [s * 0.957, 0.41, p], 0.414, 0.414, 0.29, 12, [0, 0, Math.PI / 2])
      k.tube(white, [s * 1.116, 0.41, p], 0.236, 0.236, 0.038, 10, [0, 0, Math.PI / 2])
      k.tube('#605569', [s * 1.145, 0.41, p], 0.126, 0.126, 0.027, 8, [0, 0, Math.PI / 2])
    }
    for (const z of [-1, 1]) {
      const axle = z * (len - 0.651)
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 6,
          b = ((j + 1) * Math.PI) / 6
        k.beam(
          ink,
          [s * 1.052, 0.401 + Math.sin(a) * 0.48, axle + 0.479 * Math.cos(a)],
          [s * 1.052, 0.401 + Math.sin(b) * 0.48, axle + 0.479 * Math.cos(b)],
          0.078
        )
      }
      k.box('#5d4954', [s * 1.041, 0.964, z * 0.336], [0.039, 0.058, 0.154])
      k.box(shade(c, 0.616), [s * 1.038, 0.747, z * 0.737], [0.024, 0.59, 0.027])
    }
    k.box(ink, [s * 1.014, 0.405, 0], [0.149, 0.122, len * 2 - 2.024])
    k.box(white, [s * 1.016, 1.084, 0], [0.068, 0.119, len * 1.934])
    k.box(white, [s * 0.916, (h + 1.172) * 0.5, offset], [0.097, h - 1.175, 0.124])
    k.box(ink, [s * 1.052, 1.28, offset - 0.57], [0.223, 0.125, 0.168])
    k.box(ink, [s * 0.761, 0.876, len - 0.032], [0.417, 0.343, 0.091])
    k.box('#ff3637', [s * 0.757, 0.924, len], [0.352, 0.18, 0.05])
    k.box('#ffdc67', [s * 0.757, 0.79, len], [0.352, 0.08, 0.052])
    k.box(white, [s * 0.748, 0.968, -len], [0.396, 0.231, 0.068])
    k.box(ink, [0, 0.536, s * len], [1.978, 0.148, 0.161])
  }
  k.box(ink, [0, 0.766, -len], [1.013, 0.27, 0.067])
  for (let i = -2; i <= 2; i++) k.box('#846b69', [0, 0.779 + i * 0.05, -len - 0.045], [0.82, 0.021, 0.048])
  k.box(ink, [0, 0.846, len], [0.631, 0.237, 0.071])
  k.box(white, [0, 0.846, len + 0.044], [0.518, 0.156, 0.046])
  for (let i = -2; i <= 2; i++) k.box(ink, [i * 0.074, 0.838, len + 0.073], [0.034, 0.076, 0.019])
  k.box(shade(c, 0.49), [0, 1.063, len], [0.346, 0.057, 0.067])
  k.tube(ink, [-0.615, 0.339, len + 0.06], 0.097, 0.097, 0.24, 10, [Math.PI * 0.5, 0, 0])
  if (taxi) {
    k.box(ink, [0, h + 0.114, 0.053], [0.881, 0.061, 0.384])
    k.bevel('#ffbb35', [0, h + 0.22, 0.053], [0.751, 0.199, 0.299], 0.045)
    for (let i = -2; i <= 2; i++) k.box(ink, [i * 0.121, h + 0.212, 0.053], [0.064, 0.081, 0.306])
    for (const s of [-1, 1])
      for (let i = 0; i < 16; i++) {
        k.box(ink, [s * 1.054, 1.013 + (i % 2) * 0.105, -0.911 + i * 0.121], [0.016, 0.103, 0.131])
      }
  }
  if (style === 3) {
    k.box(ink, [0, h + 0.144, 0], [1.548, 0.091, 1.612])
    k.bevel('#a16345', [0, h + 0.379, 0], [1.331, 0.479, 1.101], 0.081)
    for (const s of [-1, 1]) k.box(white, [s * 0.441, h + 0.394, 0], [0.086, 0.486, 1.116])
  }
  if (bus) {
    for (const z of [-1.011, 1.011]) k.box(ink, [0, h + 0.156, z], [1.763, 0.084, 0.143])
    k.ball('#ff8039', [0.031, h + 0.263, 0], [0.504, 0.099, 1.947], [0, 0, 0], 1)
    k.box('#e1fd97', [0, h + 0.337, 0], [0.126, 0.057, 3.45])
    for (const z of [-1.011, 1.011]) k.box(ink, [0, h + 0.376, z], [0.914, 0.054, 0.087])
  } else if (pickup) {
    k.box(ink, [0, 1.289, 1.318], [1.755, 0.035, 1.81])
    k.box('#db8141', [0, 1.697, 1.387], [1.291, 0.843, 1.436])
    for (const x of [-0.471, 0.394]) k.box(white, [x, 1.697, 1.387], [0.114, 0.878, 1.451])
  } else {
    k.box(shade(c, 0.576), [0, 1.316, -1.486], [0.297, 0.039, 0.863])
  }
  return k.geometry()
}
