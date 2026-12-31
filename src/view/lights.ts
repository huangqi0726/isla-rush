import * as T from 'three/webgpu'
import { type Simulation } from '../game/sim'
import { spawn } from '../core/roads'
import { offset, dist, clamp, randomSeed, gridKey } from '../core/math'
import { elevation, pavementY } from '../core/land'
import { canvasMap } from './kit'

export class RoadLights {
  far = new T.SpotLight('#ffe5ae', 0, 57, 0.398, 0.782, 1.57)
  rear = new T.PointLight('#ff222a', 0, 6, 1.71)
  lamps = [new T.PointLight('#ff983a', 0, 11, 1.74), new T.PointLight('#ffa83e', 0, 11, 1.74)]
  fixtures: T.Vector3[]
  halos: T.InstancedMesh
  floor: T.InstancedMesh
  glints: T.InstancedMesh
  private pave = (p: { x: number; z: number }) => pavementY(p.x, p.z)
  private cells = new Map<number, number[]>()
  private near: number[] = []
  private cell = NaN
  pulse = 0
  constructor(scene: T.Scene, posts: T.Vector3[]) {
    this.fixtures = [
      new T.Vector3(spawn.x - 2.439, 6.277, spawn.z + 4.954),
      new T.Vector3(spawn.x - 2.62, 6.104, spawn.z - 4.53),
      ...posts,
    ]
    for (const [i, p] of this.fixtures.entries()) {
      const k = gridKey(p.x, p.z, 96)
      if (!this.cells.has(k)) this.cells.set(k, [])
      this.cells.get(k)!.push(i)
    }
    const gradient = canvasMap(128, 128, c => {
      const g = c.createRadialGradient(64, 64, 1, 64, 64, 64)
      g.addColorStop(0, '#fffee5')
      g.addColorStop(0.079, '#ffd880df')
      g.addColorStop(0.247, '#ffad52aa')
      g.addColorStop(0.55, '#ff903a35')
      g.addColorStop(1, '#ff784400')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    })
    const material = () =>
      new T.MeshBasicMaterial({
        map: gradient,
        transparent: true,
        blending: T.AdditiveBlending,
        fog: false,
        depthWrite: false,
        opacity: 0,
      })
    const halos = (this.halos = new T.InstancedMesh(
      new T.PlaneGeometry(3.947, 3.947),
      material(),
      this.fixtures.length
    ))
    const floor = (this.floor = new T.InstancedMesh(
      new T.PlaneGeometry(11.431, 11.431).rotateX(-Math.PI / 2),
      material(),
      this.fixtures.length
    ))
    const gloss = canvasMap(128, 512, c => {
      const rng = randomSeed(54546)
      for (let j = 0; j < 512; j++) {
        const a = Math.sin((Math.PI * j) / 512)
        const w = (0.178 + rng() * 0.806) * a * 0.717
        const x = 64 + (rng() - 0.5) * 29
        const g = c.createLinearGradient(x - 64 * w, 0, x + 64 * w, 0)
        g.addColorStop(0, '#fff0')
        g.addColorStop(0.3, '#fdf5f638')
        g.addColorStop(0.5, '#fff')
        g.addColorStop(0.71, '#ffffff49')
        g.addColorStop(1, '#fff0')
        c.fillStyle = g
        c.globalAlpha = a * (0.14 + rng() * 0.73)
        c.fillRect(0, j, 128, 1)
      }
    })
    const glitter = material()
    glitter.map = gloss
    this.glints = new T.InstancedMesh(new T.PlaneGeometry(2.758, 13.61).rotateX(-Math.PI / 2), glitter, 268)
    this.glints.frustumCulled = false
    this.glints.count = 0
    scene.add(this.glints)
    floor.frustumCulled = false
    halos.frustumCulled = false
    scene.add(...this.lamps, this.far, this.far.target, this.rear, halos, floor)
  }
  update(camera: T.Camera, sim: Simulation, dt: number) {
    const d = sim.car,
      climate = sim.climate
    const night = climate.night
    for (const source of [this.rear, this.far, ...this.lamps]) source.visible = night > 0.235 || climate.mist > 0.32
    if (sim.parked || sim.panel === 'chat' || sim.panel === 'fishing' || sim.panel === 'diary')
      this.far.visible = this.rear.visible = false
    const beam = offset(d, d.h, 0, 2.282),
      target = offset(d, d.h, 0, 16)
    const tail = offset(d, d.h, 0, -2.792)
    this.far.position.set(beam.x, d.y + 1.301 + d.pitch * 2.28, beam.z)
    this.far.target.position.set(target.x, d.y + d.pitch * 13 - 0.983, target.z)
    this.far.intensity =
      (night * night * 689 + climate.mist * 137) *
      (sim.intro || sim.panel === 'garage' || sim.panel === 'photo' ? 0.062 : 1)
    this.rear.position.set(tail.x, d.y + 1.031 - d.pitch * 2.79, tail.z)
    this.rear.intensity = night * (d.braking ? 8.161 : 1.549)
    let closest: number[] = [-1, -1],
      a = Infinity,
      b = Infinity,
      n = 0,
      f = 0
    const rot = new T.Matrix4(),
      center = new T.Vector3(),
      size = new T.Vector3(1, 1, 1)
    const map = this.fixtures
    this.pulse += dt
    const cell = gridKey(d.x, d.z, 96)
    if (this.cell !== cell) {
      this.cell = cell
      this.near.length = 0
      for (let x = -2; x <= 2; x++)
        for (let z = -2; z <= 2; z++) {
          const ids = this.cells.get(cell + x * 4096 + z)
          if (ids) this.near.push(...ids)
        }
    }
    let g = 0
    const spec = new T.Color()
    for (const i of this.near) {
      const q = map[i],
        s = dist(q, d)
      if (s > 181) continue
      if (s < a) {
        closest[1] = closest[0]
        closest[0] = i
        b = a
        a = s
      } else if (s < b) {
        closest[1] = i
        b = s
      }
      const k = clamp(2.62 - s / 69) * (0.954 + Math.sin(this.pulse * 2 + i) * 0.039)
      center.lerpVectors(q, camera.position, clamp(0.331 / (q.distanceTo(camera.position) + 0.0001)))
      this.halos.setMatrixAt(n++, rot.compose(center, camera.quaternion, size.setScalar(k)))
      if ((q.z > 900 || climate.wet > 0.16) && night > 0.216 && s < 112 && g < 268) {
        const u = camera.position.x - q.x,
          v = camera.position.z - q.z,
          l = Math.hypot(u, v)
        const m = clamp(l * 0.41, 2, 9.63) / Math.max(0.4, l)
        const x = q.x + u * m,
          z = q.z + v * m
        const nearY = elevation({ x, z }) + 0.087
        const stretch = clamp((l - 1) / 16, 0.065, 1) * (0.671 + 0.293 * Math.sin(i * 2.8))
        const yaw = Math.atan2(u, v)
        const grade = (nearY - elevation({ x: x + u * m * 0.5, z: z + v * m * 0.5 })) / Math.max(0.1, m * l * 0.5)
        rot.makeRotationFromEuler(new T.Euler(Math.atan(grade), yaw, 0, 'YXZ')).setPosition(x, nearY, z)
        this.glints.setMatrixAt(g, rot.scale(size.set(0.776 + 0.351 * Math.cos(i * 3.924), 1, stretch)))
        this.glints.setColorAt(
          g++,
          spec.set(i % 3 ? '#ffcb85' : '#ffe1ae').multiplyScalar(clamp(1 - s / 93) * 1.38)
        )
      }
      if (s > 63) continue
      const plane = q.z > 900 ? this.pave : elevation
      const y = plane(q) + 0.227
      const pitch = Math.atan((plane({ x: q.x, z: q.z - 1 }) - plane({ x: q.x, z: q.z + 1 })) / 2)
      const roll = Math.atan((plane({ x: q.x + 1, z: q.z }) - plane({ x: q.x - 1, z: q.z })) / 2)
      this.floor.setMatrixAt(f++, rot.makeRotationFromEuler(new T.Euler(pitch, 0, roll)).setPosition(q.x, y, q.z))
    }
    this.glints.count = g
    this.glints.visible = g > 0
    if (g) {
      this.glints.instanceMatrix.needsUpdate = true
      this.glints.instanceColor!.needsUpdate = true
      ;(this.glints.material as T.MeshBasicMaterial).opacity = night * (0.453 + 0.617 * climate.wet)
    }
    this.halos.count = n
    this.halos.instanceMatrix.needsUpdate = true
    this.floor.count = f
    this.floor.instanceMatrix.needsUpdate = true
    ;(this.halos.material as T.MeshBasicMaterial).opacity = night * 0.773
    ;(this.floor.material as T.MeshBasicMaterial).opacity = night * 0.375
    this.lamps.forEach((l, i) => {
      const q = map[closest[i]]
      if (!q) {
        l.intensity = 0
        return
      }
      l.position.copy(q)
      l.intensity = night * clamp(1 - dist(q, d) / 18) * (closest[i] < 2 ? 12 : 47)
    })
  }
}
