import { crater, springs } from '../core/outer-islands'
import { falls } from '../core/features'
import { coastDistance } from '../core/land'
import { clamp, dist, mix, randomSeed, smooth, TAU, type Point } from '../core/math'
import { bridges } from '../core/roads'
import { citizens } from '../core/residents'
import { runWeight, stepLength, walkSpeed } from '../core/gait'
import { waterfront } from '../core/world'
import type { Climate } from './climate'
import type { Driver } from './drive'
import type { Walker } from './walking'

// Firing pulses per revolution, crank resonances and exhaust harmonics, in carSpecs order.
// Both oscillators stay phase-continuous through shifts, including on a held throttle.
export const motors = [
  {
    // Comet GT, even six
    idle: 920,
    limit: 7240,
    pulses: 3,
    cutoff: 1280,
    body: 0.65,
    harmonics: [0, 1, 0.65, 0.29, 0.4, 0.14, 0.12, 0.12, 0.08, 0.04],
    crank: [0, 0.43, 1, 0.07, 0.45, 0.26, 0.09, 0.32, 0.16, 0.23],
  },
  {
    // Zephyr RS, rougher four with an open intake
    idle: 1060,
    limit: 7770,
    pulses: 2,
    cutoff: 1690,
    body: 0.48,
    harmonics: [0, 0.66, 1, 0.23, 0.53, 0.41, 0.08, 0.23, 0.11, 0.17, 0.16],
    crank: [0, 0.45, 0.25, 1, 0.31, 0.37, 0.37, 0.16, 0.24, 0.31],
  },
  {
    // Fox R4, low-revving, uneven pickup rumble
    idle: 790,
    limit: 5330,
    pulses: 2,
    cutoff: 970,
    body: 0.83,
    harmonics: [0, 1, 0.46, 0.71, 0.19, 0.22, 0.3, 0.1, 0.14, 0.09],
    crank: [0, 0.84, 0.25, 1, 0.14, 0.85, 0.18, 0.56, 0.19, 0.2],
  },
  {
    // Lumen X, high-revving flat-plane eight
    idle: 1140,
    limit: 8890,
    pulses: 4,
    cutoff: 1830,
    body: 0.74,
    harmonics: [0, 1, 0.48, 0.36, 0.18, 0.16, 0.09, 0.045],
    crank: [0, 0.32, 1, 0.12, 0.13, 0.18, 0.46, 0.25, 0.12],
  },
  {
    // Iron, cross-plane V8 with an uneven exhaust beat.
    idle: 680,
    limit: 6280,
    pulses: 4,
    cutoff: 1020,
    body: 0.94,
    harmonics: [0, 1, 0.76, 0.58, 0.32, 0.16, 0.11, 0.08, 0.06],
    crank: [0, 0.32, 1, 0.75, 0.42, 0.12, 0.55, 0.1, 0.28, 0.09],
  },
  {
    // Kestrel, short exhaust and an exposed four-cylinder intake.
    idle: 1270,
    limit: 8380,
    pulses: 2,
    cutoff: 2140,
    body: 0.49,
    harmonics: [0, 0.75, 1, 0.59, 0.24, 0.61, 0.13, 0.255, 0.14],
    crank: [0, 0.11, 1, 0.42, 0.36, 0.57, 0.11, 0.24],
  },
  {
    // Voyage, smooth straight six.
    idle: 840,
    limit: 6740,
    pulses: 3,
    cutoff: 1530,
    body: 0.58,
    harmonics: [0, 1, 0.34, 0.56, 0.12, 0.11, 0.19, 0.054],
    crank: [0, 0.22, 0.81, 0.16, 0.67, 0.084, 0.12],
  },
  {
    // Pulse uses the rotor and inverter instead of combustion and exhaust.
    idle: 0,
    limit: 15100,
    pulses: 5,
    cutoff: 2540,
    body: 0.36,
    harmonics: [0, 1, 0.18, 0.024, 0, 0.013],
    crank: [0, 1, 0.12, 0.033, 0.032, 0.015],
    electric: true,
  },
]

