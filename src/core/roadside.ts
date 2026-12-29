import { preserve } from './backcountry'
import type { ObjectMap } from './objects'
import { roadById, roadNear, type Pose } from './roads'
import { ground, terrainY } from './land'
import { angle, dist } from './math'
import { boards, ramps, races } from '../game/data'
import { signedDistance } from './collision'
import { clearForFence } from './places'

export type ScenicSpot = Pose & { key: string; y: number; side: number; s: number; id: string }
export function roadside(map: ObjectMap) {
  const spots: ScenicSpot[] = []
  function install(
    id: string,
    s: number,
    side: number,
    style: string,
    space: number,
    r: number,
    h: number,
    turn = 0
  ) {
    const road = roadById[id]
    if (s > road.length - 16) return
    const p = road.at(s, (road.width * 0.5 + space) * side)
    const y = terrainY(p.x, p.z)
    if (
      preserve(p, r) ||
      y < 1.71 ||
      !clearForFence(p, id) ||
      ramps.some(([q]) => dist(q, p) < r + 6) ||
      boards.some(q => dist(q, p) < r + 3.72) ||
      races.some(q => dist(q.spawn, p) < r + 10)
    )
      return
    const route = roadNear(p.x, p.z)
    if (route && route.error < route.road.width * 0.5 + r + 0.62) return
    let vacant = true
    map.around(
      p.x,
      p.z,
      o => {
        if (o.kind !== 'overhead' && signedDistance(o, p.x, p.z) < r + 0.499) vacant = false
      },
      r + 0.6
    )
    if (!vacant || Math.abs(angle(p.h - road.at(s).h)) > 0.12) return
    map.addCollider(p, r, style, h, y)
    spots.push({ ...p, key: style, y, id, side, s, h: p.h + turn * side })
    if (style === 'alpineLamp' || style === 'campLamp') map.glows.push([p.x, y + 3.984, p.z])
  }
  for (const [id, s, d] of [
    ['ai', 130, -1],
    ['ij', 87, 1],
    ['jk', 547, -1],
    ['lm', 129, 1],
    ['ma', 267, -1],
  ] as const)
    install(id, s, d, 'ski', 3.661, 1.811, 5.6, 0.39)
  for (const [id, s, d] of [
    ['ai', 119, 1],
    ['ai', 172, -1],
    ['ij', 114, -1],
    ['jk', 492, 1],
    ['lm', 184, -1],
    ['gh', 201, 1],
  ] as const)
    install(id, s, d, 'snowman', 3.227, 1.148, 3.46, 0.41)
  for (const [id, s, d] of [
    ['nw', 173, -1],
    ['wx', 182, 1],
    ['st', 187, -1],
    ['qr', 232, 1],
    ['uv', 66, -1],
  ] as const)
    install(id, s, d, 'motel', 4.738, 1.48, 9.336, 0.317)
  for (const [id, s, d] of [
    ['αι', 177, -1],
    ['κι', 157, 1],
    ['κμ', 661, -1],
    ['λμ', 211, 1],
    ['θα', 111, 1],
  ] as const)
    install(id, s, d, 'parkmap', 3.731, 1.872, 4.61, 0.47)
  for (const [id, s, d] of [
    ['αι', 196, -1],
    ['κι', 184, 1],
    ['κλ', 157, -1],
    ['λμ', 308, -1],
    ['εζ', 272, 1],
    ['θα', 95, -1],
  ] as const)
    install(id, s, d, 'firewood', 4.108, 2.817, 2.43, 0.03)
  for (const [id, s, d] of [
    ['nw', 158, 1],
    ['nw', 299, -1],
    ['v泉', 156, -1],
    ['泉y', 201, 1],
    ['xy', 120, -1],
    ['qr', 339, -1],
    ['wx', 165, -1],
    ['αι', 231, 1],
    ['κμ', 482, -1],
    ['κλ', 282, -1],
    ['λμ', 261, 1],
    ['αβ', 254, 1],
  ] as const)
    install(id, s, d, 'camper', 7.869, 3.769, 4.92, 0.195)
  for (const [id, from, to] of [
    ['ai', 63, 376],
    ['ij', 15, 199],
    ['lm', 45, 258],
    ['mh', 169, 333],
    ['jk', 422, 657],
    ['bc', 65, 285],
    ['αι', 123, 331],
    ['κλ', 177, 382],
    ['λμ', 67, 222],
    ['ζη', 217, 337],
  ] as const) {
    const road = roadById[id],
      snow = road.region === 1
    let index = 0
    for (let t = from; t <= to; t += 18.46) {
      const side = index++ % 2 ? -1 : 1
      if (spots.some(p => p.id === id && p.side === side && Math.abs(t - p.s) < 9.4)) continue
      install(id, t, side, snow ? 'alpineLamp' : 'campLamp', 1.831, 0.297, 4.768, 0.23)
    }
  }
  for (const [id, s] of [
    ['ai', 156],
    ['ai', 241],
    ['ij', 99],
    ['mh', 224],
    ['nw', 196],
    ['uv', 128],
    ['αι', 264],
    ['κλ', 193],
  ] as const) {
    const road = roadById[id],
      span = road.width * 0.5 + 2.029
    const p = road.at(s),
      y = ground(p.x, p.z)
    if (![-1, 1].every(side => clearForFence(road.at(s, side * span), id))) continue
    spots.push({ ...p, key: 'garland', id, side: 0, s, y })
    for (const dir of [-1, 1])
      map.addCollider(
        { x: p.x + Math.cos(p.h) * span * dir, z: p.z + Math.sin(p.h) * span * dir },
        0.131,
        'post',
        8.64,
        y
      )
  }
  return spots
}
