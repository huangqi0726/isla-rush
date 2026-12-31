import * as T from 'three/webgpu'
import { ghostAt } from '../game/ghost'
import { Keepsakes } from './souvenirs'
import { leadTrain } from '../game/journeys'
import { Sidewalk } from './sidewalk'
import { TrafficViews } from './traffic'
import { Vehicle } from './car'
import { deckHeight, grade, type Driver } from '../game/drive'
import { collisionMaterial, impactLevel, impactPoint, scrapeLevel, type Material } from '../game/contact-feedback'
import { dist, offset, clamp, type Point } from '../core/math'
import { cornerPose } from './rival-pose'
import { elevation, ground } from '../core/land'
import { type Simulation } from '../game/sim'
import { paints, ramps, rivalPaint } from '../game/data'
import { matrix, canvasMap, color, axisZ } from './kit'
import { animateLoose } from './knock'
import { paintFor } from '../game/gallery'
import type { Knock } from '../game/knock'
import type { Scenery } from './scenery'
import type { Boarding } from './boarding'
import { Traveller, showCar } from './traveller'

type Shape = 'mist' | 'flake' | 'spark' | 'chip'
class Particle {
  x = 0
  y = 0
  z = 0
  vx = 0
  vy = 0
  vz = 0
  age = 0
  life = 0
  size = 0
  spin = 0
  color = color('#ffffff')
  gravity = 0
  shape: Shape = 'mist'
}
const capacity = 456
const confettiPaint = ['#ff8f3f', '#ff4664', '#d1ff36', '#14e2f5', '#fff5ab']
const debrisPaint = { wood: '#cb8445', stone: '#afa19b', metal: '#bbc0cb', vehicle: '#738195' }

