import { hulls } from '../core/collision'
import { clamp, randomSeed, smooth, TAU, type Point } from '../core/math'
import type { Driver } from './drive'

// Resonance (Hz), damping time (s), and the grain of a sliding contact.
export const materials = {
  metal: { shell: 364, upper: 1063, decay: 0.057, grit: 0.21, scrapeHz: 1080, rub: 0.244 },
  vehicle: { shell: 191, upper: 481, decay: 0.038, grit: 0.17, scrapeHz: 689, rub: 0.203 },
  stone: { shell: 236, upper: 723, decay: 0.025, grit: 0.33, scrapeHz: 487, rub: 0.306 },
  wood: { shell: 149, upper: 396, decay: 0.031, grit: 0.19, scrapeHz: 532, rub: 0.18 },
  soft: { shell: 108, upper: 179, decay: 0.019, grit: 0.07, scrapeHz: 302, rub: 0.118 },
}
export type Material = keyof typeof materials
export function collisionMaterial(kind: string): Material {
  if (/^(vehicle|localBus|taxiWait|foodTruck|milkVan|camper|smallMoped)$/.test(kind)) return 'vehicle'
  if (/^(hay|daleHay|tires|cactus|saguaro|daleSheep|snowman|awning|camp-tent|parasolSet|produce)$/.test(kind))
    return 'soft'
  if (
    /^(rail|bridge-rail|rim-rail.*|ramp|bollards|.*[Ll]amp|.*[Pp]ole|trafficSignal|trafficMirror|pedestrian-signal|vending|mailbox|bikePair|speed-camera|toolbox|meter|arch|signpost|wheel|gondola)$/.test(
      kind
    )
  )
    return 'metal'
  if (
    /(tree|oak|fir|palm|pine|beech|cypress|timber|birch|wood|cedar|aspen|jacaranda|bench|cabin\d*|cottage|barn|seat|post)$/i.test(
      kind
    )
  )
    return 'wood'
  return 'stone'
}

// One short, reusable mono impulse per material. A damped chassis and two
// inharmonic resonances share a soft second strike as the panels settle.
export function renderImpact(data: Float32Array, rate: number, kind: Material) {
  const m = materials[kind]
  const strike = (hz: number, tau: number, level: number, delay = 0) => {
    const a = (TAU * hz) / rate,
      damp = Math.exp(-1 / (rate * tau))
    const c = 2 * damp * Math.cos(a)
    let prev = 0,
      older = (-level * Math.sin(a)) / damp
    for (let i = Math.round(delay * rate); i < data.length; i++) {
      const y = c * prev - damp * damp * older
      data[i] += y
      older = prev
      prev = y
    }
  }
  data.fill(0)
  strike(83, 0.056, 0.418)
  strike(112, 0.032, 0.183, 0.004)
  strike(m.shell, m.decay, 0.257)
  strike(m.upper, m.decay * 0.57, 0.138, 0.002)
  strike(m.shell * 0.68, m.decay * 0.7, 0.13, 0.034)
  const rng = randomSeed(m.upper)
  const fall = Math.exp(-1 / (0.027 * rate))
  let edge = 0,
    tone = 0,
    volume = 1
  for (let i = 0; i < data.length; i++) {
    if (i === Math.round(rate * 0.039)) volume += 0.47
    edge += (rng() * 2 - 1 - edge) * 0.391
    tone += (edge - tone) * 0.043
    const fade = Math.min(1, i / (rate * 0.0031), (data.length - i - 1) / (rate * 0.025))
    data[i] = (data[i] + (edge - tone) * m.grit * volume) * fade
    volume *= fall
  }
}

export function impactLevel(power: number, kind: Material) {
  const strength = smooth(1.5, 29, power)
  return {
    gain: (0.066 + 0.397 * strength) * (kind === 'soft' ? 0.58 : 1),
    cutoff: 298 + materials[kind].upper * (0.28 + 1.65 * strength),
    rate: 1.127 - 0.226 * strength,
    count: kind === 'soft' || power < 6.8 ? 0 : 1 + Math.round(5 * strength),
  }
}

// The collision solver supplies the unit direction towards the obstacle in
// the car's local frame. Map that ray onto the actual bumper or door.
export function impactPoint(d: Driver, model: number) {
  const shape = hulls[model]
  const s = d.hitSide,
    e = d.hitEnd
  const reach = 1 / (Math.max(Math.abs(s) / shape.width, Math.abs(e) / shape.length) || 1)
  const x = s * reach,
    z = e * reach,
    lift = shape.height * 0.316
  const rise = x * Math.sin(d.roll) + lift * Math.cos(d.roll)
  const side = x * Math.cos(d.roll) - lift * Math.sin(d.roll)
  const along = z * Math.cos(d.pitch) - rise * Math.sin(d.pitch)
  const sn = Math.sin(d.h),
    cs = Math.cos(d.h)
  return {
    x: d.x + side * cs + along * sn,
    y: d.y + 0.05 + z * Math.sin(d.pitch) + rise * Math.cos(d.pitch),
    z: d.z + side * sn - along * cs,
    nx: s * cs + e * sn,
    nz: s * sn - e * cs,
  }
}

export function impactPan(d: Driver, right?: Point) {
  const sn = Math.sin(d.h),
    cs = Math.cos(d.h)
  const lateral = right
    ? (d.hitSide * cs + d.hitEnd * sn) * right.x + (d.hitSide * sn - d.hitEnd * cs) * right.z
    : d.hitSide
  return 0.61 * clamp(lateral, -1, 1)
}

export function scrapeLevel(d: Driver) {
  const v = Math.abs(d.speed)
  if (!d.scrape || d.flight || v < 1.2) return 0
  return clamp(d.scrape) * smooth(1.2, 7, v) * (0.44 + 0.56 * clamp(v / 43))
}
