import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { type V3, type Point, gridKey } from '../core/math'

export type Paint = string | number | T.Color
const colors = new Map<Paint, T.Color>()
export function color(c: Paint) {
  if (typeof c === 'object') return c
  if (!colors.has(c)) colors.set(c, new T.Color(c))
  return colors.get(c)!
}
export function shade(c: Paint, f: number) {
  return color(c).clone().multiplyScalar(f)
}
export function blend(c: Paint, d: Paint, f: number) {
  return color(c).clone().lerp(color(d), f)
}
export const solids = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
export const matte = new T.MeshLambertMaterial({ vertexColors: true, side: T.FrontSide })
export const unlit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const box = new T.BoxGeometry()
const cache = new Map<string, T.BufferGeometry>()
function cached(key: string, fn: () => T.BufferGeometry) {
  if (!cache.has(key)) cache.set(key, fn())
  return cache.get(key)!
}
const zero: V3 = [0, 0, 0],
  unit: V3 = [1, 1, 1]
const temp = new T.Object3D(),
  normalMat = new T.Matrix3()
const v = new T.Vector3(),
  n = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3()
const eul = new T.Euler()
export const axisY = new T.Vector3(0, 1, 0)
export const axisZ = new T.Vector3(0, 0, 1)
const mat = new T.Matrix4()

/** Merge the many small, flat-coloured parts of a toy into a single draw call. */
export class Kit {
  p: number[] = []
  n: number[] = []
  c: number[] = []
  private vert(p: V3, m: T.Vector3, c: Paint) {
    const col = color(c)
    this.p.push(p[0], p[1], p[2])
    this.n.push(m.x, m.y, m.z)
    this.c.push(col.r, col.g, col.b)
  }
  tri(a0: V3, b0: V3, c0: V3, c: Paint, d: Paint = c, e: Paint = c) {
    a.set(b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2])
    b.set(c0[0] - a0[0], c0[1] - a0[1], c0[2] - a0[2])
    n.crossVectors(a, b).normalize()
    this.vert(a0, n, c)
    this.vert(b0, n, d)
    this.vert(c0, n, e)
    return this
  }
  quad(p: V3, q: V3, r: V3, s: V3, c: Paint, d: Paint = c, e: Paint = c, f: Paint = c) {
    return this.tri(p, q, r, c, d, e).tri(p, r, s, c, e, f)
  }
  geom(
    g: T.BufferGeometry,
    c: Paint | undefined,
    pos: V3 = zero,
    dim: V3 = unit,
    rot: V3 | T.Quaternion = zero,
    fade = 0
  ) {
    const col = c !== undefined ? color(c) : null
    temp.position.set(...pos)
    temp.scale.set(...dim)
    if (Array.isArray(rot)) temp.rotation.set(...rot, 'YXZ')
    else temp.quaternion.copy(rot)
    temp.updateMatrix()
    const m = temp.matrix
    normalMat.getNormalMatrix(m)
    const pt = g.getAttribute('position'),
      nm = g.getAttribute('normal'),
      co = g.getAttribute('color'),
      idx = g.index
    const len = idx ? idx.count : pt.count
    for (let k = 0; k < len; k++) {
      const i = idx ? idx.getX(k) : k
      v.fromBufferAttribute(pt, i)
      const f = fade ? 1 + fade * (v.y - 0.5) : 1
      v.applyMatrix4(m)
      n.fromBufferAttribute(nm, i).applyMatrix3(normalMat).normalize()
      this.p.push(v.x, v.y, v.z)
      this.n.push(n.x, n.y, n.z)
      if (col) this.c.push(col.r * f, col.g * f, col.b * f)
      else this.c.push(co.getX(i) * f, co.getY(i) * f, co.getZ(i) * f)
    }
    return this
  }
  box(c: Paint, pos: V3, dim: V3, rot: V3 = zero, fade = 0) {
    return this.geom(box, c, pos, dim, rot, fade)
  }
  bevel(c: Paint, pos: V3, dim: V3, r = 0.045, rot: V3 = zero) {
    const g = cached('b' + [...dim, r], () => new RoundedBoxGeometry(...dim, 1, r))
    return this.geom(g, c, pos, unit, rot)
  }
  tube(c: Paint, pos: V3, rt: number, rb: number, h: number, seg = 8, rot: V3 = zero, fade = 0) {
    const g = cached('t' + [seg, rt, rb], () => {
      const shape = new T.CylinderGeometry(rt, rb, 1, seg).toNonIndexed()
      shape.computeVertexNormals()
      return shape
    })
    return this.geom(g, c, pos, [1, h, 1], rot, fade)
  }
  ball(c: Paint, pos: V3, dim: V3, rot: V3 = zero, detail = 0, fade = 0) {
    const g = cached('i' + detail, () => new T.IcosahedronGeometry(1, detail))
    return this.geom(g, c, pos, dim, rot, fade)
  }
  beam(c: Paint, from: V3, to: V3, width: number, thickness = width) {
    a.set(...from)
    b.set(...to)
    const m = a.clone().lerp(b, 0.5),
      l = a.distanceTo(b)
    const rot = new T.Quaternion().setFromUnitVectors(axisZ, b.sub(a).normalize())
    return this.geom(box, c, [m.x, m.y, m.z], [width, thickness, l], rot)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.computeBoundingSphere()
    return g
  }
  mesh(material: T.Material = solids, shadow = true) {
    const m = new T.Mesh(this.geometry(), material)
    m.castShadow = shadow
    m.receiveShadow = material !== unlit
    return m
  }
}
export function matrix(pos: V3, yaw: number, scale: number | V3 = 1, pitch = 0, roll = 0) {
  eul.set(pitch, yaw, roll, 'YXZ')
  mat.makeRotationFromEuler(eul)
  if (typeof scale === 'number') v.setScalar(scale)
  else v.set(...scale)
  return mat.scale(v).setPosition(...pos)
}
export interface Cone {
  x: number
  z: number
  cos: number
}
const shadowClip = new T.Matrix4(),
  shadowFrustum = new T.Frustum(),
  caster = new T.Sphere()
