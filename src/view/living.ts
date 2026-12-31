import * as T from 'three/webgpu'
import { clamp, smooth, TAU, type Point, type V3 } from '../core/math'
import type { LivingSite } from '../core/living'
import type { ObjectMap } from '../core/objects'
import { Kit, matrix } from './kit'

export { livingModels, livingLights } from './living-gear'

// Ground contact diameters. These use the existing loose-object batches so
// the shading, equipment and lanterns disappear together when struck.
export const livingShadows = {
  livingSurf: 3.17,
  livingSail: 3.62,
  livingSled: 3.17,
  livingCanvas: 3.78,
  livingKoi: 0.98,
  livingCanoe: 3.52,
  livingHive: 2.15,
  livingLab: 2.75,
  livingPennant: 0.86,
  livingCooler: 1.55,
  livingSki: 2.06,
  livingWater: 1.91,
  livingLantern: 0.99,
  livingCamp: 3.66,
  livingFruit: 2.93,
  livingPanel: 3.01,
  livingParasol: 1.51,
  livingScope: 1.98,
  livingTea: 3.14,
  livingWindsock: 0.78,
}

const colours = ['#ff683a', '#5e94ff', '#f98923', '#dc2365', '#18c4c8', '#f3bd1d', '#ff472a']
const ivory = '#fff6dd',
  navy = '#252d50'

// Faceted cloth, canted outboard panels and a contrasting chevron are legible
// from either side of a road. The two halves share a raised centre batten.
function kite() {
  const k = new Kit()
  const nose: V3 = [0, 2.78, 0],
    keel: V3 = [0, -0.26, 0.71],
    twine: V3 = [0, -1.85, 0.12]
  for (const sign of [-1, 1]) {
    const wing: V3 = [sign * 3.42, -0.28, -0.39],
      point: V3 = [sign * 1.07, -1.65, -0.08]
    const inset: V3 = [sign * 2.62, 0.438, -0.27],
      mark: V3 = [sign * 2.14, 0.861, -0.228]
    k.tri(nose, mark, keel, ivory)
    k.tri(mark, inset, keel, navy)
    k.tri(wing, inset, keel, ivory)
    k.tri(wing, point, keel, navy)
    k.tri(point, twine, keel, ivory)
    k.beam('#423247', nose, wing, 0.077)
    k.beam(navy, wing, point, 0.062)
    k.beam(navy, point, twine, 0.065)
  }
  k.beam(navy, nose, keel, 0.057)
  return k.geometry()
}

function dynamic(g: T.BufferGeometry, count: number, scene: T.Scene) {
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const mesh = new T.InstancedMesh(g, material, count)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return mesh
}
function commit(mesh: T.InstancedMesh, n: number) {
  mesh.visible = n > 0
  mesh.count = n
  if (!n) return
  mesh.instanceMatrix.clearUpdateRanges()
  mesh.instanceMatrix.addUpdateRange(0, 16 * n)
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) {
    mesh.instanceColor.clearUpdateRanges()
    mesh.instanceColor.addUpdateRange(0, 3 * n)
    mesh.instanceColor.needsUpdate = true
  }
}

