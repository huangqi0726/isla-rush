import { mix, smooth } from './math'

/** Metres from one foot contact to the next. A full gait spans two steps. */
export function stepLength(speed: number) {
  return mix(0.769, 1.542, smooth(2.5, 5.85, Math.abs(speed)))
}
