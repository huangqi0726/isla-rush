import * as T from 'three/webgpu'
import { dist, mod, randomSeed, TAU, type V3, type Point } from '../core/math'
import { falls } from '../core/features'
import { Kit, matrix, shade, blend, solids } from './kit'

function canoe(base: string) {
  const k = new Kit()
  const hull = (i: number, s: number): V3 => {
    const a = i * 0.2 - 1
    return [s * (1 - a * a) * 0.894, 0.597 + Math.pow(a, 4) * 0.384, a * 3.371]
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const a = hull(i, s),
        b = hull(i + 1, s),
        low = (p: V3): V3 => [p[0] * 0.664, -0.211, p[2] * 0.896]
      k.quad(a, b, low(b), low(a), base, base, shade(base, 0.643), shade(base, 0.646))
      k.beam('#ffc459', a, b, 0.107)
      k.quad(a, b, [0, 0.18, b[2]], [0, 0.18, a[2]], '#573545')
    }
    k.box('#b86736', [0, 0.479, s * 1.173], [1.551, 0.154, 0.563])
    k.beam('#eba861', [0.565 * s, 0.596, s * 2.219], [-0.517 * s, 0.647, -0.129 * s], 0.056)
    k.ball('#fbd15c', [-0.562 * s, 0.634, -0.261 * s], [0.216, 0.086, 0.642], [0.002, s * 0.273, 0.072])
  }
  return k.mesh()
}

function curtain(x: number, h: number, start: number, startZ: number, len: number, wide: number) {
  const point = (f: number, u: number): V3 => [x + u * wide * (1 + f * 0.184), start - h * f * f, startZ + len * f]
  const k = new Kit()
  for (let i = 0; i < 18; i++)
    for (let j = 0; j < 18; j++) {
      const t = i / 18,
        v = (i + 1) / 18,
        a = j / 18 - 0.5,
        b = (j + 1) / 18 - 0.5
      const tone = j === 0 || j === 17 ? '#f3ffff' : j % 3 ? '#77e4df' : '#bafff8'
      const color = (n: number) => blend(tone, '#f7ffff', Math.pow(n, 4))
      k.quad(point(t, a), point(t, b), point(v, b), point(v, a), color(t), color(t), color(v), color(v))
    }
  const flow = k.mesh(solids, false)
  return { flow, point }
}

