import { randomSeed, TAU, type V3 } from '../core/math'
import { Kit, blend, shade } from './kit'
import { addDetail, at } from './botany'

export type PalmKind = 'coast' | 'oasis' | 'volcano'

/** Curved trunks with flared roots, sloping leaf scars and a fibrous crown. */
export function palmTrunk(k: Kit, detail: Kit, kind: PalmKind): V3 {
  const dry = kind === 'oasis'
  const rand = randomSeed(dry ? 525 : 721)
  const centre = (u: number): V3 => [
    dry ? -0.181 * u : kind === 'coast' ? u * u * 1.016 : 0.76 * Math.sin(u * 2.86),
    -0.49 + u * (dry ? 7.473 : 7.663),
    u * 0.217,
  ]
  const n = 8,
    rings = 13
  const scars = dry ? '#c4914b' : '#ae6841'
  const base = dry ? '#77503c' : '#733c37'
  const ring = (j: number) => {
    const u = j / rings
    const radius = (dry ? 0.456 - u * 0.244 : 0.346 - u * 0.145) + (j < 2 ? 0.108 * (2 - j) : 0)
    return Array.from({ length: n }, (_, i) => {
      const t = (TAU * i) / n + 0.126 * Math.sin(j * 0.55)
      return at(centre(u), t, radius * (0.95 + rand() * 0.089), 0.042 * Math.cos(2 * t + j * 1.33))
    })
  }
  let last = ring(0)
  for (let j = 1; j <= rings; j++) {
    const next = ring(j)
    for (let i = 0; i < n; i++) {
      const f = (i + 1) % n,
        t = ((i + 0.5) * TAU) / n
      const bark = blend(base, scars, rand() * 0.33 + (j % 3) * 0.103)
      const sun = blend(bark, scars, 0.84)
      k.quad(last[i], last[f], next[f], next[i], bark, bark, sun, sun)
      const a = at(next[i], t, 0.021, -0.008),
        b = at(next[f], t, 0.021, -0.008)
      detail.quad(a, b, at(b, t, 0.009, -0.057), at(a, t, 0.008, -0.088), sun, sun, base, base)
      if (dry || j >= 11) detail.tri(a, b, at(a, t, 0.127, -0.229, 0.09), sun, bark, base)
    }
    last = next
  }
  const crown = centre(1)
  for (let i = 0; i < 12; i++) {
    const t = i * 2.4
    const a = at(crown, t, 0.189, -0.423),
      b = at(crown, t, 0.437, 0.145)
    k.tri(at(a, t, 0, 0, -0.076), at(a, t, 0, 0, 0.076), b, base, scars, '#b4ad41')
  }
  return crown
}

/** A coconut palm has long, hanging leaflets. Date palms keep their denser,
 * shorter fronds upright and carry two clusters of fruit under the heart. */
export function featherPalm(dry = false) {
  const k = new Kit(),
    fine = addDetail(k)
  const rand = randomSeed(dry ? 773 : 731)
  const crown = palmTrunk(k, fine, dry ? 'oasis' : 'coast')
  const count = dry ? 19 : 15
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399 + (rand() - 0.5) * 0.194
    const age = i / (count - 1)
    const reach = (dry ? 3.439 : 4.187) * (1 - 0.521 * age * age) * (0.893 + rand() * 0.182)
    const lift = 0.67 + age * (dry ? 1.44 : 2.13) + rand() * 0.402
    const drop = (1 - age) * (dry ? 2.024 : 2.493) + 0.321
    const bend = (rand() - 0.5) * 0.76
    const base = blend(
      dry ? '#125e4b' : '#10634c',
      dry ? '#92be4d' : '#a3ca38',
      Math.min(1, age * 0.856 + rand() * 0.287)
    )
    const tip = blend(base, '#d5e651', 0.369)
    const stem = blend(base, '#acb541', 0.537)
    const span = (s: number) => (dry ? 0.474 : 0.719) * (0.096 + Math.sin(0.067 + s * 2.99))
    const point = (s: number, w = 0, dy = 0) =>
      at(
        crown,
        angle,
        reach * s,
        -0.077 + lift * Math.sin(2.31 * s) - drop * s * s + dy - Math.abs(w) * (0.37 + 0.417 * s),
        w + bend * s * s
      )
    const steps = dry ? 7 : 9
    for (let j = 0; j < steps; j++) {
      const u = j / steps,
        v = (j + 1) / steps
      const a = point(u),
        b = point(v)
      k.quad(
        point(u, -0.038, -0.011),
        point(u, 0.038, -0.011),
        point(v, 0.038, -0.011),
        point(v, -0.038, -0.011),
        stem
      )
      for (const sign of [-1, 1]) {
        const tint = shade(base, (sign > 0 ? 1 : 0.817) * (0.911 + rand() * 0.178))
        const edge = span(v) * sign * (0.854 + rand() * 0.239)
        const advance = (1 - v) * 0.115 + 0.023
        const side = point(u + advance * 0.88 + 0.023, edge * 0.716, -0.037)
        const end = point(v + advance, edge, -0.103 - rand() * 0.12)
        k.quad(a, side, end, b, tint, tint, tip, base)
        // Hairline cuts split the broad silhouette at short range.
        const feather = point(v + advance * 0.55, edge * 1.166, -0.263)
        fine.tri(
          point(u + 0.012, edge * 0.48),
          feather,
          point(v, edge * 0.394, -0.16),
          base,
          tip,
          shade(tint, 0.913)
        )
      }
    }
    if (i < 6) {
      const fruit = at(crown, angle, 0.356, -0.287 - rand() * 0.239)
      if (!dry) k.ball(i % 2 ? '#76512d' : '#587331', fruit, [0.222, 0.286, 0.229], [0.29, angle, 0], 0, 0.465)
      else
        for (let j = 0; j < 5; j++) {
          const middle = at(fruit, j * 1.256, 0.123, -0.154)
          fine.tri(
            at(fruit, angle, 0, 0.178),
            at(middle, angle, 0.094),
            at(middle, angle, 0, -0.24, 0.063),
            '#b0682f',
            '#ff9c31',
            '#8e3f26'
          )
        }
    }
  }
  return k
}
