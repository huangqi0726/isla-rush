import type { ObjectMap } from '../core/objects'
import { preserve } from '../core/backcountry'
import { signedDistance } from '../core/collision'
import { ground } from '../core/land'
import { bearing, dist, offset, type Point } from '../core/math'
import { citizens } from '../core/residents'
import { roadNear, roadById, type Pose } from '../core/roads'
import { livingRadii } from '../core/living'

export type Worker = Pose & {
  region: number
  body: number
  phase: number
  /** Standing at a workstation, or walking along the shop frontage. */
  stride: number
}

export function footway(map: ObjectMap, p: Point) {
  const near = roadNear(p.x, p.z)
  if (near && near.error < near.road.width * 0.5 + 1.08) return false
  let free = true
  map.around(p.x, p.z, o => {
    if (o.from > ground(p.x, p.z) + 2.36) return
    if (signedDistance(o, p.x, p.z) < 0.545) free = false
  })
  if (!free) return false
  for (const v of map.loose.near(p) ?? []) if (dist(p, v.prop) < v.shape.radius + 0.513) return false
  return true
}

// Work from the actual equipment and pavement footprints. Nobody is
// placed in the centre of a drive-through display, a race or a marked trail.
export function localWorkers(map: ObjectMap) {
  const workers: Worker[] = []
  const safe = (q: Point) =>
    footway(map, q) &&
    !preserve(q, 0.56) &&
    citizens.every(c => dist(c.pose, q) > 6) &&
    workers.every(w => dist(w, q) > 2.2)
  const displays = map.props.filter(q => q.kind.startsWith('living') && q.kind !== 'livingPennant')
  for (const [n, site] of map.living.entries()) {
    const c = Math.cos(site.h),
      s = Math.sin(site.h)
    for (const side of n % 3 === 1 ? [1, -1] : [n % 2 ? 1 : -1]) {
      const position = (target: Point) => (target.x - site.x) * c + (target.z - site.z) * s
      const options = displays.filter(q => dist(site, q) < 11 && position(q) * side > 0)
      let placed = false
      for (const target of options) {
        const reach = livingRadii[target.kind] * target.s + 0.914
        for (const turn of [0, -0.534, 0.534]) {
          const q = offset(target, site.h + turn, side * reach)
          if (!safe(q) || Math.abs(position(q)) < 6.3 || Math.abs(ground(q.x, q.z) - target.y) > 0.529) continue
          const body = [0, 5, 2, 3, 1, 6, 4][site.region]
          workers.push({
            ...q,
            h: bearing(q, target),
            region: site.region,
            body: side < 0 ? body : (body + 2) % 8,
            phase: n * 1.713 + side,
            stride: 0,
          })
          placed = true
          break
        }
        if (placed) break
      }
    }
  }
  for (const [n, shop] of map.sites.entries()) {
    if (n % 3 === 0) continue
    const r = roadById[shop.road]
    const q = r.at(shop.along, shop.side * (r.width * 0.5 + 1.664))
    if (!safe(q)) continue
    const walk = [-1.7, -0.85, 0.85, 1.7].every(delta => safe(offset(q, q.h, 0, delta)))
    workers.push({
      ...q,
      h: walk ? q.h : bearing(q, shop),
      region: 0,
      body: n % 8,
      phase: n * 1.718,
      stride: walk ? 1.7 : 0,
    })
  }
  return workers
}
