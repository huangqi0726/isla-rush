import * as T from 'three/webgpu'
import { Kit, shade, solids, matrix, unlit } from './kit'
import { randomSeed, TAU, type V3 } from '../core/math'
import { roadById, type Pose } from '../core/roads'
import { terrainY } from '../core/land'
import { farmBales } from '../core/places'
const white = '#fff0c1',
  wood = '#94503b',
  slate = '#46405a',
  brick = '#b33425',
  sun = '#ffba34',
  dew = '#95b635'
const rng = randomSeed(101)
function barn() {
  const k = new Kit()
  k.box('#b64134', [0, 2.529, 0], [13.037, 8.621, 9.431], [0, 0, 0], 0.357)
  k.box('#a77059', [0, -0.741, 0], [13.316, 2.716, 9.614])
  for (const s of [-1, 1]) {
    k.box(slate, [s * 3.517, 8.567, 0], [8.176, 0.453, 10.685], [0, 0, -s * 0.477])
    for (let i = -5; i <= 5; i++)
      k.box('#594e60', [s * 3.519, 8.84, i * 0.949], [8.129, 0.164, 0.096], [0, 0, -s * 0.477])
    k.tri([-6.591, 6.71, s * 4.699], [6.591, 6.71, s * 4.699], [0, 10.233, s * 4.699], '#b84b36')
    for (let i = -7; i <= 7; i++) {
      const x = i * 0.776
      k.box('#d35b43', [x, 3.575, s * 4.715], [0.143, 6.584, 0.053])
    }
    k.box(white, [0, 6.493, s * 4.871], [12.987, 0.391, 0.212])
    for (const u of [-1, 1]) {
      k.box(white, [u * 6.379, 3.454, s * 4.694], [0.341, 6.87, 0.316])
      k.beam(white, [0, 10.228, s * 4.861], [u * 6.439, 6.689, s * 4.861], 0.274)
      k.box('#792e2b', [u * 1.637, 2.667, s * 4.891], [3.231, 5.31, 0.195])
      k.box(brick, [u * 1.637, 2.699, s * 5.026], [2.992, 5.101, 0.091])
      k.box(white, [u * 3.29, 2.693, s * 5.101], [0.29, 5.617, 0.172])
      k.beam(white, [0, 0.437, s * 5.075], [u * 3.013, 5.085, s * 5.075], 0.19)
      k.beam(white, [0, 5.085, s * 5.075], [u * 3.013, 0.437, s * 5.075], 0.19)
      for (const z of [-2.785, 0, 2.785]) {
        k.box(white, [u * 6.531, 4.946, z], [0.146, 1.857, 2.153])
        k.box('#463545', [u * 6.603, 4.946, z], [0.166, 1.555, 1.927])
        k.box(white, [u * 6.712, 4.946, z], [0.091, 1.724, 0.124])
        k.box(white, [u * 6.712, 4.946, z], [0.091, 0.117, 1.922])
      }
    }
    k.box(white, [0, 5.484, s * 5.129], [6.946, 0.397, 0.429])
    k.box(white, [0, 7.834, s * 4.819], [1.979, 1.692, 0.274])
    k.box('#573848', [0, 7.815, s * 4.976], [1.689, 1.402, 0.143])
    k.box(white, [0, 7.815, s * 5.099], [0.146, 1.402, 0.143])
    k.box(white, [0, 7.816, s * 5.099], [1.733, 0.149, 0.143])
  }
  k.box(slate, [0, 10.416, 0], [0.815, 0.21, 10.842])
  k.box('#ecaf79', [0, 11.085, -2.513], [1.927, 2.214, 1.967])
  k.tube(slate, [0, 12.569, -2.513], 0.143, 1.921, 1.094, 4, [0, Math.PI / 4, 0])
  return k.mesh()
}

