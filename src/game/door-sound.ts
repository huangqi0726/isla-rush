import { randomSeed, TAU } from '../core/math'

export type DoorKind = 'hinge' | 'climb' | 'canopy'
export type DoorCue = 'release' | 'plant' | 'close'
export const doorRate = 24000
export const doorSounds = {
  latch: { seconds: 0.128, gain: 0.091 },
  shoe: { seconds: 0.136, gain: 0.072 },
  tread: { seconds: 0.166, gain: 0.089 },
  shut: { seconds: 0.248, gain: 0.148 },
  vent: { seconds: 0.217, gain: 0.076 },
  seal: { seconds: 0.194, gain: 0.113 },
}
export type DoorSound = keyof typeof doorSounds

export function doorSound(kind: DoorKind, cue: DoorCue): DoorSound | undefined {
  if (kind === 'climb') return cue === 'plant' ? 'tread' : undefined
  if (cue === 'plant') return 'shoe'
  if (kind === 'canopy') return cue === 'release' ? 'vent' : 'seal'
  return cue === 'release' ? 'latch' : 'shut'
}

/** Dry mechanical contacts. Resonant panels and filtered air share a
 * short envelope, with no oscillators left running after the gesture. */
export function renderDoor(sound: DoorSound, samples: Float32Array) {
  samples.fill(0)
  const random = randomSeed(3907 + samples.length)
  const mode = (hz: number, decay: number, volume: number, delay = 0) => {
    const start = Math.round(delay * doorRate)
    for (let i = start; i < samples.length; i++) {
      const t = (i - start) / doorRate
      samples[i] += volume * Math.sin(TAU * hz * t) * Math.exp(-t / decay)
    }
  }
  const air = (attack: number, decay: number, volume: number, bandwidth: number) => {
    let edge = 0,
      body = 0
    for (let i = 0; i < samples.length; i++) {
      const t = i / doorRate
      edge += (random() * 2 - 1 - edge) * bandwidth
      body += (edge - body) * 0.073
      samples[i] += (edge - body) * volume * Math.min(1, t / attack) * Math.exp(-t / decay)
    }
  }
  switch (sound) {
    case 'latch':
      mode(652, 0.012, 0.37)
      mode(1061, 0.008, 0.16)
      mode(231, 0.019, 0.19, 0.024)
      air(0.002, 0.019, 0.71, 0.41)
      break
    case 'shut':
      // The low panel flexes before the latch seats against the rubber seal.
      mode(81, 0.042, 0.65)
      mode(143, 0.024, 0.28, 0.003)
      mode(416, 0.014, 0.131, 0.013)
      air(0.004, 0.039, 1.08, 0.21)
      break
    case 'shoe':
      mode(172, 0.019, 0.287)
      air(0.007, 0.028, 0.83, 0.27)
      break
    case 'tread':
      mode(145, 0.027, 0.39)
      mode(522, 0.016, 0.171, 0.004)
      air(0.005, 0.03, 0.95, 0.335)
      break
    case 'vent':
      mode(482, 0.011, 0.11)
      air(0.022, 0.058, 1.04, 0.292)
      break
    case 'seal':
      mode(112, 0.03, 0.51)
      mode(329, 0.014, 0.156, 0.007)
      air(0.009, 0.047, 1.02, 0.293)
      break
  }
  // Roll off hard edges and DC, then taper both ends before normalising.
  let soft = 0,
    bias = 0,
    peak = 0.01
  for (let i = 0; i < samples.length; i++) {
    soft += (samples[i] - soft) * 0.423
    bias += (soft - bias) * 0.008
    const fade = Math.min(1, i / 42, (samples.length - 1 - i) / 216)
    samples[i] = fade > 0 ? (soft - bias) * fade : 0
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  for (let i = 0; i < samples.length; i++) samples[i] *= 0.78 / peak
}
