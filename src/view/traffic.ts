import * as T from 'three/webgpu'
import { skyHigh, airLight, sunAxisWorld } from './surfaces'
import {
  abs,
  dot,
  cameraPosition,
  positionWorld,
  positionGeometry,
  length,
  normalWorld,
  normalize,
  reflect,
  pow,
  smoothstep,
  attribute,
  mix,
  vec3,
} from 'three/tsl'
import { trafficBody } from './van'
import { matrix, solids } from './kit'
import type { Simulation } from '../game/sim'
import { ground } from '../core/land'
import { grade } from '../game/drive'
import { clamp } from '../core/math'
import type { LocalCar } from '../game/explore'
import { trafficStyle } from './regional-traffic'
import { npcFleet, fleetSeed, rims, type NpcModel } from './npc-models'
import { trafficWheel, wheelPhase } from './npc-wheels'
import { sides } from './npc-body'

const capacity = 160
const lamps = {
  beam: new T.Color(3.18, 2.64, 1.98),
  parking: new T.Color(0.752, 0.648, 0.443),
  running: new T.Color(1.02, 0.025, 0.019),
  brake: new T.Color(3.463, 0.056, 0.027),
  indicator: new T.Color(3.12, 1.086, 0.041),
}
const enamel = new T.MeshLambertNodeMaterial({ side: T.DoubleSide })
// One vertex channel separates the enamel, glass and fixed trim. Use
// the same sky and sunlight as the road, without an environment texture.
const coat = attribute('coat', 'float')
const finish = coat.max(0)
const panes = coat.negate().max(0)
const incident = normalize(positionWorld.sub(cameraPosition))
const mirror = reflect(incident, normalWorld)
const edge = pow(abs(dot(incident, normalWorld)).clamp(0, 1).oneMinus(), 2.6)
const horizon = mix(airLight, skyHigh, smoothstep(-0.035, 0.51, mirror.y))
const strength = panes.mul(0.27).add(finish.mul(0.062))
enamel.emissiveNode = horizon
  .mul(edge.mul(0.91).add(0.266))
  .mul(strength)
  .add(pow(dot(mirror, sunAxisWorld).max(0), 63).mul(strength).mul(1.22))
enamel.colorNode = attribute('color', 'vec3').mul(mix(vec3(1), attribute('vehicleTint', 'vec3'), finish))
const underbody = new T.MeshBasicNodeMaterial({ color: 0x170f22, transparent: true, depthWrite: false })
underbody.opacityNode = smoothstep(0.24, 0.5, length(positionGeometry.xy)).oneMinus().mul(0.57)

export class TrafficViews {
  buckets: T.InstancedMesh[] = []
  distant: T.InstancedMesh[] = []
  wheels: T.InstancedMesh[] = []
  bulbs: T.InstancedMesh
  shadows: T.InstancedMesh
  private batches: T.InstancedMesh[] = []
  private world = new T.Matrix4()
  private local = new T.Matrix4()
  private near = new Set<number>()

