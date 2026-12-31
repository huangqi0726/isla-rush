import { angle, clamp } from '../core/math'
import type { Path } from '../core/roads'

// Sample a short wheelbase-sized arc, not the difference from the last frame.
// On the grid or after a camera cut that previous rotation may belong to
// another island. Curvature and lateral acceleration are frame-rate independent.
export function cornerPose(path: Path, distance: number, speed: number, wheelbase: number) {
  if (speed < 0.12 || distance <= 0 || distance >= path.length) return { steer: 0, roll: 0 }
  const arc = Math.max(3, wheelbase)
  const a = path.at(distance - arc),
    b = path.at(distance + arc)
  const curvature = angle(b.h - a.h) / Math.max(0.1, b.s - a.s)
  return {
    steer: clamp(Math.atan(wheelbase * curvature) / 0.41, -1, 1),
    roll: clamp(curvature * speed * speed * 0.00237, -0.087, 0.087),
  }
}
