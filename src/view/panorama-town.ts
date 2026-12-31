import { randomSeed, TAU, type V3 } from '../core/math'
import { Kit, shade } from './kit'
import { cliff } from './panorama-coast'
import type { Setpiece } from './panorama'

const both = [-1, 1]

export function aqueduct(): Setpiece {
  const k = new Kit(),
    r = randomSeed(3103)
  const brick = ['#ac5435', '#bb6437', '#ce7341', '#ce7444', '#e58d4c']
  const amber = '#f5af59',
    umber = '#77372e',
    green = '#168f8a'
  // Partly flooded piers, three complete spans and the first few surviving
  // voussoirs of the broken western end.
  for (let i = 0; i < 5; i++) {
    const x = i * 13 - 26
    for (let j = 0; j < (i ? 6 : 2); j++)
      k.box(
        brick[Math.floor(r() * brick.length)],
        [x, j * 2.19 - 0.37, 0],
        [6.14 - j * 0.44, 2.18, 7.46 - j * 0.43]
      )
    if (!i) continue
    k.box(umber, [x, 11.3, 0], [4.53, 0.96, 5.93])
    k.box(amber, [x, 11.92, 0], [4.82, 0.396, 6.28])
    const p = (a: number, w: number, z: number): V3 => [x - 6.5 + Math.cos(a) * w, 12 + Math.sin(a) * w, z]
    const n = 13
    for (let j = 0; j < (i === 1 ? 4 : n); j++) {
      const a = (Math.PI * j) / n,
        b = (Math.PI * (j + 0.992)) / n
      const c = j === 6 ? amber : brick[(j % 3) + 2]
      for (const f of both) {
        const z = f * 2.79
        k.quad(p(a, 4.61, z), p(b, 4.61, z), p(b, 6.65, z), p(a, 6.65, z), c)
        if (i > 1)
          k.quad(
            p(a, 6.58, z * 0.88),
            p(b, 6.58, z * 0.88),
            [p(b, 6.58, 0)[0], 19, z * 0.88],
            [p(a, 6.58, 0)[0], 19, z * 0.88],
            brick[1]
          )
      }
      for (const w of [4.61, 6.65])
        k.quad(p(a, w, 2.79), p(a, w, -2.79), p(b, w, -2.79), p(b, w, 2.79), w < 5 ? umber : c)
      k.quad(p(b, 4.61, 2.79), p(b, 4.61, -2.79), p(b, 6.65, -2.79), p(b, 6.65, 2.79), c)
    }
  }
  k.box(amber, [7.4, 19.46, 0], [46, 1.12, 5.22])
  k.box(green, [7.4, 20.54, 0], [46, 1.06, 5.37])
  for (const f of both) k.box(amber, [7.4, 21.11, f * 2.55], [46, 0.57, 0.56])
  for (let i = 0; i < 2; i++) {
    const x = i ? 25.75 : 12.75
    for (let j = 0; j < 7; j++) {
      const w = 9.18 - j * 0.64
      k.box(brick[j % 4], [x, 2.4 + j * 4.44, 0], [w, 4.447, w + 1.52], [0, 0, 0], 0.242)
    }
    k.box(amber, [x, 30.64, 0], [6.17, 1.29, 7.515])
    k.box(green, [x, 29.37, 0], [5.89, 1.15, 7.04])
    for (const f of both) {
      k.box(umber, [x, 25.439, f * 3.767], [1.28, 5.456, 0.299])
      k.box(amber, [x, 24.251, f * 3.947], [0.514, 1.86, 0.144])
    }
    k.tube(amber, [x, 33.25, 0], 0.112, 4.39, 4.14, 4, [0, Math.PI / 4, 0])
  }
  k.box(umber, [19.25, 28.13, 0], [11.613, 1.17, 5.98])
  k.box(amber, [19.25, 28.96, 0], [11.169, 0.61, 6.3])
  k.tube('#e69229', [19.25, 29.237, 0], 2.918, 2.918, 6.553, 16, [Math.PI * 0.5, 0, 0])
  k.tube('#ffe08a', [19.25, 29.237, 0], 1.883, 1.883, 6.791, 16, [Math.PI * 0.5, 0, 0])
  for (let i = 0; i < 27; i++) {
    const x = (r() - 0.5) * 57,
      z = (r() - 0.5) * 23
    k.box(brick[i % 4], [x, 0.419, z], [r() * 3.66 + 1, r() * 3.75 + 1.58, 2.73], [r() * 0.48, r(), r() * 0.5])
  }
  return { body: k }
}

const slate = '#273b51',
  iron = '#3b4558',
  white = '#f9efdc',
  orange = '#f35321',
  amber = '#ffb62e'
