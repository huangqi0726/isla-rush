import { angle, bearing, offset } from './math'
import { roadById, spawn, type Pose } from './roads'

export type Citizen = {
  region: number
  /** Feet on the verge, facing the driver during conversation. */
  pose: Pose
  /** Parking position and direction of travel on this side of the road. */
  stop: Pose
  name: string
  job: string
}

function roadside(region: number, name: string, job: string, id: string, s: number, side: 1 | -1): Citizen {
  const r = roadById[id]
  const city = region === 3,
    half = r.width / 2
  // Keep the whole parked truck clear of the two neighbouring verge markers.
  const shift = region === 2 ? 2.08 : region === 4 ? -1.23 : 0
  const bay = r.at(s + side * shift, side * (half + (city ? 1.84 : 2.2)))
  const stop = { x: bay.x, z: bay.z, h: angle(bay.h + (side < 0 ? Math.PI : 0)) }
  const { x, z } = r.at(s + side * (city ? 6.84 : 5.5), side * (half + (city ? 4.61 : 7.5)))
  const pose = { x, z, h: bearing({ x, z }, stop) }
  return { region, name, job, pose, stop }
}

// Coordinates of the wooden fishing pier in the starting cove. Only the
// angler stands on the boards, the landing point is beyond the last post.
export const fishingSpot = {
  tip: { x: spawn.x - 13.05, y: 7.14, z: spawn.z + 0.72 },
  float: { x: spawn.x - 16.81, z: spawn.z + 0.16 },
}

// Indexed by island, so errands and returning visitors share one identity.
export const citizens: Citizen[] = [
  {
    region: 0,
    name: '阿岚',
    job: '码头钓客',
    pose: { x: spawn.x - 9.82, z: spawn.z + 2.06, h: 1.683 },
    stop: spawn,
  },
  roadside(1, '林岳', '雪山救援员', 'im', 225, 1),
  roadside(2, '苏雅', '沙漠测绘师', 'vz', 435, -1),
  roadside(3, '千夏', '夜班电台主持', '柏枫', 237, 1),
  roadside(4, '柏川', '护林员', 'ζη', 110, 1),
  roadside(5, '陶穗', '养蜂师', '桥涧', 90, 1),
  roadside(6, '周岩', '地质工程师', '瞭熔', 440, 1),
]

// Stand on the open side, away from the workbench. Only the portrait rig
// uses this mark. The player's parked car and walking pose stay untouched.
export function groupPortrait(host: Citizen) {
  const p = host.pose,
    side = host.region === 0 ? 0.822 : 0.872
  const position = offset(p, p.h, side, 0.062)
  const center = offset(p, p.h, side / 2)
  return { host, position, center }
}
