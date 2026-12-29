import * as T from 'three/webgpu'
import {
  positionGeometry,
  positionLocal,
  cameraPosition,
  attribute,
  vec3,
  vec2,
  mod,
  smoothstep,
  uniform,
} from 'three/tsl'
import { ground } from '../core/land'
import { randomSeed, type Point } from '../core/math'
import type { Climate } from '../game/climate'
import { matrix } from './kit'
// World-space falling drops. One draw call, with the origin wrapped around
// the camera so the pattern remains fixed in the world when the car turns.
export class Shower {
  clock = uniform(0)
  power = uniform(0)
  billow = uniform(0)
  rain: T.Mesh
  private drops: T.InstancedMesh
  private rng = randomSeed(97732)
  private spray = Array.from({ length: 124 }, () => ({ x: 0, y: 0, z: 0, start: 0, duration: 0.44 }))
  constructor(scene: T.Scene) {
    const n = 2616
    const geo = new T.BufferGeometry()
    const p = [],
      seeds = [],
      uv = []
    for (let i = 0; i < n; i++) {
      const x = this.rng() * 42,
        y = this.rng() * 22,
        z = this.rng() * 42,
        s = this.rng(),
        speed = this.rng()
      for (const [u, v] of [
        [-1, 0],
        [1, 0],
        [0, 1],
      ]) {
        p.push(x, y, z)
        uv.push(u, v)
        seeds.push(s, speed)
      }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setAttribute('rainSeed', new T.Float32BufferAttribute(seeds, 2))
    geo.setAttribute('corner', new T.Float32BufferAttribute(uv, 2))
    const m = new T.MeshBasicNodeMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false })
    const seed = attribute('rainSeed', 'vec2'),
      corner = attribute('corner', 'vec2')
    const wind = this.billow.mul(4).add(1.572)
    const delta = vec3(wind, seed.y.mul(-9).sub(15), 1.76)
    const dim = vec3(42, 22, 42)
    const centre = mod(positionGeometry.add(delta.mul(this.clock)).sub(cameraPosition), dim).sub(dim.mul(0.5))
    const spread = vec2(centre.z, centre.x.negate()).normalize().mul(corner.x).mul(seed.x.mul(0.0068).add(0.0047))
    m.positionNode = cameraPosition
      .add(centre)
      .add(delta.mul(corner.y).mul(seed.x.mul(0.014).add(0.009)))
      .add(vec3(spread.x, 0, spread.y))
    m.opacityNode = smoothstep(1.26, 4.86, positionLocal.sub(cameraPosition).length()).mul(this.power).mul(0.412)
    m.colorNode = vec3(0.656, 0.782, 0.922)
    this.rain = new T.Mesh(geo, m)
    this.rain.frustumCulled = false
    this.rain.renderOrder = 3
    this.drops = new T.InstancedMesh(
      new T.RingGeometry(0.867, 1, 13).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: '#cde5ff',
        transparent: true,
        opacity: 0.374,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      this.spray.length
    )
    this.drops.frustumCulled = false
    this.drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(this.rain, this.drops)
  }
  update(p: Point, t: number, env: Climate) {
    const amount = env.rain
    this.rain.visible = this.drops.visible = amount > 0.006
    if (!this.rain.visible) return
    this.clock.value = t
    this.billow.value = env.wind
    this.power.value = amount
    this.rain.geometry.setDrawRange(0, Math.round((0.338 + 0.662 * amount) * 2616) * 3)
    let count = 0
    for (const drop of this.spray) {
      if (t >= drop.start + drop.duration || Math.abs(p.x - drop.x) > 21 || Math.abs(p.z - drop.z) > 21) {
        const x = p.x + (this.rng() - 0.5) * 29,
          z = p.z + (this.rng() - 0.5) * 29
        drop.x = x
        drop.z = z
        drop.y = Math.max(ground(x, z), 0) + 0.058
        drop.duration = 0.212 + this.rng() * 0.36
        drop.start = t
      }
      const v = (t - drop.start) / drop.duration
      const r = (0.018 + v * 0.134) * (0.616 + amount * 0.52)
      this.drops.setMatrixAt(count++, matrix([drop.x, drop.y, drop.z], 0, r))
    }
    ;(this.drops.material as T.MeshBasicMaterial).opacity = amount * 0.343
    this.drops.count = count
    this.drops.instanceMatrix.needsUpdate = true
  }
}