// Small animated silhouettes against the ground and sky. The discovery
// sites are separated by over 300 m, so one set of local actors suffices.
function localLife(scene: T.Scene) {
  const batch = (kit: Kit, n: number) => dynamic(kit.geometry(), n, scene)
  const bird = batch(
    new Kit()
      .ball(ivory, [0, 0, 0], [0.152, 0.163, 0.425])
      .ball(ivory, [0, 0.08, -0.324], [0.134, 0.127, 0.16])
      .beam('#fc9434', [0, 0.076, -0.385], [0, 0.04, -0.63], 0.083, 0.058)
      .tri([0, 0.075, 0.24], [-0.235, 0.133, 0.552], [0.235, 0.133, 0.552], navy),
    5
  )
  const wing = batch(
    new Kit()
      .quad([0, 0, -0.206], [0.712, 0, -0.204], [0.641, 0, 0.165], [0, 0, 0.224], ivory)
      .quad([0.712, 0, -0.204], [0.955, 0, -0.144], [0.887, 0, 0.14], [0.641, 0, 0.165], ivory, ivory, navy, navy)
      .tri([0.955, 0, -0.144], [1.241, 0, 0.168], [0.887, 0, 0.14], navy),
    10
  )
  const butterfly = batch(
    new Kit()
      .quad([0, 0, 0], [0.141, 0, -0.075], [0.236, 0, -0.07], [0.174, 0, 0.079], ivory)
      .tri([0.236, 0, -0.07], [0.24, 0, -0.168], [0.141, 0, -0.075], navy)
      .tri([0, 0, 0], [0.163, 0, 0.113], [0.059, 0, 0.133], ivory),
    30
  )
  const lantern = batch(
    new Kit()
      .tube(ivory, [0, 0, 0], 0.422, 0.326, 1.077, 8, [0, 0, 0], 0.53)
      .tube('#ff976b', [0, 0.575, 0], 0.277, 0.421, 0.11)
      .tube(navy, [0, -0.556, 0], 0.325, 0.331, 0.079)
      .beam('#ff9a33', [0, -0.562, 0], [0, -0.802, 0], 0.053),
    8
  )
  const pod = new Kit()
    .box('#f45c24', [0, 0, 0], [0.729, 0.347, 0.791])
    .box(ivory, [0, 0.124, 0], [0.821, 0.176, 0.857])
    .ball(navy, [0, -0.142, -0.379], [0.211, 0.202, 0.216])
    .ball('#58faf8', [0, -0.14, -0.533], [0.137, 0.122, 0.087])
  const arms: V3[] = []
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const edge: V3 = [i * 0.724, 0.132, j * 0.633]
      pod.beam(navy, [0, 0.001, 0], edge, 0.111)
      pod.tube(i < 0 ? '#ff4e24' : '#4effbb', edge, 0.099, 0.102, 0.282)
      arms.push([edge[0], 0.313, edge[2]])
    }
  const drone = batch(pod, 1)
  const rotor = batch(
    new Kit().box(navy, [0, 0, 0], [1.085, 0.044, 0.103]).box('#ff6131', [0.495, 0, 0], [0.12, 0.05, 0.112]),
    4
  )
  const root = new T.Matrix4(),
    joint = new T.Matrix4()
  const palette = ['#fffce9', '#bedfff', '#ec915c', '#ff6847', '#79c3b7', '#ffb92a', '#fffff1'].map(
    c => new T.Color(c)
  )
  return (q: LivingSite | undefined, d: number, t: number, night: number) => {
    let nb = 0,
      nw = 0,
      nf = 0,
      nl = 0,
      nd = 0,
      nr = 0
    if (q) {
      const region = q.region,
        k = smooth(144, 106, d)
      const lift = smooth(46, 6, d)
      const u = t + q.variant * 1.734
      if (region === 3) {
        // Floating paper lanterns. Fade each one separately before it loops.
        for (let i = 0; i < 8; i++) {
          const cycle = (u * 0.041 + i / 8) % 1,
            a = (TAU * i) / 8 + u * 0.134
          const size = k * smooth(0, 0.15, cycle) * smooth(1, 0.77, cycle) * (0.71 + night * 0.35)
          lantern.setMatrixAt(
            nl,
            matrix(
              [q.x + 6.5 * Math.sin(a), q.y + 3.5 + cycle * 9, q.z + 6.5 * Math.cos(a)],
              a,
              size,
              0.23 * Math.cos(u + i)
            )
          )
          lantern.setColorAt(nl++, palette[i % 2 ? 3 : 5])
        }
      } else if (region === 6) {
        // The survey camera tracks the weather station as it circles.
        const a = u * 0.491
        root.copy(
          matrix(
            [
              q.x + 4.68 * Math.sin(a),
              q.y + 4.196 + 0.486 * Math.cos(2 * a) + lift * 1.15,
              q.z + 4.68 * Math.cos(a),
            ],
            a,
            k,
            -0.16,
            0.097 * Math.sin(u)
          )
        )
        drone.setMatrixAt(nd++, root)
        for (const arm of arms) {
          rotor.setMatrixAt(
            nr++,
            joint
              .makeRotationY(u * 37 * arm[0])
              .setPosition(...arm)
              .premultiply(root)
          )
        }
      } else {
        // The flock banks on a tangent to the circle. Both wings turn on
        // their shared joint and lift together when a car passes underneath.
        const flowers = region === 5
        for (let j = 0; j < (flowers ? 15 : 5); j++) {
          const phi = flowers ? (TAU * j) / 15 + u * (0.249 + (j % 3) * 0.097) : u * 0.607 + j * 0.63
          const radius = flowers ? 5.22 + (j % 4) * 0.933 : 4.3 + j * 0.628
          const height = flowers ? 1.917 + lift * 1.527 : 3.862 + 0.229 * j + lift * 2.863
          const flap =
            Math.sin(u * (flowers ? 13.7 : 6.57) + j * 1.73) * (flowers ? 0.873 : 0.414) + (flowers ? 0.426 : 0.058)
          const size = flowers ? k * (0.74 + 0.43 * night) : k * (0.693 + 0.118 * Math.cos(j))
          root.copy(
            matrix(
              [
                q.x + radius * Math.cos(phi),
                q.y + height + 0.51 * Math.sin(phi * 3 + j),
                q.z + radius * Math.sin(phi),
              ],
              Math.PI - phi,
              size,
              0.083 * Math.sin(phi),
              0.198
            )
          )
          if (!flowers) {
            bird.setMatrixAt(nb, root)
            bird.setColorAt(nb++, palette[region])
          }
          for (let side = 0; side < 2; side++) {
            joint.makeRotationZ(side ? Math.PI - flap : flap).premultiply(root)
            if (flowers) {
              butterfly.setMatrixAt(nf, joint)
              butterfly.setColorAt(nf++, palette[(j % 3) + 2])
            } else {
              wing.setMatrixAt(nw, joint)
              wing.setColorAt(nw++, palette[region])
            }
          }
        }
      }
    }
    commit(bird, nb)
    commit(wing, nw)
    commit(butterfly, nf)
    commit(lantern, nl)
    commit(drone, nd)
    commit(rotor, nr)
  }
}

