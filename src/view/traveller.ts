import * as T from 'three/webgpu'
import { ground } from '../core/land'
import { spawn } from '../core/roads'
import { angle, bearing, clamp, dist, offset } from '../core/math'
import { fishingSpot } from '../core/residents'
import type { Simulation } from '../game/sim'
import type { Vehicle } from './car'
import { JiYao, type JiYaoPose } from './jiyao'
import { portraitDirection } from './picture'
import { contact } from './kit'

// Coordinates relative to the same seat shells and control column as cabin.ts.
const seatWidth = [0.899, 0.824, 0.886, 0.967, 0.928, 0.704, 0.889, 0.46]
const seatZ = [0.373, 0.373, 0.151, 0.296, 0.373, 0.37, 0.373, 0.248]
const trimHeight = [1.425, 1.675, 2.13, 1.259, 1.436, 1.79, 1.733, 1.179]
const scale = [0.914, 0.962, 1, 0.847, 0.91, 1, 0.992, 0.811]
const steeringHeight = [1.13, 1.21, 1.517, 1.057, 1.148, 1.139, 1.244, 0.85]
const atPier = { x: spawn.x - 10.69, z: spawn.z + 1.22 }
export class Traveller {
  private person?: JiYao
  private driver?: JiYao
  private shadow = contact(1.16, 0.85, 0.56)
  private hip = new T.Vector3()
  private orientation = new T.Quaternion()
  private time = 0
  private lastHeading = 0
  private lastCut = -1
  private stance = 0
  constructor(private scene: T.Scene) {
    this.shadow.visible = false
    scene.add(this.shadow)
  }
  private seat(car: Vehicle, sim: Simulation, dt: number) {
    const driver = (this.driver ??= new JiYao('driver'))
    if (!driver.root.parent) this.scene.add(driver.root)
    const m = car.model
    const x = m === 7 ? 0 : -seatWidth[m] * 0.49
    const z = seatZ[m] - 0.17
    const unit = scale[m]
    const y = trimHeight[m] - 0.94 * unit
    this.hip.set(x, y, z)
    car.body.localToWorld(this.hip)
    driver.root.visible = true
    driver.root.position.copy(this.hip)
    driver.root.quaternion.copy(car.body.getWorldQuaternion(this.orientation))
    driver.root.scale.setScalar(unit)
    const wheel = {
      x: 0,
      y: (steeringHeight[m] - y) / unit,
      z: ((m === 5 ? -0.334 : seatZ[m] - 0.64) - z) / unit,
      radius: (0.172 * (m === 2 ? 1.12 : m === 7 ? 0.756 : m === 5 ? 0.922 : 1)) / unit,
    }
    driver.update(
      { action: 'drive', time: this.time, steer: sim.car.steer, lookYaw: sim.car.steer * 0.32, wheel },
      dt
    )
  }
  update(sim: Simulation, car: Vehicle, dt: number) {
    this.time += dt
    const active = sim.walker
    const d = sim.car
    const panel = sim.panel,
      fishing = panel === 'fishing',
      profile = panel === 'diary'
    const walking = !!active && panel !== 'chat' && panel !== 'garage'
    const home = sim.intro && !panel
    this.shadow.visible = false
    if (this.person) this.person.root.visible = false
    if (this.driver) this.driver.root.visible = false
    if (!fishing && !profile && !walking && !home) {
      if (
        !sim.intro &&
        !sim.parked &&
        car.root.visible &&
        panel !== 'garage' &&
        panel !== 'chat' &&
        panel !== 'results' &&
        panel !== 'report'
      )
        this.seat(car, sim, dt)
      return
    }
    const actor = (this.person ??= new JiYao('full'))
    const root = actor.root
    if (!root.parent) this.scene.add(root)
    root.visible = true
    const p = profile ? d : fishing ? atPier : home ? offset(d, d.h, -1.971, 1.921) : d
    const y = profile ? d.y : fishing ? 4.484 : home ? ground(p.x, p.z) : d.y
    const onPhoto = walking && panel === 'photo'
    const posing = onPhoto && sim.photoPortrait
    const h = profile
      ? portraitDirection(sim, true)
      : posing
        ? portraitDirection(sim) - 0.172
        : fishing
          ? bearing(atPier, fishingSpot.float)
          : home
            ? d.h + 0.79
            : onPhoto && sim.exposure
              ? bearing(d, sim.exposure.view.center)
              : d.h
    root.position.set(p.x, y + 0.012, p.z)
    root.rotation.y = -h
    const action: JiYaoPose['action'] = posing
      ? 'portrait'
      : profile
        ? 'idle'
        : fishing
          ? 'fish'
          : home
            ? 'idle'
            : onPhoto
              ? 'photo'
              : !active?.grounded
                ? 'jump'
                : active.speed < 0.15
                  ? 'idle'
                  : active.boosting
                    ? 'run'
                    : 'walk'
    const turn = this.lastCut === sim.cameraCut ? angle(h - this.lastHeading) : 0
    this.lastHeading = h
    this.lastCut = sim.cameraCut
    this.stance += (clamp((turn / Math.max(0.005, dt)) * 0.102, -1, 1) - this.stance) * (1 - Math.exp(-dt * 9.1))
    const sn = Math.sin(h),
      cs = Math.cos(h)
    actor.update(
      {
        action,
        portrait: sim.photoPose,
        time: this.time,
        speed: walking && !posing && !profile ? d.speed : 0,
        turn: posing || profile || fishing ? 0 : this.stance,
        vy: d.vy,
        landing: d.landing,
        stride: active?.stride,
        lookYaw: posing ? 0.16 : profile ? 0.155 : fishing ? 0 : home ? -0.29 : 0,
        lookPitch: profile ? 0.004 : fishing ? -0.19 : 0,
        ground: fishing ? () => 0 : (x, z) => ground(p.x + x * cs - z * sn, p.z + x * sn + z * cs) - y,
      },
      dt
    )
    this.shadow.visible = !active?.flight || profile || fishing
    this.shadow.position.set(p.x, y + 0.042, p.z)
    if (fishing) return actor.rightHand
  }
}

export function showCar(sim: Simulation) {
  return (
    sim.panel !== 'chat' &&
    sim.panel !== 'diary' &&
    sim.panel !== 'fishing' &&
    (!sim.parked || dist(sim.parked, sim.car) < 194)
  )
}