export function powertrain(car: Driver, model: number, t: number) {
  const voice = motors[model]
  const speed = Math.abs(car.speed)
  const rev = car.gear < 0 ? 0.72 * clamp(speed / 16) : clamp((car.rpm - 0.128) / 0.872)
  // Dive is the filtered longitudinal acceleration from drive(). Account for slopes
  // so coasting downhill doesn't sound like opening the throttle.
  const effort = (car.dive / 0.00295 + (speed > 1.66 ? Math.sin(car.pitch) * 9.81 : 0)) * Math.sign(car.speed)
  const load = car.braking ? 0 : car.boosting ? 1 : car.gear === 0 ? rev : smooth(-1.6, 7.6, effort)
  if (voice.electric) {
    // A single reduction gear: pitch follows the wheels even when coasting.
    const rotor = (voice.limit / 60) * clamp(speed / 85)
    return {
      crank: rotor,
      firing: rotor * voice.pulses,
      cutoff: 450 + voice.cutoff * (0.32 + load * 0.68),
      gain: smooth(0, 4, speed) * (0.032 + load * 0.047 + (car.braking ? 0.012 : 0)),
      intake: 0,
    }
  }
  const idle = 1 - smooth(0, 0.14, rev)
  const flutter = (Math.sin(t * 5.13) + 0.48 * Math.sin(t * 13.73)) * (0.002 + 0.013 * idle)
  const crank = (mix(voice.idle, voice.limit, rev) * (1 + flutter)) / 60
  const torque = car.shift > 0 ? 0.42 : car.flight ? 0.66 : 1
  return {
    crank,
    firing: crank * voice.pulses,
    cutoff: 203 + voice.cutoff * (0.22 + 0.78 * rev) * (0.59 + 0.49 * load) * torque,
    gain: (0.048 + 0.072 * (1 - idle) + 0.05 * rev + 0.121 * load) * torque,
    intake: (0.052 + load * (model === 1 || model === 5 ? 0.58 : 0.31)) * torque,
  }
}

// Contact patch resonance, loose grains, and lateral scrub vary independently.
const surfaces: Record<string, { roll: number; grit: number; body: number; grain: number; slide: number }> = {
  road: { roll: 510, grit: 1490, body: 0.19, grain: 0.053, slide: 1 },
  dirt: { roll: 354, grit: 1280, body: 0.29, grain: 0.41, slide: 0.52 },
  grass: { roll: 405, grit: 1940, body: 0.22, grain: 0.24, slide: 0.34 },
  loam: { roll: 288, grit: 920, body: 0.34, grain: 0.35, slide: 0.4 },
  sand: { roll: 469, grit: 1670, body: 0.29, grain: 0.21, slide: 0.29 },
  snow: { roll: 228, grit: 708, body: 0.29, grain: 0.26, slide: 0.31 },
  ice: { roll: 641, grit: 2090, body: 0.12, grain: 0.095, slide: 0.75 },
  water: { roll: 512, grit: 1860, body: 0.41, grain: 0.47, slide: 0.11 },
}

export function contactSound(car: Driver, wet: number, onBridge: boolean) {
  const patch = surfaces[car.shallow ? 'water' : car.surface] ?? surfaces.dirt
  const speed = Math.abs(car.speed)
  const fast = clamp(speed / 68)
  const roll = car.flight ? 0 : smooth(0, 4, speed) * (0.28 + 0.72 * Math.sqrt(fast))
  const spray = car.shallow ? 0 : wet * (car.surface === 'road' ? 1 : 0.4)
  const slide = Math.max(smooth(0.11, 0.46, Math.abs(car.slip)), car.slide, car.braking ? 0.52 : 0)
  return {
    body: roll * (patch.body + (onBridge ? 0.08 : 0)),
    bodyHz: patch.roll * (0.65 + 0.85 * fast) * (onBridge ? 0.61 : 1),
    grain: roll * (patch.grain + spray * 0.23),
    grainHz: patch.grit * (0.77 + 0.42 * fast) + 170 * spray,
    rate: 0.51 + 1.14 * fast,
    scrub: roll * smooth(3, 12, speed) * slide * patch.slide * (0.43 - wet * 0.14),
    scrubHz: (car.surface === 'ice' ? 1720 : 906) + 367 * fast + 284 * slide,
  }
}

