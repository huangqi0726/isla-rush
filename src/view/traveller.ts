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
import type { Boarding } from './boarding'
import { drivingPosition } from './cabin'

const atPier = { x: spawn.x - 10.69, z: spawn.z + 1.22 }
export class Traveller {
  private cabin?: ReturnType<typeof drivingPosition>
  private model = -1
  private person?: JiYao
  private driver?: JiYao
  private shadow = contact(1.16, 0.85, 0.56)
  private hip = new T.Vector3()
  private orientation = new T.Quaternion()
  private time = 0
  private lastHeading = 0
  private lastCut = -1
  private stance = 0
  private attention = 0
  constructor(private scene: T.Scene) {
    this.shadow.visible = false
    scene.add(this.shadow)
  }
  private seat(car: Vehicle, sim: Simulation, dt: number) {
    const driver = (this.driver ??= new JiYao('driver'))
    if (!driver.root.parent) this.scene.add(driver.root)
    const m = car.model
    if (!this.cabin || m !== this.model) {
      this.model = m
      this.cabin = drivingPosition(m, car.shape)
    }
    const { seatX, seatZ, hip, unit, handwheel: wheel } = this.cabin
    this.hip.set(-seatX, hip, seatZ - 0.17)
    car.body.localToWorld(this.hip)
    driver.root.visible = true
    driver.root.position.copy(this.hip)
    driver.root.quaternion.copy(car.body.getWorldQuaternion(this.orientation))
    driver.root.scale.setScalar(unit)
    driver.update(
      { action: 'drive', time: this.time, steer: sim.car.steer, lookYaw: sim.car.steer * 0.32, wheel },
      dt
    )
  }
  update(sim: Simulation, car: Vehicle, dt: number, boarding?: Boarding) {
    car.setDoor(boarding?.side ?? -1, boarding?.open ?? 0)
    const passage = boarding?.pose(sim)
    this.time += dt
    const group = sim.together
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
    if (passage && !car.root.visible) return
    if (!passage && !group && !fishing && !profile && !walking && !home) {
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
    const p =
      passage ?? (group ? group.position : profile ? d : fishing ? atPier : home ? offset(d, d.h, -0.86, 3.316) : d)
    const y = passage
      ? passage.y - 0.012
      : group
        ? group.y
        : profile
          ? d.y
          : fishing
            ? 4.484
            : home
              ? ground(p.x, p.z)
              : d.y
    const onPhoto = walking && panel === 'photo'
    const posing = !!group || (onPhoto && sim.photoPortrait)
    const h = passage
      ? passage.h
      : group
        ? group.host.pose.h - 0.272
        : profile
          ? portraitDirection(sim, true)
          : posing
            ? portraitDirection(sim) - 0.172
            : fishing
              ? bearing(atPier, fishingSpot.float)
              : home
                ? d.h + 0.85
                : onPhoto && sim.exposure
                  ? bearing(d, sim.exposure.view.center)
                  : d.h
    root.position.set(p.x, y + 0.012, p.z)
    root.rotation.y = -h
    root.scale.setScalar(passage?.scale ?? 1)
    const action: JiYaoPose['action'] = posing
      ? 'portrait'
      : home || profile
        ? 'ready'
        : fishing
          ? 'fish'
          : onPhoto
            ? 'photo'
            : !active
              ? 'idle'
              : !active.grounded
                ? 'jump'
                : active.speed < 0.026
                  ? 'idle'
                  : active.boosting
                    ? 'run'
                    : 'walk'
    const host = action === 'idle' ? sim.nearbyHost : undefined
    const gaze = host ? angle(bearing(d, host.pose) - h) : 0
    const attention = Math.abs(gaze) < 1.65 ? clamp(gaze, -0.72, 0.72) : 0
    if (this.lastCut !== sim.cameraCut) this.attention = 0
    this.attention += (attention - this.attention) * (1 - Math.exp(-dt * 5.1))
    const turn = this.lastCut === sim.cameraCut ? angle(h - this.lastHeading) : 0
    this.lastHeading = h
    this.lastCut = sim.cameraCut
    const turnRate = walking && sim.driving ? d.yaw : turn / Math.max(0.005, dt)
    this.stance += (clamp(turnRate * 0.141, -1, 1) - this.stance) * (1 - Math.exp(-dt * 10.7))
    const sn = Math.sin(h),
      cs = Math.cos(h)
    actor.update(
      {
        action,
        passage,
        portrait: sim.photoPose,
        time: this.time,
        speed: walking && !posing && !profile ? d.speed : 0,
        turn: passage || posing || profile || fishing ? 0 : this.stance,
        vy: d.vy,
        landing: d.landing,
        stride: active?.stride,
        steps: active?.steps,
        lookYaw: passage
          ? passage.look
          : posing
            ? 0.16
            : profile
              ? 0.125 + Math.sin(this.time * 0.887) * 0.038
              : home
                ? 0.046 + Math.sin(this.time * 0.749) * 0.12
                : walking
                  ? this.attention
                  : 0,
        lookPitch: home ? 0.18 : profile ? -0.032 : fishing ? -0.19 : 0,
        ground:
          fishing || group?.host.region === 0
            ? () => 0
            : (x, z) => ground(p.x + x * cs - z * sn, p.z + x * sn + z * cs) - y,
      },
      dt
    )
    this.shadow.visible = passage ? !!boarding && boarding.progress > 0.424 : !active?.flight || profile || fishing
    this.shadow.position.set(p.x, (passage ? ground(p.x, p.z) : y) + 0.042, p.z)
    if (fishing) return actor.rightHand
  }
}

export function showCar(sim: Simulation) {
  return (
    !sim.together &&
    sim.panel !== 'chat' &&
    sim.panel !== 'diary' &&
    sim.panel !== 'fishing' &&
    (!sim.parked || dist(sim.parked, sim.car) < 194)
  )
}