export class Batch {
  mesh: T.InstancedMesh
  items: { m: T.Matrix4; p: Point; id?: number; slot?: number; displaced?: boolean; settled?: boolean }[] = []
  visible: typeof this.items = []
  private cells = new Map<number, typeof this.items>()
  private slots: typeof this.items = []
  private near: typeof this.items = []
  private mid: typeof this.items = []
  private far: typeof this.items = []
  private layers = [this.near, this.mid, this.far]
  private minX = Infinity
  private minZ = Infinity
  private maxX = -Infinity
  private maxZ = -Infinity
  loose = false
  private sortCasters = false
  constructor(
    public geometry: T.BufferGeometry,
    public material: T.Material = solids,
    public range = 245,
    public cast = true,
    public receive = true
  ) {
    this.mesh = undefined!
  }
  add(pos: V3, yaw = 0, scale: number | V3 = 1, pitch = 0, roll = 0, id?: number) {
    if (id !== undefined) this.loose = true
    this.minX = Math.min(this.minX, pos[0])
    this.maxX = Math.max(this.maxX, pos[0])
    this.minZ = Math.min(this.minZ, pos[2])
    this.maxZ = Math.max(this.maxZ, pos[2])
    const it = { m: matrix(pos, yaw, scale, pitch, roll).clone(), p: { x: pos[0], z: pos[2] }, id }
    this.items.push(it)
    const key = gridKey(pos[0], pos[2], 96)
    if (!this.cells.has(key)) this.cells.set(key, [])
    this.cells.get(key)!.push(it)
  }
  build(scene: T.Scene) {
    const mesh = (this.mesh = new T.InstancedMesh(this.geometry, this.material, Math.max(1, this.items.length)))
    // Three's common renderer uploads DynamicDraw attributes even on frames
    // where their version hasn't changed. These streams change only on cuts,
    // movement or an explicit write by the breakable-prop animation.
    mesh.matrixAutoUpdate = false
    mesh.frustumCulled = false
    mesh.castShadow = this.cast
    mesh.receiveShadow = this.receive
    mesh.visible = false
    this.sortCasters = this.cast && !this.material.transparent
    if (this.sortCasters) {
      if (!this.geometry.boundingSphere) this.geometry.computeBoundingSphere()
      // Only shorten the shadow draw. Both passes use one instance buffer.
      // Test transformed bounds against the actual sun camera, so tall trees
      // and buildings behind the player can still project shadows onto them.
      let fullCount = 0
      mesh.onBeforeShadow = (_renderer, _scene, _camera, sun) => {
        fullCount = mesh.count
        shadowClip.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse).multiply(mesh.matrixWorld)
        shadowFrustum.setFromProjectionMatrix(shadowClip, sun.coordinateSystem, sun.reversedDepth)
        while (mesh.count > 0) {
          const it = this.slots[mesh.count - 1]
          if (it.displaced) break
          caster.copy(this.geometry.boundingSphere!).applyMatrix4(it.m)
          if (shadowFrustum.intersectsSphere(caster)) break
          mesh.count--
        }
      }
      mesh.onAfterShadow = () => {
        mesh.count = fullCount
      }
    }
    scene.add(mesh)
  }
  update(center: Point, factor: number, cone?: Cone) {
    const distance = this.range * factor
    if (
      center.x < this.minX - distance ||
      center.x > this.maxX + distance ||
      center.z < this.minZ - distance ||
      center.z > this.maxZ + distance
    ) {
      this.slots.length = this.visible.length = this.mesh.count = 0
      this.mesh.visible = false
      return
    }
    const r = distance ** 2,
      k = gridKey(center.x, center.z, 96),
      n = Math.ceil((this.range * factor) / 96)
    this.visible.length = this.near.length = this.mid.length = this.far.length = 0
    for (let a = -n; a <= n; a++)
      for (let b = -n; b <= n; b++) {
        const cell = this.cells.get(k + a * 4096 + b)
        if (!cell) continue
        for (const it of cell) {
          const dx = it.p.x - center.x,
            dz = it.p.z - center.z,
            sq = dx * dx + dz * dz
          if (sq >= r) continue
          // Leave near and shadow-casting objects in the draw set. Far instances
          // behind the lens are not submitted to either render pass.
          if (
            cone &&
            sq > 83 * 83 &&
            dx * cone.x + dz * cone.z + (this.range > 390 ? 89 : 34) < cone.cos * Math.sqrt(sq)
          )
            continue
          if (!this.sortCasters || sq <= 72 * 72) this.near.push(it)
          else if (sq <= 132 * 132) this.mid.push(it)
          else this.far.push(it)
        }
      }
    let i = 0,
      first = Infinity,
      last = -1
    for (const list of this.layers) {
      for (const it of list) {
        if (it.id !== undefined) {
          it.slot = i
          this.visible.push(it)
        }
        if (this.slots[i] !== it || (it.id !== undefined && !it.displaced && this.changed(i, it.m))) {
          this.slots[i] = it
          if (it.displaced) it.displaced = it.settled = false
          this.mesh.setMatrixAt(i, it.m)
          if (i < first) first = i
          last = i
        }
        i++
      }
    }
    this.slots.length = this.mesh.count = i
    this.mesh.visible = i > 0
    this.upload(first, last)
  }
  // An animation can leave a transform in an otherwise unchanged slot at
  // a cut. Compare at GPU precision to avoid re-uploading intact foliage.
  private changed(i: number, base: T.Matrix4) {
    const buffer = this.mesh.instanceMatrix.array
    for (let k = 0; k < 16; k++) if (buffer[i * 16 + k] !== Math.fround(base.elements[k])) return true
    return false
  }
  upload(first: number, last: number) {
    const stream = this.mesh.instanceMatrix
    if (last >= first) {
      // A second camera update can precede the first GPU upload (e.g. a cut).
      // Coalesce outstanding ranges rather than dropping an earlier change.
      for (const range of stream.updateRanges) {
        first = Math.min(first, range.start / 16)
        last = Math.max(last, (range.start + range.count) / 16 - 1)
      }
      stream.clearUpdateRanges()
      stream.addUpdateRange(first * 16, (last + 1 - first) * 16)
      stream.needsUpdate = true
    }
  }
}
export function canvasMap(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
export function sign(map: T.Texture, p: V3, w: number, h: number, yaw = 0) {
  const plane = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide })
  )
  plane.position.set(...p)
  plane.rotation.y = yaw
  return plane
}
let glowMap: T.CanvasTexture
export function glow(c: Paint, s: number, alpha: number) {
  if (!glowMap)
    glowMap = canvasMap(128, 128, ctx => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (const [at, opacity] of [
        [0, 1],
        [0.14, 0.77],
        [0.36, 0.29],
        [0.65, 0.08],
        [1, 0],
      ])
        g.addColorStop(at, 'rgba(255,255,255,' + opacity + ')')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    })
  const m = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      color: c,
      transparent: true,
      opacity: alpha,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  )
  m.scale.setScalar(s)
  return m
}
let contactMap: T.CanvasTexture
export function contact(w: number, l: number, opacity = 0.55) {
  const t = (contactMap ??= canvasMap(128, 128, ctx => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.42, '#fffe')
    g.addColorStop(0.76, '#fff6')
    g.addColorStop(1, '#fff0')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }))
  const plane = new T.Mesh(
    new T.PlaneGeometry(w, l),
    new T.MeshBasicMaterial({ color: 0x23122b, map: t, opacity, transparent: true, depthWrite: false })
  )
  plane.rotation.x = -Math.PI * 0.5
  return plane
}