// The straight decks in view/bridges.ts start 16 m in and use panels up to 96 m long.
const decks = bridges.map(road => {
  const p = road.points[0]
  const length = road.length - 32
  return {
    p,
    length,
    width: road.width / 2 + 0.7,
    sn: Math.sin(p.h),
    cs: Math.cos(p.h),
    panel: length / Math.ceil(length / 96),
  }
})
export function bridgePanel(car: Point) {
  for (const b of decks) {
    const dx = car.x - b.p.x,
      dz = car.z - b.p.z
    if (Math.abs(dx * b.cs + dz * b.sn) > b.width) continue
    const s = dx * b.sn - dz * b.cs - 16
    if (s >= 0 && s < b.length) return 1 + Math.floor(s / b.panel)
  }
  return 0
}

export type Orientation = { x: number; y: number; z: number; w: number }
export type Train = { visible: boolean; position: Point & { y: number } }

// Project the camera's local right vector onto the map, including manual rear and orbit views.
export function listenerRight(h: number, q?: Orientation): Point {
  if (!q) return { x: Math.cos(h), z: Math.sin(h) }
  return { x: 1 - 2 * (q.y * q.y + q.z * q.z), z: 2 * (q.x * q.z - q.y * q.w) }
}

export function passingTrain(car: Driver, right: Point, trains: readonly Train[]) {
  let range = 152,
    pan = 0,
    clatter = 0
  for (const { visible, position: p } of trains) {
    if (!visible) continue
    // The origin is the leading car. Centre the sound on the four-car consist.
    const dx = p.x - car.x,
      dz = p.z - 1.5 * 12.36 - car.z
    const distance = Math.hypot(dx, dz, p.y - car.y - 1.4)
    if (distance >= range) continue
    range = distance
    pan = (0.85 * (dx * right.x + dz * right.z)) / Math.max(16, distance)
    const phase = Math.cos((dz * Math.PI * 2) / 12.36)
    clatter = smooth(0.26, 1, phase) + 0.68 * smooth(-0.56, -1, phase)
  }
  const level = smooth(152, 13, range) ** 2
  return { range, pan, rumble: level * (0.38 + 0.14 * clatter), wheels: level * (0.076 + 0.154 * clatter) }
}

export function geothermal(car: Point, right: Point, t: number) {
  const lava = smooth(436, 158, dist(car, crater))
  const geyser = smooth(209, 43, dist(car, springs))
  if (!lava && !geyser) return { rumble: 0, steam: 0, pan: 0 }
  const source = lava ? crater : springs
  const across = (source.x - car.x) * right.x + (source.z - car.z) * right.z
  const pressure = Math.sin(1.91 * t + Math.sin(0.63 * t)) + 0.4 * Math.sin(3.37 * t)
  const pulse = smooth(-0.12, 1.3, pressure)
  return {
    rumble: lava * (0.31 + 0.25 * pulse) + geyser * 0.079,
    steam: lava * (0.019 + 0.037 * pulse) + geyser * (0.036 + 0.149 * pulse),
    pan: (0.69 * across) / Math.max(37, dist(car, source)),
  }
}

export function waterside(car: Driver, right: Point, climate: Climate, t: number) {
  const { x, y, z } = car
  const shore = Math.abs(coastDistance(x, z))
  const surf = smooth(109, 6, shore) * smooth(62, 9, y)
  const distance = dist(car, falls)
  const cascade = smooth(216, 45, distance)
  if (!surf && !cascade) return { wash: 0, foam: 0, pan: 0 }
  const lake = waterfront(climate.region, x, z) < 142
  const wave = 0.5 + 0.34 * Math.sin(t * 0.88 + Math.sin(t * 0.31)) + 0.16 * Math.sin(t * 1.54)
  const swell = surf * (lake ? 0.39 : 1) * (0.77 + 0.49 * climate.wind) * (0.24 + wave * 0.76)
  const pan = clamp(
    (coastDistance(x - right.x * 8, z - right.z * 8) - coastDistance(x + right.x * 8, z + right.z * 8)) / 16,
    -1,
    1
  )
  const fallsPan = ((falls.x - x) * right.x + (falls.z - z) * right.z) / Math.max(distance, 24)
  return {
    wash: swell * 0.3 + cascade * (0.29 + 0.032 * Math.sin(t * 2.11)),
    foam: (swell * wave * 0.16 + cascade * 0.17) * (1 - 0.17 * climate.night),
    pan: mix(pan * 0.6, fallsPan * 0.78, cascade),
  }
}

