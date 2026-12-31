import { angle, clamp, mix, offset } from '../core/math'
import { surface } from '../core/land'
import { roadNear, type Path, type Pose } from '../core/roads'
import { carSpecs, segmentPose } from './data'

// Driving limits follow the car, independent of the starting slot. In carSpecs
// order: cruising speed (m/s), cornering effort, throttle and braking (m/s²).
const styles = [
  { cruise: 52, corner: 0.97, throttle: 0.96, brake: 13.5 },
  { cruise: 49, corner: 0.95, throttle: 0.95, brake: 13.7 },
  { cruise: 46, corner: 0.96, throttle: 0.93, brake: 13 },
  { cruise: 55, corner: 0.86, throttle: 0.93, brake: 12 },
  { cruise: 53, corner: 0.89, throttle: 0.92, brake: 12.8 },
  { cruise: 44.5, corner: 0.93, throttle: 0.9, brake: 13.1 },
  { cruise: 47, corner: 0.9, throttle: 0.91, brake: 12.6 },
  { cruise: 54, corner: 0.87, throttle: 0.89, brake: 12.3 },
]
const levels = [0.72, 0.95, 1]
const lines = new WeakMap<Path, RacingLine>()
// Opposite sides of a tight hairpin can run less than a car width apart.
// Funnel into the middle early, then ease back out over the same distance.
const laneTransition = 64

type Note = Pose & {
  bend: number
  edge: number
  surface: ReturnType<typeof surface>
  cold: boolean
  headway: number
  singleFile: number
  separation: number
}

// Short road joins can turn through 90 degrees in a couple of metres. Smooth the
// tangent before applying lane offsets so an inside wheel never cuts backwards.
function sample(path: Path, s: number): Note {
  const p = path.at(s)
  const road = roadNear(p.x, p.z)
  const span = Math.min(s, path.length - s, 9)
  let x = 0,
    z = 0,
    turn = 0
  for (let j = -4; j <= 4; j++) {
    const a = path.at(s + (j * span) / 4)
    x += a.x
    z += a.z
    turn += angle(a.h - p.h)
  }
  const bend = angle(path.at(s + 10).h - path.at(s - 10).h) / 20
  const pinch = clamp((Math.abs(bend) - 0.091) / 0.046)
  return {
    x: x / 9,
    z: z / 9,
    h: p.h + turn / 9,
    bend,
    headway: 7.3 + 17 * clamp((Math.abs(bend) - 0.022) / 0.055) + 25 * pinch,
    singleFile: 16 * clamp((Math.abs(bend) - 0.076) / 0.03) + 29 * pinch,
    separation: 1 - pinch * 0.9,
    edge: Math.min(4.25, (road?.road.width ?? 12) / 2 - 1.83),
    surface: surface(road),
    cold: road?.road.region === 1,
  }
}

class RacingLine {
  private readonly notes: Note[]
  private readonly spacing: number
  private limits = new Map<number, Float32Array>()
  constructor(private path: Path) {
    const n = Math.ceil(path.length / 2)
    this.spacing = path.length / n
    this.notes = Array.from({ length: n + 1 }, (_, i) => sample(path, i * this.spacing))
    // Offset lanes shorten around a bend. Open the gap on approach, before
    // the cars enter that part of the road. Hairpins become single-file.
    for (let i = n - 1; i >= 0; i--) {
      this.notes[i].headway = Math.max(this.notes[i].headway, this.notes[i + 1].headway - this.spacing * 0.24)
      this.notes[i].singleFile = Math.max(
        this.notes[i].singleFile,
        this.notes[i + 1].singleFile - this.spacing * 0.28
      )
      this.notes[i].separation = Math.min(
        this.notes[i].separation,
        this.notes[i + 1].separation + this.spacing / laneTransition
      )
    }
    for (let i = 1; i <= n; i++)
      this.notes[i].separation = Math.min(
        this.notes[i].separation,
        this.notes[i - 1].separation + this.spacing / laneTransition
      )
  }
  private profile(model: number, difficulty: number) {
    const key = difficulty * styles.length + model
    const cached = this.limits.get(key)
    if (cached) return cached
    const pace = levels[difficulty],
      style = styles[model],
      car = carSpecs[model]
    const limits = new Float32Array(this.notes.length)
    // Solve v² = v_exit² + 2ad backwards. Each car starts braking at the
    // distance it needs for the next corner, even after a very long straight.
    for (let i = limits.length - 1; i >= 0; i--) {
      const p = this.notes[i]
      const loose = p.surface !== 'road'
      const grip = loose ? 0.68 + 0.25 * car.trail : p.cold ? 0.958 : 1
      const lateral = 17.6 * style.corner * car.grip * grip
      const corner = Math.max(14, Math.sqrt(lateral / Math.max(0.0001, Math.abs(p.bend))))
      const cruise = loose ? Math.min(style.cruise, 37 + 10 * car.trail) : style.cruise
      const speed = Math.min(car.speed, pace * Math.min(cruise, corner))
      const brake = pace * style.brake * grip
      limits[i] =
        i === limits.length - 1 ? speed : Math.min(speed, Math.sqrt(limits[i + 1] ** 2 + 2 * this.spacing * brake))
    }
    this.limits.set(key, limits)
    return limits
  }
  pace(s: number, speed: number, model: number, difficulty: number) {
    const plan = this.profile(model, difficulty)
    const f = clamp(s / this.spacing, 0, plan.length - 1)
    const i = Math.min(Math.floor(f), plan.length - 2)
    const note = this.notes[i],
      car = carSpecs[model]
    const sand = note.surface === 'sand',
      road = note.surface === 'road'
    const off = road ? 1 : sand ? 0.316 + 0.65 * car.trail : 0.52 + 0.48 * car.trail
    const top = car.speed * off
    const power = car.power * off * styles[model].throttle * Math.min(1, levels[difficulty])
    const drag = 0.5 + 0.014 * speed + 0.000415 * speed ** 2 + (road ? 0 : sand ? 1.05 : 0.56)
    return {
      target: Math.min(top, mix(plan[i], plan[i + 1], f - i)),
      accel: Math.max(0, power * (1 - 0.584 * clamp(speed / top) ** 1.58) - drag),
      bend: note.bend,
      edge: note.edge,
      headway: note.headway,
      singleFile: note.singleFile,
    }
  }
  pose(s: number, lane: number) {
    if (s <= 0 || s >= this.path.length) return segmentPose(this.path, s, lane)
    const f = s / this.spacing,
      i = Math.floor(f)
    const a = this.notes[i],
      b = this.notes[i + 1],
      t = f - i
    const h = a.h + angle(b.h - a.h) * t
    const side = lane * mix(a.separation, b.separation, t)
    return { ...offset({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) }, h, side), h }
  }
}
export function racingLine(path: Path) {
  let line = lines.get(path)
  if (!line) {
    line = new RacingLine(path)
    lines.set(path, line)
  }
  return line
}
