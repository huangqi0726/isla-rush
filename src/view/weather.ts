import * as T from 'three/webgpu'
import { uniform, positionLocal, smoothstep } from 'three/tsl'
import { mod, smooth, randomSeed, TAU, type V3, type Point } from '../core/math'
import { scenicWeight } from '../core/backcountry'
import type { Climate } from '../game/climate'
import { Shower } from './shower'
import { Kit, shade, canvasMap } from './kit'

const color = new T.Color()
const fogs = [
  ['#ffc599', '#c4e2ed', '#ad738f', '#564486'],
  ['#edcad1', '#c2e0f6', '#abb3da', '#514984'],
  ['#ffb275', '#ffddad', '#cc8c8e', '#68427b'],
  ['#efabb2', '#b7d7ef', '#8e78bd', '#433880'],
  ['#ffd9a3', '#c0dfcd', '#ad8494', '#454578'],
  ['#ffd2ad', '#bfe2f2', '#bc96bc', '#51487c'],
  ['#ffa074', '#f2c4b5', '#c16f87', '#714576'],
]
const biomes = [
  ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
  ['#ffebeb', '#e2f5ff', '#d2dbff', '#bcdbff'],
  ['#ffdec5', '#ffe2bd', '#ffe1be', '#ffd4d4'],
  ['#ffcdeb', '#e9efff', '#cce2ff', '#bfb0ff'],
  ['#fff4ca', '#eeffd8', '#fdf2bf', '#b8f2f4'],
  ['#ffedc5', '#fff4cb', '#ffd5e4', '#ccefff'],
  ['#ffa688', '#ffd1ab', '#ff969a', '#ffadbc'],
]
// Sharp lit ridges and powdery north faces. Each layer has its own horizon profile.
function alpineSky() {
  const k = new Kit(),
    rand = randomSeed(76312)
  for (let layer = 0; layer < 2; layer++) {
    const n = 208,
      r = 1480 - layer * 421,
      breaks = [] as { top: V3; fold: V3; foot: V3 }[]
    for (let i = 0; i < n; i++) {
      const t = (i * TAU) / n
      const shape = Math.abs(
        Math.sin(5 * t + layer * 13) * 0.51 +
          0.34 * Math.cos(t * 12 - layer * 1.38) +
          0.287 * Math.cos(t * 22 + layer) +
          0.16 * Math.sin(t * 31)
      )
      const h = 47 + (213 - layer * 37) * shape + rand() * 61
      const p = (a: number, y: number, r: number): V3 => [Math.sin(a) * r, y, -Math.cos(a) * r]
      breaks.push({
        top: p(t, h, r + rand() * 104),
        fold: p(t - 0.013 + rand() * 0.061, Math.max(13, h * 0.47 + rand() * 61 - 26), r - 50 - rand() * 45),
        foot: p(t + rand() * 0.07, -230, r - 108 - rand() * 96),
      })
    }
    for (let i = 0; i < n; i++) {
      const a = breaks[i],
        b = breaks[(i + 1) % n]
      const side = a.top[1] > b.top[1] - 0.13
      const face = layer ? (side ? '#fbf7f6' : '#91a9cf') : side ? '#fcf4f1' : '#b8c9e6'
      const foot = layer ? '#8aa4c1' : '#c3d2df'
      const c = shade(face, 0.9 + rand() * 0.14)
      k.tri(a.top, a.fold, b.top, c)
      k.tri(b.top, a.fold, b.fold, shade(c, 0.78 + rand() * 0.31))
      k.quad(
        a.fold,
        a.foot,
        b.foot,
        b.fold,
        shade(foot, 0.71 + rand() * 0.26),
        '#f2f1f6',
        '#d8e9f5',
        shade(foot, 0.66 + rand() * 0.41)
      )
    }
  }
  const mat = new T.MeshBasicMaterial({
    fog: false,
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  })
  const mesh = k.mesh(mat, false)
  mesh.renderOrder = -82
  return { mesh, mat }
}
const max = 1040
export class Weather {
  private veil: T.Mesh
  private veilStrength = uniform(0.195)
  private peaks = alpineSky()
  private points: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private tiny = new T.Object3D()
  private rand = randomSeed(2829)
  private seeds = Array.from({ length: max }, () => [
    this.rand(),
    this.rand(),
    this.rand(),
    this.rand(),
    this.rand(),
  ])
  private shower: Shower
  private tint = new T.Color()
  baseFog = 0.0038
  constructor(scene: T.Scene, mist: T.FogExp2) {
    this.shower = new Shower(scene)
    // The lower skyline and the streamed ground converge on the same fog colour.
    const mat = new T.MeshBasicNodeMaterial({ transparent: true, side: T.BackSide, depthWrite: false, fog: false })
    mat.colorNode = uniform(mist.color)
    mat.opacityNode = smoothstep(-103, -9, positionLocal.y)
      .mul(smoothstep(1, 104, positionLocal.y).oneMinus())
      .mul(this.veilStrength)
    this.veil = new T.Mesh(new T.CylinderGeometry(718, 718, 254, 112, 1, true), mat)
    this.veil.renderOrder = -80
    const map = canvasMap(64, 64, c => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.24, '#fff')
      g.addColorStop(0.5, '#ffffffc5')
      g.addColorStop(0.65, '#ffffff42')
      g.addColorStop(1, '#fff0')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    })
    const particle = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide })
    this.points = new T.InstancedMesh(new T.PlaneGeometry(1, 1), particle, max)
    this.points.frustumCulled = false
    this.points.renderOrder = 4
    this.points.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(this.veil, this.peaks.mesh, this.points)
  }
  update(c: T.Camera, p: Point, y: number, t: number, climate: Climate, mist: T.FogExp2, sun: T.DirectionalLight) {
    const id = climate.region,
      f = climate.weight
    const a = climate.from === 4 ? 0 : climate.from,
      b = climate.to === 4 ? 0 : climate.to,
      u = climate.blend
    const tint = (tones: string[]) => this.tint.set(tones[a]).lerp(color.set(tones[b]), u)
    const w = id === 1 ? f : 0
    const preserve = (1 - climate.cloud * 0.71) * (1 - climate.dust)
    mist.color.lerp(tint(fogs[id]), f * preserve * 0.826)
    sun.color.lerp(tint(biomes[id]), f * (id === 1 ? 0.541 : 0.241))
    this.peaks.mat.opacity = w * (1 - climate.mist * 0.748 - climate.rain * 0.351)
    this.peaks.mat.color.copy(tint(['#ffbbb4', '#ecfaff', '#af86bd', '#5e5f95']))
    this.shower.update(p, t, climate)
    const vista = id >= 5 ? Math.max(0.58, scenicWeight(p)) : scenicWeight(p)
    mist.density =
      this.baseFog *
      (1 - vista * (id === 1 ? 0.696 : 0.604)) *
      (1 +
        f * [0, -0.099, -0.07, -0.085, 0.052, -0.137, -0.192][id] +
        climate.mist * (id === 4 ? 0.498 : 1.183) +
        climate.rain * 0.347 +
        climate.dust * 0.742)
    // Keep the clear-weather headlands visible above the sea. Mist, spray
    // and airborne sand can still close the sightline in bad weather.
    this.veilStrength.value = Math.min(
      0.98,
      0.195 + climate.cloud * 0.173 + climate.mist * 0.829 + climate.rain * 0.337 + climate.dust * 0.53
    )
    this.veil.position.copy(c.position)
    this.peaks.mesh.visible = w > 0.003
    if (this.peaks.mesh.visible)
      this.peaks.mesh.position.set(c.position.x * 0.87, Math.max(y - 18, 0) + vista * 41, c.position.z * 0.87 - 249)
    this.points.visible = f > 0.08 || climate.snow > 0.022 || climate.dust > 0.022
    if (!this.points.visible) return
    const snow = climate.snow > 0.022,
      desert = climate.dust > 0.032 || id === 2,
      city = id === 3,
      s = this.tiny,
      batch = this.points
    const fireflies = (id === 4 || id === 5) && climate.night > 0.093 && !snow
    if (id === 1 && !snow && !desert) {
      this.points.visible = false
      return
    }
    batch.material.color.set(
      snow
        ? '#fafdff'
        : desert
          ? '#ffdfa6'
          : city
            ? '#ffd2d7'
            : fireflies
              ? '#fff592'
              : id === 6
                ? '#ffbb90'
                : id === 5
                  ? '#fff5d1'
                  : '#ffe887'
    )
    batch.material.opacity = snow
      ? Math.min(1, climate.snow * 1.12)
      : desert
        ? 0.36 * Math.max(f, climate.dust)
        : (0.721 - 0.372 * climate.rain) * f * (id === 6 ? 0.32 : 0.83)
    if (fireflies) batch.material.color.multiplyScalar(3.16)
    const sx = snow ? 48 : 62,
      sz = sx,
      sy = snow ? 26 : city ? 16 : 9
    const count = snow
      ? Math.round(max * (0.27 + 0.73 * climate.snow))
      : desert
        ? Math.round(184 + climate.dust * 726)
        : city
          ? 77
          : 189
    let n = 0
    for (let i = 0; i < count; i++) {
      const [a, b, h, v, u] = this.seeds[i]
      const age = t * (0.61 + v * 0.4) + a * TAU
      const x = mod(a * sx - p.x + t * (desert ? 4.39 : 1.09) + 1.09 * Math.cos(age * 1.3), sx) - sx * 0.5
      const z = mod(b * sz - p.z + 1.21 * Math.sin(age * 0.927) + t * (city ? 0.819 : 0.34), sz) - sz * 0.5
      const r2 = x * x + z * z
      if (r2 > (0.49 * sx) ** 2) continue
      const py = snow
        ? mod(h * sy - t * (1.3 + v * 1.18) - y, sy) - 9
        : city
          ? mod(h * sy - age * 1.41, sy) - 3
          : mod(h * sy + Math.sin(age) * 0.373, sy) - 2
      const size =
        (0.047 + u * 0.106) *
        smooth(0.49 * sx, 0.34 * sx, Math.sqrt(r2)) *
        (fireflies ? 1.48 + 0.493 * Math.sin(age * 3.1) : 1)
      if (size < 0.011 || c.position.distanceToSquared(s.position.set(p.x + x, y + py, p.z + z)) < 2.39) continue
      s.quaternion.copy(c.quaternion)
      if (city) s.rotateZ(age * 1.85)
      s.scale.set(size * (desert ? 2.81 + climate.dust * 4.61 : 1), size * (snow ? 1.197 : city ? 0.553 : 1), 1)
      s.updateMatrix()
      batch.setMatrixAt(n++, s.matrix)
    }
    batch.count = n
    batch.instanceMatrix.needsUpdate = true
  }
}