type PassingCar = Point & { h: number; v: number; speed?: number; wide: number }

// Follow only the closest audible moving vehicle. Project onto camera right,
// not vehicle right: orbiting the car must reverse a passing sound naturally.
export function streetTraffic(car: Driver, right: Point, locals: readonly PassingCar[]) {
  let level = 0,
    pan = 0,
    hz = 403
  for (const p of locals) {
    const dx = p.x - car.x,
      dz = p.z - car.z
    if (Math.abs(dx) > 37 || Math.abs(dz) > 37) continue
    const speed = Math.abs(p.speed ?? p.v)
    const range = Math.hypot(dx, dz)
    const weight = smooth(37, 4, range) ** 2 * smooth(1.5, 17, speed)
    if (weight <= level) continue
    const radial = (Math.sin(p.h) * dx - Math.cos(p.h) * dz) / Math.max(range, 4)
    level = weight
    pan = 0.78 * clamp((dx * right.x + dz * right.z) / Math.max(4, range), -1, 1)
    hz = (p.wide ? 268 : 393) * (1.12 - 0.117 * radial)
  }
  return { pan, hz, gain: level * 0.126 * smooth(56, 17, Math.abs(car.speed)) }
}

const counters = citizens.filter(person => person.region === 3 || person.region === 5).map(person => person.pose)

// Regional details are sparse. Only a real nearby stall makes a sound; park
// and shore wildlife withdraw at night, in a downpour and at motorway speed.
export function islandSounds(car: Driver, right: Point, climate: Climate, sites: readonly Point[], t: number) {
  const quiet = smooth(42, 8, Math.abs(car.speed)) * (1 - 0.87 * climate.rain) * (1 - 0.71 * climate.dust)
  const daylight = smooth(0.876, 0.26, climate.night)
  const inland = climate.region === 4 || climate.region === 5
  const forest = inland ? climate.weight * (climate.region === 4 ? 1 : 0.65) : 0
  const sea =
    inland || climate.region === 2
      ? 0
      : smooth(62, 12, car.y) * smooth(136, 19, Math.abs(coastDistance(car.x, car.z)))
  let nearest = 34,
    stallPan = 0
  for (const area of [sites, counters])
    for (const site of area) {
      const dx = site.x - car.x,
        dz = site.z - car.z
      if (Math.abs(dx) > nearest || Math.abs(dz) > nearest) continue
      const range = Math.hypot(dx, dz)
      if (range >= nearest) continue
      nearest = range
      stallPan = (0.68 * (dx * right.x + dz * right.z)) / Math.max(range, 5)
    }
  const rustle = 0.714 + 0.198 * Math.sin(0.74 * t) + 0.088 * Math.sin(1.491 * t + 0.67)
  const wind = forest * quiet * (0.013 + 0.061 * climate.wind) * rustle
  const vendor = smooth(34, 6, nearest) * quiet * (climate.region === 3 ? 1 : 0.56 * daylight)
  const bird = daylight * quiet * (1 - 0.76 * climate.wind) * Math.max(forest, sea)
  const call = vendor > bird * 0.415 ? 'stall' : forest > sea ? 'warbler' : 'gull'
  return {
    wind,
    sea,
    pan:
      call === 'stall'
        ? stallPan
        : call === 'gull' && sea > 0
          ? 0.66 *
            clamp(
              (coastDistance(car.x - right.x * 9, car.z - right.z * 9) -
                coastDistance(car.x + right.x * 9, car.z + right.z * 9)) /
                18,
              -1,
              1
            )
          : 0.59 * (Math.cos(0.071 * t) * right.x + Math.sin(0.071 * t) * right.z),
    call,
    level: call === 'stall' ? vendor * 0.095 : bird * (call === 'warbler' ? 0.034 : 0.046),
  } as const
}

