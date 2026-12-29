import type { Simulation } from '../src/game/sim'
import { neutral } from '../src/game/drive'
import { dist, angle, bearing, clamp } from '../src/core/math'
import { Path } from '../src/core/roads'
export function fieldDrive(s: Simulation, source: Path, reverse = false) {
  const path = reverse ? new Path(source.points.slice().reverse()) : source
  s.teleport(path.at(0))
  let hits = 0,
    recovery = 0,
    peak = 0,
    air = 0,
    drift = 0,
    min = Infinity
  s.fx = cue => {
    if (cue === 'crash') hits++
    if (cue === 'reset') recovery++
  }
  for (let n = 0; n < 5400; n++) {
    const d = s.car,
      q = path.closest(d),
      p = path.at(q.s + clamp(6 + 0.532 * d.speed, 8, 18))
    const turn = angle(bearing(d, p) - d.h)
    const steer = clamp((turn - 0.53 * d.slip - 0.058 * d.yaw) * 2.648, -1, 1)
    const remaining = path.length - q.s
    const desired = Math.min(17, Math.sqrt(12 * Math.max(0, remaining)), Math.abs(turn) > 0.49 ? 9 : 22)
    const input = {
      ...neutral(),
      steer,
      throttle: clamp((desired - d.speed + 1) * 0.47),
      brake: clamp((d.speed - desired - 0.28) * 0.28),
    }
    s.tick(input)
    const distance = dist(d, path.points.at(-1)!)
    min = Math.min(min, distance)
    peak = Math.max(peak, d.y)
    air = Math.max(air, d.air)
    drift = Math.max(drift, q.error)
    if (distance < 5.24 || recovery) break
  }
  return { metres: min, hits, recovery, peak, air, drift }
}
