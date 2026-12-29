import { clamp, angle, bearing, dist } from '../src/core/math'
import { adventures, foundMark } from '../src/game/journeys'
import { neutral } from '../src/game/drive'
import type { Simulation } from '../src/game/sim'
export function rider(sim: Simulation) {
  const j = sim.journey!,
    spec = adventures[j.id],
    d = sim.car,
    q = neutral()
  if (j.count > 0) return q
  let steer = 0,
    desired = 0
  if (j.id === 2) {
    const target = spec.marks.find((_, i) => !foundMark(j, i)) ?? spec.start
    const turn = angle(bearing(d, target) - d.h)
    steer = turn - d.slip * 0.54 - d.yaw * 0.09
    desired = Math.abs(turn) > 0.555 ? 10.5 : clamp(dist(d, target) * 0.45, 12, 33)
  } else {
    const path = spec.path,
      s = j.progress
    const next = spec.marks[j.next]
    const horizon = clamp(6.125 + Math.abs(d.speed) * 0.516, 9, 35)
    const target = next
      ? path.at(Math.min(next.s + 7, s + horizon), next.lane * clamp((76 + s - next.s) / 49))
      : path.at(s + horizon)
    const turn = angle(bearing(d, target) - d.h)
    steer = turn - 0.58 * d.slip - 0.068 * d.yaw
    desired = j.id === 3 ? 73 : j.id === 1 ? 31 : j.id === 5 ? 36 : 53
    for (let ds = 0; ds < 92; ds += 6) {
      const diff = angle(path.at(s + ds - 11).h - path.at(s + ds + 11).h)
      desired = Math.min(desired, Math.sqrt(328 / Math.max(0.001, Math.abs(diff)) + 22 * Math.max(0, ds - 9)))
    }
    if (Math.abs(turn) > 0.59) desired = Math.min(desired, 16)
    if (j.id === 6 && j.heat > 77) desired = Math.min(desired, 15)
  }
  q.steer = clamp(steer * 2.79, -1, 1)
  q.throttle = clamp((desired - d.speed + 0.476) * 0.57)
  q.brake = clamp((d.speed - desired - 0.59) / 5)
  q.boost = (j.id === 3 || (j.id === 6 && j.heat < 55 && d.speed > 12)) && Math.abs(steer) < 0.548 && desired > 44
  return q
}
export function tryAdventure(sim: Simulation, id: number, car: number) {
  sim.save.model = car
  sim.startJourney(id)
  let hits = 0,
    resets = 0
  sim.fx = c => {
    if (c === 'crash') hits++
    if (c === 'reset' && !sim.report) resets++
  }
  for (let i = 0; i < 10500 && !sim.report; i++) sim.tick(rider(sim))
  const j = sim.journey!
  return {
    id,
    car,
    stars: sim.report?.stars ?? -1,
    hits,
    resets,
    found: j.found,
    time: +j.time.toFixed(2),
    fuel: +j.fuel.toFixed(2),
    bestStreak: j.bestStreak,
    heat: +j.heat.toFixed(2),
    s: Math.round(j.progress),
  }
}
