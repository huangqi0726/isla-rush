import * as T from 'three/webgpu'
import { type ObjectMap } from '../core/objects'
import { TAU, dist, randomSeed, mod, type Point, type V3 } from '../core/math'
import { roadById } from '../core/roads'
import { Kit, sign, canvasMap, glow, unlit, matrix } from './kit'

const ink = '#30283a',
  silver = '#748396',
  white = '#fff6de',
  sun = '#ffbf2a',
  tomato = '#e94f39',
  jade = '#137564',
  mint = '#5ecec9',
  bark = '#6a3831',
  wood = '#bd6b39',
  sky = '#afe7fe',
  axis: V3 = [Math.PI / 2, 0, 0],
  axle: V3 = [0, 0, Math.PI / 2]
function art(key: string) {
  return canvasMap(800, 512, c => {
    const ski = key === 'ski',
      park = key === 'parkmap',
      color = ski ? '#156580' : park ? '#12584b' : '#b33832'
    c.beginPath()
    c.roundRect(3, 6, 794, 500, 44)
    c.fillStyle = '#fff4cb'
    c.fill()
    c.beginPath()
    c.roundRect(17, 19, 766, 475, 37)
    c.fillStyle = color
    c.fill()
    c.fillStyle = park ? '#cadd85' : ski ? '#caedf1' : '#ffd16a'
    c.beginPath()
    c.arc(214, 215, 149, 0, TAU)
    c.fill()
    c.fillStyle = '#ff713d'
    c.beginPath()
    c.arc(252, 163, 75, 0, TAU)
    c.fill()
    for (let i = 0; i < 3; i++) {
      const x = 143 + i * 65,
        y = 152 - (i % 2) * 42
      c.fillStyle = i % 2 ? '#345576' : '#477091'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 104, 299)
      c.lineTo(x - 98, 299)
      c.fill()
      if (ski || park) {
        c.fillStyle = white
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x - 42, y + 66)
        c.lineTo(x - 5, y + 46)
        c.lineTo(x + 11, y + 62)
        c.lineTo(x + 46, y + 67)
        c.fill()
      }
    }
    c.fillStyle = color
    c.fillRect(33, 298, 707, 81)
    c.textAlign = 'center'
    c.fillStyle = white
    c.font = 'italic 1000 105px sans-serif'
    c.fillText(ski ? 'SKI' : park ? 'PARK' : 'MOTEL', 546, 176, 367)
    c.fillStyle = '#ffcf52'
    c.font = '900 68px "Noto SC",sans-serif'
    c.fillText(ski ? '雪具租赁' : park ? '镜湖步道' : '大漠旅店', 546, 269, 347)
    c.fillStyle = '#ffe8ad'
    c.fillRect(64, 341, 666, 7)
    c.font = '900 61px sans-serif'
    c.fillText(ski ? 'FROST   /   02' : park ? 'SEQUOIA  TRAIL' : 'ROUTE   84', 401, 443)
  })
}
function billboard(key: string) {
  const k = new Kit(),
    lights = new Kit(),
    g = new T.Group()
  const ski = key === 'ski',
    park = key === 'parkmap'
  const w = ski ? 3.137 : park ? 3.379 : 5.827,
    h = w * 0.641
  const y = ski ? 3.248 : park ? 2.647 : 6.13
  const hue = ski ? '#e44547' : park ? jade : tomato
  for (const f of [-1, 1]) {
    const x = w * 0.367 * f
    k.tube(ski ? '#43617c' : bark, [x, y * 0.5 - 0.688, 0], 0.147, 0.201, y + 2.081, 9)
    k.box(white, [x, y * 0.37, 0], [0.421, 0.203, 0.423])
    k.box(hue, [x, y * 0.371 + 0.227, 0], [0.421, 0.161, 0.423])
    k.tube(ink, [x, 0.246, 0], 0.235, 0.324, 0.751)
  }
  k.bevel(hue, [0, y, 0], [w + 0.22, h + 0.238, 0.403], 0.131)
  const tex = art(key)
  g.add(sign(tex, [0, y, 0.214], w, h), sign(tex, [0, y, -0.214], w, h, Math.PI))
  if (ski || park) {
    k.box(bark, [0, y + h * 0.5 + 0.26, 0], [w + 0.652, 0.194, 1.483])
    for (const f of [-1, 1])
      k.box(ski ? '#ecf8ff' : wood, [0, y + h * 0.5 + 0.51, 0.379 * f], [w + 0.782, 0.362, 1.12], [f * 0.364, 0, 0])
    for (let j = -2; j <= 2; j++) {
      const c = j % 2 ? tomato : sun
      if (ski) {
        const x = j * 0.417
        k.bevel(c, [x, 1.046, 0.791], [0.271, 2.284, 0.084], 0.037, [-0.27, 0.08, 0.117])
        k.ball(c, [x - 0.142, 2.157, 0.523], [0.131, 0.179, 0.073])
        k.box(ink, [x, 1.109, 0.864], [0.28, 0.277, 0.109], [-0.27, 0.08, 0.11])
        k.box(white, [x - 0.084, 1.812, 0.668], [0.273, 0.139, 0.096], [-0.27, 0.081, 0.117])
      }
      lights.ball(sun, [j * 0.682, y + h * 0.5 + 0.146, 0.731], [0.075, 0.111, 0.088])
    }
    if (park) {
      for (const s of [-1, 1]) k.box(wood, [s * 0.939, 0.38, 0.762], [0.273, 1.258, 0.369])
      k.box(wood, [0, 0.877, 0.792], [3.028, 0.16, 0.852])
      for (let j = 0; j < 13; j++) {
        const a = j * 2.31
        k.ball('#659e39', [Math.sin(a) * 1.61, 0.291, Math.cos(a) * 1.09], [0.463, 0.482, 0.42], [0, a, 0.211])
        k.ball(j % 2 ? sun : tomato, [Math.sin(a) * 1.682, 0.713, Math.cos(a) * 1.164], [0.113, 0.172, 0.17])
      }
    }
  } else {
    k.box(mint, [0, y + h * 0.5 + 0.298, 0], [w * 1.12, 0.218, 0.481])
    k.box(white, [0, y - h * 0.5 - 0.234, 0], [w * 1.121, 0.218, 0.471])
    for (const f of [-1, 1]) {
      for (let i = 0; i < 14; i++)
        lights.ball(sun, [((i - 6.5) * w) / 12, y + f * (h * 0.5 + 0.288), 0.302], [0.094, 0.091, 0.103])
      for (let i = 0; i < 4; i++)
        k.tube(silver, [f * 2.452, i * 0.411 + 0.685, 0], 0.096, 0.116, 1.646, 6, [0, 0, 1.571])
    }
    k.box(tomato, [0, 3.284, 0], [3.775, 0.78, 0.231])
    k.tri([2.835, 3.249, 0.214], [1.352, 4.323, 0.214], [1.352, 2.337, 0.214], tomato)
    lights.box(white, [0, 3.273, 0.192], [3.062, 0.093, 0.072])
    for (const f of [-1, 1]) lights.beam(white, [1.342, 3.26 + f * 0.543, 0.237], [2.33, 3.265, 0.237], 0.087)
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12
      lights.beam(
        i % 2 ? sun : mint,
        [-2.386, y + 1.663, 0],
        [-2.386 + 1.436 * Math.sin(a), y + 1.663 + 1.43 * Math.cos(a), 0],
        0.078
      )
    }
  }
  g.add(k.mesh(), lights.mesh(unlit, false))
  return g
}
function camper() {
  const k = new Kit(),
    lit = new Kit()
  k.bevel(ink, [0, 0.638, 0], [2.431, 0.516, 5.573], 0.158)
  k.bevel(mint, [0, 1.192, 0], [2.568, 1.593, 5.62], 0.184)
  k.bevel(white, [0, 2.391, 0], [2.641, 1.591, 5.57], 0.263)
  k.bevel('#2f4260', [0, 2.417, 0], [2.654, 1.005, 5.628], 0.143)
  k.bevel(white, [0, 3.169, 0], [2.861, 0.236, 5.683], 0.108)
  for (const s of [-1, 1]) {
    k.box(white, [0, 2.437, s * 2.808], [0.111, 1.34, 0.131])
    for (let j = -2; j < 3; j++) k.box(white, [s * 1.329, 2.376, j * 1.006], [0.131, 1.1, 0.115])
    k.box(sun, [s * 1.289, 1.509, 0], [0.051, 0.194, 5.469])
    for (const i of [-1, 1]) {
      const z = 1.791 * i
      k.tube(ink, [s * 1.229, 0.531, z], 0.58, 0.58, 0.319, 14, axle)
      k.tube(white, [s * 1.418, 0.528, z], 0.408, 0.408, 0.116, 12, axle)
      k.tube(tomato, [s * 1.497, 0.531, z], 0.274, 0.274, 0.087, 12, axle)
      k.box(white, [s * 1.276, 2.392, i * 2.585], [0.194, 1.186, 0.329])
      k.box(silver, [s * 1.347, 1.436, i * 0.735], [0.086, 0.079, 0.331])
      k.box(wood, [s * 0.874, 3.371, i * 1.372], [0.136, 0.353, 0.137])
    }
    k.box(ink, [s * 1.051, 3.447, 0], [0.127, 0.127, 4.281])
    k.tube(ink, [s * 0.847, 1.257, 2.824], 0.241, 0.244, 0.176, 11, axis)
    lit.tube(sun, [s * 0.847, 1.257, 2.951], 0.182, 0.184, 0.081, 10, axis)
    k.box(white, [0, 0.747, s * 2.869], [2.641, 0.283, 0.164])
    k.box('#cf5550', [s * 0.851, 1.173, -2.831], [0.324, 0.411, 0.138])
    k.box(ink, [0, 3.463, s * 1.359], [2.291, 0.146, 0.14])
  }
  k.bevel('#ce713b', [-0.439, 3.8, 0.732], [0.827, 0.527, 1.395], 0.082)
  k.bevel(sun, [0.367, 3.87, 0.331], [0.672, 0.761, 2.441], 0.127)
  for (let i = 0; i < 2; i++) k.box(white, [-0.431 + i * 0.81, 3.923, 0.35], [0.133, 0.728, 0.149])
  k.tube('#d56744', [0, 3.814, -1.218], 0.267, 0.267, 1.827, 10, axle)
  k.tube(creamColor, [0, 1.489, 2.829], 0.297, 0.299, 0.183, 13, axis)
  const g = new T.Group()
  g.add(k.mesh(), lit.mesh(unlit, false))
  return g
}
const creamColor = '#ffe1b1'
function snowfriend() {
  const k = new Kit(),
    g = new T.Group()
  k.ball(white, [0, 0.667, 0], [0.835, 0.913, 0.847], [0, 0, 0], 2, 0.29)
  k.ball('#eefbff', [0, 1.889, 0], [0.637, 0.649, 0.633], [0, 0, 0], 2, 0.18)
  k.tube(tomato, [0, 1.392, 0], 0.581, 0.633, 0.257, 12)
  k.box(tomato, [-0.261, 1.258, 0.644], [0.319, 0.742, 0.146], [0.264, 0, -0.227])
  k.tube(jade, [0, 2.415, 0], 0.613, 0.811, 0.137, 12)
  k.tube(ink, [0, 2.771, 0], 0.387, 0.474, 0.671, 12)
  k.tube(tomato, [0, 2.573, 0], 0.457, 0.477, 0.176, 12)
  k.tube('#ff7424', [0, 1.824, 0.781], 0.047, 0.131, 0.473, 9, axis)
  for (const f of [-1, 1]) {
    k.ball(ink, [f * 0.249, 2.047, 0.561], [0.081, 0.094, 0.061])
    k.beam(bark, [f * 0.536, 0.979, 0], [1.144 * f, 1.747, 0.113], 0.093)
    k.ball(tomato, [1.163 * f, 1.755, 0.113], [0.151, 0.274, 0.178])
    k.ball(ink, [0, 0.844 + f * 0.232, 0.806], [0.098, 0.079, 0.072])
  }
  g.add(k.mesh())
  return g
}
function firewood() {
  const k = new Kit(),
    g = new T.Group(),
    r = randomSeed(16)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 4 - i; j++) {
      const x = 0.773 * (j - (3 - i) * 0.5),
        y = 0.319 + i * 0.661,
        z = r() * 0.348
      k.tube('#743a24', [x, y, z], 0.384, 0.396, 4.377, 9, axis, 0.021)
      for (const f of [-1, 1]) {
        k.tube('#ffb464', [x, y, z + 2.194 * f], 0.305, 0.305, 0.031, 10, axis)
        k.tube('#c98942', [x, y, z + 2.219 * f], 0.183, 0.187, 0.024, 8, axis)
        k.tube('#fcb95b', [x, y, z + 2.237 * f], 0.127, 0.125, 0.017, 8, axis)
      }
    }
  g.add(k.mesh())
  return g
}
function lamp(frost: boolean) {
  const k = new Kit(),
    lit = new Kit(),
    g = new T.Group()
  k.tube(bark, [0, 1.366, 0], 0.118, 0.236, 5.411, 8)
  k.tube(ink, [0, 3.616, 0], 0.431, 0.194, 0.323, 7)
  lit.tube('#ffcb65', [0, 4.084, 0], 0.369, 0.353, 0.768, 6)
  k.tube(frost ? '#cc4537' : jade, [0, 4.673, 0], 0.097, 0.591, 0.48, 7)
  if (frost) k.tube('#e2f1ff', [0, 4.736, 0], 0.081, 0.564, 0.492, 7)
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5
    k.tube(ink, [0.383 * Math.sin(a), 4.061, 0.383 * Math.cos(a)], 0.031, 0.029, 0.823, 6)
  }
  k.box(wood, [0, 3.379, 0], [1.432, 0.087, 0.096])
  k.box(frost ? tomato : jade, [-0.519, 2.61, 0], [0.641, 1.312, 0.093])
  for (let i = 0; i < 2; i++) k.box(white, [-0.517, 2.78 - i * 0.397, 0], [0.477, 0.087, 0.109], [0, 0, 0.343])
  g.add(k.mesh(), lit.mesh(unlit, false), glow('#ffaf42', 2.17, 0.352))
  g.children[2].position.y = 4.091
  return g
}
function garland(span: number, id: number) {
  const k = new Kit(),
    lit = new Kit(),
    g = new T.Group()
  for (const f of [-1, 1]) k.tube('#563f38', [span * f, 3.44, 0], 0.11, 0.148, 10.32, 8)
  function point(i: number): V3 {
    const x = i / 26 - 0.5
    return [span * x * 2, 6.923 + 6.189 * x * x, 0.164 * Math.sin(i * 0.398)]
  }
  for (let i = 0; i < 26; i++) {
    k.beam(ink, point(i), point(i + 1), 0.031)
    const [x, y, z] = point(i + 0.5)
    if (i % 2) {
      const alt = id === 1 ? ['#ff4a31', sky, '#fbb32d', white] : [jade, tomato, sun, white]
      k.tri(point(i + 0.076), point(i + 0.924), [x, y - 0.856, z + 0.164], alt[Math.floor(i / 2) % 4])
    } else {
      k.tube(ink, [x, y - 0.061, z], 0.074, 0.092, 0.176, 6)
      lit.ball('#ffdf68', [x, y - 0.218, z], [0.143, 0.194, 0.154])
    }
  }
  g.add(k.mesh(), lit.mesh(unlit, false))
  return g
}

