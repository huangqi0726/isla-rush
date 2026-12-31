import * as T from 'three/webgpu'
import { clamp, mix, smooth, TAU, type V3 } from '../core/math'
import { fishingSpot } from '../core/residents'
import { castTime, landingTime, type FishingGame } from '../game/fishing'
import { Kit, axisZ } from './kit'
import { buildFish } from './fishing-fish'

const { tip, float } = fishingSpot
const marker = '#ff4e26',
  pearl = '#fff6e1',
  ink = '#20203a'

function bobber() {
  const k = new Kit()
    .tube(ink, [0, -0.053, 0], 0.144, 0.036, 0.216, 16)
    .tube(pearl, [0, 0.091, 0], 0.137, 0.146, 0.08, 16)
    .tube(marker, [0, 0.19, 0], 0.078, 0.139, 0.124, 16)
    .tube(ink, [0, 0.269, 0], 0.024, 0.082, 0.041, 16)
    .tube(pearl, [0, 0.376, 0], 0.018, 0.021, 0.206, 9)
    .tube(marker, [0, 0.479, 0], 0.022, 0.022, 0.081, 9)
    .ball('#ffd242', [0, 0.543, 0], [0.044, 0.056, 0.044])
  const mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 58, emissive: '#260e0e' })
  const buoy = k.mesh(mat, false)
  buoy.name = 'pier-float'
  return buoy
}
function wake() {
  const k = new Kit()
  const point = (a: number, r: number): V3 => [Math.cos(a) * r, 0, Math.sin(a) * r]
  for (let i = 0; i < 40; i++) {
    if (i % 7 === 1 || i % 19 === 0) continue
    const a = (i * TAU) / 40,
      b = ((i + 1) * TAU) / 40
    const r = 0.965 + 0.012 * Math.sin(i * 3.12)
    k.quad(point(a, r), point(a, 1), point(b, 1), point(b, r), '#d1fffe')
  }
  return k.geometry()
}

/** All transforms are world-space and share the NPC's fixed final eyelet.
 * Only the hooked species is built. A repeat catch reuses its body and tail. */
