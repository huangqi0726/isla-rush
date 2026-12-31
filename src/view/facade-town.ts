import type { V3 } from '../core/math'
import { TAU } from '../core/math'
import { Kit, shade, type Paint } from './kit'
import { Facade } from './facade'

const ink = '#212339',
  bark = '#703d35',
  wood = '#a8663d',
  ivory = '#f2e4ca',
  amber = '#ffb553'
const stock = ['#cc5841', '#ddb055', '#3c888a', '#b38566', '#5481ac', '#fff1cd']

/** A face-on disc avoids a full capped cylinder for a label or a grille. */
export function disc(f: Facade, c: Paint, x: number, y: number, d: number, r: number, n = 10) {
  const p = (j: number) => f.at(x + r * Math.cos((j * TAU) / n), y + r * Math.sin((j * TAU) / n), d)
  for (let j = 1; j < n - 1; j++) f.kit.tri(p(0), p(j), p(j + 1), c)
}

function display(f: Facade, light: Facade, i: number, side: number, cx: number, w: number, trim: Paint) {
  const at = (u: number, y: number, depth: number): V3 => f.at(cx + w * u, y, depth)
  const cool = i === 2 || i === 5 || i === 9
  light.glass(cool ? '#76c9d0' : '#ffaa67', cx, 1.91, 0.244, w, 2.021, true)
  f.panel('#372e3d', cx, 2.666, 0.278, w, 0.162, bark)
  if (i === 3 || i === 5) {
    // Record shop and radio studio.
    for (let a = -1; a <= 1; a++) {
      const x = cx + a * w * 0.308
      f.panel(a ? bark : ink, x, 1.939, 0.276, w * 0.286, 1.056)
      if (i === 3) {
        disc(f, '#111931', x, 1.94, 0.298, 0.496)
        disc(light, stock[2 + a * side], x, 1.94, 0.318, 0.187)
      } else
        for (let j = -3; j <= 3; j++) {
          const h = 0.259 + 0.565 * Math.abs(Math.sin(j * 1.18 + a))
          light.panel('#72eeee', x + j * 0.125, 1.961, 0.306, 0.066, h)
        }
    }
  } else if (i === 2 || i === 6) {
    for (let j = 0; j < 3; j++) {
      const y = 1.327 + j * 0.413
      f.panel(bark, cx, y, 0.277, w * 0.966, 0.081)
      for (let n = 0; n < 12; n++) {
        const x = cx + (n - 5.5) * w * 0.079,
          h = 0.19 + (((j + 1) * (n + 2)) % 4) * 0.052
        const tint = stock[(j + n + i + (side + 1)) % stock.length]
        f.panel(shade(tint, 0.641), x, y + 0.04 + h * 0.5, 0.301, w * 0.069, h, tint)
        if (i === 2 && n % 2) f.panel(ivory, x, y + 0.119, 0.312, w * 0.054, 0.029)
      }
    }
  } else if (i === 4 || i === 1) {
    for (let j = -1; j <= 1; j++) {
      const x = cx + w * 0.31 * j
      f.panel(bark, x, 1.957, 0.271, w * 0.29, 1.163)
      f.panel(ink, x, 1.957, 0.294, w * 0.263, 1.04)
      if (i === 4) {
        disc(light, j === 0 ? '#ff9d35' : '#fe5649', x, 2.099, 0.317, 0.262)
        f.kit.tri(
          [x - 0.47, 1.622, f.edge + 0.335],
          [x - 0.064, 2.216, f.edge + 0.335],
          [x + 0.44, 1.622, f.edge + 0.335],
          trim
        )
        light.panel(ivory, x, 1.544, 0.351, 0.692, 0.073)
      } else
        for (let row = 0; row < 4; row++)
          light.panel(
            row ? ivory : amber,
            x,
            2.254 - 0.188 * row,
            0.311,
            w * (0.192 - 0.018 * row),
            row ? 0.042 : 0.088
          )
    }
  } else {
    for (let j = -1; j <= 1; j++) {
      const x = cx + w * 0.305 * j
      f.panel(ink, x, 2.426, 0.281, 0.034, 0.395)
      light.kit.tri(
        at(j * 0.305 - 0.066, 2.104, 0.326),
        at(j * 0.305 + 0.066, 2.104, 0.326),
        at(j * 0.305, 2.357, 0.326),
        ivory
      )
      f.panel(wood, x, 1.449, 0.289, w * 0.259, 0.138)
      const dish = i === 11 ? ivory : side === 1 ? trim : '#d64d3d'
      f.kit.quad(
        at(j * 0.305 - 0.064, 1.55, 0.331),
        at(j * 0.305 + 0.064, 1.55, 0.331),
        at(j * 0.305 + 0.093, 1.805, 0.331),
        at(j * 0.305 - 0.093, 1.805, 0.331),
        dish
      )
      light.panel(ivory, x, 1.81, 0.346, w * 0.196, 0.049)
    }
  }
}

export function shopInterior(k: Kit, lit: Kit, i: number, w: number, d: number, trim: string) {
  const front = new Facade(k, d),
    light = new Facade(lit, d)
  for (const s of [-1, 1]) {
    const x = s * w * 0.551,
      width = w * 0.716
    display(front, light, i, s, x, width, trim)
    for (const j of [-1.5, -0.5, 0.5, 1.5]) front.panel(ink, x + (j * width) / 3, 1.811, 0.374, 0.083, 2.641)
    k.box(wood, [x, 1.139, d + 0.387], [width + 0.116, 0.186, 0.446])
    k.box(ink, [s * (w - 0.228), 2.142, d + 0.25], [0.361, 4.362, 0.619])
    k.box(ivory, [s * (w - 0.228), 0.829, d + 0.578], [0.214, 0.941, 0.133])
  }
  const span = w * 0.316
  k.box(i >= 8 ? bark : ink, [0, 1.681, d + 0.298], [span + 0.213, 3.262, 0.302])
  front.glass(i >= 8 ? '#ad6a3d' : '#324f68', 0, 1.77, 0.456, span - 0.068, 2.415)
  for (const s of [-1, 0, 1]) front.panel(wood, s * span * 0.47, 1.771, 0.486, 0.096, 2.535)
  front.panel(wood, 0, 2.372, 0.491, span, 0.117)
  front.panel(wood, 0, 0.722, 0.491, span, 0.141)
  for (const s of [-1, 1]) k.box(amber, [s * 0.162, 1.432, d + 0.521], [0.063, 0.372, 0.061])
  if (i < 8) {
    front.panel(ink, 0, 1.966, 0.507, 0.808, 0.301)
    light.panel(trim, 0, 1.989, 0.517, 0.611, 0.101)
  }
}