export function vintages(map: ObjectMap) {
  const prefabs: Record<string, T.Group> = {
    ski: billboard('ski'),
    parkmap: billboard('parkmap'),
    motel: billboard('motel'),
    alpineLamp: lamp(true),
    campLamp: lamp(false),
    snowman: snowfriend(),
    camper: camper(),
    firewood: firewood(),
  }
  const objects = map.spots.map(p => {
    const r = roadById[p.id]
    const g = p.key === 'garland' ? garland(r.width * 0.5 + 2.029, r.region) : prefabs[p.key].clone()
    g.rotation.y = -p.h
    g.position.set(p.x, p.y, p.z)
    return g
  })
  const chimneys = map.props
    .filter(a => a.kind.startsWith('lodge') || a.kind.startsWith('cabin'))
    .map(p => {
      const u = 3.018 * p.s,
        v = -1.881 * p.s
      return {
        x: p.x + Math.cos(p.h) * u - Math.sin(p.h) * v,
        y: p.y + 12.347 * p.s,
        z: p.z + Math.sin(p.h) * u + Math.cos(p.h) * v,
      }
    })
  const smoke = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({
      color: '#f6eeee',
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
    }),
    452
  )
  smoke.frustumCulled = false
  return {
    objects,
    smoke,
    update(p: Point, t: number, wind: number) {
      let count = 0
      for (const [i, point] of chimneys.entries())
        if (dist(p, point) < 149) {
          for (let j = 0; j < 6; j++) {
            const a = mod(i * 0.622 + j / 6 + t * 0.139, 1)
            const w = (0.301 + a * 0.841) * Math.min(1, (1 - a) * 5)
            const u = a * a * (7.12 + wind * 4.585)
            smoke.setMatrixAt(
              count++,
              matrix([point.x + u, point.y + a * 6.426, point.z + u * 0.417], a * t, [w, w * 0.683, w], a)
            )
          }
        }
      smoke.count = count
      smoke.visible = count > 0
      smoke.instanceMatrix.needsUpdate = smoke.visible
    },
  }
}