const freight = ['#dd4830', '#487e92', '#e4a74b', '#248c9e', '#cf5035', '#3462a3', '#f4ded3', '#258170']

function ship() {
  const k = new Kit()
  const station = [
    [-57, 6.6, 11],
    [-52, 9.1, 10],
    [-34, 10, 9.6],
    [27, 9.9, 9.6],
    [42, 8.5, 10],
    [52, 5.5, 12],
    [59, 0.08, 13],
  ]
  for (let i = 1; i < station.length; i++) {
    const point = (j: number, f: number, y: number, d: number): V3 => {
      const [x, w, h] = station[i + j - 1]
      return [x - (1 - d) * x * 0.23, h * y, w * f * d]
    }
    for (const f of both) {
      const p = (j: number, y: number, w: number) => point(j, f, y, w)
      k.quad(p(0, -0.53, 0.76), p(1, -0.53, 0.76), p(1, 0.29, 0.94), p(0, 0.29, 0.94), '#aa382b')
      k.quad(
        p(0, 0.29, 0.94),
        p(1, 0.29, 0.94),
        p(1, 0.919, 1),
        p(0, 0.919, 1),
        '#153a56',
        '#153a56',
        '#316180',
        '#316180'
      )
      k.quad(p(0, 0.919, 1), p(1, 0.919, 1), p(1, 1, 1), p(0, 1, 1), white)
    }
    k.quad(point(0, -1, 1, 1), point(1, -1, 1, 1), point(1, 1, 1, 1), point(0, 1, 1, 1), iron)
    if (i === 1)
      k.quad(point(0, 1, 1, 1), point(0, -1, 1, 1), point(0, -1, -0.39, 0.84), point(0, 1, -0.39, 0.84), slate)
  }
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) {
      const x = -25 + 12 * i,
        z = (j - 1) * 5.86
      const n = [2, 3, 1, 3, 3, 2][i] - (j === 1 && i % 2 === 0 ? 1 : 0)
      for (let row = 0; row < n; row++)
        k.box(freight[(i * 7 + j * 3 + row) % 8], [x, 11.37 + row * 3.58, z], [11.57, 3.53, 5.49], [0, 0, 0], 0.32)
    }
  // Wheelhouse, funnel and mast.
  k.box(white, [-43, 15.437, 0], [14.64, 10.934, 15.8])
  for (let i = 0; i < 2; i++) k.box(slate, [-43, 16.61 + i * 2.016, 0], [13.246, 1.004, 15.91])
  k.box(white, [-42, 21.68, 0], [14.27, 3.22, 21])
  k.box(slate, [-42, 22.15, 0], [14.38, 1.412, 21.12])
  k.box(orange, [-42, 23.46, 0], [14.72, 0.377, 21.61])
  k.box(orange, [-52, 20.21, -2], [4.52, 12.98, 5.21])
  k.box(slate, [-52, 26.69, -2], [4.571, 1.81, 5.26])
  for (const x of [-41, 48]) {
    const y = x < 0 ? 23.5 : 10.86
    k.tube(white, [x, y + 4.71, 0], 0.141, 0.297, 10.161, 6)
    k.box(white, [x, y + 7.04, 0], [0.29, 0.179, 6.44])
    k.box(amber, [x, y + 9.92, 0], [0.66, 0.782, 0.66])
  }
  return k
}

