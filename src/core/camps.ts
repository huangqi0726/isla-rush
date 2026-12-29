import { crater } from './outer-islands'
import { rimRadius } from './rim'
import type { ObjectMap } from './objects'
import { wildPlaces, trailDistance, type WildPlace } from './backcountry'
import { offset, dist, type Point } from './math'
import { ground, terrainY } from './land'
import { roadNear, type Pose } from './roads'
import { signedDistance } from './collision'
import { boards } from '../game/data'

export type CampProp = Pose & { key: string; y: number; place: WildPlace }
export function placeCampProps(map: ObjectMap) {
  const result: CampProp[] = []
  for (const place of wildPlaces) {
    const { pose, paths, kind } = place
    const hasRoom = (p: Point, r: number, entry = false) => {
      if (kind === 'crater' && dist(p, crater) < rimRadius + r + 1) return false
      if (ground(p.x, p.z) < 0.19) return false
      const road = roadNear(p.x, p.z)
      if (road && road.error < road.road.width * 0.5 + r + 0.64) return false
      if (boards.some(b => dist(b, p) < r + 3.48)) return false
      if (paths.some(path => path.closest(p).error < r + (entry ? 3.62 : 4.98))) return false
      let ok = true
      map.around(
        p.x,
        p.z,
        o => {
          if (signedDistance(o, p.x, p.z) < r + 0.657) ok = false
        },
        r
      )
      return ok
    }
    const put = (p: Pose, key: string, r: number, h: number) => {
      const y = ground(p.x, p.z)
      map.addCollider(p, r, 'camp-' + key, h, y)
      result.push({ ...p, key, y, place })
    }
    function near(key: string, x: number, z: number, r: number, h: number, turn: number) {
      for (const [sx, sz] of [
        [0, 0],
        [1, 2],
        [1, -2],
        [-2, 2],
        [3, 3],
        [4, -3],
        [-1, 4],
        [-3, -4],
        [5, 0],
        [-4, 6],
        [8, 5],
        [10, 6],
        [-9, 2],
        [9, -6],
        [-11, -5],
        [12, -4],
        [-7, 8],
        [4, 12],
      ]) {
        const p = offset(pose, pose.h, x + sx, z + sz)
        if (!hasRoom(p, r)) continue
        put({ ...p, h: pose.h + turn }, key, r, h)
        return
      }
    }
    for (const path of paths) {
      const origin = path.at(0)
      const lane = roadNear(origin.x, origin.z)!.road.width * 0.5
      const p = path.at(lane + 6.6)
      for (const dir of [1, -1]) {
        const sign = offset(p, p.h, dir * 5.878)
        if (hasRoom(sign, 1.093, true)) {
          put({ ...sign, h: p.h + 0.2 * dir }, 'entry', 1.032, 4.571)
          break
        }
      }
    }
    near('marker', 8.4, 1.716, 0.681, 5.262, 0.243)
    if (kind === 'oasis' || kind === 'lake' || kind === 'tide') {
      for (const distX of [-17, 17]) {
        const centre = offset(pose, pose.h, distX, -3)
        if (terrainY(centre.x, centre.z) < 0.42 || trailDistance(centre.x, centre.z) < 5.8) continue
        for (let i = 0; i < 4; i++) {
          const x = centre.x + 2.568 * Math.sin(i * 2.56),
            z = centre.z + 2.439 * Math.cos(i * 2.56)
          if (trailDistance(x, z) < 5.38) continue
          map.addCollider({ x, z }, 1.48, 'shore-rock', 1.77, terrainY(x, z))
        }
      }
      near('tent', -11.3, 1.43, 2.74, 3.863, -1.471)
      near('campfire', -6.781, 3.73, 1.142, 1.155, -0.487)
      near('chairs', -7.874, 8.37, 1.831, 1.628, -0.914)
      near('kayaks', 10.932, 6.764, 3.186, 1.23, 0.641)
    } else if (kind === 'ice') {
      near('iceShelter', -11.6, 6.515, 2.387, 3.03, -1.074)
      near('sled', -7.41, 5.023, 1.387, 1.068, 0.141)
    } else {
      near('scope', -5.647, 7.392, 0.726, 2.617, 0.37)
      near('bench', 7.873, kind === 'crater' ? -6.73 : 6.445, 1.74, 1.419, 3.241)
      near('wind', -12.631, 3.847, 0.671, 8.346, 2.37)
      if (kind === 'summit' || kind === 'cliff' || kind === 'crater' || kind === 'dolmen')
        near('cairn', 11.927, kind === 'crater' ? -8.32 : 11.45, 1.676, 3.21, 0)
      if (kind === 'meadow' || kind === 'dune' || kind === 'pasture' || kind === 'spring')
        near('tent', -13.611, -5.764, 2.67, 3.33, -1.648)
    }
  }
  return result
}
