import * as T from 'three/webgpu'
import { mix, type V3 } from '../core/math'
import { rimHalfWidth, rimPosts } from '../core/rim'
import { Kit, unlit } from './kit'

type Post = ReturnType<typeof rimPosts>[number]
const iron = '#3c3443',
  rope = '#79717b',
  slate = '#594753',
  ash = '#988078'
const amber = '#ffaf39',
  ivory = '#ffe5ae'

function warning(k: Kit, lit: Kit, post: Post) {
  const { x, y, z, angle } = post
  const sn = Math.sin(angle),
    cs = Math.cos(angle)
  const point = (u: number, h: number, d: number): V3 => [x + cs * u + sn * d, y + h, z - sn * u + cs * d]
  k.box(iron, point(0, 1.431, 0), [0.149, 1.197, 0.15], [0, angle, 0])
  const frame = (d: number) => [point(-0.736, 1.431, d), point(0.736, 1.431, d), point(0, 2.718, d)]
  const front = frame(0.09),
    back = frame(-0.09)
  k.tri(front[0], front[1], front[2], iron)
  k.tri(back[2], back[1], back[0], slate)
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3
    k.quad(front[i], back[i], back[j], front[j], ash)
  }
  lit.tri(point(-0.61, 1.506, 0.101), point(0.61, 1.506, 0.101), point(0, 2.565, 0.101), amber)
  // Three rising waves above a hot surface remain readable without a font texture.
  const stripe = (a: number, h: number, b: number, v: number, w: number) => {
    k.quad(point(a - w, h, 0.116), point(a + w, h, 0.116), point(b + w, v, 0.116), point(b - w, v, 0.116), iron)
  }
  stripe(0, 1.635, 0, 1.701, 0.326)
  for (const f of [-1, 0, 1]) {
    const u = f * 0.163
    stripe(u, 1.76, u - 0.041, 1.863, 0.035)
    stripe(u - 0.041, 1.863, u + 0.033, 1.996, 0.035)
    stripe(u + 0.033, 1.996, u - 0.01, f ? 2.092 : 2.209, 0.035)
  }
}

function anchorage(k: Kit, lit: Kit, post: Post, i: number) {
  const { x, y, z, angle, height, warning: sign } = post
  const rot: V3 = [0, angle, 0]
  const block = sign || i % 7 === 4
  const base = block ? 0.315 : 0.172
  k.box(
    i % 2 ? slate : '#6b5458',
    [x, y + (base - 0.271) * 0.5, z],
    [block ? 0.693 : 0.481, base + 0.271, 2 * rimHalfWidth],
    rot,
    0.21
  )
  k.box(ash, [x, y + base, z], [block ? 0.717 : 0.502, 0.054, 0.438], rot)
  k.box(iron, [x, y + height * 0.505, z], [0.163, height * 0.976, 0.161], rot)
  k.box(block ? '#a65b33' : slate, [x, y + height - 0.027, z], [0.237, 0.064, 0.237], rot)
  if (height > 0.7 && i % 3 !== 1) {
    lit.box(i % 3 === 0 ? amber : ivory, [x, y + height - 0.134, z], [0.182, 0.089, 0.185], rot)
  }
  if (sign) warning(k, lit, post)
}

function span(k: Kit, a: Post, b: Post, i: number) {
  const angle = (a.angle + b.angle) * 0.5
  const point = (t: number, h: number, d = 0): V3 => [
    mix(a.x, b.x, t) + d * Math.sin(angle),
    mix(a.y, b.y, t) + h,
    mix(a.z, b.z, t) + d * Math.cos(angle),
  ]
  const low = Math.min(a.height, b.height) < 0.815
  for (const top of [false, true]) {
    const line = (t: number) => {
      const h = mix(a.height, b.height, t)
      const sag = (top ? 0.095 : 0.159) * (low ? 0.33 : 1)
      return point(t, (top ? h - 0.092 : h * 0.537) - 4 * t * (1 - t) * sag)
    }
    const tone = top ? rope : '#514559',
      width = top ? 0.053 : 0.036
    k.beam(tone, line(0), line(0.5), width)
    k.beam(tone, line(0.5), line(1), width)
  }
  // Short runs of cut basalt buttress the cables. Leave the southern bay open.
  if (low || i % 13 > 1) return
  for (let j = 0; j < 3; j++) {
    const start = j / 3 + 0.006,
      end = (j + 1) / 3 - 0.006
    const w = rimHalfWidth - 0.008,
      h = 0.321 + 0.03 * ((i + j) % 3)
    k.quad(point(start, h, -w), point(start, h, w), point(end, h, w), point(end, h, -w), ash)
    for (const d of [-w, w])
      k.quad(
        point(start, -0.322, d),
        point(end, -0.322, d),
        point(end, h, d),
        point(start, h, d),
        iron,
        iron,
        slate,
        slate
      )
    for (const t of [start, end])
      k.quad(point(t, -0.322, -w), point(t, -0.322, w), point(t, h, w), point(t, h, -w), slate)
  }
}

export function rimModels(): T.Object3D[] {
  const posts = rimPosts()
  const objects: T.Object3D[] = []
  // Eight independent sectors share materials and retain local bounding spheres.
  const n = posts.length / 8
  for (let start = 0; start < posts.length; start += n) {
    const origin = posts[start + n / 2]
    const local = (i: number): Post => {
      const p = posts[i % posts.length]
      return { ...p, x: p.x - origin.x, y: p.y - origin.y, z: p.z - origin.z }
    }
    const stone = new Kit(),
      markers = new Kit()
    for (let i = start; i < start + n; i++) {
      const a = local(i)
      anchorage(stone, markers, a, i)
      span(stone, a, local(i + 1), i)
    }
    const g = new T.Group()
    g.position.set(origin.x, origin.y, origin.z)
    g.add(stone.mesh(undefined, false), markers.mesh(unlit, false))
    objects.push(g)
  }
  return objects
}