  constructor(scene: T.Scene) {
    const batch = (g: T.BufferGeometry, m: T.Material, limit: number, shadow: boolean) => {
      const mesh = new T.InstancedMesh(g, m, limit)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.castShadow = mesh.receiveShadow = shadow
      mesh.count = 0
      mesh.visible = false
      mesh.frustumCulled = false
      scene.add(mesh)
      this.batches.push(mesh)
      return mesh
    }
    for (const low of [false, true]) {
      for (const model of npcFleet) {
        const body = trafficBody(model, low)
        body.setAttribute(
          'vehicleTint',
          new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage)
        )
        const pool = low ? this.distant : this.buckets
        pool.push(batch(body, enamel, capacity, !low))
      }
    }
    for (const rim of rims) this.wheels.push(batch(trafficWheel(rim), solids, capacity * 4, false))
    this.shadows = batch(new T.PlaneGeometry(1, 1), underbody, capacity, false)
    this.bulbs = batch(new T.BoxGeometry(), new T.MeshBasicMaterial(), capacity * 8, false)
    this.bulbs.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 8 * 3), 3).setUsage(
      T.DynamicDrawUsage
    )
  }
  private roll(car: LocalCar, m: NpcModel) {
    const wheels = this.wheels[rims.indexOf(m.rim)]
    const phase = wheelPhase(car, m.radius)
    const steer = m.kind === 'bus' ? 0 : clamp(car.turn * 1.65, -0.104, 0.104)
    for (const side of sides)
      for (const end of sides) {
        const yaw = (side < 0 ? Math.PI : 0) - (end < 0 ? steer : 0)
        const wheel = matrix([side * m.wheelX, m.radius, end * m.wheelZ], yaw, m.radius, phase * side)
        wheels.setMatrixAt(wheels.count++, this.local.multiplyMatrices(this.world, wheel))
      }
  }
  private lamp(x: number, y: number, z: number, w: number, h: number, color: T.Color) {
    const transform = matrix([x, y, z], 0, [w, h, 0.031])
    this.bulbs.setColorAt(this.bulbs.count, color)
    this.bulbs.setMatrixAt(this.bulbs.count++, this.local.multiplyMatrices(this.world, transform))
  }
  private signal(car: LocalCar, m: NpcModel, night: boolean, now: number) {
    const { front, rear, lamps: shape } = m
    const brake = car.braking
    const blink = car.indicator && (now + car.id * 0.069) % 0.812 < 0.425 ? car.indicator : 0
    if (!night && !blink && !brake) return
    const beam = Math.abs(car.speed ?? car.v) < 0.15 ? lamps.parking : lamps.beam
    const width = shape === 'round' ? 0.174 : 0.344
    const height = shape === 'blade' || shape === 'band' ? 0.076 : 0.122
    for (const side of sides) {
      if (night) this.lamp(side * front[0], front[1], front[2] - 0.024, width, height, beam)
      if (night || brake)
        this.lamp(side * rear[0], rear[1], rear[2] + 0.023, width, height, brake ? lamps.brake : lamps.running)
      if (side === blink)
        for (const [x, y, z] of [front, rear])
          this.lamp(side * (x + 0.135), y - 0.078, z + Math.sign(z) * 0.027, 0.115, 0.083, lamps.indicator)
    }
    if (brake) this.lamp(0, m.belt - 0.086, m.length + 0.041, 0.382, 0.053, lamps.brake)
    if (night && shape === 'band') this.lamp(0, rear[1], rear[2] + 0.019, 1.105, 0.04, lamps.running)
  }
  update(
    sim: Pick<Simulation, 'inEvent' | 'tour' | 'intro' | 'locals' | 'car' | 'climate'> & { elapsed?: number }
  ) {
    for (const b of this.batches) b.count = 0
    let count = 0
    if (!sim.inEvent && !sim.tour && !sim.intro)
      for (const a of sim.locals) {
        const d2 = (a.x - sim.car.x) ** 2 + (a.z - sim.car.z) ** 2
        if (d2 > 226 ** 2) continue
        if (count++ >= capacity) break
        const style = trafficStyle(a),
          model = npcFleet[style]
        // Hysteresis stops details from flickering if cars cruise at the same speed.
        const high = d2 < (this.near.has(a.id) ? 68 : 57) ** 2
        const mesh = (high ? this.buckets : this.distant)[style]
        const slope = grade(a)
        this.world.copy(matrix([a.x, ground(a.x, a.z) + 0.027, a.z], -a.h, 1, slope.pitch, slope.roll))
        const paint = model.colors[(fleetSeed(a.id) >>> 9) % model.colors.length]
        mesh.geometry.attributes.vehicleTint.setXYZ(mesh.count, paint.r, paint.g, paint.b)
        mesh.setMatrixAt(mesh.count++, this.world)
        const shadow = matrix([0, 0.042, 0], 0, [model.width * 3.278, model.length * 2.847, 1], -Math.PI * 0.5)
        this.shadows.setMatrixAt(this.shadows.count++, this.local.multiplyMatrices(this.world, shadow))
        if (high) {
          this.near.add(a.id)
          this.roll(a, model)
        } else this.near.delete(a.id)
        this.signal(a, model, sim.climate.night > 0.347, sim.elapsed ?? 0)
      }
    for (const b of this.batches) {
      b.visible = b.count > 0
      if (!b.visible) continue
      b.instanceMatrix.clearUpdateRanges()
      b.instanceMatrix.addUpdateRange(0, b.count * 16)
      b.instanceMatrix.needsUpdate = true
      const tone = b.instanceColor ?? b.geometry.attributes.vehicleTint
      if (tone) tone.needsUpdate = true
    }
  }
}
