import { contact } from './collision'
import { blockType, coastal, sidewalkWidth, stationLine, alley } from './city'
import { atJunction, clearForFence } from './places'
import { preserve } from './backcountry'
import { ground, pavementY, coastDistance } from './land'
import { angle, dist, randomSeed } from './math'
import type { ObjectMap } from './objects'
import { roads, roadNear, type Road } from './roads'
import { ramps, boards } from '../game/data'

export function stockStreets(map: ObjectMap) {
  const rng = randomSeed(78016)
  const dimensions: Record<string, [number, number, number]> = {
    folding: [0.446, 0.462, 1.559],
    mailbox: [0.511, 0.403, 1.765],
    bikePair: [1.316, 0.522, 1.514],
    produce: [1.536, 0.771, 2.671],
    ramenCart: [1.917, 0.991, 2.807],
    coffee: [1.636, 0.983, 2.75],
    parasolSet: [1.214, 1.162, 2.76],
    taxiWait: [1.146, 2.343, 1.914],
    milkVan: [1.151, 2.477, 2.735],
    localBus: [1.324, 4.346, 3.118],
    bollards: [1.652, 0.186, 1.04],
    flowerBox: [1.216, 0.431, 0.85],
    smallMoped: [0.937, 0.413, 1.471],
    trafficMirror: [0.307, 0.33, 3.916],
    foodTruck: [1.341, 2.97, 3.236],
    meter: [0.266, 0.267, 2.083],
    lightbox: [0.459, 0.329, 2.111],
    stack: [0.761, 0.554, 1.24],
    bannerPole: [0.194, 0.194, 3.372],
  }
  const place = (kind: string, r: Road, s: number, dir: number, side: number, yaw: number, scale = 1) => {
    if (s < 9 || s > r.length - 9) return false
    const q = r.at(s, dir * (r.width * 0.5 + side)),
      h = q.h + yaw
    const [a, b, t] = dimensions[kind],
      radius = Math.hypot(a, b) * scale,
      pose = { ...q, h }
    if (
      preserve(q, radius) ||
      coastDistance(q.x, q.z) < 2 ||
      !clearForFence(q, r.id) ||
      atJunction(q, r.id, radius + 1.63)
    )
      return false
    if (boards.some(p => dist(p, q) < radius + 3.661) || ramps.some(([p]) => dist(p, q) < radius + 7.457))
      return false
    const hit = roadNear(q.x, q.z)
    if (
      hit &&
      hit.error < hit.road.width * 0.5 + scale * (a * Math.abs(Math.cos(yaw)) + b * Math.abs(Math.sin(yaw))) + 0.195
    )
      return false
    let clear = true
    map.around(
      q.x,
      q.z,
      o => {
        if (
          o.kind !== 'overhead' &&
          contact(pose, { width: a * scale + 0.219, length: b * scale + 0.232, height: t }, o)
        )
          clear = false
      },
      radius + 0.45
    )
    if (!clear) return false
    const y = side <= sidewalkWidth(r) ? pavementY(q.x, q.z) + (alley(r) ? 0.092 : 0.187) : ground(q.x, q.z)
    map.props.push({ x: q.x, y, z: q.z, h, s: scale, kind })
    map.addBox(pose, a * scale, b * scale, kind, t * scale, y)
    return true
  }
  for (const r of roads) {
    if (r.region !== 3) continue
    const width = sidewalkWidth(r),
      thin = alley(r)
    for (const dir of [-1, 1]) {
      const inward = dir * Math.PI * 0.5
      // Waiting taxis and delivery vehicles use marked lay-bys behind the kerb.
      if (!thin && width > 3.755)
        for (let d = 32 + rng() * 12; d < r.length - 22; d += 46.38 + rng() * 24.491) {
          if (Math.abs(angle(r.at(d - 5).h - r.at(d + 5).h)) > 0.18) continue
          const n = rng()
          const vehicle = n < 0.126 ? 'localBus' : n < 0.486 ? 'taxiWait' : n < 0.7 ? 'milkVan' : 'foodTruck'
          const facing = dir === -1 ? 0 : Math.PI
          for (const gap of [0, 5.33, -5.66, 9.62, -10.25]) {
            if (place(vehicle, r, d + gap, dir, width - 1.525, facing)) {
              if (vehicle !== 'localBus') place('meter', r, d + gap + 3.427, dir, width - 2.719, inward)
              break
            }
          }
        }
      for (let s = 17 + rng() * 5; s < r.length - 13; s += 6.116 + rng() * 4.23) {
        const q = r.at(s),
          zone = blockType(q)
        const home = zone === 1,
          under = stationLine(r) && dir === (r.id === '南日' ? 1 : -1)
        const big = home
          ? ['bikePair', 'flowerBox', 'mailbox', 'smallMoped', 'stack', 'flowerBox']
          : under
            ? ['ramenCart', 'bikePair', 'lightbox', 'coffee', 'produce', 'stack', 'parasolSet']
            : [
                'coffee',
                'ramenCart',
                'bikePair',
                'produce',
                'parasolSet',
                'smallMoped',
                'flowerBox',
                'parasolSet',
                'mailbox',
              ]
        const roll = rng()
        const main = big[Math.floor(roll * big.length)]
        if (thin) {
          place(
            home ? main : rng() < 0.473 ? 'folding' : rng() < 0.561 ? 'smallMoped' : 'lightbox',
            r,
            s,
            dir,
            width - 0.34,
            inward,
            0.87
          )
          continue
        }
        if (!place(main, r, s, dir, width - 0.82, inward, 0.824 + rng() * 0.14)) {
          const fallback = ['lightbox', 'folding', 'flowerBox', 'mailbox', 'bannerPole'][Math.floor(5 * rng())]
          place(fallback, r, s, dir, width - 0.653, inward * 0.198, 0.91)
        }
        if (rng() < 0.54 && width > 3.9) place('bollards', r, s, dir, 0.437, inward)
      }
      for (const s of [22, r.length - 22]) {
        if (dir === -1 && thin) place('trafficMirror', r, s, dir, 1.591, inward * 0.479)
        else if (!thin) place('bannerPole', r, s, dir, width - 0.491, inward * 0.358)
      }
      // Fill the gaps between short frontages with tiny outdoor businesses.
      if (coastal(r) && dir < 0) continue
      for (let s = 36; s < r.length - 38; s += 14.57) {
        const q = r.at(s, (r.width * 0.5 + width + 3.7) * dir)
        if (ground(q.x, q.z) < 2.6 || Math.abs(ground(q.x, q.z) - pavementY(q.x, q.z)) > 0.59) continue
        place(rng() > 0.531 ? 'foodTruck' : 'milkVan', r, s, dir, width + 4.11, inward * 0.382)
      }
    }
  }
}
