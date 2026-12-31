import { angle, type Point } from './math'
import { roadById, type Pose } from './roads'

/** In metres from the recommended lane, facing the landmark. Place the eye
 * at offset(pose, bearing(pose,center), side, -back), car.y + height.
 * Aim at center with target height focusY - bias * horizontal eye distance.
 * Vertical FOV in degrees, and the recommended lighting preference. */
export type PanoramaCamera = {
  back: number
  height: number
  fov: number
  bias: number
  side: number
  light: 0 | 1 | 2 | 3 | 4
}

export type Panorama = {
  name: string
  region: number
  center: Point
  radius: number
  focusY: number
  /** Road station in metres and recommended viewing lane/direction. */
  road: string
  s: number
  pose: Pose
  /** Heading looking at the front of the scenery, in driving coordinates. */
  h: number
  camera: PanoramaCamera
}

const shots: PanoramaCamera[] = [
  { back: 16, height: 5.65, fov: 35, bias: 0.134, side: 1.49, light: 0 },
  { back: 18, height: 6.7, fov: 42, bias: 0.141, side: 1.95, light: 1 },
  { back: 16, height: 5.65, fov: 35, bias: 0.134, side: 1.49, light: 4 },
  { back: 16, height: 5.65, fov: 35, bias: 0.134, side: 1.49, light: 3 },
  { back: 16, height: 5.65, fov: 35, bias: 0.134, side: 1.49, light: 1 },
  { back: 16, height: 5.65, fov: 38, bias: 0.106, side: 1.49, light: 4 },
  { back: 21, height: 9.53, fov: 42, bias: 0.128, side: 1.88, light: 0 },
]

function vista(
  region: number,
  name: string,
  x: number,
  z: number,
  radius: number,
  focusY: number,
  h: number,
  road: string,
  s: number,
  reverse = false
): Panorama {
  const lane = roadById[road].at(s, reverse ? -1.6 : 1.6)
  const pose = { x: lane.x, z: lane.z, h: angle(lane.h + (reverse ? Math.PI : 0)) }
  return { name, region, center: { x, z }, radius, focusY, road, s, pose, h, camera: shots[region] }
}

// The road provides the viewpoint. All seven silhouettes stand in deep
// water, away from the playable beach, off-road routes and bridge decks.
export const panoramas = [
  vista(0, '白帆海蚀门', -606, -42, 55, 23, -0.345, 'AB', 118),
  vista(1, '琉璃冰峡', -1085, -1845, 92, 117, -1.93, 'cj', 39, true),
  vista(2, '赤金渡渠', 1892, 298, 37, 19, 1.869, 'v泉', 198),
  vista(3, '霓湾货港', 907, 2090, 84, 30, 3.398, '樱东', 550),
  vista(4, '松桥双屿', -1969, 78, 62, 23, -0.69, 'κμ', 210),
  vista(5, '云崖古堡', -2707, -2545, 66, 59, 2.274, '涧虹', 40, true),
  vista(6, '黑潮断桅', 4194, 3295, 80, 33, 2.584, '曜炭', 856),
]
