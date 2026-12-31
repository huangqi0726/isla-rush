import { hulls } from '../core/collision'
import { clamp } from '../core/math'
import type { Driver } from './drive'
import { toLocal } from './drive'
import { civilHull, type LocalCar } from './explore'

const radius = 0.32

export interface Walker extends Driver {
  /** Ground distance in metres, used for gait animation. */
  stride: number
  vx: number
  vz: number
  grounded: boolean
  jumpHeld: boolean
}

export interface WalkingOptions {
  hour?: number
  traffic?: readonly LocalCar[]
  knocked?: ReadonlyMap<number, unknown>
}

export function canBoard(d: Walker, parked: Driver, model: number) {
  if (!d.grounded || Math.abs(d.y - parked.y) > 1.25) return false
  const { side, along } = toLocal(parked, d)
  const body = hulls[model]
  return Math.hypot(Math.max(0, Math.abs(side) - body.width), Math.max(0, Math.abs(along) - body.length)) < 1.69
}

/** Desired speed in m/s for a car approaching a person. A vehicle already
 * clear of the crossing can continue. Never send a pedestrian through the
 * vehicle contact-response or scoring paths. */
export function pedestrianLimit(car: LocalCar, d: Walker) {
  if (Math.abs(car.x - d.x) > 42 || Math.abs(car.z - d.z) > 42) return Infinity
  const body = civilHull(car.id)
  const { side, along } = toLocal(car, d)
  if (along < -body.length - radius) return Infinity
  const sn = Math.sin(car.h),
    cs = Math.cos(car.h)
  const forward = d.vx * sn - d.vz * cs
  const across = d.vx * cs + d.vz * sn
  const gap = along - body.length - radius
  const until = clamp(gap / Math.max(2, (car.speed ?? car.v) - forward), 0, 1.43)
  const clearance = body.width + radius + 0.52
  if (Math.abs(side) > clearance && Math.abs(side + across * until) > clearance) return Infinity
  if (gap < 1.42) return 0
  return Math.max(0, Math.sqrt(2 * 4.27 * (gap - 1.42)) + Math.min(0, forward))
}
