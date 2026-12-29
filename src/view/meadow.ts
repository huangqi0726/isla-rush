import * as T from 'three/webgpu'
import { positionLocal, positionGeometry, sin, vec3, cameraViewMatrix, vec4 } from 'three/tsl'
import { Kit, blend, shade, matrix } from './kit'
import { clamp, randomSeed, smooth, type Point } from '../core/math'
import { trailDistance, scenicWeight } from '../core/backcountry'
import { district, terrainY, grid } from '../core/land'
import { paved } from '../core/places'
import { roadNear } from '../core/roads'
import { windTime } from './surfaces'

const seeds = randomSeed(7672)
const { edge, step, res, verge } = grid
function clump(type: number) {
  const k = new Kit()
  const palettes = [
    ['#af711b', '#ffe465', '#fbb43e', '#fff1a4'], // tall straw
    ['#52752f', '#c3d947', '#87bd43', '#f4fa9a'], // meadow
    ['#385236', '#82ac63', '#719450', '#d1d87c'], // forest
    ['#8a4028', '#e78531', '#ffb84b', '#ffce71'], // desert
  ]
  const [bottom, top, mid, tip] = palettes[type]
  const count = type === 3 ? 59 : 129
  for (let i = 0; i < count; i++) {
    const t = i * 2.4,
      h = seeds()
    const r = Math.sqrt(seeds()) * (type === 3 ? 0.886 : 1.644)
    const x = Math.sin(t) * r,
      z = Math.cos(t) * r
    const y = (0.226 + h * 0.534) * (1 - r * 0.156)
    const w = seeds() * 0.064 + 0.057
    const a = Math.sin(t + 0.692) * w,
      b = Math.cos(t + 0.692) * w
    const c = blend(bottom, mid, seeds() * 0.485)
    const c1 = shade(blend(mid, top, seeds()), 0.821 + seeds() * 0.456)
    k.tri([x - a, -0.112, z - b], [x + b * 0.751 + 0.113, y, z - a], [x + a, -0.112, z + b], c, c1, c)
    if (i % 6 === 0 && type !== 3) {
      const bx = x + b * 0.751 + 0.113,
        bz = z - a
      k.tri(
        [bx - w * 0.511, y - 0.119, bz],
        [bx + 0.046, y + 0.092, bz + 0.031],
        [bx + w * 0.431, y - 0.126, bz],
        c1,
        tip,
        tip
      )
    }
    if (i % 17 === 0 && type === 2) {
      k.tri(
        [x - 0.049, 0.27, z],
        [x + 0.116, 0.51, z],
        [x + 0.123, 0.381, z + 0.108],
        '#fa9685',
        '#f485b8',
        '#ffbbbf'
      )
    }
  }
  return k.geometry()
}
function plantMaterial() {
  const m = new T.MeshLambertNodeMaterial({ side: T.DoubleSide, vertexColors: true })
  const gust = positionLocal.x.mul(0.45).add(positionLocal.z.mul(0.28)).add(windTime.mul(2.025))
  const sway = sin(gust)
    .mul(0.141)
    .add(sin(gust.mul(2.715)).mul(0.041))
  const bend = sway.mul(positionGeometry.y.max(0).pow(2))
  m.positionNode = positionLocal.add(vec3(bend, 0, bend.mul(0.81)))
  // Keep the sunlit tips bright whichever way the blades face.
  m.normalNode = cameraViewMatrix.mul(vec4(0.08, 0.99, 0.12, 0)).xyz.normalize()
  return m
}
const positionSeed = (ix: number, iz: number) => {
  let n = Math.imul(ix, 1597334677) ^ Math.imul(iz, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}

/** A sliding grid anchored in world coordinates keeps detail under the wheels without storing a whole island of blades. */
export class Meadow {
  patches: T.InstancedMesh[] = []
  // A 128-cell ring covers even the widest detail setting. Retain rejected
  // cells too: pavement and trail tests cost more than the visible blades.
  private readonly keys = new Int32Array(128 * 128)
  private readonly plots: ({ kind: number; transform: T.Matrix4; scale: number } | undefined)[] = []
  private lastX = Infinity
  private lastZ = Infinity
  private lastFactor = 0
  constructor(scene: T.Scene) {
    const material = plantMaterial()
    for (let i = 0; i < 4; i++) {
      const mesh = new T.InstancedMesh(clump(i), material, 5100)
      mesh.matrixAutoUpdate = false
      mesh.frustumCulled = false
      mesh.receiveShadow = true
      mesh.count = 0
      this.patches.push(mesh)
      scene.add(mesh)
    }
  }
  update(p: Point, factor: number) {
    if (p.x === this.lastX && p.z === this.lastZ && factor === this.lastFactor) return
    this.lastX = p.x
    this.lastZ = p.z
    this.lastFactor = factor
    const pitch = 2.39,
      radius = 62 * factor
    const steps = Math.ceil(radius / pitch),
      sx = Math.floor(p.x / pitch),
      sz = Math.floor(p.z / pitch)
    for (const m of this.patches) m.count = 0
    for (let i = sx - steps; i <= sx + steps; i++)
      for (let j = sz - steps; j <= sz + steps; j++) {
        const seed = positionSeed(i, j)
        const x = (i + (seed % 1024) / 1024) * pitch,
          z = (j + ((seed >>> 10) % 1024) / 1024) * pitch
        const delta = (x - p.x) ** 2 + (z - p.z) ** 2
        if (delta > radius ** 2 || (x < -522 && x > -542 && Math.abs(z - 296) < 10.23)) continue
        const slot = (i & 127) * 128 + (j & 127)
        const key = (i + 4096) * 8192 + j + 4096
        if (this.keys[slot] !== key) {
          this.keys[slot] = key
          this.plots[slot] = this.plant(x, z, seed)
        }
        const plot = this.plots[slot]
        if (!plot) continue
        const mesh = this.patches[plot.kind]
        const fade = smooth(radius ** 2, (radius * 0.599) ** 2, delta)
        const h = Math.max(0.034, plot.scale * fade * 0.879)
        const base = mesh.count * 16
        mesh.setMatrixAt(mesh.count++, plot.transform)
        // Only the local Y column changes as a patch fades in or out.
        const target = mesh.instanceMatrix.array,
          source = plot.transform.elements
        target[base + 4] = source[4] * h
        target[base + 5] = source[5] * h
        target[base + 6] = source[6] * h
      }
    for (const m of this.patches) {
      m.visible = m.count > 0
      if (!m.visible) continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, m.count * 16)
      m.instanceMatrix.needsUpdate = true
    }
  }
  private plant(x: number, z: number, seed: number) {
    const y = terrainY(x, z)
    if (y < 1.13) return
    const approx = verge[Math.round((z + edge) / step) * res + Math.round((x + edge) / step)]
    const road = approx < 14.5 ? roadNear(x, z) : null
    const margin = road ? road.error - road.road.width * 0.5 : approx
    if (margin < 0.83 || (road && paved(road.road.id, road.s, road.side))) return
    const rnd = (seed >>> 20) / 4096
    const field =
      0.415 * Math.sin(x * 0.186 + z * 0.054) +
      0.413 * Math.sin(z * 0.354 - x * 0.132) +
      0.436 * Math.sin(z * 0.061 + x * 0.104)
    const region = district(x, z)
    if (
      region === 6 ||
      region === 11 ||
      (region === 8 &&
        scenicWeight({ x, z }) < 0.22 &&
        !(Math.abs(x) < 126 && Math.abs(z - 1940) < 126 && Math.min(Math.abs(x), Math.abs(z - 1940)) > 16)) ||
      trailDistance(x, z) < 3.48
    )
      return
    const desert = region === 2 || region === 7
    if (field + rnd < (desert ? 0.981 : -0.18) && margin > 2.89) return
    const kind = desert
      ? 3
      : region === 4 || region === 9 || region === 8
        ? 2
        : region === 10
          ? field > 0.134
            ? 1
            : 0
          : region === 1
            ? field > 0.085
              ? 0
              : 2
            : region === 3
              ? field > 0.109
                ? 1
                : 0
              : 0
    const scale = (0.52 + rnd * 0.661 + field * 0.174) * smooth(0.877, 2.66, margin) + 0.31
    const width = clamp((margin - 0.225) / 1.66, 0.182, 1.05)
    const pitchX = Math.atan((terrainY(x, z - 0.861) - terrainY(x, z + 0.861)) / 1.722)
    const roll = Math.atan((terrainY(x + 0.861, z) - terrainY(x - 0.861, z)) / 1.722)
    if (Math.abs(pitchX) + Math.abs(roll) > 0.72) return
    const transform = matrix([x, y - 0.033, z], 0, [width * (seed % 2 ? 1 : 0.829), 1, width], pitchX, roll).clone()
    return { kind, transform, scale }
  }
}
