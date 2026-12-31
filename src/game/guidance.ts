import { angle, dist, type Point } from '../core/math'
import { type Path } from '../core/roads'
import { wildAt } from '../core/backcountry'
import type { Stunt, StuntPlan } from './stunts'
import type { Explored } from './discovery'
import type { Driver } from './drive'

export type SectionGoal = { id: string; index: number }
export type Guidance = {
  cruise?: boolean
  point: Point
  label: string
  route: Path
  distance: number
  plan?: StuntPlan
  section?: SectionGoal
}
export type Attempt = {
  stunt: Stunt
  direction: 1 | -1
  value: number
  previous: number
  stars: number
  until: number
  interrupted: boolean
}
export const facingStart = (car: Driver, plan: StuntPlan) => Math.cos(car.h - plan.spawn.h) > 0.15 && car.speed > -2
export function runUp(plan: StuntPlan): Guidance {
  const route = plan.approachPath
  return { point: plan.finish, label: plan.stunt.name, route, distance: route.length, plan }
}

// Reaching the staging point and completing a stunt are two different events.
// A run-up stays active until scoring, landing or leaving the marked lane.
export function guideStep(nav: Guidance, d: Driver, explored: Explored, routeTo: (p: Point) => Path) {
  const { plan, point, section } = nav
  const gap = dist(d, point)
  if (section) {
    if (explored[section.id]?.includes(section.index)) return 'discovered'
  } else if (plan) {
    if (nav.route !== plan.approachPath) {
      if (gap < 16 && !facingStart(d, plan)) {
        nav.label = '掉头进入助跑'
        nav.distance = gap
        return 'active'
      }
      nav.label = '助跑起点'
      if (gap < 16) {
        Object.assign(nav, runUp(plan))
        return 'lined-up'
      }
    } else {
      const q = nav.route.closest(d)
      nav.distance = nav.route.length - q.s
      if (d.flight || d.ramp >= 0) return 'active'
      if (q.error > 23 || (q.error > 11 && nav.distance < 1.2)) return 'missed'
      return 'active'
    }
  } else if (gap < (wildAt(point) ? 11 : 17)) return 'arrived'
  const path = nav.route,
    q = path.closest(d)
  if (q.error > 15 || (Math.abs(d.speed) > 2 && Math.abs(angle(d.h - q.h)) > 2.4)) {
    nav.route = routeTo(point)
  }
  nav.distance = nav.route === path ? Math.max(0, path.length - q.s) : nav.route.length
  return 'active'
}
