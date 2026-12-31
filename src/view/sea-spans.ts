import { mix, type V3 } from '../core/math'
import { type Kit, shade } from './kit'

type Form = 'suspension' | 'stayed' | 'arch' | 'truss'
type Position = (station: number, side: number, height: number) => V3
type Finish = [Form, string, string, string]
const steel = '#30354d'

// Each corridor has its own engineering and each crossing its own enamel,
// secondary metal and lamp colour. IDs persist when new roads are appended.
export const seaSpans: Record<string, Finish> = {
  Da: ['suspension', '#ce392d', '#ffdba9', '#ffdb8a'],
  En: ['suspension', '#cc743a', '#513d4a', '#fff1a8'],
  G北: ['suspension', '#297fa0', '#b6deef', '#92f7ff'],
  Bα: ['suspension', '#227d71', '#efc27f', '#deffbc'],
  ho: ['stayed', '#fa7c4e', '#453955', '#fff2af'],
  u樱: ['stayed', '#b86e98', '#f6dacf', '#ffc1db'],
  岸β: ['stayed', '#329c9c', '#1e5363', '#99fff0'],
  θb: ['stayed', '#768bad', '#c4e8f4', '#c2f3ff'],
  c岬: ['arch', '#397784', '#edc478', '#fef1ba'],
  d雾: ['arch', '#4a71a3', '#cfdbec', '#ade2ff'],
  ζ花: ['arch', '#b36342', '#f1dca1', '#ffd78e'],
  η谷: ['arch', '#267557', '#ffd695', '#c7ffae'],
  t砾: ['truss', '#bb4829', '#572f3b', '#ffbf68'],
  s炀: ['truss', '#d09327', '#68434c', '#ffdb6d'],
  东汀: ['truss', '#be4d48', '#2f3855', '#ffad89'],
  湾礁: ['truss', '#83648d', '#cec4ec', '#eec2ff'],
}

function pylon(k: Kit, lit: Kit, pos: Position, s: number, w: number, yaw: number, finish: Finish) {
  const [form, enamel, trim, light] = finish
  const reach = w + 1.46
  const deck = pos(s, 0, 0)[1]
  // Use the centreline height for the full portal, including the underside
  // of the lintel. Its collision volume starts 11.79 m above that datum.
  const at = (x: number, y: number, along = 0): V3 => {
    const v = pos(s + along, x, 0)
    return [v[0], deck + y, v[2]]
  }
  const axis: V3 = [0, yaw, 0]
  for (const side of [-1, 1]) {
    const x = side * reach
    k.box(steel, at(x, -deck * 0.5 - 2), [3.31, deck + 1, 4.66], axis)
    k.box(enamel, at(x, 16.31), [2.51, 35.68, 3.08], axis, 0.19)
    k.box(trim, at(x, 34.27), [2.54, 0.45, 3.29], axis)
    lit.box('#ff5136', at(x, 34.71), [0.57, 0.52, 0.58], axis)
    for (const level of [1.81, 11.34, 23.24, 32.56]) k.box(steel, at(x, level), [2.54, 0.37, 3.29], axis)
    for (const face of [-1, 1]) {
      k.box(shade(enamel, 0.46), at(x, 16.85, face * 1.562), [1.21, 29.14, 0.066], axis)
      lit.box(light, at(x, 17.56, face * 1.611), [0.157, 27.41, 0.041], axis)
      k.box(trim, at(x - side * 0.78, 6.94, face * 1.56), [0.27, 8.06, 0.078], axis)
    }
    if (form === 'suspension') {
      k.beam(enamel, at(x, 16.14), at(-x, 26.47), 0.624, 1.09)
      k.beam(trim, at(x, 30.98), at(0, 26.44), 0.348)
    } else if (form === 'stayed') {
      k.beam(enamel, at(x, 30.37), at(0, 13.18), 0.958, 1.34)
      k.beam(trim, at(x, 26.57), at(side * 2.14, 13.13), 0.269)
    } else if (form === 'arch') {
      k.beam(enamel, at(x, 27.21), at(0, 32.39), 0.841, 1.3)
      k.beam(trim, at(x, 14.81), at(0, 23.85), 0.392)
    } else {
      k.beam(enamel, at(x, 23.04), at(0, 31.06), 0.893, 1.18)
      k.beam(enamel, at(x, 23.04), at(0, 13.22), 0.893, 1.18)
      k.beam(trim, at(side * reach * 0.49, 18.32), at(side * reach * 0.49, 27.19), 0.41)
    }
  }
  const header = form === 'stayed' ? 0 : form === 'arch' ? 24.03 : form === 'truss' ? 31.27 : 26.43
  for (const y of header ? [12.67, header] : [12.67]) {
    k.box(enamel, at(0, y), [2 * w + 1.58, 1.34, 2.36], axis)
    k.box(steel, at(0, y - 0.711), [2 * w + 1.6, 0.158, 2.42], axis)
    for (const face of [-1, 1]) {
      k.box(trim, at(0, y + 0.41, face * 1.19), [2 * w + 0.64, 0.17, 0.08], axis)
      lit.box(light, at(0, y - 0.314, face * 1.19), [w * 1.074, 0.123, 0.11], axis)
    }
  }
  // A two-sided enamel badge on the first crossbeam repeats the structural
  // motif of the crossing. Keep its lamps distinct from the route arrows.
  k.box(steel, at(0, 12.77), [2.89, 1.72, 2.51], axis)
  for (const face of [-1, 1]) {
    const mark = (x: number, y: number) => at(x, 12.77 + y, face * 1.277)
    for (const side of [-1, 1]) {
      const base = form === 'suspension' ? 0.41 : form === 'arch' ? -0.41 : 0
      const tip = form === 'suspension' ? -0.3 : 0.52
      lit.beam(light, mark(0, tip), mark(side * 1.08, base), 0.15, 0.105)
      if (form === 'stayed') lit.beam(light, mark(0, tip), mark(side * 0.51, -0.38), 0.124, 0.096)
      if (form === 'truss') lit.beam(light, mark(0, -tip), mark(side * 1.08, base), 0.15, 0.105)
    }
  }
}

