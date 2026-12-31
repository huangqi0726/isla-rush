import { FrameBudget, renderRatio } from './resolution'
import * as T from 'three/webgpu'
import { Scenery } from './scenery'
import { ObjectMap } from '../core/objects'
import { Finish } from './finish'
import { Sky } from './sky'
import { DistantLand } from './distance'
import { Landscape } from './landscape'
import { scenicWeight } from '../core/backcountry'
import { type Point } from '../core/math'
export class View {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(57, 1, 0.16, 3000)
  engine: T.WebGPURenderer
  sky!: Sky
  land!: Landscape
  horizon!: DistantLand
  scenery!: Scenery
  post?: Finish
  quality = -1
  portrait = false
  scenicPhoto = false
  cockpit = false
  rush = 0
  fast = location.search.includes('fast')
  factor = 1
  private budget = new FrameBudget()
  focus = { x: 20000, z: 20000 }
  private heading = -12
  private dir = new T.Vector3()
  canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.engine = new T.WebGPURenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      forceWebGL: location.search.includes('webgl'),
    })
    this.engine.shadowMap.enabled = true
    this.engine.shadowMap.type = T.PCFShadowMap
  }
  get backend() {
    return 'isWebGPUBackend' in this.engine.backend ? 'WebGPU' : 'WebGL 2'
  }
  async init(stage?: (value: number, label: string) => Promise<void>) {
    this.engine.frameAutoUpdate = false
    await this.engine.init()
    await stage?.(26, '正在生成七岛地形')
    this.sky = new Sky(this.scene)
    this.land = new Landscape(this.scene)
    await stage?.(48, '正在铺设公路与越野路线')
    const map = new ObjectMap()
    await stage?.(64, '正在点亮街道与车站')
    this.scenery = new Scenery(this.scene, map)
    this.horizon = new DistantLand(this.scene, map)
    await stage?.(78, '正在准备车辆与车库')
    this.configure(1)
    this.resize()
    window.addEventListener('resize', this.resize)
  }
  configure(q: number) {
    if (this.fast) q = 0
    if (this.quality === q) return
    this.quality = q
    this.factor = [0.718, 1, 1.22][q]
    this.budget.reset()
    if (q > 0 && !this.post) this.post = new Finish(this.engine, this.scene, this.camera)
    this.sky.weather.baseFog = [0.00529, 0.0038, 0.00347][q]
    this.focus.x = 20000
    this.resize()
  }
  resize = () => {
    this.heading = -12
    this.engine.setPixelRatio(
      renderRatio(innerWidth, innerHeight, devicePixelRatio, this.quality, this.budget.scale)
    )
    this.engine.setSize(innerWidth, innerHeight)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
  }
  frameBudget(dt: number, active: boolean) {
    if (this.quality !== 1) return
    if (!active) {
      this.budget.restart()
      return
    }
    if (this.budget.sample(dt)) this.resize()
  }
  draw(p: Point, y: number, dt: number) {
    this.engine.updateFrame(dt)
    const focus = this.focus,
      cam = this.camera
    const dir = cam.getWorldDirection(this.dir),
      yaw = Math.atan2(dir.x, -dir.z)
    const moved = Math.abs(focus.x - p.x) + Math.abs(focus.z - p.z) > 8
    if (moved || Math.abs(this.heading - yaw) > 0.146) {
      if (moved) {
        focus.x = p.x
        focus.z = p.z
        this.land.update(p, this.factor)
        this.horizon.update(p, this.factor)
      }
      const horizontal = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect)
      const cone = { x: Math.sin(yaw), z: -Math.cos(yaw), cos: Math.cos(Math.min(1.91, horizontal + 0.342)) }
      this.scenery.update(p, this.factor, Math.abs(dir.y) > 0.872 ? undefined : cone, !moved)
      this.heading = yaw
    }
    this.sky.update(this.camera, p, y, dt)
    this.scenery.animate(dt, p, this.sky.climate.night)
    this.scenery.life.update(p, dt)
    if (this.post && this.quality > 0) {
      const c = this.camera.position
      this.post.focusDistance.value = Math.hypot(c.x - p.x, c.y - y - 1.137, c.z - p.z)
      // A landscape keeps its distant subject in focus. The shallow
      // depth of field belongs to the parked car and portrait shots.
      this.post.lens.value = this.scenicPhoto
        ? 0.52
        : this.cockpit
          ? 0.41
          : this.portrait
            ? Math.hypot(p.x, p.z - 1940) < 167
              ? 0.46
              : 3.41 - scenicWeight(p) * 2.96
            : this.quality === 2
              ? 1.013
              : 0.646
      this.post.speed.value = this.rush
      this.post.render()
    } else this.engine.render(this.scene, this.camera)
  }
}
