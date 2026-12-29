import * as T from 'three/webgpu'
import type { ObjectMap } from '../core/objects'
import { type CampProp } from '../core/camps'
import { wildPlaces, iceLake, blueIce, trailDistance } from '../core/backcountry'
import { ground, terrainY } from '../core/land'
import { offset, dist, randomSeed, mod, TAU, type V3, type Point } from '../core/math'
import { Kit, canvasMap, glow, sign, unlit, shade, matrix, blend } from './kit'

const brown = '#66372b',
  wood = '#c8763c',
  cream = '#fff4cc',
  gold = '#ffc631',
  red = '#eb5036',
  ink = '#2c253d',
  metal = '#495669',
  brass = '#cca458',
  mint = '#11b69e',
  axis: V3 = [Math.PI / 2, 0, 0]
function plaque(p: CampProp) {
  const g = new T.Group(),
    k = new Kit(),
    post = p.key === 'entry'
  const tex = canvasMap(768, 368, c => {
    c.fillStyle = '#562f28'
    c.fillRect(0, 0, 768, 368)
    c.fillStyle = cream
    c.fillRect(12, 12, 744, 344)
    c.fillStyle = post ? '#1b6652' : '#2d4972'
    c.fillRect(22, 22, 724, 324)
    c.fillStyle = gold
    c.font = '900 70px sans-serif'
    c.textAlign = 'center'
    c.fillText(post ? 'T R A I L' : 'I S L A', 388, 105)
    c.fillStyle = cream
    c.font = '1000 115px "Noto SC",sans-serif'
    c.fillText(p.place.name, 384, 232, 689)
    c.font = '900 54px sans-serif'
    c.fillText(post ? 'OFF ROAD    ↑' : Math.round(p.place.elevation) + '  M', 384, 314)
    c.fillStyle = gold
    for (const x of [101, 666]) {
      c.beginPath()
      c.moveTo(x - 36, 101)
      c.lineTo(x, 49)
      c.lineTo(x + 36, 101)
      c.fill()
    }
  })
  const width = post ? 2.464 : 3.667,
    h = post ? 2.35 : 2.863
  k.tube(wood, [0, 0.687, 0], 0.166, 0.237, h + 1.06, 8)
  k.box(brown, [0, h, 0], [width + 0.06, width * 0.524, 0.43])
  k.box(wood, [0, h + 0.245 * width + 0.089, 0], [width + 0.265, 0.14, 0.454])
  k.box(gold, [0, 0.647, 0], [0.474, 0.146, 0.476])
  const base = post ? 1 : 1.716
  if (!post) {
    for (let j = 0; j < 4; j++)
      k.tube(
        j % 2 ? '#716464' : '#827c75',
        [0, 0.116 + j * 0.186, 0],
        base * (0.54 - 0.094 * j),
        base * (0.63 - 0.084 * j),
        0.273,
        7,
        [0.037, j * 0.737, 0.068]
      )
  }
  for (const s of [-1, 1]) g.add(sign(tex, [0, h, s * 0.227], width, width * 0.479, s > 0 ? 0 : Math.PI))
  g.add(k.mesh())
  return g
}
function shelter(ice = false) {
  const g = new T.Group(),
    k = new Kit(),
    glint = new Kit()
  const fly = ice ? '#2fa7c4' : '#e66a22'
  for (const f of [-1, 1]) {
    const peak: V3 = [0, 2.682, f * 1.952]
    k.tri([-1.715, 0, f * 1.946], [1.715, 0, f * 1.946], peak, fly)
    k.tri([-1.281, 0, 1.967 * f], [1.281, 0, 1.967 * f], [0, 2.174, 1.974 * f], f > 0 ? ink : mint)
    k.beam(brown, [0, -0.17, f * 2.119], [0, 2.862, f * 2.117], 0.111)
    k.quad(
      [0, 2.737, -2.167],
      [f * 1.96, 0.117, -2.167],
      [f * 1.96, 0.117, 2.167],
      [0, 2.737, 2.167],
      fly,
      shade(fly, 0.623),
      shade(fly, 0.782),
      fly
    )
    for (const s of [-1, 1]) {
      k.beam(gold, [0, 2.763, 2.16 * s], [f * 1.96, 0.124, s * 2.16], 0.088)
      k.beam(cream, [0, 2.752, 2.157 * s], [2.5 * f, 0, 2.658 * s], 0.026)
      k.tube(wood, [2.497 * f, 0.018, 2.646 * s], 0.063, 0.065, 0.576, 6)
      k.box(f > 0 ? red : mint, [f * 1.134, 0.243, s * 0.39], [1.016, 0.58, 0.625])
    }
    k.box(ink, [f * 1.63, 0.132, 0], [0.327, 0.19, 4.323])
    k.box(wood, [0, 2.814, 2.188 * f], [0.411, 0.264, 0.086])
  }
  k.box(wood, [0, 2.57, 0], [0.182, 0.182, 4.733])
  glint.tube('#ffcf4e', [0, 2.212, 2.363], 0.16, 0.165, 0.359, 7)
  k.tube(ink, [0, 2.425, 2.363], 0.087, 0.216, 0.14, 7)
  const sparkle = glow('#ffb32b', 3.487, 0.917)
  sparkle.position.set(0, 2.234, 2.51)
  g.add(k.mesh(), glint.mesh(unlit, false), sparkle)
  return g
}
function props(key: string) {
  const k = new Kit(),
    g = new T.Group()
  if (key === 'tent' || key === 'iceShelter') return shelter(key === 'iceShelter')
  if (key === 'wind') {
    k.tube(cream, [0, 3.279, 0], 0.059, 0.124, 9.381)
    for (let n = 0; n < 6; n++)
      k.tube(red, [0, 7.847 - n * 1.188, 0], 0.084 + n * 0.009, 0.09 + n * 0.009, 0.515, 9)
    k.tube(ink, [0, 0.227, 0], 0.288, 0.366, 0.984)
    for (let i = 0; i < 7; i++)
      k.tube(
        i % 2 ? cream : red,
        [0.319 + 0.406 * i, 7.614 - 0.041 * i * i, 0],
        0.416 - 0.039 * i,
        0.472 - 0.039 * i,
        0.535,
        11,
        [0, 0, 1.51 - i * 0.148]
      )
  } else if (key === 'scope') {
    k.tube(ink, [0, 0.69, 0], 0.128, 0.239, 2.313, 9)
    k.tube(brass, [0, 0.134, 0], 0.419, 0.501, 0.31)
    k.tube(mint, [0, 1.786, 0], 0.217, 0.327, 0.401, 11)
    k.bevel(metal, [0, 2.052, -0.041], [0.763, 0.484, 1.175], 0.146)
    for (const f of [-1, 1]) {
      k.tube(brass, [f * 0.183, 2.102, 0.569], 0.133, 0.189, 0.231, 12, axis)
      k.tube(ink, [f * 0.183, 2.102, 0.746], 0.114, 0.114, 0.165, 11, axis)
      k.tube(cream, [f * 0.183, 2.102, -0.665], 0.199, 0.177, 0.21, 11, axis)
      k.tube('#217c92', [f * 0.183, 2.102, -0.791], 0.163, 0.17, 0.071, 14, axis)
    }
  } else if (key === 'bench') {
    for (const dir of [-1, 1])
      for (const z of [-0.34, 0.34]) k.box(ink, [dir * 1.046, 0.082, z], [0.155, 1.1, 0.155])
    for (let j = 0; j < 5; j++) k.box(wood, [0, 0.682, (j - 2) * 0.184], [3.174, 0.105, 0.165])
    for (let j = 0; j < 3; j++)
      k.box('#8d482b', [0, 0.92 + j * 0.255, -0.412 - j * 0.075], [3.081, 0.225, 0.099], [-0.21, 0, 0])
    for (const f of [-1, 1]) k.beam(ink, [f * 1.177, 0.532, -0.287], [f * 1.177, 1.574, -0.557], 0.108)
  } else if (key === 'chairs') {
    for (const f of [-1, 1]) {
      const x = f * 0.866
      for (const s of [-1, 1])
        for (const v of [-1, 1])
          k.beam(ink, [x + s * 0.384, -0.217, v * 0.48], [x + s * 0.384, 0.772, -v * 0.477], 0.059)
      for (let j = 0; j < 5; j++) {
        const t = x + (j - 2) * 0.162,
          c = j % 2 ? cream : f > 0 ? red : mint
        k.box(c, [t, 0.739, 0], [0.164, 0.049, 1.025])
        k.box(c, [t, 1.148, 0.634], [0.164, 0.926, 0.064], [0.343, 0, 0])
      }
    }
    k.bevel(red, [0, 0.313, 0.067], [0.771, 0.658, 0.74], 0.048)
    k.box(cream, [0, 0.643, 0.067], [0.829, 0.121, 0.803])
  } else if (key === 'campfire') {
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10
      k.ball(
        i % 2 ? '#696371' : '#928083',
        [0.847 * Math.cos(a), 0.169, 0.847 * Math.sin(a)],
        [0.315, 0.327, 0.283],
        [0.22, a, 0.112]
      )
      k.beam(i % 2 ? '#633125' : '#855037', [0.72 * Math.cos(a), 0, 0.72 * Math.sin(a)], [0, 0.84, 0], 0.17)
    }
    const f = new Kit()
    for (let i = 0; i < 9; i++) {
      const a = 2.389 * i
      f.tube(
        i % 2 ? '#ff9925' : '#fa3c1c',
        [0.339 * Math.sin(a), 0.794, 0.339 * Math.cos(a)],
        0.028,
        0.341,
        1.473 + (i % 3) * 0.274,
        6,
        [0.131, a, 0.171]
      )
    }
    f.ball('#fff068', [0, 0.704, 0], [0.547, 0.702, 0.567])
    g.add(f.mesh(unlit, false))
    const halo = glow('#ff8539', 5.43, 1.19)
    halo.position.y = 1.02
    g.add(halo)
  } else if (key === 'sled') {
    for (const s of [-1, 1]) {
      k.tube(ink, [s * 0.561, 0.098, 0], 0.068, 0.068, 2.735, 7, axis)
      k.beam(metal, [s * 0.562, 0.103, 1.308], [s * 0.561, 0.52, 0.994], 0.082)
      for (const j of [-1, 1]) k.box(ink, [s * 0.552, 0.287, 0.712 * j], [0.086, 0.617, 0.138])
    }
    for (let n = -2; n <= 2; n++) k.box(n % 2 ? red : wood, [n * 0.245, 0.61, 0], [0.211, 0.136, 2.044])
  } else if (key === 'kayaks') {
    for (const s of [-1, 1]) {
      const color = s > 0 ? red : gold
      k.ball(color, [s * 0.682, 0.321, 0], [0.603, 0.373, 2.941], [0.066, 0.034, 0], 2, 0.237)
      k.ball(ink, [s * 0.679, 0.613, 0.068], [0.363, 0.126, 0.94], [0, 0.034, 0], 1)
      k.beam(cream, [s * 0.835, 0.811, -1.717], [s * 0.65, 0.69, 1.281], 0.055)
      k.ball(mint, [s * 0.831, 0.806, -1.747], [0.153, 0.091, 0.406])
    }
  } else if (key === 'cairn') {
    for (let i = 0; i < 6; i++)
      k.ball(
        i % 2 ? '#938476' : '#635b58',
        [0.144 * Math.sin(i * 4), 0.126 + i * 0.542, 0],
        [1.451 - i * 0.193, 0.608 - 0.044 * i, 1.049 - 0.123 * i],
        [0.16, i * 0.811, 0.12]
      )
  }
  g.add(k.mesh())
  return g
}
function rink() {
  const k = new Kit(),
    edge = new Kit(),
    rng = randomSeed(80118)
  const y = iceLake.elevation
  for (let i = 0; i < 123; i++) {
    const a = (TAU * i) / 123
    let d = 49
    while (blueIce(-146 + Math.cos(a) * d, -2589 + Math.sin(a) * d) < 64) d++
    const x = -146 + Math.cos(a) * d,
      z = -2589 + Math.sin(a) * d
    const radius = 0.83 + rng() * 1.872
    edge.ball(
      i % 2 ? '#bedef3' : cream,
      [x, terrainY(x, z) - 0.195, z],
      [radius, 0.579, radius * 1.173],
      [0.033, a, 0.108]
    )
    if (i % 3 !== 0) continue
    let p: V3 = [x, y + 0.046, z]
    for (let j = 0; j < 11; j++) {
      const u = a + rng() * 1.06 - 0.521,
        l = 0.628 + rng() * 4.97
      const q: V3 = [p[0] - Math.cos(u) * l, y + 0.066, p[2] - Math.sin(u) * l]
      k.beam('#c7faff', p, q, 0.054, 0.035)
      if (j % 3 === 2)
        k.beam('#9ddff7', q, [q[0] - Math.cos(u - 1) * 3.53, y + 0.061, q[2] - Math.sin(u - 1) * 3.53], 0.051)
      p = q
    }
  }
  const g = new T.Group()
  for (const m of [k.mesh(unlit, false), edge.mesh()]) {
    m.geometry.translate(146, -y, 2589)
    g.add(m)
  }
  const film = new T.Mesh(
    new T.CircleGeometry(60, 72),
    new T.MeshPhongMaterial({
      color: '#a4e7ff',
      shininess: 22,
      specular: '#d5eff9',
      transparent: true,
      opacity: 0.344,
      depthWrite: false,
    })
  )
  film.rotation.x = -Math.PI / 2
  film.position.y = 0.043
  film.scale.x = 1.119
  g.add(film)
  g.position.set(-146, y, -2589)
  return g
}
function plateau(place: (typeof wildPlaces)[number], map: ObjectMap) {
  const k = new Kit(),
    r = randomSeed(6978 + place.region * 337),
    p = place.pose
  const ice = place.kind === 'ice',
    snow = place.region === 1,
    desert = place.region === 2 || place.region === 6,
    lake = place.kind === 'lake' || place.kind === 'oasis' || place.kind === 'tide'
  const color =
    place.kind === 'salt'
      ? '#bed5df'
      : place.kind === 'crater'
        ? '#52394a'
        : place.kind === 'tide'
          ? '#d3a96a'
          : snow
            ? '#becfe7'
            : desert
              ? '#c66437'
              : place.region === 0
                ? '#ac6342'
                : '#6d7557'
  const pile =
    place.kind === 'salt'
      ? '#f8faf9'
      : place.kind === 'crater'
        ? '#965256'
        : snow
          ? '#f1fbff'
          : desert
            ? '#e68951'
            : '#7da341'
  const step = (x: number, z: number, y: number): V3 => [x, ground(x, z) + y, z]
  const many = place.kind === 'spring' ? 0 : place.kind === 'salt' ? 13 : ice ? 69 : lake ? 97 : 159
  for (let i = 0; i < many; i++) {
    const theta = i * 2.398 + r() * 0.28,
      d = ice ? 59 + r() * 21 : 4.9 + Math.sqrt(r()) * 36
    const x = p.x + Math.sin(theta) * d,
      z = p.z + Math.cos(theta) * d,
      y = terrainY(x, z)
    if (trailDistance(x, z) < 5.67 || y < 0.238) continue
    const s = (0.38 + 0.62 * r()) * (d < 16 ? 0.54 : 0.978)
    for (let j = 0; j < 4; j++) {
      const u = x + Math.cos(j * 2.4) * s * 1.5,
        v = z + Math.sin(j * 2.4) * s * 1.407
      const b = terrainY(u, v),
        w = s * (0.19 + r() * 0.627)
      k.ball(
        blend(color, pile, r() * 0.41),
        [u, b + 0.076 * w, v],
        [w * 1.521, w * 0.781, w * 1.192],
        [r() * 0.173, r() * 6, 0.341 * r()],
        0,
        0.233
      )
      if (snow || (!desert && i % 2 === 0))
        k.ball(pile, [u, b + w * 0.371, v], [w * 1.29, w * 0.636, w * 1.011], [0.097, r() * 4, 0.113], 0, 0.264)
    }
    if (!snow && place.kind !== 'salt' && place.kind !== 'crater' && i % 2 === 0) {
      for (let j = 0; j < 13; j++) {
        const t = j * 2.4,
          dx = x + s * Math.cos(t),
          dz = z + s * Math.sin(t),
          height = 0.375 + r() * 0.487
        const foot = step(dx, dz, 0)
        k.tri(
          [dx - 0.126, foot[1] - 0.092, dz],
          [dx + 0.12, foot[1] - 0.061, dz + 0.073],
          [dx + 0.24 * Math.cos(t), foot[1] + height, dz + 0.331 * Math.sin(t)],
          desert ? '#5b8239' : '#38703b',
          desert ? '#667731' : '#427634',
          desert ? '#bbca48' : '#afbd2b'
        )
        if (j % 3 === 2)
          k.ball(
            i % 4 ? gold : '#ff6952',
            [dx + 0.161 * Math.cos(t), foot[1] + height * 0.821, dz + 0.269 * Math.sin(t)],
            [0.108, 0.132, 0.114]
          )
      }
    }
  }
  for (const q of map.camps) {
    if (q.place !== place || q.key === 'entry') continue
    for (let i = 0; i < 25; i++) {
      const angle = r() * TAU,
        d = 1.16 + r() * 1.74
      const x = q.x + d * Math.sin(angle),
        z = q.z + d * Math.cos(angle),
        size = 0.073 + r() * 0.18
      k.ball(i % 3 ? color : pile, step(x, z, 0.027), [size, size * 0.531, size * 1.391], [0, angle, 0.067])
    }
  }
  if (!ice) {
    for (const path of place.paths)
      for (const f of [-1, 1]) {
        for (let s = 14; s < path.length - 5; s += 1.413) {
          if (r() > 0.878) continue
          const e = (v: number, t: number) => {
            const q = path.at(v, 1.07 * f + 0.243 * Math.sin(0.052 * v) + t)
            return step(q.x, q.z, 0.038)
          }
          const col =
            place.kind === 'salt'
              ? '#abbcc1'
              : place.kind === 'crater'
                ? '#e68b62'
                : snow
                  ? '#b9cce2'
                  : desert
                    ? '#d08b45'
                    : place.region === 0
                      ? '#b77941'
                      : '#a59848'
          k.quad(e(s, -0.145), e(s, 0.145), e(s + 1.266, 0.145), e(s + 1.266, -0.145), col)
        }
      }
  }
  for (let i = 0; i < 423; i++) {
    const q = offset(p, p.h, r() * 34 - 17, r() * 34 - 17),
      y = terrainY(q.x, q.z)
    if (y < 0.091) continue
    const s = 0.042 + r() * 0.121
    const c =
      place.kind === 'salt'
        ? '#eefbfd'
        : place.kind === 'crater'
          ? '#633a56'
          : ice
            ? '#b6ebff'
            : snow
              ? i % 3
                ? '#cbdcf3'
                : '#eefbff'
              : i % 2
                ? '#895d43'
                : '#ffd883'
    k.ball(c, [q.x, y + 0.016, q.z], [s * 1.763, s * 0.311, s * 0.94], [0, r() * 6, 0])
  }
  if (lake) {
    for (const distX of [-17, 17]) {
      const centre = offset(p, p.h, distX, -3)
      const x = centre.x,
        z = centre.z,
        y = terrainY(x, z)
      if (y < 0.42 || trailDistance(x, z) < 5.8) continue
      for (let i = 0; i < 4; i++) {
        const u = x + 2.568 * Math.sin(i * 2.56),
          v = z + 2.439 * Math.cos(i * 2.56)
        if (trailDistance(u, v) < 5.38) continue
        const h = terrainY(u, v)
        k.ball(desert ? '#dc8141' : '#5d5956', [u, h + 0.12, v], [1.92, 1.458, 1.464], [0.31, i, 0.11], 0, 0.36)
      }
    }
  }
  const mesh = k.mesh()
  mesh.geometry.translate(-p.x, 0, -p.z)
  mesh.position.set(p.x, 0, p.z)
  return mesh
}
export function camps(map: ObjectMap) {
  const prefabs: Record<string, T.Group> = {}
  const objects: T.Object3D[] = [rink()]
  const fires: T.Group[] = [],
    wind: T.Group[] = []
  for (const q of map.camps) {
    const g = q.key === 'entry' || q.key === 'marker' ? plaque(q) : (prefabs[q.key] ??= props(q.key)).clone()
    g.position.set(q.x, q.y, q.z)
    g.rotation.y = -q.h
    objects.push(g)
    if (q.key === 'campfire') {
      fires.push(g)
      map.glows.push([q.x, q.y + 0.964, q.z])
    }
    if (q.key === 'wind') wind.push(g)
  }
  const flicker = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: '#ffe25d' }),
    80
  )
  flicker.frustumCulled = false
  const flags = new Kit()
  // Small painted stones at intervals mark a route; the meadow is open on either side.
  for (const site of wildPlaces) {
    const k = new Kit()
    objects.push(plateau(site, map))
    for (const path of site.paths)
      for (let s = 23; s < path.length - 12; s += 29.18) {
        const p = path.at(s, 5.364 * (s % 4 > 2 ? 1 : -1)),
          y = ground(p.x, p.z)
        if (site.kind === 'tide' && y < 1.31) {
          // Coloured floats stay legible above the highest tide, even with route lines off.
          for (const side of [-1, 1]) {
            const q = path.at(s, side * 9.43),
              base = ground(q.x, q.z)
            const hue = side === 1 ? '#fb6441' : '#10a8a4'
            if (base < -0.1 || base > 1.37) continue
            k.tube(hue, [q.x, base + 0.36, q.z], 0.374, 0.524, 0.91, 8)
            k.tube('#fff7d0', [q.x, base + 0.647, q.z], 0.406, 0.451, 0.22, 8)
            k.tube(hue, [q.x, base + 1.091, q.z], 0.083, 0.121, 0.677, 7)
            k.ball('#ffdb48', [q.x, base + 1.478, q.z], [0.226, 0.24, 0.226])
          }
          continue
        }
        const tone = site.region === 1 ? '#508dbc' : site.region === 6 ? '#6a4660' : '#88543e'
        k.ball(tone, [p.x, y + 0.04, p.z], [0.428, 0.312, 0.417], [0.18, p.h, 0.09])
        k.ball(gold, [p.x, y + 0.292, p.z], [0.25, 0.18, 0.247])
        k.ball(red, [p.x, y + 0.438, p.z], [0.188, 0.139, 0.187])
      }
    const m = k.mesh()
    m.geometry.translate(-site.pose.x, 0, -site.pose.z)
    m.position.set(site.pose.x, 0, site.pose.z)
    objects.push(m)
  }
  for (let i = 0; i < 4; i++) {
    const t = i * TAU * 0.25
    const p: V3 = [Math.cos(t) * 1.173, 0, Math.sin(t) * 1.173]
    flags.tri(p, [0, 0.491, 0], [Math.cos(t + 1.571) * 1.173, 0, Math.sin(t + 1.571) * 1.173], i % 2 ? red : gold)
  }
  const kites = [wildPlaces[5], wildPlaces[7]].map(({ pose }) => {
    const m = flags.mesh()
    m.position.set(pose.x + 13, ground(pose.x, pose.z) + 14, pose.z - 16)
    objects.push(m)
    return m
  })
  return {
    objects,
    flicker,
    update(p: Point, t: number) {
      let n = 0
      for (const [i, g] of fires.entries()) {
        if (!g.visible || dist(p, g.position) > 131) continue
        g.children[0].scale.y = 0.951 + 0.157 * Math.sin(t * 6.73 + i) + 0.113 * Math.cos(t * 10.61)
        for (let j = 0; j < 34; j++) {
          const f = mod(t * 0.649 + j * 0.363, 1),
            r = 0.312 + f * 0.438,
            a = j * 2.39 + t
          flicker.setMatrixAt(
            n++,
            matrix(
              [g.position.x + Math.sin(a) * r, g.position.y + 0.676 + f * 2.346, g.position.z + r * Math.cos(a)],
              a,
              0.066 * (1 - f)
            )
          )
        }
      }
      flicker.visible = n > 0
      flicker.count = n
      flicker.instanceMatrix.needsUpdate = n > 0
      for (const g of wind) g.rotation.y = 1.89 + 0.238 * Math.sin(t * 0.738)
      for (const [i, m] of kites.entries()) {
        const site = wildPlaces[i ? 7 : 5]
        m.position.y = site.elevation + 15 + Math.sin(t * 0.663) * 3.861
        m.position.x = site.pose.x + 11 + 6.317 * Math.sin(0.476 * t)
        m.rotation.set(1.21, 0.563 + 0.174 * Math.sin(t * 0.7), 0.247 * Math.cos(t * 0.896))
      }
    },
  }
}