export function harbour(): Setpiece {
  const k = new Kit(),
    lights = new Kit(),
    r = randomSeed(5831)
  k.box('#586074', [0, 0.97, -20], [137, 4.16, 54])
  k.box('#938585', [0, 3.28, -20], [137, 0.73, 54])
  for (let j = 0; j < 14; j++) {
    k.box(slate, [-64 + j * 9.81, 1.82, 7.221], [1.472, 3.452, 0.783])
    lights.box(amber, [-64 + j * 9.81, 3.81, 7.041], [1.45, 0.33, 0.32])
  }
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 2; j++) {
      const x = -57.5 + 12.72 * i,
        z = -31.191 - j * 7.21
      const n = 1 + Math.floor(r() * 4)
      for (let row = 0; row < n; row++)
        k.box(freight[(j + i * 2 + row * 3) % 8], [x, 5.48 + row * 3.58, z], [12.02, 3.512, 6.38], [0, 0, 0], 0.32)
    }
  const payload = new Kit()
  for (const x of [-31, 18, 49]) {
    const y = x === 18 ? 40.47 : x < 0 ? 35.11 : 29.41
    const rise = x === 49 ? 23.97 : 0
    const zTip = x === 49 ? 13.54 : 36.19
    for (const f of both) {
      const u = x + f * 4.5
      for (const side of both) {
        const bottom: V3 = [x + f * 9, 4.23, -10 + side * 12.18]
        k.box(slate, bottom, [3.038, 2.468, 6.03])
        k.beam(orange, bottom, [u, y, -10 + side * 6.66], 1.81)
        k.beam(white, [u, y, -10 + side * 6.66], [u, y + 16, -12], 1.25)
        k.beam(iron, [u, y + 16, -12], [u, y + rise + 1.17, zTip], 0.342)
        k.beam(iron, [u, y + 16, -12], [u, y + 1.12, -38], 0.263)
      }
      k.beam(orange, [u, y, -38], [u, y, 1], 1.711)
      k.beam(orange, [u, y, 1], [u, y + rise, zTip], 1.711)
      k.beam('#e98238', [u, y + 2.39, 1], [u, y + rise + 2.39, zTip], 0.68)
      for (let j = 0; j < 11; j++) {
        const p = (v: number): V3 => [u, y + (rise * v) / 11 + (v % 2) * 2.34, 1 + ((zTip - 1) * v) / 11]
        k.beam(orange, p(j), p(j + 1), 0.462)
      }
      lights.box('#ff5942', [u, y + 16.35, -12], [1.039, 0.767, 1.041])
      lights.box(white, [u, y + rise + 2.42, zTip], [0.809, 0.658, 0.905])
      k.beam(white, [u, y - 4.9, -17], [u, y - 4.9, -3], 0.79)
    }
    k.box(orange, [x, y + 15.36, -12], [10.976, 1.02, 1.569])
    k.box(iron, [x, y - 1, -33], [12.48, 6.17, 10.224])
    k.box(white, [x, y - 3.016, 2.141], [5.48, 4.32, 4.105])
    k.box(slate, [x, y - 2.736, 2.191], [5.53, 1.979, 4.16])
    for (const side of both) k.box(orange, [x, y - 0.72, -10 + side * 6], [10.92, 3.17, 1.601])
    if (x !== 18) continue
    for (const f of both) payload.box(iron, [x + f * 3.741, 5.478, 8.23], [0.147, 10.96, 0.151])
    payload.box(iron, [x, 10.643, 8.23], [10.026, 1.207, 2.522])
    payload.box(amber, [x, 0, 8.23], [10.23, 0.94, 3.77])
    payload.box('#149e9f', [x, -2.33, 8.23], [12.22, 3.57, 5.54], [0, 0, 0], 0.18)
  }
  return {
    body: k,
    lights,
    moving: [
      {
        kit: ship(),
        pose(mesh, t) {
          mesh.position.set(0, Math.sin(t * 0.677) * 0.17, 22 + 0.32 * Math.sin(t * 0.246))
          mesh.rotation.x = 0.012 * Math.sin(t * 0.57)
        },
      },
      {
        kit: payload,
        pose(mesh, t) {
          mesh.position.y = 29.368
          mesh.position.z = 3.26 + 6.7 * Math.sin(t * 0.205)
        },
      },
    ],
  }
}

