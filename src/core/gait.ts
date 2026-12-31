import { clamp, smooth } from './math'

export const walkSpeed = 1.82
export const runSpeed = 6.12
const walkingStep = walkSpeed / 2.25
const runningStep = runSpeed / 3.6
const growth = (runningStep - walkingStep) / (runSpeed - walkSpeed)

/** Metres from one foot contact to the next. A full gait spans two steps. */
export function stepLength(speed: number) {
  const v = Math.abs(speed)
  // Lengthen each step as pace increases. At low stick deflection shorten
  // it further, joining the walking curve with the same slope. The ratio
  // v / length always increases, without a cadence spike when Shift changes.
  const short = clamp(1 - v / walkSpeed)
  const length = walkingStep + growth * (v - walkSpeed) - 0.29 * short * short
  return Math.max(v / 3.6, length)
}

export const runWeight = (speed: number) => smooth(walkSpeed, 4.1, Math.abs(speed))
