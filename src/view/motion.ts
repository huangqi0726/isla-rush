import { angle, mix, clamp } from '../core/math'
import type { Pose } from '../core/roads'
import type { Driver } from '../game/drive'
import type { LocalCar } from '../game/explore'
import type { RaceStatus, Rival } from '../game/race'
import type { Simulation } from '../game/sim'

// A fixed 100 Hz simulation supplies two poses. A display frame never writes its
// interpolated pose back to collisions, navigation, save data or the race clock.
type Track<T extends Pose> = Pose & { source: T; rendered: T }
function cachePose<T extends Pose>(slots: Track<T>[], index: number, source: T) {
  let slot = slots[index]
  if (!slot) slot = slots[index] = { x: 0, z: 0, h: 0, source, rendered: { ...source } }
  slot.source = source
  slot.x = source.x
  slot.z = source.z
  slot.h = source.h
}
function blendPose(draw: Pose, previous: Pose, now: Pose, f: number) {
  if ((now.x - previous.x) ** 2 + (now.z - previous.z) ** 2 > 5) return
  draw.x = mix(previous.x, now.x, f)
  draw.z = mix(previous.z, now.z, f)
  draw.h = previous.h + angle(now.h - previous.h) * f
}
const smoothFields = [
  'y',
  'pitch',
  'roll',
  'dive',
  'lean',
  'bouncePitch',
  'bounceRoll',
  'wheel',
  'steer',
  'slip',
  'air',
] as const
export class Motion {
  private frame?: Simulation
  private source?: Driver
  private before = {} as Driver
  private renderCar = {} as Driver
  private stride = 0
  private steps = 0
  private cut = -1
  private opponents: Track<Rival>[] = []
  private traffic: Track<LocalCar>[] = []
  private count = 0
  private displayed: LocalCar[] = []
  private bots: Rival[] = []
  private race = {} as RaceStatus
  private clock = 0
  capture(sim: Simulation) {
    if (sim.panel || sim.intro || sim.rewind) {
      this.source = undefined
      return
    }
    const d = sim.car
    this.source = d
    this.cut = sim.cameraCut
    this.stride = sim.walker?.stride ?? 0
    if (sim.walker) {
      this.steps = sim.walker.steps ?? 0
      this.before.speed = d.speed
      this.before.vy = d.vy
      this.before.landing = d.landing
      this.before.yaw = d.yaw
    }
    this.before.x = d.x
    this.before.z = d.z
    this.before.h = d.h
    for (const key of smoothFields) this.before[key] = d[key]
    this.count = 0
    if (sim.run) {
      this.clock = sim.run.time
      const others = sim.run.rivals
      for (let i = 0; i < others.length; i++) cachePose(this.opponents, i, others[i])
    } else if (!sim.tour && !sim.inEvent) {
      for (const a of sim.locals) {
        if ((a.x - d.x) ** 2 + (a.z - d.z) ** 2 > 245 * 245) continue
        cachePose(this.traffic, this.count++, a)
      }
    }
  }
  sample(sim: Simulation, blend: number): Simulation {
    if (!sim.driving || sim.rewind || sim.car !== this.source || sim.cameraCut !== this.cut) return sim
    const d = sim.car
    if (Math.abs(d.x - this.before.x) + Math.abs(d.z - this.before.z) > 3.2) return sim
    const f = clamp(blend)
    // Inherit the read-only scene inputs. Only the vehicles have independent poses.
    const display = (this.frame ??= Object.create(sim) as Simulation)
    const car = Object.assign(this.renderCar, d)
    blendPose(car, this.before, d, f)
    for (const key of smoothFields) car[key] = mix(this.before[key], d[key], f)
    display.car = car
    if (sim.walker && display.walker) {
      display.walker.stride = mix(this.stride, sim.walker.stride, f)
      if (sim.walker.steps !== undefined) display.walker.steps = mix(this.steps, sim.walker.steps, f)
      display.walker.speed = mix(this.before.speed, d.speed, f)
      display.walker.yaw = mix(this.before.yaw, d.yaw, f)
      display.walker.vy = mix(this.before.vy, d.vy, f)
      // Touchdown starts at phase one. Never interpolate the value upwards
      // from zero or we would play the landing compression twice.
      if (d.landing <= this.before.landing) display.walker.landing = mix(this.before.landing, d.landing, f)
    }
    display.run = null
    display.locals = this.displayed
    this.displayed.length = this.count
    for (let i = 0; i < this.count; i++) {
      const t = this.traffic[i],
        m = Object.assign(t.rendered, t.source)
      blendPose(m, t, t.source, f)
      this.displayed[i] = m
    }
    if (sim.run) {
      const r = sim.run
      Object.assign(this.race, r)
      this.race.time = mix(this.clock, r.time, f)
      this.bots.length = r.rivals.length
      for (let i = 0; i < this.bots.length; i++) {
        const prior = this.opponents[i],
          rival = r.rivals[i]
        if (!prior || prior.source !== rival) {
          this.bots[i] = rival
          continue
        }
        const m = Object.assign(prior.rendered, rival)
        blendPose(m, prior, rival, f)
        this.bots[i] = m
      }
      this.race.rivals = this.bots
      display.run = this.race
    }
    return display
  }
}
