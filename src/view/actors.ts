import * as T from 'three/webgpu'
import { ghostAt } from '../game/ghost'
import { Keepsakes } from './souvenirs'
import { leadTrain } from '../game/journeys'
import { Sidewalk } from './sidewalk'
import { TrafficViews } from './traffic'
import { Vehicle } from './car'
import { deckHeight, grade } from '../game/drive'
import { angle, dist, offset, clamp, type Point } from '../core/math'
import { elevation, ground } from '../core/land'
import { type Simulation } from '../game/sim'
import { paints, ramps, rivalPaint, rivalModel } from '../game/data'
import { Batch, matrix, canvasMap } from './kit'
import type { Scenery } from './scenery'

type Particle = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  age: number
  life: number
  size: number
  color: T.Color
  gravity: number
  flat: boolean
}
export class Effects {
  particles: Particle[] = []
  dust: T.InstancedMesh
  rubber: T.InstancedMesh
  mist: T.InstancedMesh
  private puff = new T.Object3D()
  private previous = 0
  count = 0
  last: Point[] = []
  clock = 0
  constructor(
    scene: T.Scene,
    private camera: T.Camera
  ) {
    const cloud = canvasMap(128, 128, ctx => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, '#ffffffe0')
      g.addColorStop(0.391, '#ffffff8c')
      g.addColorStop(0.738, '#ffffff36')
      g.addColorStop(1, '#ffffff00')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    })
    this.mist = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map: cloud, transparent: true, depthWrite: false, opacity: 0.393 }),
      456
    )
    this.mist.frustumCulled = false
    this.mist.count = 0
    this.dust = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.673, depthWrite: false }),
      456
    )
    this.dust.frustumCulled = false
    this.dust.count = 0
    this.rubber = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI * 0.5),
      new T.MeshBasicMaterial({
        color: 0x24172a,
        opacity: 0.584,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      1200
    )
    this.rubber.frustumCulled = false
    this.rubber.count = 0
    scene.add(this.dust, this.rubber, this.mist)
  }
  fragment(p: Point, type: string) {
    const confetti = type === 'win',
      amount = confetti ? 151 : type === 'crash' ? 14 : 21
    const y = elevation(p)
    for (let i = 0; i < amount; i++) {
      const x = p.x + (Math.random() - 0.5) * (confetti ? 18 : 1),
        z = p.z + (Math.random() - 0.5) * (confetti ? 18 : 1)
      const c = confetti
        ? ['#ff8f3f', '#ff4664', '#d1ff36', '#14e2f5', '#fff5ab'][i % 5]
        : type === 'crash'
          ? '#ffac47'
          : i % 2
            ? '#ffdf68'
            : '#ff6b5a'
      this.particles.push({
        x,
        y: y + (confetti ? 10 : 0.62),
        z,
        vx: (Math.random() - 0.5) * 8,
        vy: Math.random() * (confetti ? 3 : 7),
        vz: (Math.random() - 0.5) * 8,
        age: 0,
        life: (confetti ? 2.8 : 0.5) + Math.random() * 0.6,
        size: 0.03 + Math.random() * 0.15,
        color: new T.Color(c),
        gravity: confetti ? 3 : 12,
        flat: true,
      })
    }
  }
  update(sim: Simulation, dt: number) {
    const d = sim.car
    if (this.previous !== sim.cameraCut || sim.rewind) {
      this.previous = sim.cameraCut
      this.last.length = 0
      this.rubber.count = 0
      this.count = 0
      if (!sim.results && !sim.report) this.particles.length = 0
    }
    const dirty = d.surface !== 'road',
      spray = d.shallow || (sim.climate.wet > 0.239 && Math.abs(d.speed) > 11.75 && !dirty)
    const smoke =
      sim.driving && !sim.rewind && !d.flight && Math.abs(d.speed) > 5 && (dirty || d.drift || d.braking || spray)
    const marks = smoke && (d.drift || d.braking) && !dirty && d.air < 0.07
    this.clock += dt
    for (let i = 0; i < 2; i++) {
      const q = offset(d, d.h, i ? 1 : -1, -1.398),
        y = elevation(q)
      if (smoke && this.clock > 0.014) {
        const c = spray
          ? '#a1cadd'
          : dirty
            ? d.surface === 'snow' || d.surface === 'ice'
              ? '#e7faff'
              : d.surface === 'sand'
                ? '#ffbf74'
                : d.surface === 'loam'
                  ? '#ac8958'
                  : d.surface === 'grass'
                    ? '#d2ad55'
                    : '#dc8054'
            : '#e5dfea'
        this.particles.push({
          x: q.x,
          y: y + 0.166,
          z: q.z,
          vx: (Math.random() - 0.5) * 1.881 + (spray ? (i ? 1 : -1) * Math.cos(d.h) * 1.432 : 0),
          vy: 0.405 + Math.random() * 0.938,
          vz: (Math.random() - 0.5) * 1.9 + (spray ? (i ? 1 : -1) * Math.sin(d.h) * 1.432 : 0),
          age: 0,
          life: spray ? 0.211 + Math.random() * 0.14 : 0.426 + Math.random() * 0.542,
          size: spray ? 0.379 + Math.random() * 0.334 : Math.random() * 0.427 + 0.516,
          color: new T.Color(c),
          gravity: -0.561,
          flat: false,
        })
      }
      if (marks) {
        const a = this.last[i],
          s = a && dist(a, q)
        if (a && s > 0.199 && s < 4.101) {
          const x = (a.x + q.x) / 2,
            z = (a.z + q.z) / 2,
            h = Math.atan2(a.x - q.x, a.z - q.z)
          this.rubber.setMatrixAt(
            this.count++ % 1200,
            matrix([x, ground(x, z) + 0.071, z], h, [0.293, 1, s + 0.013], Math.atan2(y - elevation(a), s))
          )
          this.rubber.count = Math.min(this.count, 1200)
          this.rubber.instanceMatrix.needsUpdate = true
        }
        if (!a || s > 0.199) this.last[i] = q
      } else this.last.length = 0
    }
    if (this.clock > 0.014) this.clock = 0
    let n = 0,
      v = 0
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.age += dt
      if (p.age > p.life || n > 454) {
        this.particles.splice(i, 1)
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.vy -= p.gravity * dt
      const t = p.age / p.life
      if (!p.flat) {
        const m = this.puff
        m.position.set(p.x, p.y, p.z)
        m.quaternion.copy(this.camera.quaternion)
        m.rotateZ(t * 3 + i * 0.31)
        const s = p.size * Math.sin(Math.PI * (0.034 + t * 0.966)) ** 0.64
        m.scale.set(s * 1.765, s * 1.432, 1)
        m.updateMatrix()
        this.mist.setMatrixAt(v, m.matrix)
        this.mist.setColorAt(v++, p.color)
        continue
      }
      const s = p.size * (1 - t * 0.5)
      this.dust.setMatrixAt(
        n,
        matrix([p.x, p.y, p.z], p.age * 8, [s, p.flat ? s * 0.19 : s, p.flat ? s * 0.64 : s], p.age * 6, i)
      )
      this.dust.setColorAt(n, p.color)
      n++
    }
    this.mist.count = v
    this.mist.instanceMatrix.needsUpdate = true
    if (this.mist.instanceColor) this.mist.instanceColor.needsUpdate = true
    this.dust.count = n
    this.dust.instanceMatrix.needsUpdate = true
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true
  }
}
export class Actors {
  traffic: TrafficViews
  people: Sidewalk
  player: Vehicle
  keepsakes = new Keepsakes()
  ghost?: Vehicle
  ghostSurface = new T.MeshBasicMaterial({ color: '#75e7ff', transparent: true, depthWrite: true, opacity: 0.32 })
  rivals: Vehicle[] = []
  fx: Effects
  last = 0
  private loose: Batch[]
  private pose = 0
  private sample = new T.Vector3()
  constructor(
    public scene: T.Scene,
    sim: Simulation,
    scenery: Scenery,
    camera: T.Camera
  ) {
    const d = sim.save
    this.traffic = new TrafficViews(scene)
    this.people = new Sidewalk(scene, sim.map)
    this.fx = new Effects(scene, camera)
    this.player = new Vehicle(d.model, paints[d.paints[d.model]])
    scene.add(this.player.root)
    for (let i = 0; i < 5; i++) {
      const bot = new Vehicle(rivalModel[i], paints[rivalPaint[i]], true)
      bot.root.visible = false
      this.rivals.push(bot)
      scene.add(bot.root)
    }
    this.loose = scenery.dynamic
    scenery.animateMarkers = () => {
      this.cones(sim)
      scenery.metro.lead = sim.journey?.id === 3 ? leadTrain(sim.journey) : null
    }
  }
  private cones(sim: Simulation) {
    if (!sim.knocked.size) return
    for (const batch of this.loose) {
      const mesh = batch.mesh
      let n = 0
      for (const it of batch.visible) {
        const i = it.id!,
          t = sim.elapsed - (sim.knocked.get(i) ?? -20)
        if (t > 9.57) {
          mesh.setMatrixAt(n++, it.m)
          continue
        }
        if (t > 3.6) continue
        const v = Math.min(t, 1.56),
          x = it.p.x + Math.sin(2.347 * i) * v * 2.56,
          z = it.p.z - Math.cos(1.478 * i) * v * 2.56
        const y = ground(x, z) + Math.max(0.13, 4.39 * v - v * v * 5.462)
        mesh.setMatrixAt(n++, matrix([x, y, z], v * 4.56, clamp((3.6 - t) * 2), Math.min(1.52, v * 5), v * 0.372))
      }
      mesh.count = n
      mesh.visible = n > 0
      if (n) {
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0, n * 16)
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    for (const [i, t] of sim.knocked) if (sim.elapsed - t > 10) sim.knocked.delete(i)
  }
  private updateBest(sim: Simulation) {
    if (this.ghost) this.ghost.root.visible = false
    const record = sim.save.ghost,
      clock = sim.run?.time ?? 0
    if (!sim.race?.solo || !record || sim.results || clock <= 0) return
    const p = ghostAt(record, clock)
    if (!p) return
    const delta = dist(p, sim.car)
    if (delta < 3.054 || delta > 186) return
    if (!this.ghost || this.ghost.model !== record.model) {
      this.ghost?.dispose()
      const other = (this.ghost = new Vehicle(record.model, '#7dede9', true))
      other.root.traverse(obj => {
        if (obj instanceof T.Mesh) {
          obj.castShadow = false
          obj.receiveShadow = false
          obj.material = this.ghostSurface
        }
      })
      other.shadow.visible = false
      this.scene.add(other.root)
    }
    this.ghostSurface.opacity = clamp((delta - 3.04) * 0.102, 0, 0.386) * clamp((186 - delta) / 60)
    this.ghost.root.visible = true
    this.ghost.root.position.set(p.x, p.y + 0.048, p.z)
    this.ghost.root.rotation.set(p.pitch, -p.h, p.roll, 'YXZ')
  }
  update(sim: Simulation, dt: number) {
    this.updateBest(sim)
    const d = sim.car,
      s = sim.save,
      c = s.model,
      p = paints[s.paints[c]]
    if (c !== this.player.model || p !== this.player.paint) {
      this.keepsakes.detach()
      this.player.dispose()
      this.player = new Vehicle(c, p)
      this.scene.add(this.player.root)
    }
    const car = this.player
    this.pose += dt
    this.keepsakes.equip(car, sim.journey?.id === 0 && !sim.report ? 9 : s.charm, this.pose)
    const idle = Math.sin(this.pose * 2.74) * 0.005 * (sim.intro ? 1 : 0)
    car.root.position.set(d.x, d.y + (sim.intro ? 0.019 : 0.05), d.z)
    car.root.rotation.set(d.pitch, -d.h, d.roll, 'YXZ')
    car.body.position.y = idle
    car.tick(d.wheel - this.last, d.steer, d.dive, d.lean, d.boosting, d.braking, d.air)
    // Contact patches track the four wheel positions independently across cambers and kerbs.
    const radius = car.shape.radius
    for (const [i, w] of car.wheels.entries()) {
      let shift = 0
      if (!sim.intro && !d.flight) {
        const p = this.sample
          .set(w.position.x, 0, w.position.z)
          .applyQuaternion(car.root.quaternion)
          .add(car.root.position)
        const y = d.ramp >= 0 ? deckHeight(ramps[d.ramp][0], p.x, p.z) : ground(p.x, p.z)
        shift = clamp(y - p.y + 0.023, -0.183, 0.207)
      }
      w.position.y = radius + shift
      car.shadow.children[i].position.z = 0.007 + shift
    }
    this.last = d.wheel
    this.rivals.forEach((other, i) => {
      const bot = sim.run?.rivals[i]
      other.root.visible = !!bot && dist(bot, d) < 221 && (!bot.finish || sim.run!.time - bot.finish < 0.165)
      if (!bot || !other.root.visible) return
      const slope = grade(bot)
      other.root.position.set(bot.x, elevation(bot) + 0.048, bot.z)
      const turn = angle(-other.root.rotation.y - bot.h)
      other.root.rotation.set(slope.pitch, -bot.h, slope.roll, 'YXZ')
      other.tick(bot.speed * dt, -turn * 4, 0, turn * 0.761, false, !!bot.braking)
    })
    this.people.update(sim, this.pose)
    this.traffic.update(sim)
    this.fx.update(sim, dt)
  }
}
