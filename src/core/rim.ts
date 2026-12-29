import { ground } from './land'
import { smooth, TAU } from './math'
import type { ObjectMap } from './objects'
import { crater } from './outer-islands'

export const rimRadius = 190.6
export const rimHalfWidth = 0.22
const count = 192
const signs = new Set([13, 36, 58, 83, 104, 131, 151, 177])

// Both the render mesh and collision hulls follow these chords. Offset the
// posts by half a span so the southern lookout looks through an open bay.
export function rimPosts() {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.5) * TAU) / count
    const x = crater.x + rimRadius * Math.sin(angle)
    const z = crater.z + rimRadius * Math.cos(angle)
    const fromLookout = Math.min(i + 0.5, count - i - 0.5)
    const height = 0.56 + 0.49 * smooth(2.5, 6.5, fromLookout)
    return { x, z, y: ground(x, z), angle, height, warning: signs.has(i) }
  })
}

export function registerRim(map: ObjectMap) {
  const posts = rimPosts()
  for (const [i, a] of posts.entries()) {
    const b = posts[(i + 1) % posts.length]
    map.addWall(a, b, rimHalfWidth, 'rim-rail', Math.max(a.height, b.height))
    // A high sign only blocks a camera or car at the sign itself. The rest
    // of the cable span stays at its actual low height.
    if (a.warning) {
      map.addBox({ x: a.x, z: a.z, h: -a.angle }, 0.083, 0.084, 'rim-rail-post', 2.03, a.y)
      map.addBox({ x: a.x, z: a.z, h: -a.angle }, 0.737, 0.117, 'rim-rail-sign', 2.719, a.y, a.y + 1.429)
    }
  }
}