function windmill() {
  const g = new T.Group(),
    k = new Kit(),
    blades = new Kit(),
    hot = new Kit()
  k.tube('#ffd49b', [0, 6.909, 0], 2.689, 4.67, 16.719, 12, [0, 0, 0], 0.288)
  for (let i = 0; i < 3; i++)
    k.tube(i % 2 ? '#e07f42' : white, [0, 4.369 + i * 0.54, 0], 4.187 - i * 0.065, 4.245 - i * 0.065, 0.541, 12)
  k.tube(wood, [0, 7.346, 0], 5.934, 5.934, 0.449, 16)
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * TAU,
      a = ((i + 1) / 16) * TAU
    const p = (t: number, y: number, r = 5.672): V3 => [Math.cos(t) * r, y, Math.sin(t) * r]
    k.beam(wood, p(t, 7.353), p(t, 8.712), 0.163)
    k.beam(wood, p(t, 8.609), p(a, 8.609), 0.17)
    k.beam(wood, p(t, 5.328, 3.976), p(t, 7.342), 0.193)
    if (i % 4 === 0) {
      k.box(wood, p(t, 10.457, 3.23), [0.34, 2.297, 1.575], [0, -t, 0])
      hot.box('#ffb43d', p(t, 10.48, 3.387), [0.172, 1.979, 1.26], [0, -t, 0])
      k.box(wood, p(t, 10.447, 3.511), [0.116, 1.988, 0.129], [0, -t, 0])
    }
  }
  k.tube(wood, [0, 15.484, 0], 3.389, 3.331, 0.514, 12)
  k.tube('#cb4834', [0, 17.473, 0], 0.626, 3.446, 3.735, 12)
  k.tube(wood, [0, 19.761, 0], 0.063, 0.108, 2.17)
  k.tri([0, 20.893, 0], [0, 19.212, 0], [3.613, 19.818, 0.63], '#ff5743')
  k.tube(wood, [0, 14.993, 3.233], 0.383, 0.425, 3.162, 10, [Math.PI / 2, 0, 0])
  blades.tube(slate, [0, 0, 0], 0.652, 0.679, 1.386, 8, [Math.PI / 2, 0, 0])
  blades.tube(sun, [0, 0, 0.696], 0.373, 0.415, 0.329, 8, [Math.PI / 2, 0, 0])
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4
    const p = (x: number, r: number, z = 0): V3 => [
      x * Math.cos(a) + r * Math.sin(a),
      r * Math.cos(a) - x * Math.sin(a),
      z,
    ]
    blades.beam(wood, p(0, 0.269), p(0, 10.899), 0.262)
    blades.beam(wood, p(1.654, 2.36), p(1.654, 10.79), 0.127)
    for (let j = 0; j <= 11; j++) {
      const d = 2.352 + j * 0.761
      blades.beam(wood, p(0, d, 0.024), p(1.72, d, 0.024), 0.086)
      if (j !== 11)
        blades.quad(
          p(0.128, d, -0.034),
          p(1.543, d, -0.034),
          p(1.543, d + 0.75, -0.034),
          p(0.128, d + 0.75, -0.034),
          shade(white, j % 2 ? 0.9 : 0.98)
        )
    }
  }
  const rotor = blades.mesh()
  rotor.position.set(0, 14.996, 4.812)
  g.add(k.mesh(), hot.mesh(unlit, false), rotor)
  return { g, rotor }
}
function hay() {
  const k = new Kit()
  k.tube('#dc8f2f', [0, 1.01, 0], 1.024, 1.024, 2.164, 12, [Math.PI / 2, 0, 0])
  for (const s of [-1, 1]) {
    k.tube(white, [0, 1.01, s * 0.685], 1.038, 1.038, 0.092, 12, [Math.PI / 2, 0, 0])
    k.tube('#ffc04d', [0, 1.01, s * 1.091], 0.949, 0.95, 0.083, 12, [Math.PI / 2, 0, 0])
    for (let i = 0; i < 34; i++) {
      const t = i * 0.448,
        r = 0.134 + 0.021 * i
      const q = (a: number, l: number): V3 => [l * Math.cos(a), 1.01 + l * Math.sin(a), s * 1.139]
      k.beam('#db8b28', q(t, r), q(t + 0.448, r + 0.021), 0.05)
    }
  }
  return k
}
function sunflower() {
  const k = new Kit()
  for (let j = 0; j < 3; j++) {
    const x = rng() * 1.24 - 0.62,
      z = rng() * 1.444 - 0.722,
      h = 1.043 + rng() * 0.77
    k.box('#64833e', [x, h / 2, z], [0.035, h + 0.121, 0.035])
    for (const s of [-1, 1]) {
      k.tri([x, h * 0.63, z], [x + s * 0.381, h * 0.789, z + 0.098], [x + s * 0.233, h * 0.502, z], dew)
      k.tri(
        [x, h * 0.443, z],
        [x + 0.189, h * 0.657, z + s * 0.397],
        [x - 0.119, h * 0.517, z + s * 0.312],
        '#52783b'
      )
    }
    k.tube('#774029', [x, h, z], 0.109, 0.114, 0.082, 8, [Math.PI / 2, 0, 0])
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * TAU
      const at = (a: number, r: number): V3 => [x + Math.cos(a) * r, h + r * Math.sin(a), z]
      k.quad(
        at(t - 0.526, 0.088),
        at(t - 0.242, 0.231),
        at(t + 0.228, 0.239),
        at(t + 0.517, 0.091),
        i % 2 ? '#ffdf31' : '#ffc532'
      )
    }
  }
  return k.geometry()
}
export function farm() {
  const list: T.Object3D[] = [],
    rotors: T.Mesh[] = []
  const spot = (o: T.Object3D, p: Pose, scale: number) => {
    o.position.set(p.x, terrainY(p.x, p.z), p.z)
    o.rotation.y = -p.h - Math.PI * 0.5
    o.scale.setScalar(scale)
    list.push(o)
  }
  const home = roadById.JD,
    high = roadById.CD
  spot(barn(), home.at(309, 21), 1.096)
  const bales = hay()
  for (const { p, scale, spin } of farmBales()) {
    const mesh = bales.mesh()
    spot(mesh, p, scale)
    mesh.rotation.y += spin
  }
  for (const [r, s, d] of [
    [home, 263, 29],
    [high, 181, 22],
  ] as const) {
    const { g, rotor } = windmill()
    spot(g, r.at(s, d), 1.113)
    g.rotation.y += 0.437
    rotors.push(rotor)
    const flowers = new T.InstancedMesh(sunflower(), solids, 460)
    const center = r.at(s, 18)
    flowers.position.set(center.x, 0, center.z)
    flowers.receiveShadow = true
    for (let i = 0; i < 460; i++) {
      const t = s - 43 + (i % 46) * 1.334,
        l = 10.041 + Math.floor(i / 46) * 1.646
      const p = r.at(t, l)
      const y = terrainY(p.x, p.z)
      flowers.setMatrixAt(
        i,
        matrix([p.x - center.x, y - 0.097, p.z - center.z], -p.h - 1.946 + rng() * 0.681, 0.721 + rng() * 0.641)
      )
    }
    flowers.computeBoundingSphere()
    list.push(flowers)
  }
  return { list, rotors }
}
