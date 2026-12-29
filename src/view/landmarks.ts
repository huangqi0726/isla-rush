import * as T from 'three/webgpu'
import { Kit, glow, canvasMap, sign, unlit, type Paint } from './kit'
import { randomSeed, TAU, type V3 } from '../core/math'
import { ground, pavementY } from '../core/land'
import { roadNear } from '../core/roads'
import { type Race } from '../game/data'
const dark = '#272239',
  red = '#ff4e43',
  white = '#fff4d6',
  teal = '#1dbfb0',
  lime = '#ddff44'
const rng = randomSeed(173)
let startDecal: T.Texture | undefined
function bannerTexture(finish = false) {
  return canvasMap(1536, 196, ctx => {
    ctx.fillStyle = '#24203c'
    ctx.fillRect(0, 0, 1536, 196)
    ctx.translate(768, 98)
    ctx.transform(1, 0, -0.22, 1, 0, 0)
    for (const s of [-1, 1]) {
      for (let x = 0; x < 7; x++)
        for (let y = 0; y < 4; y++)
          if ((x + y) % 2 === 0) {
            ctx.fillStyle = x < 2 ? '#766589' : '#eee1db'
            ctx.fillRect((x + 9) * 49 * s, y * 49 - 98, s * 49, 49)
          }
      for (let x = 0; x < 3; x++) {
        ctx.fillStyle = ['#ff8174', '#ff4d59', '#912f59'][x]
        ctx.fillRect((350 + x * 36) * s, -100, 23 * s, 200)
      }
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '1000 114px Arial'
    if (finish) {
      ctx.fillStyle = white
      ctx.fillText('FINISH', 0, 8)
    } else {
      ctx.fillStyle = white
      ctx.fillText('ISLA', -177, 9)
      ctx.fillStyle = lime
      ctx.fillText('RUSH', 142, 9)
    }
  })
}
export function arch(race: Race, finish = false) {
  const q = finish ? race.path.at(race.path.length) : race.spawn
  const y = ground(q.x, q.z),
    w = roadNear(q.x, q.z)!.road.width * 0.5 + 0.989
  const g = new T.Group(),
    k = new Kit(),
    lit = new Kit()
  const crossing = (x: number, z: number): V3 => {
    const wx = q.x + Math.cos(q.h) * x - Math.sin(q.h) * z,
      wz = q.z + Math.sin(q.h) * x + Math.cos(q.h) * z
    return [x, pavementY(wx, wz) - y + 0.069, z]
  }
  // Ground paint follows the slope, right up to the last chequered square.
  const stripe = (x0: number, x1: number, z0: number, z1: number, tone: Paint) => {
    k.quad(crossing(x0, z0), crossing(x1, z0), crossing(x1, z1), crossing(x0, z1), tone)
  }
  const span = w - 1.852
  for (let i = 0; i < 26; i++) {
    const x0 = (i / 13 - 1) * span,
      x1 = ((i + 1) / 13 - 1) * span
    for (let j = 0; j < 3; j++)
      stripe(x0, x1, (j - 1.5) * 0.41, (j - 0.5) * 0.41, (j + i) % 2 ? '#fff0d8' : '#44364d')
  }
  for (const s of [-1, 1]) {
    stripe(-span, span, s * 0.681, s * 0.807, white)
    for (let j = 0; j < 3 && !finish; j++) {
      const p = s * 2.605,
        z = 2.736 + j * 7.607 + (s === 1 ? 3.812 : 0)
      stripe(p - 1.481, p + 1.481, z, z + 0.149, white)
      for (const v of [-1, 1]) stripe(p + v * 1.376, p + v * 1.485, z, z + 1.135, white)
    }
  }
  for (const side of [-1, 1]) {
    const x = w * side
    k.box(dark, [x, 3.005, 0], [1.363, 7.761, 1.285])
    k.box(red, [x, 3.802, 0], [1.474, 6.63, 1.427])
    k.box(dark, [x, 0.502, 0], [1.626, 2.277, 1.582])
    k.box('#ff954c', [x, 5.153, 0], [1.545, 2.423, 1.49])
    k.box(dark, [x, 6.226, 0], [1.58, 0.19, 1.54])
    k.beam(dark, [x, 4.475, 0], [x - side * 2.254, 6.739, 0], 0.672, 1.183)
    for (let i = 0; i < 3; i++)
      k.box(white, [x, 2.106 + i * 0.627, 0.025], [1.492, 0.295, 1.501], [0, 0, -side * 0.318])
    for (const dir of [-1, 1]) {
      k.box(teal, [x + side * 0.806, 3.712, dir * 0.5], [0.177, 5.078, 0.196])
      lit.box(lime, [x - side * 0.758, 3.104, dir * 0.579], [0.104, 4.097, 0.129])
    }
    for (let i = 0; i < 5; i++) k.box(red, [x + side * 0.591, 6.444 + i * 0.248, 0], [0.256, 0.181, 0.981])
    k.box(dark, [x + side * 0.779, 7.685, 0], [0.21, 2.476, 0.218])
    k.tri([x + side * 0.777, 8.898, 0], [x + side * 0.777, 7.723, 0], [x + side * 2.832, 8.115, 0], red)
    const road = roadNear(q.x, q.z)!.road
    const s = road.closest(q).s
    for (const v of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const a = road.at(s + v * (2.27 + 2.006 * i), x)
        const b = road.at(s + v * (2.39 + 2.006 * i), x)
        const localX = (a.x - q.x) * Math.cos(q.h) + (a.z - q.z) * Math.sin(q.h)
        const localZ = (a.z - q.z) * Math.cos(q.h) - (a.x - q.x) * Math.sin(q.h)
        const ys = ground(a.x, a.z) - y
        const tilt = Math.atan((ground(b.x, b.z) - ground(a.x, a.z)) / 0.12) * v
        const c = i % 3 === 1 ? white : red
        k.box(c, [localX, 0.422 + ys, localZ], [0.762, 1.027, 1.996], [tilt, q.h - a.h, 0])
        k.box(c, [localX, 0.94 + ys, localZ], [0.451, 0.246, 1.981], [tilt, q.h - a.h, 0])
        k.box('#341d3b', [localX, 0.257 + ys, localZ], [0.783, 0.159, 0.684], [tilt, q.h - a.h, 0])
        for (const u of [-1, 1])
          k.box('#ffc34b', [localX + u * 0.173, 0.987 + ys, localZ], [0.168, 0.066, 0.277], [tilt, q.h - a.h, 0])
      }
  }
  k.box(dark, [0, 6.928, 0], [w * 2 + 1.675, 2.211, 1.822])
  k.box(red, [0, 8.036, 0], [w * 2 + 1.854, 0.245, 1.902])
  k.box(teal, [0, 5.902, 0], [w * 2 + 0.162, 0.191, 1.854])
  for (let i = -2; i <= 2; i++) {
    k.box(dark, [i * 0.649, 5.708, 0], [0.601, 0.474, 1.22])
    lit.box(lime, [i * 0.649, 5.702, 0.629], [0.48, 0.319, 0.074])
  }
  const banner = finish ? bannerTexture(true) : (startDecal ??= bannerTexture())
  g.add(k.mesh(), lit.mesh(unlit, false))
  for (const n of [-1, 1]) g.add(sign(banner, [0, 6.973, 0.932 * n], w * 2 + 1.584, 1.976, n < 0 ? Math.PI : 0))
  g.position.set(q.x, y, q.z)
  g.rotation.y = -q.h
  return g
}

export function lighthouse() {
  const group = new T.Group(),
    k = new Kit()
  for (let i = 0; i < 29; i++) {
    const t = (i * TAU) / 29,
      r = 8 + rng() * 12
    const c = i % 3 === 0 ? '#9d5c5a' : '#78505f'
    k.ball(
      c,
      [r * Math.sin(t), -0.73 + rng() * 1.32, r * Math.cos(t)],
      [6 + rng() * 8, 3 + rng() * 8, 7 + rng() * 6],
      [0.31, t, 0.167],
      0,
      0.31
    )
  }
  k.tube('#be764e', [0, 3.31, 0], 14, 21, 7.8, 11)
  k.tube('#b7ae41', [0, 7.421, 0], 13.412, 14.2, 0.976, 11)
  k.tube('#82404b', [0, 8, 0], 5.775, 6.519, 1.58, 12)
  for (let i = 0; i < 5; i++) {
    const c = i % 2 ? red : white
    k.tube(c, [0, 11.414 + i * 5.416, 0], 5.323 - (i + 1) * 0.361, 5.323 - i * 0.361, 5.42, 12, [0, 0, 0], 0.124)
    for (let j = 0; j < 4; j++) {
      const h = (j * Math.PI) / 2 + 0.264
      k.box(
        '#27334b',
        [Math.sin(h) * (4.963 - i * 0.36), 11.431 + i * 5.416, Math.cos(h) * (4.963 - i * 0.36)],
        [1.331, 2.046, 0.742],
        [0, h, 0]
      )
    }
  }
  k.tube(dark, [0, 35.976, 0], 4.93, 4.019, 1.184, 12)
  k.tube(red, [0, 36.675, 0], 4.937, 4.917, 0.357, 12)
  for (let i = 0; i < 12; i++) {
    const t = (i * TAU) / 12
    k.box(dark, [4.79 * Math.sin(t), 37.675, 4.79 * Math.cos(t)], [0.11, 1.832, 0.11])
    k.box(
      dark,
      [4.7 * Math.sin(t + 0.262), 38.516, 4.7 * Math.cos(t + 0.262)],
      [2.553, 0.131, 0.131],
      [0, t + 0.262, 0]
    )
    if (i % 2 === 0) k.box('#56324c', [3.141 * Math.sin(t), 39.17, 3.141 * Math.cos(t)], [0.317, 5.381, 0.317])
  }
  k.tube(dark, [0, 41.695, 0], 4.23, 4.23, 0.59, 12)
  k.tube(red, [0, 43.426, 0], 0.394, 4.246, 3.074, 12)
  k.tube(dark, [0, 46.123, 0], 0.102, 0.131, 3.314)
  k.tri([0, 47.731, 0], [0, 46.114, 0], [3.543, 47.12, 0], red)
  k.box(white, [7.98, 10.07, -0.122], [7.793, 4.919, 6.029])
  for (const s of [-1, 1]) k.box(red, [7.98, 12.96, s * 1.728], [8.64, 0.455, 4.1], [s * 0.403, 0, 0])
  k.box(teal, [8.041, 9.64, 3.056], [2.038, 3.676, 0.306])
  const lamp = new Kit().tube('#fff1a3', [0, 39.295, 0], 3, 3, 4.334, 12)
  const flare = glow('#ffbb4e', 19.65, 0.78)
  flare.position.set(1.5, 39.32, 3.12)
  group.add(k.mesh(), lamp.mesh(unlit, false), flare)
  group.position.set(-611, 0, 151)
  return group
}

export function balloon(paint: string, contrast: string) {
  const k = new Kit()
  const n = 16,
    profile = [
      [1.83, 2.51],
      [3.1, 5.15],
      [5.415, 8.78],
      [6.49, 11.855],
      [6.292, 15.038],
      [5.11, 17.626],
      [3.212, 19.274],
      [1.2, 20.077],
      [0, 20.093],
    ]
  for (let j = 1; j < profile.length; j++) {
    const at = (i: number, j: number): V3 => {
      const t = (i * TAU) / n
      return [Math.cos(t) * profile[j][0], profile[j][1], Math.sin(t) * profile[j][0]]
    }
    for (let i = 0; i < n; i++) {
      const c =
        j === 1 || j === 7 ? contrast : j === 3 || j === 5 ? (i % 2 ? white : contrast) : i % 2 ? white : paint
      k.quad(at(i, j - 1), at(i + 1, j - 1), at(i + 1, j), at(i, j), c)
    }
  }
  k.box('#774333', [0, 0, 0], [2.586, 1.95, 2.586])
  k.box('#a96638', [0, 0.803, 0], [2.702, 0.346, 2.702])
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.beam(dark, [x * 1.18, 0.849, z * 1.18], [x * 1.275, 2.626, z * 1.275], 0.095)
  return k.mesh(undefined, false)
}
export function boat() {
  const k = new Kit()
  k.box('#cf5938', [0, 0.407, 0], [2.736, 1.25, 8.675])
  k.box(white, [0, 1.113, 0], [2.819, 0.738, 8.951])
  k.box(dark, [0, 6.316, 0], [0.172, 12.329, 0.17])
  k.tri([0, 1.94, -0.556], [0, 12.459, -0.189], [0, 1.889, -4.555], white)
  k.tri([0, 2.75, 0.364], [0, 11.932, 0.343], [0.41, 2.59, 4.746], white)
  k.tri([0.128, 7.445, 0.364], [0.128, 11.932, 0.343], [0.277, 7.445, 2.636], red)
  k.box(teal, [0, 1.994, 2.172], [0.354, 0.447, 4.728])
  return k.mesh(undefined, false)
}
export function windmill() {
  const base = new Kit()
    .tube('#fff2da', [0, 20.5, 0], 0.874, 1.667, 43, 10)
    .box('#ead0c4', [0, 41.8, 0], [2.479, 2.582, 4.115])
  const k = new Kit()
  k.ball('#ac938f', [0, 0, 0], [1.57, 1.57, 1.45])
  for (let i = 0; i < 3; i++) {
    const v = (i * TAU) / 3
    const p = (s: number, r: number): V3 => [
      Math.sin(v) * r + Math.cos(v) * s,
      Math.cos(v) * r - Math.sin(v) * s,
      0,
    ]
    k.quad(p(-0.343, 0.641), p(-0.205, 19), p(1.026, 6.13), p(0.374, 0.646), '#fffbdf')
    k.tri(p(-0.205, 19), p(-0.161, 16.67), p(0.035, 16.67), '#f87854')
  }
  const g = new T.Group(),
    blades = k.mesh(undefined, false)
  blades.position.set(0, 41.843, 2.364)
  g.add(base.mesh(undefined, false), blades)
  return { g, blades }
}