function upload(mesh: T.InstancedMesh, count: number) {
  mesh.count = count
  mesh.visible = count > 0
  if (!count) return
  const matrix = mesh.instanceMatrix,
    colours = mesh.instanceColor!
  matrix.clearUpdateRanges()
  matrix.addUpdateRange(0, count * 16)
  matrix.needsUpdate = true
  colours.clearUpdateRanges()
  colours.addUpdateRange(0, count * 3)
  colours.needsUpdate = true
}
export class Effects {
  particles: Particle[] = []
  private pool: Particle[] = []
  private scrapeBudget = 0
  private impactDelay = 0
  private velocity = new T.Vector3()
  private hot = new T.Color()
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
      capacity
    )
    this.mist.frustumCulled = false
    this.mist.count = 0
    this.dust = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.673, depthWrite: false }),
      capacity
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
    // The renderer streams DynamicDrawUsage attributes every frame. Keep
    // tyre marks resident and upload only the two new rectangles on change.
    this.rubber.visible = false
    for (const mesh of [this.mist, this.dust]) {
      mesh.visible = false
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    }
    scene.add(this.dust, this.rubber, this.mist)
  }
  private spawn(shape: Shape, tint: string) {
    if (this.particles.length >= capacity) return
    const p = this.pool.pop() ?? new Particle()
    p.age = 0
    p.shape = shape
    p.spin = Math.random() * 6.283
    p.color = color(tint)
    this.particles.push(p)
    return p
  }
  private eject(d: Driver, model: number, material: Material, count: number, sliding = false) {
    if (!count || material === 'soft' || (!d.hitSide && !d.hitEnd)) return
    const q = impactPoint(d, model)
    // Keep most of the scatter tangent to the wall. The slower fragments
    // trail the car and fall back towards the road instead of crossing it.
    const tangent = d.speed * (Math.sin(d.vel) * q.nz + Math.cos(d.vel) * q.nx)
    const force = sliding ? 0.28 : clamp(d.impact / 26)
    for (let i = 0; i < count; i++) {
      const spark = material === 'metal' || (material === 'vehicle' && i % 3 === 1)
      const grain = this.spawn(
        spark ? 'spark' : 'chip',
        spark ? (i % 2 ? '#ffb839' : '#ffe398') : debrisPaint[material]
      )
      if (!grain) break
      const offset = (Math.random() - 0.5) * 0.46
      grain.x = q.x + q.nz * offset
      grain.y = q.y + Math.random() * 0.12
      grain.z = q.z - q.nx * offset
      const drift = tangent * (0.11 + Math.random() * 0.24) + (Math.random() - 0.5) * (3 + force * 7)
      const rebound = (0.15 + Math.random() * 1.35) * force
      grain.vx = q.nz * drift - q.nx * rebound
      grain.vz = -q.nx * drift - q.nz * rebound
      grain.vy = 0.48 + Math.random() * (1.55 + force * 3.03)
      grain.life = (spark ? 0.095 : 0.205) + Math.random() * (0.081 + force * 0.119)
      grain.size = (spark ? 0.107 : 0.051) * (0.74 + Math.random() * 0.96) * (0.64 + force * 0.6)
      grain.gravity = spark ? 16.2 : 12.9
    }
  }
  scatter({ item, x, z, strength }: Knock) {
    if (strength < 0.035) return
    const p = item.prop
    const leaves = item.motion === 'bend'
    const straw = /hay/i.test(p.kind)
    const colors = leaves
      ? ['#5e9649', '#9fc957', '#f1d665']
      : straw
        ? ['#ffcf55', '#ffc93a', '#cf8127']
        : item.motion === 'roll'
          ? ['#c4ae96', '#9a8c82', '#8d7364']
          : ['#ffe398', '#ff763e', '#ffe5be']
    const count = Math.ceil((leaves || straw ? 21 : 9) * strength)
    for (let i = 0; i < count; i++) {
      const chip = this.spawn(leaves || straw ? 'flake' : 'chip', colors[i % 3])
      if (!chip) break
      const sideways = (Math.random() - 0.5) * 6
      const push = strength * (2 + Math.random() * 5)
      chip.x = p.x + z * sideways * 0.14
      chip.z = p.z - x * sideways * 0.14
      chip.y = p.y + 0.32 + Math.random() * (leaves ? 2 : 0.63)
      chip.vx = x * push + z * sideways
      chip.vz = z * push - x * sideways
      chip.vy = 0.8 + Math.random() * 3.8
      chip.life = (leaves ? 0.9 : 0.38) + Math.random() * 0.33
      chip.size = (leaves ? 0.115 : 0.048) * (1 + Math.random() * 0.72)
      chip.gravity = leaves ? 7 : 13
    }
  }
  fragment(p: Point, type: string, model = 2) {
    if (type === 'crash') {
      if (this.impactDelay > 0 || !('impact' in p)) return
      const d = p as Driver,
        material = collisionMaterial(d.hitKind)
      const amount = impactLevel(d.impact, material).count
      if (amount) {
        this.eject(d, model, material, amount)
        this.impactDelay = 0.104
        this.scrapeBudget = 0
      }
      return
    }
    const confetti = type === 'win',
      amount = confetti ? 151 : 21
    const y = elevation(p)
    for (let i = 0; i < amount; i++) {
      const flake = this.spawn('flake', confetti ? confettiPaint[i % 5] : i % 2 ? '#ffdf68' : '#ff6b5a')
      if (!flake) break
      flake.x = p.x + (Math.random() - 0.5) * (confetti ? 18 : 1)
      flake.y = y + (confetti ? 10 : 0.62)
      flake.z = p.z + (Math.random() - 0.5) * (confetti ? 18 : 1)
      flake.vx = (Math.random() - 0.5) * 8
      flake.vy = Math.random() * (confetti ? 3 : 7)
      flake.vz = (Math.random() - 0.5) * 8
      flake.life = (confetti ? 2.8 : 0.5) + Math.random() * 0.6
      flake.size = 0.03 + Math.random() * 0.15
      flake.gravity = confetti ? 3 : 12
    }
  }
  update(sim: Simulation, dt: number) {
    const d = sim.car
    if (this.previous !== sim.cameraCut || sim.rewind) {
      this.previous = sim.cameraCut
      this.last.length = 0
      this.rubber.count = 0
      this.rubber.visible = false
      this.count = 0
      this.scrapeBudget = this.impactDelay = 0
      if (!sim.results && !sim.report) {
        while (this.particles.length) this.pool.push(this.particles.pop()!)
      }
    }
    this.impactDelay = Math.max(0, this.impactDelay - dt)
    const scrape = sim.driving && !sim.rewind ? scrapeLevel(d) : 0
    if (scrape > 0.165 && this.impactDelay === 0 && dt > 0) {
      const material = collisionMaterial(d.hitKind)
      const rate = material === 'metal' ? 12 : material === 'vehicle' ? 6 : 4
      this.scrapeBudget += dt * rate * scrape * (1 - sim.climate.wet * 0.48)
      if (this.scrapeBudget >= 1) {
        this.eject(d, sim.save.model, material, 1, true)
        this.scrapeBudget %= 1
      }
    } else this.scrapeBudget = 0
    const dirty = d.surface !== 'road',
      spray = d.shallow || (sim.climate.wet > 0.239 && Math.abs(d.speed) > 11.75 && !dirty)
    const smoke =
      sim.driving &&
      !sim.walker &&
      !sim.rewind &&
      !d.flight &&
      Math.abs(d.speed) > 5 &&
      (dirty || d.drift || d.braking || spray)
    const marks = smoke && (d.drift || d.braking) && !dirty && d.air < 0.07
    this.clock += dt
    const emit = smoke && this.clock > 0.014 && dt > 0
    const previousMark = this.count
    if (!marks) this.last.length = 0
    if (emit || marks)
      for (let i = 0; i < 2; i++) {
        const q = offset(d, d.h, i ? 1 : -1, -1.398),
          y = elevation(q)
        if (emit) {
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
          const cloud = this.spawn('mist', c)
          if (cloud) {
            cloud.x = q.x
            cloud.y = y + 0.166
            cloud.z = q.z
            cloud.vx = (Math.random() - 0.5) * 1.881 + (spray ? (i ? 1 : -1) * Math.cos(d.h) * 1.432 : 0)
            cloud.vy = 0.405 + Math.random() * 0.938
            cloud.vz = (Math.random() - 0.5) * 1.9 + (spray ? (i ? 1 : -1) * Math.sin(d.h) * 1.432 : 0)
            cloud.life = spray ? 0.211 + Math.random() * 0.14 : 0.426 + Math.random() * 0.542
            cloud.size = spray ? 0.379 + Math.random() * 0.334 : Math.random() * 0.427 + 0.516
            cloud.gravity = -0.561
          }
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
          }
          if (!a || s > 0.199) this.last[i] = q
        }
      }
    if (previousMark !== this.count) {
      const attr = this.rubber.instanceMatrix,
        start = previousMark % 1200,
        count = this.count - previousMark
      attr.clearUpdateRanges()
      attr.addUpdateRange(start * 16, Math.min(count, 1200 - start) * 16)
      if (start + count > 1200) attr.addUpdateRange(0, (start + count - 1200) * 16)
      attr.needsUpdate = true
      this.rubber.visible = true
      this.rubber.count = Math.min(1200, this.count)
    }
    if (this.clock > 0.014) this.clock = 0
    let n = 0,
      v = 0
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.age += dt
      if (p.age >= p.life) {
        const tail = this.particles.pop()!
        if (i < this.particles.length) this.particles[i] = tail
        this.pool.push(p)
        continue
      }
      p.x += p.vx * dt
      p.y += (p.vy - 0.5 * p.gravity * dt) * dt
      p.z += p.vz * dt
      p.vy -= p.gravity * dt
      const t = p.age / p.life
      const m = this.puff
      m.position.set(p.x, p.y, p.z)
      if (p.shape === 'mist') {
        m.quaternion.copy(this.camera.quaternion)
        m.rotateZ(t * 3 + p.spin)
        const s = p.size * Math.sin(Math.PI * (0.034 + t * 0.966)) ** 0.64
        m.scale.set(s * 1.765, s * 1.432, 1)
        m.updateMatrix()
        this.mist.setMatrixAt(v, m.matrix)
        this.mist.setColorAt(v++, p.color)
        continue
      }
      if (p.shape === 'spark') {
        const s = p.size * (1 - t)
        m.quaternion.setFromUnitVectors(axisZ, this.velocity.set(p.vx, p.vy, p.vz).normalize())
        m.scale.set(s * 0.139, s * 0.139, s)
        this.dust.setColorAt(n, this.hot.copy(p.color).multiplyScalar(2.43 * (1 - t)))
      } else {
        const chip = p.shape === 'chip'
        const s = p.size * (1 - (chip ? 0.91 : 0.5) * t)
        m.rotation.set(p.age * 6, p.age * 8, p.spin, 'YXZ')
        m.scale.set(s, s * (chip ? 0.63 : 0.19), s * 0.64)
        this.dust.setColorAt(n, p.color)
      }
      m.updateMatrix()
      this.dust.setMatrixAt(n, m.matrix)
      n++
    }
    upload(this.mist, v)
    upload(this.dust, n)
  }
}
export class Actors {
  private traveller: Traveller
  traffic: TrafficViews
  people: Sidewalk
  player: Vehicle
  keepsakes = new Keepsakes()
  ghost?: Vehicle
  ghostSurface = new T.MeshBasicMaterial({ color: '#75e7ff', transparent: true, depthWrite: true, opacity: 0.32 })
  rivals: Vehicle[] = []
  fx: Effects
  last = 0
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
    this.traveller = new Traveller(scene)
    this.people = new Sidewalk(scene, sim.map)
    this.fx = new Effects(scene, camera)
    this.player = new Vehicle(d.model, paintFor(d, d.model), false, d.wraps[d.model])
    scene.add(this.player.root)
    let active = false
    const shade = scenery.batches.get('shade')
    scenery.animateMarkers = () => {
      scenery.signalClock = sim.propTime
      if (active || sim.knocked.size) animateLoose(scenery.dynamic, shade, sim.knocked, sim.propTime)
      active = sim.knocked.size > 0
      scenery.metro.lead = sim.journey?.id === 3 ? leadTrain(sim.journey) : null
    }
  }
  private updateBest(sim: Simulation) {
    if (this.ghost) this.ghost.root.visible = false
    const record = sim.referenceGhost,
      clock = sim.run?.time ?? 0
    if (!record || sim.results || clock <= 0) return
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
  update(sim: Simulation, dt: number, inside = false, boarding?: Boarding) {
    this.updateBest(sim)
    const d = sim.parked ?? sim.car,
      s = sim.save,
      c = s.model,
      p = paintFor(s, c)
    if (c !== this.player.model || p !== this.player.paint || s.wraps[c] !== this.player.wrap) {
      this.keepsakes.detach()
      this.player.dispose()
      this.player = new Vehicle(c, p, false, s.wraps[c])
      this.last = d.wheel
      this.scene.add(this.player.root)
    }
    const car = this.player
    car.root.visible = !inside && showCar(sim)
    this.pose += dt
    this.keepsakes.equip(car, sim.journey?.id === 0 && !sim.report ? 9 : s.charm, this.pose)
    const idle = Math.sin(this.pose * 2.74) * 0.005 * (sim.intro ? 1 : 0)
    car.root.position.set(d.x, d.y + (sim.intro ? 0.019 : 0.05), d.z)
    car.root.rotation.set(d.pitch, -d.h, d.roll, 'YXZ')
    car.body.position.y = idle
    car.tick(
      d.wheel - this.last,
      d.steer,
      d.dive + d.bouncePitch,
      d.lean + d.bounceRoll,
      d.boosting,
      d.braking,
      d.air
    )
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
    // Materialise a grid on entry. Reuse it through retries and rewinds.
    // If the player has the same model and livery, give the rival a gold car.
    for (let i = 0; i < rivalPaint.length; i++) {
      const bot = sim.run?.rivals[i]
      let other = this.rivals[i]
      if (!bot) {
        if (other) other.root.visible = false
        continue
      }
      const paint = paints[bot.model === c && s.paints[c] === rivalPaint[i] ? 0 : rivalPaint[i]]
      if (!other || other.model !== bot.model || other.paint !== paint) {
        other?.dispose()
        this.rivals[i] = other = new Vehicle(bot.model, paint, true)
        this.scene.add(other.root)
      }
      other.root.visible = dist(bot, d) < 221 && (!bot.finish || sim.run!.time - bot.finish < 0.165)
      if (!other.root.visible) continue
      const slope = grade(bot)
      other.root.position.set(bot.x, elevation(bot) + 0.048, bot.z)
      const turn = cornerPose(sim.race!.path, bot.s, bot.speed, other.shape.wheelZ * 2)
      other.root.rotation.set(slope.pitch, -bot.h, slope.roll, 'YXZ')
      other.tick(bot.speed * dt, turn.steer, 0, turn.roll, false, !!bot.braking)
    }
    const grip = this.traveller.update(sim, car, dt, boarding)
    this.people.update(sim, this.pose, grip)
    this.traffic.update(sim)
    this.fx.update(sim, dt)
  }
}
