import { clamp, smooth } from '../core/math'
import { contact, hulls } from '../core/collision'
import type { LooseIndex, LooseProp, Motion } from '../core/loose'
import type { Driver } from './drive'

export interface Knock {
  item: LooseProp
  at: number
  x: number
  z: number
  strength: number
  speed: number
  side: number
}
const resistance: Record<Motion, number> = { scatter: 0.004, topple: 0.012, skid: 0.029, roll: 0.047, bend: 0.066 }
export function displace(
  index: LooseIndex,
  knocked: Map<number, Knock>,
  now: number,
  d: Driver,
  model: number,
  onImpact: (event: Knock) => void
) {
  // Never restore an object under a stopped vehicle or in the rear-view.
  if (knocked.size)
    for (const [id, event] of knocked) {
      const p = event.item.prop
      if (now - event.at > 10 && (p.x - d.x) ** 2 + (p.z - d.z) ** 2 > 52 ** 2) knocked.delete(id)
    }
  const speed = Math.abs(d.speed)
  if (speed < 0.06) return 0
  const items = index.near(d)
  if (!items) return 0
  const car = hulls[model]
  let drag = 0,
    count = 0
  for (const item of items) {
    if (knocked.has(item.id)) continue
    const { prop: p, shape } = item
    if (d.y > shape.top + 0.08 || d.y + car.height + d.cargo < p.y - 0.14) continue
    const push = contact(d, car, shape)
    if (!push) continue
    const direction = Math.sign(d.speed)
    const vx = Math.sin(d.vel) * direction,
      vz = -Math.cos(d.vel) * direction
    const headOn = clamp(-push.nx * vx - push.nz * vz)
    // Keep the side impulse on a glancing contact, including in reverse.
    const x = vx * (0.53 + headOn * 0.35) - push.nx * 0.56
    const z = vz * (0.53 + headOn * 0.35) - push.nz * 0.56
    const scale = 1 / Math.hypot(x, z)
    const strength = smooth(0, 43, speed) * (0.55 + 0.45 * headOn)
    const lateral = (p.z - d.z) * vx - (p.x - d.x) * vz
    const side = Math.abs(lateral) > 0.08 ? Math.sign(lateral) : item.id % 2 ? 1 : -1
    const event = { item, at: now, x: x * scale, z: z * scale, strength, speed, side }
    knocked.set(item.id, event)
    onImpact(event)
    count++
    if (item.marker) continue
    drag += resistance[item.motion] * (0.38 + headOn * 0.62)
  }
  // A row of cones or a cluster of tables is one continuous impact. Cap
  // resistance per step, preserve steering, and let a crawling car through.
  d.speed *= 1 - Math.min(0.087, drag) * smooth(2, 12, speed)
  return count
}
