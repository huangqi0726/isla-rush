import * as T from 'three/webgpu'
import { mix, smooth, TAU, type V3 } from '../core/math'
import { citizens, fishingSpot } from '../core/residents'
import { Kit, axisZ } from './kit'

const ink = '#2e3241',
  coral = '#f14c23',
  amber = '#ffc349',
  white = '#fff3da'

// The blank runs along +Z, from the grip at zero to the final eyelet at 1.
// The last vertex on its centreline is also the hand-off to the fishing game.
function rod() {
  const k = new Kit()
  const at = (u: number): V3 => [0, Math.sin(Math.PI * u) * 0.096, u]
  k.beam('#a16038', [0, -0.019, -0.103], at(0.111), 0.049)
  for (let j = 0; j < 12; j++) {
    const u = j / 12,
      v = (j + 1) / 12
    k.beam(j % 4 === 0 ? '#d36b22' : ink, at(u), at(v), 0.031 - 0.021 * u)
    if (j % 2 === 1) k.beam(amber, at(v - 0.011), at(v), 0.034 - 0.018 * u)
  }
  k.beam(coral, at(0.979), at(1), 0.017)
  k.tube(ink, [0, -0.079, 0.04], 0.06, 0.061, 0.091, 8, [0, 0, Math.PI / 2])
  k.tube(amber, [0, -0.08, 0.04], 0.046, 0.046, 0.104, 8, [0, 0, Math.PI / 2])
  return k.mesh()
}

/** The angler casts every 17 seconds. Let the float lag the tip during
 * retrieval, travel in an arc, then bob at its original deep-water point. */
export function castMotion(t: number, rest: boolean) {
  const u = t % 17
  const load = rest ? 0 : smooth(11.5, 13.7, u) * smooth(14.38, 13.7, u)
  const cast = rest ? 0 : smooth(13.67, 14.38, u) * smooth(15.41, 14.38, u)
  const flight = smooth(13.71, 14.88, u)
  const pull = rest ? 0 : smooth(11.5, 13.71, u) * (1 - flight)
  const air = rest ? 0 : flight * (1 - flight) * 4
  return { load, cast, pull, air }
}

export function fishingGear(scene: T.Scene) {
  const group = new T.Group(),
    lineGear = new T.Group()
  group.name = 'pier-rod'
  lineGear.name = 'angler-line'
  const pole = rod()
  const line = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#e6f6f7' }), 9)
  line.instanceMatrix.setUsage(T.DynamicDrawUsage)
  line.frustumCulled = false
  const float = new Kit()
    .ball(coral, [0, 0.042, 0], [0.088, 0.155, 0.088])
    .tube(white, [0, 0.061, 0], 0.087, 0.088, 0.044, 8)
    .tube(ink, [0, 0.183, 0], 0.013, 0.019, 0.177, 6)
    .tube(amber, [0, 0.279, 0], 0.021, 0.022, 0.087, 6)
    .mesh()
  const wake = new Kit()
  const point = (a: number, r: number): V3 => [Math.cos(a) * r, 0, Math.sin(a) * r]
  for (let i = 0; i < 22; i++) {
    if (i % 5 === 1) continue
    const a = (i * TAU) / 22,
      b = ((i + 0.937) * TAU) / 22
    wake.quad(point(a, 0.958), point(a, 1), point(b, 1), point(b, 0.958), '#cbfffe')
  }
  const ring = wake.mesh(undefined, false)
  lineGear.add(line, float, ring)
  scene.add(group)
  group.add(pole, lineGear)
  const start = new T.Vector3(),
    end = new T.Vector3(),
    dir = new T.Vector3()
  const prev = new T.Vector3(),
    next = new T.Vector3(),
    mid = new T.Vector3()
  const scale = new T.Vector3(),
    quat = new T.Quaternion(),
    matrix = new T.Matrix4()
  const { tip, float: landing } = fishingSpot
  const pier = citizens[0].pose
  const rest = new Kit()
  rest.tube(ink, [0, 0.439, 0], 0.023, 0.038, 0.902, 7)
  rest.tube(amber, [0, 0.873, 0], 0.065, 0.049, 0.083, 8)
  for (const s of [-1, 1]) rest.beam(ink, [0, 0.897, 0], [s * 0.064, 0.946, 0], 0.019)
  const socket = rest.mesh()
  socket.position.set(pier.x - 0.436, 4.484, pier.z - 0.641)
  group.add(socket)
  group.visible = false
  return {
    hide() {
      group.visible = false
    },
    update(t: number, hand: T.Vector3, chat: boolean, player: boolean) {
      group.visible = true
      const { load, cast, pull, air } = castMotion(t, chat || player)
      if (chat) start.set(socket.position.x, 5.41, socket.position.z)
      else start.copy(hand)
      end.set(
        tip.x + 2.202 * load - 0.239 * cast,
        tip.y + 1.834 * load - 0.862 * cast,
        tip.z + 0.675 * load - 0.046 * cast
      )
      dir.subVectors(end, start)
      pole.position.copy(start)
      pole.scale.z = dir.length()
      pole.quaternion.setFromUnitVectors(axisZ, dir.normalize())
      lineGear.visible = !player
      if (player) return
      const x = mix(landing.x, pier.x - 2.17, pull),
        z = mix(landing.z, pier.z - 0.83, pull)
      const y = 0.078 + 0.041 * Math.sin(t * 2.84) + 5.622 * pull + 4.336 * air
      float.position.set(x, y, z)
      float.rotation.z = 0.173 * Math.sin(t * 1.81) + air * 0.71
      ring.visible = y < 0.19
      ring.position.set(x, 0.077, z)
      ring.scale.setScalar(0.25 + 0.19 * (1 + Math.cos(t * 3.12)))
      prev.copy(end)
      for (let j = 1; j <= line.count; j++) {
        const u = j / line.count
        next.set(mix(end.x, x, u), mix(end.y, y + 0.251, u) - u * (1 - u) * (0.68 + air * 1.11), mix(end.z, z, u))
        dir.subVectors(next, prev)
        scale.set(0.009, 0.009, dir.length() + 0.002)
        mid.copy(next).lerp(prev, 0.5)
        quat.setFromUnitVectors(axisZ, dir.normalize())
        line.setMatrixAt(j - 1, matrix.compose(mid, quat, scale))
        prev.copy(next)
      }
      line.instanceMatrix.needsUpdate = true
    },
  }
}
