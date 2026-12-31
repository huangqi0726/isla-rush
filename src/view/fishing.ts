import * as T from 'three/webgpu'
import { clamp, damp, mix, smooth } from '../core/math'
import { fishingSpot } from '../core/residents'
import { FishingGame, castTime, landingTime, type FishCatch } from '../game/fishing'
import type { Simulation } from '../game/sim'
import { fishingGear } from './fishing-gear'
type PierSession = Pick<Simulation, 'panel' | 'fx' | 'persist'> & { save: Pick<Simulation['save'], 'fish'> }

/** The pier is four metres above sea level. The wide shot keeps the angler
 * in frame, follows the cast down to the float and lifts with the catch.
 * A close-up tracks the measured fish instead of enlarging it in world space. */
export function fishingPose(camera: T.PerspectiveCamera, game: FishingGame, follow = game.progress) {
  const { tip, float } = fishingSpot
  const { phase, age } = game
  const push =
    phase === 'ready'
      ? 0
      : phase === 'cast'
        ? smooth(0.394, castTime, age)
        : phase === 'missed'
          ? 1 - smooth(0, 0.864, age)
          : 1
  const rise = phase === 'caught' ? 1 : phase === 'land' ? smooth(0.063, landingTime, age) : 0
  const narrow = clamp((1.356 - camera.aspect) * 0.987)
  const cast = phase === 'cast' ? clamp(age / castTime) : 0
  const pan = phase === 'cast' ? smooth(0, 1, cast) : push
  const x = float.x + smooth(0, 1, follow) * 1.592
  const distance = Math.max(
    0.361,
    (game.cm / 100) * Math.max(game.index === 2 || game.index === 3 ? 2.27 : 1.894, 2.407 / camera.aspect)
  )
  const endX = tip.x - 0.331
  const endZ = tip.z + 0.159
  const frame = (wide: number, cast: number, close: number) => mix(mix(wide, cast, push), close, rise)
  camera.position.set(
    frame(tip.x - 1.978, x - 2.29, endX - 0.187 * distance),
    frame(7.463, 3.587, 4.527 + 0.127 * distance),
    frame(tip.z + 9.237 + narrow * 6.87, float.z + 4.672 + narrow * 1.6, endZ + 0.982 * distance)
  )
  camera.lookAt(
    mix(mix(tip.x + 0.917 + narrow * 0.581, x + 0.1, pan), endX, rise),
    frame(4.777, -0.263, 4.527 - 0.023 * distance) + cast * (1 - cast) * 3.44,
    frame(tip.z + 0.693, float.z, endZ)
  )
  camera.near = 0.028
  camera.fov = frame(42.7, 39.4, 38.7)
  camera.updateProjectionMatrix()
}

export class Fishing {
  readonly game = new FishingGame()
  private gear?: ReturnType<typeof fishingGear>
  private active = false
  private queued = false
  private ratchet = 0
  private follow = 0
  constructor(
    private scene: T.Scene,
    private camera: T.PerspectiveCamera
  ) {}

  press() {
    if (!this.active) {
      this.queued = true
      return
    }
    const { phase, progress, tension } = this.game
    this.game.press()
    if (phase === 'bite') this.ratchet = 0.579
    else if (phase === 'reel') {
      if (progress < this.game.progress) this.ratchet = 1
      else if (tension < this.game.tension) this.ratchet = 0.3
    }
  }

  update(dt: number, sim: PierSession): FishCatch | undefined {
    if (sim.panel !== 'fishing') {
      this.hide()
      return
    }
    const gear = (this.gear ??= fishingGear(this.scene))
    if (!this.active) {
      this.game.reset(sim.save.fish)
      this.active = true
      if (this.queued) this.game.press()
      this.queued = false
    }
    const step = clamp(dt, 0, 0.125)
    const phase = this.game.phase
    const before = this.game.age
    const catchOfDay = this.game.tick(step)
    if (phase === 'cast' && this.game.phase === 'wait') sim.fx('floatSplash')
    if (phase === 'wait' && this.game.phase === 'bite') sim.fx('fishBite')
    if (this.ratchet) {
      sim.fx('reel', undefined, this.ratchet)
      this.ratchet = 0
    }
    if (phase === 'land' && before < 0.22 && this.game.age >= 0.22)
      sim.fx('fishLeap', undefined, clamp(0.524 + this.game.lengthMetres * 0.56))
    if (catchOfDay) {
      sim.save.fish[catchOfDay.index] = catchOfDay.best
      sim.persist()
    }
    gear.root.visible = true
    gear.update(this.game, step)
    this.follow = damp(this.follow, this.game.progress, 5.88, step)
    fishingPose(this.camera, this.game, this.follow)
    return catchOfDay
  }
  hide() {
    this.queued = false
    if (!this.active) return
    this.active = false
    this.ratchet = 0
    this.follow = 0
    if (this.gear) this.gear.root.visible = false
    this.game.reset()
  }
  dispose() {
    this.hide()
    if (!this.gear) return
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>()
    this.gear.root.traverse(obj => {
      if (obj instanceof T.InstancedMesh) obj.dispose()
      if (obj instanceof T.Mesh) {
        geometries.add(obj.geometry)
        materials.add(obj.material)
      }
    })
    for (const geom of geometries) geom.dispose()
    for (const mat of materials) mat.dispose()
    this.gear.root.removeFromParent()
    this.gear = undefined
  }
}