export function oceanSpan(
  k: Kit,
  lit: Kit,
  pos: Position,
  from: number,
  length: number,
  w: number,
  yaw: number,
  finish: Finish,
  first: boolean,
  last: boolean
) {
  const [form, enamel, trim, light] = finish
  const axis: V3 = [0, yaw, 0]
  if (!first) pylon(k, lit, pos, from, w, yaw, finish)
  for (const side of [-1, 1]) {
    const edge = side * (w + 0.82)
    const at = (u: number, y: number, x = edge) => pos(from + u * length, x, y)
    const anchor = (u: number) => {
      const p = at(u, 1.34, side * (w + 0.44))
      k.box(steel, p, [0.55, 0.293, 0.827], axis)
      return p
    }
    if (form === 'stayed') {
      // A fan of straight steel stays, with a sleeved socket at each shoe.
      for (const left of [true, false]) {
        if (left ? first : last) continue
        const n = first || last ? 12 : 7
        for (let i = 1; i <= n; i++) {
          const u = (i / (n + 1)) * (first || last ? 1 : 0.51)
          const top = at(left ? 0 : 1, 22.3 + (10.42 * i) / n)
          const foot = anchor(left ? u : 1 - u)
          k.beam('#fff1d7', foot, top, 0.133)
          const size = Math.hypot(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2])
          const socket = (m: number): V3 => [
            mix(foot[0], top[0], m / size),
            mix(foot[1], top[1], m / size),
            mix(foot[2], top[2], m / size),
          ]
          k.beam(enamel, foot, socket(3.44), 0.285)
          if (i % 2) lit.beam(light, socket(3.42), socket(3.67), 0.302)
        }
      }
    } else {
      const count = form === 'truss' ? 12 : 18
      const crown = (i: number) => {
        const f = i / count
        if (form === 'arch') return at(f, 1.31 + 24.85 * 4 * f * (1 - f))
        const sag = first ? f * f : last ? (1 - f) ** 2 : (2 * f - 1) ** 2
        const low = first || last ? 1.38 : 5.83
        return at(f, mix(low, form === 'truss' ? 23.2 : 31.94, sag))
      }
      for (let i = 0; i < count; i++) {
        const a = crown(i),
          b = crown(i + 1)
        k.beam(enamel, a, b, form === 'suspension' ? 0.352 : 0.68)
        if (form === 'truss') {
          const deck = at(i / count, 0.53)
          k.beam(trim, a, deck, 0.27)
          k.beam(enamel, i % 2 ? deck : a, i % 2 ? b : at((i + 1) / count, 0.53), 0.398)
          k.box(steel, a, [0.736, 0.878, 0.938], axis)
        } else {
          if (i % 2 === 1)
            k.beam(form === 'arch' ? trim : '#f8edd1', a, anchor(i / count), form === 'arch' ? 0.214 : 0.11)
          if (form === 'arch') {
            k.beam(trim, [a[0], a[1] - 0.428, a[2]], [b[0], b[1] - 0.428, b[2]], 0.236)
          } else if (i % 2 === 1) k.box(steel, a, [0.425, 0.483, 0.463], axis)
        }
        if (i % 3 === 1)
          lit.box(light, [a[0], a[1] + (form === 'suspension' ? 0.247 : 0.43), a[2]], [0.385, 0.37, 0.478], axis)
      }
    }
    for (let i = 1; i < 4; i++) {
      const p = at(i / 4, 0, side * (w + 0.77))
      k.box(steel, [p[0], p[1] * 0.5 - 2, p[2]], [1.46, p[1] + 0.67, 2.082], axis)
      k.box(trim, at(i / 4, -2.12), [1.97, 0.64, 2.76], axis)
    }
  }
}
