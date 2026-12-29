import { angle, bearing, clamp } from '../src/core/math'
import type { Simulation } from '../src/game/sim'
import { neutral } from '../src/game/drive'

/** Black-box test driver. Uses the same analogue controls and checkpoint rules as the player. */
export function pilot(sim: Simulation) {
  const input = neutral(),
    d = sim.car,
    r = sim.race!,
    session = sim.run!,
    route = r.path
  const progress = session.progress
  const horizon = clamp(5.66 + Math.abs(d.speed) * 0.577, 9, 35)
  let target = Math.max(0, progress + horizon)
  const q = route.at(target)
  const theta = angle(bearing(d, q) - d.h)
  const correction = angle(d.h - d.vel)
  const k = theta - 0.548 * correction - 0.056 * d.yaw
  input.steer = clamp(k * 2.79, -1, 1)
  if (session.count > 0) return { ...input, throttle: 1 }
  let desired = r.id === 'dust' ? 43 : 51
  for (let j = 0; j < 112; j += 6) {
    const s = Math.max(0, progress + j),
      p = route.at(s - 10),
      q = route.at(s + 10)
    const curvature = Math.max(0.0001, Math.abs(angle(p.h - q.h)) / 20)
    const corner = clamp(Math.sqrt(17.6 / curvature), 15, desired)
    const speed = Math.sqrt(corner ** 2 + 2 * 13.7 * Math.max(0, j - 10))
    desired = Math.min(desired, speed)
  }
  if (Math.abs(theta) > 0.59) desired = Math.min(desired, 15)
  if (d.speed < desired + 0.25) input.throttle = 1
  else if (d.speed > desired + 1.45) input.brake = clamp((d.speed - desired) / 5)
  return input
}
export function lap(sim: Simulation, id: number, model: number, limit = 210) {
  sim.save.model = model
  sim.startRace(id)
  let hits = 0,
    restores = 0,
    t = 0,
    maxOutside = 0,
    maxSlip = 0
  sim.fx = cue => {
    if (cue === 'crash') hits++
    if (cue === 'reset') restores++
  }
  limit = Math.max(limit, sim.race!.path.length / 18)
  for (; t < limit * 100 && !sim.results; t++) {
    sim.tick(pilot(sim))
    maxOutside = Math.max(maxOutside, sim.run!.outside)
    maxSlip = Math.max(maxSlip, Math.abs(sim.car.slip))
  }
  return {
    track: sim.race!.name,
    model,
    gate: sim.run!.gate,
    count: sim.race!.gates.length,
    finish: !!sim.results,
    time: +sim.run!.time.toFixed(2),
    rank: sim.run!.place,
    restores,
    hits,
    maxOutside: +maxOutside.toFixed(2),
    maxSlip: +maxSlip.toFixed(2),
  }
}
