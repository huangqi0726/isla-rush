import { type V3, TAU } from '../core/math'
import { type LocalCar } from '../game/explore'
import { type NpcModel } from './npc-models'
import { ink, shaft, sides, silver, slate } from './npc-body'
import { Kit } from './kit'

// Geometry is unit radius, outer face on +X. A single rotating mesh serves
// all four corners; the left-hand pair is turned through half a revolution.
export function trafficWheel(rim: NpcModel['rim']) {
  const k = new Kit()
  const truck = rim === 'trail',
    sport = rim === 'sport'
  const r = truck ? 0.484 : sport ? 0.719 : 0.62
  const face = truck ? '#c59f69' : rim === 'steel' ? '#e0d9c5' : silver
  const ring = (angle: number, x: number, radius: number): V3 => [
    x,
    Math.cos(angle) * radius,
    Math.sin(angle) * radius,
  ]
  // Lathe the tread shoulder, sidewall, rim lip and recessed brake disc
  // together, omitting all the hidden end caps of stacked cylinders.
  const steps = 20
  for (let i = 0; i < steps; i++) {
    const a = (i * TAU) / steps,
      b = ((i + 1) * TAU) / steps
    const band = (x: number, y: number, u: number, v: number, tone: string) =>
      k.quad(ring(a, x, y), ring(b, x, y), ring(b, u, v), ring(a, u, v), tone)
    band(-0.278, 1, 0.219, 1, truck && i % 2 ? '#242331' : '#171622')
    band(0.219, 1, 0.288, 0.913, '#2a2937')
    band(0.288, 0.913, 0.299, r + 0.049, '#211f2c')
    band(0.299, r + 0.049, 0.313, r, ink)
    band(0.313, r, 0.327, r * 0.846, face)
    band(0.327, r * 0.846, 0.267, r * 0.779, slate)
    k.tri(ring(a, 0.267, r * 0.779), ring(b, 0.267, r * 0.779), [0.267, 0, 0], ink)
    k.tri(ring(a, -0.278, 1), ring(b, -0.278, 1), [-0.278, 0, 0], ink)
  }
  const spokes = sport ? 7 : rim === 'touring' ? 5 : 6
  for (let i = 0; i < spokes; i++) {
    const angle = (i * TAU) / spokes
    const edge = (f: number, offset: number) => ring(angle + offset, 0.331, r * f)
    const sweep = sport ? 0.213 : 0
    const spread = truck ? 0.247 : rim === 'steel' ? 0.172 : 0.077
    k.quad(edge(0.244, -0.262), edge(0.244, 0.262), edge(0.91, sweep + spread), edge(0.91, sweep - spread), face)
    if (sport) k.quad(edge(0.43, -0.099), edge(0.483, 0.034), edge(0.91, -0.15), edge(0.91, -0.225), face)
  }
  k.tube(rim === 'steel' ? face : ink, [0.34, 0, 0], r * 0.36, r * 0.36, 0.06, 10, shaft)
  if (truck)
    for (let i = 0; i < steps; i += 2) {
      const a = (i * TAU) / steps,
        b = a + 0.134
      k.quad(
        ring(a, 0.219, 1),
        ring(b, 0.219, 1),
        ring(b + 0.1, 0.301, 0.836),
        ring(a + 0.1, 0.301, 0.836),
        '#41404d'
      )
    }
  return k.geometry()
}

// Quantise the number of rotations around the complete loop, not the
// angle per frame. Stopping, reversing, a rewind and the seam all match s.
export function wheelPhase(car: Pick<LocalCar, 's' | 'path' | 'direction'>, radius: number) {
  const turns = Math.round(car.path.length / (TAU * radius))
  return (-car.direction * TAU * turns * car.s) / car.path.length
}

export function distantWheels(k: Kit, m: NpcModel) {
  const r = m.radius
  for (const s of sides)
    for (const end of sides) {
      const x = s * m.wheelX,
        z = end * m.wheelZ
      k.tube(ink, [x, r, z], r, r, r * 0.56, 8, shaft)
      k.tube(silver, [x + s * r * 0.294, r, z], r * 0.567, r * 0.567, r * 0.036, 6, shaft)
    }
}
