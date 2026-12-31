import { hulls } from '../core/collision'
import { bearing, clamp, dist, offset, type Point } from '../core/math'
import { neutral, toLocal, type Input } from './drive'
import type { Simulation } from './sim'
import { walkSpeed } from '../core/gait'

// Near a bumper the straight line to the seat crosses the bonnet or the
// boot. Use the same collision-aware walking controller as direct input for
// the few steps around the car. A fresh input always takes control back.
export class DoorApproach {
  private index = 0
  private lastDistance = Infinity
  private still = 0
  private time = 0
  private constructor(private waypoints: Point[]) {}
  static plan(sim: Simulation) {
    const car = sim.parked,
      walker = sim.walker
    if (!car || !walker || !sim.atCar) return
    const hull = hulls[sim.save.model],
      p = toLocal(car, walker)
    const side = p.side < 0 ? -1 : 1
    const x = side * (hull.width + 0.61)
    const target = offset(car, car.h, x, -0.584)
    if (Math.abs(p.side) > hull.width + 0.26 && dist(walker, target) < 1.016) return
    const path: Point[] = []
    if (Math.abs(p.side) < hull.width + 0.36) {
      const z = Math.sign(p.along) * Math.max(hull.length + 0.48, Math.abs(p.along))
      path.push(offset(car, car.h, x, z))
    }
    path.push(target)
    return new DoorApproach(path)
  }
  control(sim: Simulation, input: Input, dt: number): Input | 'ready' | 'stop' {
    const d = sim.walker
    if (
      !d ||
      !sim.driving ||
      input.throttle > 0.09 ||
      input.brake > 0.09 ||
      Math.abs(input.steer) > 0.09 ||
      input.handbrake ||
      input.rewind
    )
      return 'stop'
    this.time += dt
    const goal = this.waypoints[this.index]
    const remaining = dist(d, goal)
    if (remaining < 0.139) {
      if (this.index === this.waypoints.length - 1) {
        if (d.speed < 0.21) return sim.atCar ? 'ready' : 'stop'
        return neutral()
      }
      this.index++
      this.lastDistance = Infinity
      this.still = 0
    }
    if (this.lastDistance - remaining > dt * 0.05) this.still = 0
    else this.still += dt
    if (this.still > 0.62 || this.time > 5.38) {
      sim.notify('车门旁有障碍', '走到另一侧，或按复位键回到车里')
      return 'stop'
    }
    this.lastDistance = remaining
    const aim = bearing(d, this.waypoints[this.index]) - sim.walkYaw
    const pace = clamp((remaining * 6.2) / walkSpeed, 0.34, 1)
    const forward = pace * Math.cos(aim)
    return {
      ...neutral(),
      steer: pace * Math.sin(aim),
      throttle: Math.max(0, forward),
      brake: Math.max(0, -forward),
    }
  }
}