// Simulation accumulates exact foot contacts at 100 Hz. The distance
// fallback is for older walkers that only provide the odometer.
export class Footfalls {
  private measured = 0
  private steps = 0
  private grounded = true
  update(person: Walker, right: Point, reset = false) {
    const distance = person.stride - this.measured
    const landed = !this.grounded && person.grounded
    const before = this.steps
    this.measured = person.stride
    this.grounded = person.grounded
    this.steps = person.steps ?? before + (person.grounded && !landed ? distance / stepLength(person.speed) : 0)
    if (reset || distance < 0 || distance > 2 || this.steps < before || this.steps - before > 1.5) {
      this.steps = person.steps ?? 0
      return
    }
    if (!person.grounded) return
    const foot = Math.floor(this.steps)
    if (!landed && foot === Math.floor(before)) return
    const kind = person.shallow
      ? 'stepWater'
      : person.surface === 'road'
        ? 'stepRoad'
        : person.surface === 'snow' || person.surface === 'ice'
          ? 'stepSnow'
          : person.surface === 'grass'
            ? 'stepGrass'
            : 'stepDirt'
    const pan = (foot % 2 ? 1 : -1) * 0.147 * (Math.cos(person.h) * right.x + Math.sin(person.h) * right.z)
    const gain = landed
      ? 0.184
      : mix(0.102, 0.143, runWeight(person.speed)) * (0.671 + 0.329 * smooth(0, walkSpeed, Math.abs(person.speed)))
    return { kind, pan: landed ? 0 : pan, gain } as const
  }
}