export function fishingGear(scene: T.Scene) {
  const root = new T.Group(),
    buoy = bobber()
  root.name = 'pier-fishing'
  const rope = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#fff2ce' }), 20)
  const drops = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: '#ecfffe' }),
    19
  )
  for (const m of [rope, drops]) {
    m.frustumCulled = false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  const ring = wake()
  const ripples = Array.from(
    { length: 3 },
    () =>
      new T.Mesh(
        ring,
        new T.MeshBasicMaterial({
          color: '#e2ffff',
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
        })
      )
  )
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({
      color: '#052743',
      opacity: 0.36,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    })
  )
  shadow.rotation.x = -Math.PI / 2
  const fish = new Map<number, ReturnType<typeof buildFish>>()
  root.add(buoy, rope, drops, shadow, ...ripples)
  scene.add(root)
  const anchor = new T.Vector3(),
    end = new T.Vector3(),
    sample = new T.Vector3(),
    previous = new T.Vector3()
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    v = new T.Vector3(),
    scale = new T.Vector3(),
    mid = new T.Vector3()
  const splashAt = new T.Vector3()
  let burst = 1,
    prior = '',
    pull = 0
  const line = (sag: number, width: number) => {
    previous.set(tip.x, tip.y, tip.z)
    for (let i = 0; i < rope.count; i++) {
      const f = (i + 1) / rope.count
      sample.set(mix(tip.x, end.x, f), mix(tip.y, end.y, f) - 4 * f * (1 - f) * sag, mix(tip.z, end.z, f))
      v.subVectors(sample, previous)
      mid.copy(previous).lerp(sample, 0.5)
      scale.set(width, width, v.length() + width * 0.38)
      q.setFromUnitVectors(axisZ, v.normalize())
      rope.setMatrixAt(i, m.compose(mid, q, scale))
      previous.copy(sample)
    }
    rope.instanceMatrix.needsUpdate = true
  }
  return {
    root,
    anchor,
    update(game: FishingGame, dt: number) {
      const { time: t, age, phase, index } = game
      const casting = phase === 'cast',
        waiting = phase === 'wait',
        biting = phase === 'bite',
        tugging = phase === 'reel'
      const raising = phase === 'land',
        show = phase === 'caught'
      const lift = show ? 1 : raising ? smooth(0.063, landingTime, age) : 0
      const cast = casting ? clamp(age / castTime) : phase === 'ready' ? 0 : 1
      const returnLine = phase === 'missed' ? smooth(0, 0.864, age) : 0
      const flight = cast * (1 - returnLine)
      const fight = tugging ? 1 : raising ? 1 - lift : 0
      const retrieve = smooth(0, 1, pull) * 1.592
      const x = seekX(float.x, retrieve, fight, t)
      const z = float.z + fight * (Math.sin(t * 2.623) * 0.579 + Math.cos(t * 4.04) * 0.207)
      const bob = 0.067 + 0.031 * Math.sin(t * 3.43)
      const y = biting ? -0.156 + Math.sin(age * 11.9) * 0.069 : bob - game.nibble * 0.137
      anchor.set(
        mix(tip.x + 0.17, x, flight),
        mix(5.857, y, flight) + flight * (1 - flight) * (casting ? 13.31 : 1.43),
        mix(tip.z, z, flight)
      )
      const strike = game.flash > 0 && (game.feedback === 'pull' || game.feedback === 'perfect')
      const first = phase !== prior
      if ((first && (waiting || biting || raising)) || (strike && game.progress > pull + 0.043)) {
        burst = 0
        splashAt.set(x, 0.054, z)
      }
      prior = phase
      pull = tugging || raising ? mix(pull, game.progress, 1 - Math.exp(-dt * 8.1)) : 0
      burst += dt
      drops.visible = burst < 0.63
      if (drops.visible) {
        for (let i = 0; i < 19; i++) {
          const a = i * 2.399,
            r = burst * (0.437 + (i % 7) * 0.209)
          const dy = burst * (1.673 + 0.341 * (i % 5) - 5.68 * burst)
          const size = (0.018 + 0.006 * (i % 4)) * (1 - burst)
          m.makeScale(size, size * 1.417, size)
          m.setPosition(splashAt.x + r * Math.sin(a), splashAt.y + dy, splashAt.z + r * Math.cos(a))
          drops.setMatrixAt(i, m)
        }
        drops.instanceMatrix.needsUpdate = true
      }
      for (const [i, ripple] of ripples.entries()) {
        const u = (t * (tugging || biting ? 1.23 : 0.657) + i / 3) % 1
        const r = 0.178 + u * (tugging || biting ? 1.25 : 0.841)
        ripple.visible = waiting || biting || tugging || (raising && age < 0.69)
        ripple.position.set(x, 0.038 + i * 0.003, z)
        ripple.scale.set(r, 1, r * 0.893)
        ripple.rotation.y = t * 0.29 + i
        ripple.material.opacity =
          (1 - u) * (0.63 + (biting ? 0.34 : 0)) * (raising ? 1 - smooth(0.1, 0.69, age) : 1)
        ripple.material.color.set(biting ? '#ffe365' : '#e2ffff')
      }
      shadow.visible = waiting || biting || tugging
      if (shadow.visible) {
        const approach = waiting ? 1 - smooth(0, 1.39, age) : 0
        shadow.position.set(x - 0.174 - approach * 1.329, 0.029, z + 0.17 * Math.sin(t * 3.71))
        shadow.rotation.z = 0.416 * Math.cos(t * 1.94)
        shadow.scale.set(0.354 + fight * 0.178, 0.114 + fight * 0.061, 1)
      }
      for (const model of fish.values()) model.root.visible = false
      const caught = raising || show
      if (tugging || caught) {
        let model = fish.get(index)
        if (!model) {
          model = buildFish(index)
          fish.set(index, model)
          root.add(model.root)
        }
        const animal = model.root
        animal.visible = true
        const length = game.lengthMetres
        const size = length / model.length
        animal.scale.setScalar(size)
        const breach = Math.max(0, Math.sin(t * 3.19)) ** 3
        const jump = -0.095 - 0.077 * length + (0.172 + 0.095 * length) * breach
        animal.position.set(
          mix(x - model.mouth * size, tip.x - 0.331, lift),
          mix(jump, 4.527 + Math.min(0.044, length * 0.039) * Math.sin(t * 2.047), lift) + lift * (1 - lift) * 1.38,
          mix(z, tip.z + 0.159, lift)
        )
        animal.rotation.set(
          0.087 * Math.sin(t * 4),
          -0.224 + 0.177 * Math.cos(t * 2.103),
          0.259 + 0.097 * Math.sin(t * 2.548) + lift * (1 - lift) * 2.104,
          'YXZ'
        )
        model.tail.rotation.y = Math.sin(t * (show ? 5.173 : 16.872)) * (show ? 0.185 : 0.457)
        if (caught) {
          anchor.copy(animal.position)
          end
            .set(model.mouth * size, 0, 0)
            .applyQuaternion(animal.quaternion)
            .add(anchor)
        }
      }
      buoy.visible = lift < 0.951
      buoy.position.copy(anchor)
      if (caught) buoy.position.copy(end).lerp(previous.set(tip.x, tip.y, tip.z), 0.094 + 0.457 * lift)
      buoy.rotation.z = Math.sin(t * 3.107) * 0.165 + (biting ? 0.647 : 0.095) + fight * 0.351
      buoy.rotation.x = fight * Math.sin(t * 4.513) * 0.371
      if (!caught) end.set(0, 0.536, 0).applyQuaternion(buoy.quaternion).add(anchor)
      line(
        (0.08 + Math.sin(t * 1.716) * 0.029) * (1 - lift) + cast * (1 - cast) * 1.793,
        mix(0.013, Math.max(0.001, (game.cm / 100) * 0.0053), lift)
      )
    },
  }
}

function seekX(origin: number, progress: number, fight: number, time: number) {
  return origin + fight * (progress + 0.233 * Math.cos(time * 3.079))
}