/** Two distant draw calls for kites and streamers, up to two more near the
 * closest site for local wildlife and activity. All phases use world time. */
export function livingMotion(scene: T.Scene, map: ObjectMap) {
  const sites = map.living
  const max = Math.max(1, sites.length)
  const wings = dynamic(kite(), max, scene)
  const ribbon = new Kit().box(ivory, [0, 0, 0], [1, 1, 1])
  const tails = dynamic(ribbon.geometry(), max * 12, scene)
  const life = localLife(scene)
  const tint = colours.map(c => new T.Color(c))
  const pale = new T.Color(0xfffcde)
  const roll = new T.Quaternion(),
    scale = new T.Vector3(),
    axis = new T.Vector3(0, 0, 1)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    mid = new T.Vector3(),
    du = new T.Vector3(),
    strip = new T.Matrix4()
  const anchor = new T.Matrix4()
  return {
    update(t: number, p: Point, night: number) {
      let nw = 0,
        nt = 0,
        nearest: LivingSite | undefined,
        near = 144
      for (let i = 0; i < sites.length; i++) {
        const q = sites[i]
        const sq = (p.x - q.x) ** 2 + (p.z - q.z) ** 2
        if (sq > 428 ** 2) continue
        const d = Math.sqrt(sq),
          k = clamp((428 - d) / 82)
        const u = t * 0.791 + i * 5.72,
          h = -q.h + 0.245 * Math.sin(0.984 * u)
        const x = q.x + Math.sin(0.924 * u) * 3.05,
          z = q.z + 2.26 * Math.cos(0.51 * u)
        const y = q.y + 13.4 + (q.region === 4 ? 4.6 : 0) + Math.sin(1.62 * u) * 1.17
        anchor.copy(matrix([x, y, z], h, k, -0.324 + 0.117 * Math.cos(u), 0.204 * Math.sin(u)))
        wings.setMatrixAt(nw, anchor)
        wings.setColorAt(nw++, tint[q.region])
        // Connect successive knots, so the ribbons stay attached even while
        // the kite banks. Only construct thin streamers where they are visible.
        if (d < 259) {
          const fade = clamp((259 - d) / 58)
          for (const s of [-1, 1]) {
            a.set(1.07 * s, -1.65, -0.08).applyMatrix4(anchor)
            for (let j = 1; j <= 6; j++) {
              const drift = u * 3 - j * 0.95 + s * 0.76
              b.set(
                s * (1.07 + j * 0.18) + Math.sin(drift) * 0.211 * j,
                -1.65 - j * 0.66 - 0.087 * Math.sin(drift),
                -0.08 - j * 0.525 + 0.07 * j * Math.cos(drift)
              ).applyMatrix4(anchor)
              du.subVectors(b, a)
              const len = du.length()
              roll.setFromUnitVectors(axis, du.normalize())
              mid.copy(a).lerp(b, 0.5)
              scale.set((0.217 - j * 0.008) * fade, 0.058 * fade, len + 0.027)
              tails.setMatrixAt(nt, strip.compose(mid, roll, scale))
              tails.setColorAt(nt++, j % 3 === 2 ? pale : tint[q.region])
              a.copy(b)
            }
          }
        }
        if (d < near) {
          near = d
          nearest = q
        }
      }
      commit(wings, nw)
      commit(tails, nt)
      life(nearest, near, t, night)
    },
  }
}