// Short, mono samples rendered on first use at 24 kHz. The whole cache is
// under 336 KiB. All envelopes start and end at zero, including a gear tooth.
export const spotDurations = {
  floatSplash: 0.261,
  fishBite: 0.346,
  reel: 0.217,
  fishLeap: 0.591,
  gull: 0.579,
  warbler: 0.281,
  stall: 0.251,
  stepRoad: 0.161,
  stepDirt: 0.176,
  stepGrass: 0.187,
  stepSnow: 0.218,
  stepWater: 0.211,
}
export type SpotSound = keyof typeof spotDurations
export const spotRate = 24000
export function renderSpot(kind: SpotSound, samples: Float32Array) {
  const random = randomSeed(Math.round(spotDurations[kind] * 4373))
  samples.fill(0)
  // A changing cavity resonance plus a filtered, turbulent attack. The same
  // impulse describes the tiny teeth of the reel at much shorter durations.
  const impulse = (start: number, seconds: number, hz: number, sweep: number, ring: number, noise: number) => {
    const offset = Math.round(start * spotRate),
      n = Math.round(seconds * spotRate)
    let phase = 0,
      lo = 0,
      body = 0
    for (let j = 0; j < n && offset + j < samples.length; j++) {
      const x = j / n
      phase += (TAU * (hz + sweep * x)) / spotRate
      lo += (random() * 2 - 1 - lo) * 0.354
      body += (lo - body) * 0.047
      const env = Math.min(1, j / 23) * Math.exp(-5.72 * x) * (1 - x)
      samples[offset + j] += env * (Math.sin(phase) * ring + (lo - body) * noise)
    }
  }
  if (kind.startsWith('step')) {
    // The heel seats first. The softer second contact is the rolling toe;
    // grass brushes, compacted snow and loose grit then release differently.
    const road = kind === 'stepRoad',
      snow = kind === 'stepSnow',
      water = kind === 'stepWater',
      grass = kind === 'stepGrass'
    impulse(
      0,
      road ? 0.087 : 0.138,
      road ? 184 : water ? 167 : 135,
      road ? -104 : -61,
      road ? 0.492 : grass ? 0.212 : 0.326,
      water ? 0.61 : road ? 0.317 : 0.272
    )
    impulse(
      road ? 0.049 : 0.067,
      road ? 0.097 : 0.108,
      road ? 293 : 143,
      -82,
      road ? 0.172 : 0.084,
      grass ? 0.324 : 0.186
    )
    if (water) {
      for (let i = 0; i < 7; i++) impulse(0.014 + random() * 0.078, 0.084, 483 + random() * 294, 701, 0.093, 0.309)
    } else if (!road) {
      const count = snow ? 21 : grass ? 12 : 8
      for (let i = 0; i < count; i++) {
        const start = 0.012 + random() * (snow ? 0.138 : 0.098)
        impulse(
          start,
          snow ? 0.069 : grass ? 0.057 : 0.037,
          (grass ? 532 : 827) + random() * 556,
          -436,
          snow ? 0.053 : 0.019,
          grass ? 0.238 : snow ? 0.267 : 0.398
        )
      }
    }
  } else if (kind === 'reel') {
    for (let j = 0; j < 8; j++) {
      const strength = (j % 2 ? 0.71 : 0.96) * (1 - j / 14)
      impulse(0.0153 * j + 0.00113 * j * j, 0.037, 840 + random() * 240, -413, 0.28 * strength, 0.781 * strength)
    }
  } else if (kind === 'stall') {
    // A muted wooden knock and a lighter metal lid settling on the counter.
    impulse(0, 0.132, 226, -73, 0.317, 0.671)
    impulse(0.078, 0.152, 1211, -171, 0.096, 0.276)
    impulse(0.106, 0.133, 741, -146, 0.147, 0.293)
  } else if (kind === 'gull' || kind === 'warbler') {
    const gull = kind === 'gull'
    let phase = 0,
      air = 0
    for (let i = 0; i < samples.length; i++) {
      const u = i / samples.length
      const shape = Math.sin(Math.PI * u)
      const hz = gull
        ? 712 + 493 * shape - 278 * u + 26 * Math.sin(71 * u)
        : 1526 + 766 * Math.sin(u * 3.921) + 146 * Math.sin(u * 26.2)
      phase += (TAU * hz) / spotRate
      air += (random() * 2 - 1 - air) * 0.414
      const grain = gull ? 0.77 + 0.135 * Math.sin(u * 173) : 0.74 + 0.19 * Math.sin(u * 22)
      samples[i] =
        shape ** 2 * (Math.sin(phase) * grain + air * 0.253 + (gull ? 0.118 * Math.sin(phase * 2.053) : 0))
    }
  } else {
    const leap = kind === 'fishLeap',
      bite = kind === 'fishBite'
    impulse(
      0,
      leap ? 0.531 : 0.172,
      leap ? 116 : 214,
      leap ? -66 : -109,
      leap ? 0.348 : 0.281,
      leap ? 1.354 : 0.818
    )
    if (bite) {
      impulse(0.037, 0.143, 382, 997, 0.544, 0.287)
      impulse(0.132, 0.179, 814, -371, 0.391, 0.141)
    } else {
      if (leap) impulse(0.174, 0.359, 243, -102, 0.151, 1.031)
      for (let j = 0; j < (leap ? 18 : 6); j++)
        impulse(
          0.016 + random() * (leap ? 0.431 : 0.143),
          0.087 + random() * 0.047,
          372 + random() * 673,
          527 + random() * 952,
          0.136,
          0.214
        )
    }
  }
  // Dampen the high-frequency edge of water spray and the spool's repeated
  // clicks before normalising. A slower playback rate can soften them further.
  let peak = 0.01,
    soft = 0,
    offset = 0
  for (let i = 0; i < samples.length; i++) {
    soft += (samples[i] - soft) * 0.584
    // Remove the low-frequency bias from short heel and toe impulses.
    offset += (soft - offset) * 0.0074
    samples[i] = (soft - offset) * Math.min(1, i / 31, (samples.length - i - 1) / 132)
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  for (let i = 0; i < samples.length; i++) samples[i] *= 0.84 / peak
}
