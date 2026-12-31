import * as T from 'three/webgpu'
import { cameraPosition, densityFogFactor, distance, fog, positionWorld, smoothstep, uniform } from 'three/tsl'
import type { Point } from '../core/math'
import { panoramas } from '../core/panorama'
import type { Kit } from './kit'
import { cliffGate, glacier, forestBridge, shipwreck } from './panorama-coast'
import { aqueduct, castle, harbour } from './panorama-town'

export type Setpiece = {
  body: Kit
  lights?: Kit
  moving?: { kit: Kit; pose: (mesh: T.Object3D, t: number) => void }[]
}

// Keep the silhouettes legible from the road without altering the island's
// weather. In heavy fog the lights and the masonry fade out together.
function materials(scene: T.Scene) {
  const body = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide })
  const lights = new T.MeshBasicNodeMaterial({ vertexColors: true, side: T.DoubleSide })
  const mist = scene.fog
  if (mist instanceof T.FogExp2) {
    const density = uniform(mist.density).onRenderUpdate(() => mist.density)
    const distanceToEye = distance(cameraPosition, positionWorld)
    const strength = smoothstep(330, 665, distanceToEye).mul(0.41).add(0.59)
    const weight = densityFogFactor(density.mul(strength))
    for (const m of [body, lights]) {
      m.fog = false
      m.outputNode = fog(uniform(mist.color), weight)
    }
  }
  return { body, lights }
}

const make: (() => Setpiece)[] = [cliffGate, glacier, aqueduct, harbour, forestBridge, castle, shipwreck]

/** Separate from near scenery: no road props, shadow casters, colliders,
 * terrain edits or save indices. One merged static mesh per composition. */
export function panorama(scene: T.Scene) {
  const material = materials(scene)
  const groups = panoramas.map(view => {
    const { body, lights, moving = [] } = make[view.region]()
    const group = new T.Group()
    group.name = view.name
    group.position.set(view.center.x, 0, view.center.z)
    group.rotation.y = -view.h
    const stone = body.mesh(material.body, false)
    stone.receiveShadow = false
    group.add(stone)
    if (lights) group.add(lights.mesh(material.lights, false))
    const motion = moving.map(({ kit, pose }) => {
      const part = kit.mesh(material.body, false)
      part.receiveShadow = false
      group.add(part)
      return { part, pose }
    })
    group.visible = false
    scene.add(group)
    return { group, motion, range: (879 + view.radius) ** 2 }
  })
  return {
    update(p: Point, t: number, night: number) {
      material.lights.color.setScalar(0.44 + night * 1.91)
      for (const { group, motion, range } of groups) {
        const q = group.position
        group.visible = (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < range
        if (group.visible) for (const { part, pose } of motion) pose(part, t)
      }
    },
  }
}