function waterfall() {
  const g = new T.Group(),
    k = new Kit(),
    r = randomSeed(9751)
  const column = (x: number, z: number, h: number, radius: number) => {
    const base = blend('#344652', '#627078', r())
    const spin = r() * 0.55
    k.tube(base, [x, h * 0.5 - 2, z], radius * 0.862, radius * 1.14, h + 4, 7, [0, spin, 0], 0.492)
    k.tube('#486038', [x, h + 0.253, z], radius * 0.768, radius * 0.919, 1.312, 7, [0, spin, 0])
    k.tube('#85ae42', [x, h + 0.936, z], radius * 0.718, radius * 0.834, 0.451, 7, [0, spin, 0])
    for (let n = 0; n < 4; n++) {
      const a = n * 2.434
      k.ball(
        '#457442',
        [x + Math.sin(a) * radius * 0.571, h + 1.126, z + Math.cos(a) * radius * 0.571],
        [1.267 + r() * 1.487, 1.17, 1.86],
        [0.092, a, 0.147]
      )
    }
    if (h > 25 || r() > 0.616) {
      for (let j = 0; j < 4; j++) {
        const a = TAU * j * 0.25,
          s = 0.873 + r() * 0.98,
          u = x + Math.sin(a) * radius * 0.516,
          v = z + Math.cos(a) * radius * 0.516
        k.tube('#563932', [u, h + s * 2.1, v], 0.17 * s, 0.28 * s, 4.22 * s, 7)
        for (let n = 0; n < 3; n++)
          k.tube(
            ['#154643', '#24664c', '#42834a'][n],
            [u, h + (0.95 + n * 1.51 + 2.991) * s, v],
            0.061,
            (1.977 - n * 0.351) * s,
            4.42 * s,
            7,
            [0, a, 0],
            0.513
          )
      }
    }
  }
  for (let i = 0; i < 13; i++)
    column((i - 6) * 5.94, -19 + r() * 2, 31 + r() * 19 - 1.61 * Math.abs(i - 6), 6.121 + r() * 3.88)
  for (const f of [-1, 1]) {
    column(f * 14, -4, 34 + f * 3, 7.419)
    column(f * 21, -1, 24 + f * 5, 7.997)
    column(f * 29, 2, 15 + r() * 3.292, 6.87)
    column(f * 17, 5, 13.53, 5.947)
    column(f * 24, 8, 6.32, 6.53)
    for (let i = 0; i < 20; i++) {
      const s = 1.413 + r() * 3.411
      k.ball(
        blend('#314251', '#707977', r()),
        [f * (11 + r() * 23), r() * 1.83 - 1.04, 7 + r() * 13],
        [s, s * 0.971, s * 1.097],
        [r() * 0.177, r() * 0.771, r() * 0.239],
        0,
        0.49
      )
    }
  }
  k.box('#4b6070', [0, 16, -9.93], [23.02, 34, 14.31])
  k.box('#374f58', [0, 5.17, 1.981], [27.46, 13.018, 9.68])
  for (let i = 0; i < 36; i++) {
    const dir = i % 2 ? -1 : 1,
      x = dir * (15 + r() * 18),
      y = r() * 25 + 2.1,
      z = -1 + r() * 4
    const s = 2.81 + r() * 4.55
    if (y > 16 && Math.abs(x) > 24) continue
    k.ball(
      blend('#374353', '#727d7b', r()),
      [x, y, z],
      [s, s * 0.799, s * 0.669],
      [r() * 0.23, r() * 0.74, r() * 0.34],
      0,
      0.192
    )
    k.ball(
      blend('#3c753a', '#89ae4d', r()),
      [x, y + 0.479 * s, z],
      [s * 0.821, s * 0.388, s * 0.566],
      [0.078, 0.15, r() * 0.22],
      0,
      0.353
    )
  }
  const fallsA = curtain(-1.13, 22.31, 34.319, -3.79, 8.889, 15.31)
  const fallsB = curtain(0.136, 13.462, 12.965, 6.174, 9.43, 21.891)
  const streams = [fallsA, fallsB]
  k.box('#9dfff9', [0, 12.561, 2.26], [22.75, 0.728, 9.749])
  for (const [x, y, z, w] of [
    [-1, 34.16, -4, 16],
    [-1, 12.593, 5, 20],
    [0, 0.16, 15, 27],
  ]) {
    for (let i = 0; i < 60; i++) {
      const size = 0.31 + r() * 1.511
      k.ball(
        i % 3 ? '#d9fffc' : '#89e2ea',
        [x + w * (r() - 0.5), y + r() * 0.891, z + r() * 2.61 - 1.435],
        [size, size * r() * 0.7, size * 1.217],
        [r() * 0.085, 0.474, r() * 0.16]
      )
    }
  }
  g.add(k.mesh(), fallsA.flow, fallsB.flow)
  const streaks = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: '#e5feff' }),
    148
  )
  const mist = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: '#dcffff', transparent: true, opacity: 0.66, depthWrite: false }),
    79
  )
  const rings = new T.InstancedMesh(
    new T.RingGeometry(0.977, 1, 42).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: '#d0fffb', transparent: true, depthWrite: false, opacity: 0.418 }),
    18
  )
  for (const mesh of [streaks, mist, rings]) {
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    g.add(mesh)
  }
  g.position.set(falls.x, 0, falls.z)
  g.rotation.y = -falls.h
  const seeds = Array.from({ length: 148 }, () => [r(), r(), r(), r()])
  return {
    g,
    update(t: number, p: Point) {
      if (!g.visible || dist(p, falls) > 367) return
      for (const [i, [a, b, c, d]] of seeds.entries()) {
        const f = mod(t * (0.568 + 0.41 * c) + a, 1),
          layer = streams[i % 2]
        const q = layer.point(f, b - 0.5),
          v = layer.point(f + 0.021, b - 0.5)
        const tilt = Math.atan2(q[1] - v[1], v[2] - q[2])
        streaks.setMatrixAt(
          i,
          matrix(
            [q[0], q[1] + 0.154, q[2] + 0.262],
            0,
            [0.091 + d * 0.447, 0.059, Math.min(3.91, f * 13) * (0.6 + c)],
            tilt
          )
        )
        if (i < 79) {
          const life = mod(0.743 * t + a, 1),
            s = (1 - life) * (0.315 + d)
          mist.setMatrixAt(
            i,
            matrix([(b - 0.5) * 26, life * (1 - life) * 13.76 + 1, 15 + 8.411 * life + 2 * c], a + t, s, t)
          )
        }
        if (i < 18) {
          const k = mod(t * 0.336 + a, 1)
          rings.setMatrixAt(
            i,
            matrix([(b - 0.5) * 24, 0.087 + c * 0.126, 16 + 4 * d], 0, [1 + k * 7, 1, 1 + k * 8.214])
          )
        }
      }
      for (const m of [streaks, mist, rings]) m.instanceMatrix.needsUpdate = true
    },
  }
}
export function lakes() {
  const falls = waterfall()
  const craft = [
    [-2076, 86],
    [-2106, 31],
    [-2136, -71],
    [-1845, 7],
    [1808, 273],
    [1832, 291],
    [1939, 240],
    [1979, 294],
  ].map(([x, z], i) => {
    const m = canoe(['#f34d28', '#4b87c8', '#109b86', '#ffc836'][i % 4])
    m.position.set(x, 0.076, z)
    m.rotation.y = i * 1.319
    return { m, x, z }
  })
  return {
    objects: [falls.g, ...craft.map(q => q.m)],
    update(t: number, p: Point) {
      falls.update(t, p)
      for (const [i, { m, x, z }] of craft.entries()) {
        if (!m.visible) continue
        m.position.set(
          x + 0.498 * Math.sin(t * 0.38 + i),
          0.082 + 0.054 * Math.cos(t * 0.912 + i),
          z + 0.743 * Math.sin(t * 0.26 + i)
        )
        m.rotation.z = 0.067 * Math.cos(t * 1.42 + i * 3)
      }
    },
  }
}
