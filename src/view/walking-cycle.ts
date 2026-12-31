import { clamp, mix, smooth } from '../core/math'
import { walkSpeed, stepLength } from '../core/gait'
import { soleHeight } from './jiyao-body'

// Distances are metres, phase counts individual steps. Each foot gets two
// steps from heel strike to its next contact. The leg solver works from an
// ankle, whereas the part that must not skate on the road is the sole.
const walkingStride = stepLength(walkSpeed)
const heel = 0.071,
  toe = -0.184
export function rollOver(angle: number) {
  return soleHeight * Math.sin(angle) + (angle > 0 ? heel : toe) * (1 - Math.cos(angle))
}

export function cubic(a: number, b: number, da: number, db: number, u: number) {
  const t = clamp(u)
  return mix(a, b, t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * da - t * db)
}

export function gaitFoot(phase: number, step: number, run: number) {
  const length = Math.min(1, step / walkingStride)
  // The point under the foot travels about 94 cm during stance. A runner
  // shortens the fraction spent on the ground, not the contact distance.
  const stance = (1.16 * walkingStride * length) / step
  const lead = -mix(0.393, 0.329, run) * length
  const landing = mix(0.239, -0.051, run) * length
  const launch = -mix(0.775, 1.066, run) * length
  const start = lead + rollOver(landing)
  const end = lead + step * stance + rollOver(launch)
  if (phase <= stance) {
    const t = phase / stance
    const pitch = landing * (1 - smooth(0, 0.23, t)) + launch * smooth(mix(0.611, 0.426, run), 1, t)
    return { depth: lead + phase * step + rollOver(pitch), pitch, lift: 0, swing: 0 }
  }
  const t = (phase - stance) / (2 - stance),
    span = (2 - stance) * step
  // Match the velocity of the departing and arriving foot, including the
  // short backward sweep just before landing. A sprint recovers the heel
  // behind the body before bringing the knee through.
  const walk = cubic(end, start, span, span, t)
  const trail = 0.602
  const runZ =
    t < 0.16
      ? cubic(end, trail, span * 0.16, 0, t / 0.16)
      : t < 0.5
        ? cubic(trail, 0.146, 0, -0.65, (t - 0.16) / 0.34)
        : t < 0.875
          ? cubic(0.146, start - 0.066, -0.658, 0, (t - 0.5) / 0.375)
          : cubic(start - 0.066, start, 0, span * 0.125, (t - 0.875) / 0.125)
  const lift = Math.sin(Math.PI * t)
  const walkHeight = length * (0.095 * lift * lift * (1.215 - 0.54 * t) + 0.009 * lift)
  const runHeight =
    t < 0.363
      ? cubic(0, 0.39, 0.438, 0, t / 0.363)
      : t < 0.754
        ? cubic(0.39, 0.145, 0, -0.348, (t - 0.363) / 0.391)
        : cubic(0.145, 0, -0.219, -0.063, (t - 0.754) / 0.246)
  const walkPitch = mix(launch, landing, smooth(0.14, 0.92, t)) - 0.196 * length * lift * smooth(0.67, 0.28, t)
  const runPitch =
    mix(launch, landing, smooth(0.39, 0.891, t)) -
    0.362 * lift * smooth(0.78, 0.33, t) +
    0.168 * smooth(0.64, 0.855, t) * smooth(1, 0.855, t)
  return {
    depth: mix(walk, runZ, run),
    pitch: mix(walkPitch, runPitch, run),
    lift: mix(walkHeight, runHeight, run),
    swing: lift,
  }
}

// A hard minimum of leg reaches creates a sharp corner every time the
// leading foot plants. Begin flexing the knee just before its extension stop.
export function kneeClearance(target: number, limit: number) {
  const radius = 0.039
  const near = clamp(1 - Math.abs(limit - target) / radius)
  return Math.min(target, limit) - radius * 0.25 * near * near
}
