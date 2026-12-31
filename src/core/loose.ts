import { gridKey, type Point } from './math'
import type { Body, CollisionWorld } from './collision'
import type { Prop } from './objects'
import { livingRadii } from './living'
import { waysideRadii } from './wayside'

export type Motion = 'scatter' | 'topple' | 'skid' | 'roll' | 'bend'
export type LooseProp = {
  id: number
  prop: Prop
  motion: Motion
  marker: boolean
  shape: Pick<Body, 'x' | 'z' | 'radius' | 'box' | 'top'>
}
const markerRadii: Record<string, number> = {
  marker: 0.15,
  cone: 0.32,
  flagTeal: 0.18,
  flagCoral: 0.18,
  left: 0.23,
  right: 0.23,
  snowPole: 0.12,
}
const carry = new Set([
  'folding',
  'stack',
  'lightbox',
  'livingCooler',
  'livingSki',
  'livingWater',
  'livingLantern',
  'livingFruit',
])
const posts = new Set([
  'bollards',
  'mailbox',
  'meter',
  'trafficMirror',
  'bannerPole',
  'livingKoi',
  'livingPennant',
  'livingWindsock',
])
const furniture = new Set([
  'flowerBox',
  'seat',
  'bikePair',
  'smallMoped',
  'parasolSet',
  'produce',
  'coffee',
  'ramenCart',
])
const bales = new Set(['hay', 'daleHay'])
const stones = new Set(['rock', 'snowRock', 'sandRock', 'daleRock', 'sulphur', 'forestRock', 'cinderRock'])
const timber = new Set([
  'pine',
  'palm',
  'oak',
  'jacaranda',
  'coralTree',
  'limeTree',
  'daleCypress',
  'daleBeech',
  'emberPalm',
  'birch',
  'aspen',
  'cedar',
  'fir',
  'datePalm',
  'frostFir',
  'frostPine',
  'cityTree',
])

// Decide per footprint, not just per model. The same rock mesh is used for
// roadside rubble and for outcrops considerably larger than the car.
function response(kind: string, radius: number): Motion | undefined {
  if (kind === 'cone' || carry.has(kind)) return 'scatter'
  if (posts.has(kind) || markerRadii[kind]) return 'topple'
  if (furniture.has(kind) || livingRadii[kind] || waysideRadii[kind]) return 'skid'
  if (bales.has(kind) || (stones.has(kind) && radius <= 1.17)) return 'roll'
  if (
    kind === 'cactus' ||
    kind === 'saguaro' ||
    (timber.has(kind) && radius <= (kind === 'emberPalm' ? 0.619 : 0.473))
  )
    return 'bend'
}

const cell = 16
// Immutable placement shared between runs. Each simulation owns its own
// impacts. The same index drives physics, daylight meshes, lights and shadows.
export class LooseIndex {
  readonly items: LooseProp[] = []
  private readonly cells = new Map<number, LooseProp[]>()
  constructor(world: CollisionWorld, props: Prop[]) {
    for (const p of props) {
      if (!response(p.kind, 0)) continue
      const r = markerRadii[p.kind] ?? livingRadii[p.kind] ?? waysideRadii[p.kind]
      let body: Body | undefined
      if (!r) {
        world.around(p.x, p.z, o => {
          if (o.x === p.x && o.z === p.z && o.kind === p.kind) body = o
        })
        if (!body) continue
      }
      const shape = body ?? {
        x: p.x,
        z: p.z,
        radius: r * p.s,
        top: p.y + (p.kind === 'cone' ? 0.73 : markerRadii[p.kind] ? 1.45 : 1.87) * p.s,
      }
      const motion = response(p.kind, shape.radius)
      if (!motion) continue
      const id = this.items.length
      p.looseId = id
      if (body) body.looseId = id
      const item = { id, prop: p, shape, motion, marker: !!markerRadii[p.kind] }
      this.items.push(item)
      // Fill only the cells reachable by the full diagonal of a car.
      const span = shape.radius + 3.04
      for (let i = Math.floor((p.x - span) / cell); i <= Math.floor((p.x + span) / cell); i++)
        for (let j = Math.floor((p.z - span) / cell); j <= Math.floor((p.z + span) / cell); j++) {
          const k = gridKey(i * cell, j * cell, cell)
          const row = this.cells.get(k)
          if (row) row.push(item)
          else this.cells.set(k, [item])
        }
    }
  }
  near(p: Point) {
    return this.cells.get(gridKey(p.x, p.z, cell))
  }
}