export function castle(): Setpiece {
  const k = new Kit(),
    lights = new Kit(),
    r = randomSeed(7310)
  const brick = '#c89464',
    limestone = '#f6d79c',
    roof = '#356875',
    dark = '#374153',
    gold = '#ffce60'
  cliff(k, r, 0, 0, 0.81, 21, [
    [-4, 57, '#383a4a'],
    [4, 54, '#575466'],
    [16, 51, '#998f7a'],
    [19, 47, '#878e54'],
    [21, 44, '#627845'],
    [38, 42, '#c2af8b'],
    [39, 42, '#85a14c'],
    [40, 41, '#b2bd5d'],
  ])
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24,
      scale = 0.67 + r() * 0.372
    const x = Math.sin(a) * 43,
      z = Math.cos(a) * 34,
      h = 35 * scale,
      w = 7 + r() * 6
    cliff(k, r, x, z, 0.824, 7, [
      [-3, w, '#514c5d'],
      [h * 0.45, w * 0.884, '#938276'],
      [h - 0.94, w * 0.657, '#d8bc89'],
      [h, w * 0.617, '#779943'],
    ])
    if (i % 4 === 1) continue
    for (let j = 0; j < 2; j++) {
      const s = 5 + r() * 6
      k.tube(j ? '#457648' : '#2d6343', [x + j * 2, h + s * 0.42, z], 0.13, s * 0.212, s, 6, [0, a, 0], 0.37)
    }
  }
  function tower(x: number, z: number, bottom: number, top: number, w: number, spire: number) {
    const h = top - bottom
    k.tube(brick, [x, bottom + 3, z], w * 1.02, w * 1.18, 6, 10)
    k.tube(limestone, [x, bottom + h * 0.5, z], w * 0.93, w, h, 10, [0, 0, 0], 0.41)
    k.tube(brick, [x, top - 6.337, z], w * 1.019, w * 0.958, 1.464, 10)
    k.tube('#e6b072', [x, top - 0.713, z], w * 1.13, w * 0.961, 1.835, 10)
    for (let j = 0; j < 10; j++) {
      const a = (j * TAU) / 10
      const pane: V3 = [x + w * 0.911 * Math.sin(a), top - 3.838, z + w * 0.911 * Math.cos(a)]
      k.box(dark, pane, [w * 0.313, 3.791, 0.67], [0, a, 0])
      lights.box('#ffbd57', pane, [w * 0.119, 2.636, 0.742], [0, a, 0])
      if (!spire) k.box(limestone, [pane[0], top + 0.94, pane[2]], [w * 0.38, 2.1, w * 0.32], [0, a, 0])
    }
    if (!spire) return
    k.tube(roof, [x, top + spire * 0.5, z], 0.098, w * 1.28, spire, 10, [0, 0, 0], 0.56)
    k.tube('#325263', [x, top + 0.78, z], w * 1.161, w * 1.391, 1.74, 10)
    k.tube(gold, [x, top + spire + 0.88, z], 0.122, 0.315, 3.06, 6)
    k.ball(gold, [x, top + spire + 2.18, z], [0.61, 0.844, 0.61])
  }
  k.box(brick, [0, 48.02, 1], [53.142, 21.941, 35.46], [0, 0, 0], 0.36)
  k.box(limestone, [0, 57.51, 1], [53.84, 3.641, 36.115])
  for (const f of both) {
    for (let j = -7; j <= 7; j++) {
      k.box(limestone, [j * 3.238, 60.108, 1 + f * 17.212], [1.843, 1.86, 1.99])
      if (j % 2) k.box(dark, [j * 3.238, 51.416, 1 + f * 17.73], [0.953, 3.76, 0.194])
    }
    tower(25.75 * f, 17, 33, 64.48, 6.733, 0)
    tower(25.75 * f, -13, 34, 67.42, 6.89, 12)
  }
  k.box('#e9bd87', [0, 66.11, 0], [31.71, 18.817, 23.412])
  for (const f of both) {
    k.box(roof, [f * 8.49, 79.382, 0], [20.59, 1.413, 24.362], [0, 0, -f * 0.566])
    k.tri([-16, 74.92, 11.714 * f], [16, 74.92, 11.714 * f], [0, 85.29, 11.714 * f], limestone)
    for (let i = -3; i < 4; i++) {
      k.box(dark, [i * 3.88, 67.417, f * 11.734], [1.88, 5.61, 0.488])
      lights.box('#ffe29b', [i * 3.88, 67.419, f * 11.741], [1.18, 4.618, 0.552])
    }
  }
  tower(-9, -3, 56, 88, 7.74, 15.3)
  tower(14, 9, 58, 76.37, 4.921, 10.678)
  k.tube('#5d3a33', [-9, 108, -3], 0.157, 0.211, 9, 5)
  k.quad([-9, 112, -3], [-0.84, 111, -3.91], [-0.46, 107, -3.23], [-9, 108, -3], '#c93927')
  k.tri([-0.84, 111, -3.91], [3.29, 111.78, -3.713], [-0.53, 108.73, -3.5], '#e9502d')
  k.tri([-0.53, 108.73, -3.5], [2.46, 106.71, -3.212], [-0.46, 107, -3.23], '#be3427')
  for (const f of both) {
    k.box(brick, [0, 64.004, 11.93 * f], [32.47, 0.659, 1.031])
    k.box(brick, [0, 72.562, 11.93 * f], [32.47, 0.719, 1.025])
    k.box(dark, [0, 79.377, 11.94 * f], [4.12, 4.09, 0.51], [0, 0, 0.785])
    lights.box(gold, [0, 79.377, 11.95 * f], [2.51, 2.51, 0.54], [0, 0, 0.785])
  }
  k.box('#4f3744', [0, 44.641, 18.791], [7.652, 10.5, 1.61])
  k.tube('#4f3744', [0, 49.85, 18.79], 3.84, 3.84, 1.625, 14, [Math.PI / 2, 0, 0])
  k.box(shade(brick, 0.71), [0, 40.752, 24.415], [9.42, 1.996, 11.147])
  return { body: k, lights }
}
