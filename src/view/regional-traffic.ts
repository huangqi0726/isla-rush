import { regionAt } from '../core/world'
import { cityBus, type LocalCar } from '../game/explore'
import { stripe } from './npc-body'
import { Kit } from './kit'
import { busStyle, fleetSeed, type NpcModel } from './npc-models'
export { busStyle }

const dark = '#203044',
  ivory = '#fff3cc',
  amber = '#ffad27'

function post(k: Kit, low: boolean) {
  const red = '#c92932'
  k.box(red, [0, 1.567, 0.925], [2.04, 0.942, 2.02])
  k.box(ivory, [0, 2.04, 0.925], [2.065, 0.06, 2.054])
  k.box(amber, [0, 1.335, 0.925], [2.055, 0.111, 2.043])
  for (const side of [-1, 1]) {
    const x = side * 1.031
    // Split tailgate and the folded flap of a mail envelope.
    k.box(ivory, [side * 0.471, 1.68, 1.945], [0.885, 0.564, 0.036])
    if (!low) k.box(dark, [side * 0.115, 1.522, 1.97], [0.128, 0.061, 0.034])
    k.box(ivory, [x, 1.7, 0.934], [0.024, 0.443, 0.855])
    k.tri([x * 1.017, 1.922, 0.506], [x * 1.017, 1.605, 0.934], [x * 1.017, 1.922, 1.362], red)
    k.tri([x * 1.02, 1.922, 0.578], [x * 1.02, 1.675, 0.934], [x * 1.02, 1.922, 1.29], ivory)
  }
}

function ski(k: Kit, low: boolean) {
  for (const s of [-1, 1]) {
    const x = s * 0.325
    k.box('#ff562d', [x, 1.96, 0.127], [0.243, 0.052, 3.22])
    k.box(amber, [x, 2.001, -1.599], [0.244, 0.054, 0.275], [0.34, 0, 0])
    if (!low) for (const z of [-0.175, 0.414]) k.box(dark, [x, 2.02, z], [0.193, 0.08, 0.185])
    k.tri([s * 1.023, 0.54, -0.729], [s * 1.023, 1.046, -0.089], [s * 1.023, 0.54, 0.477], ivory)
    k.tri([s * 1.029, 0.54, -0.246], [s * 1.029, 0.93, 0.318], [s * 1.029, 0.54, 0.745], '#76e5ff')
  }
}

function timber(k: Kit, low: boolean) {
  k.box('#326445', [0, 1.499, 1.017], [1.974, 0.728, 1.797])
  k.box(amber, [0, 1.347, 1.015], [1.995, 0.129, 1.83])
  k.box(dark, [0, 1.648, 1.922], [1.572, 0.317, 0.046])
  for (const x of [-0.504, -0.168, 0.168, 0.504]) {
    if (low) k.box('#9f5732', [x, 2.004, 0.11], [0.134, 0.134, 3.364])
    else {
      k.tube('#9f5732', [x, 2.004, 0.11], 0.069, 0.069, 3.364, 8, [Math.PI / 2, 0, 0])
      k.tube('#f9bf79', [x, 2.004, 1.79], 0.061, 0.061, 0.023, 8, [Math.PI / 2, 0, 0])
    }
  }
  for (const z of [-0.614, 0.906]) k.box(amber, [0, 2.07, z], [1.24, 0.026, 0.115])
  for (const x of [-1, 1]) {
    k.tri([x, 1.445, 0.593], [x, 1.818, 1.012], [x, 1.445, 1.431], ivory)
    k.box(ivory, [x, 1.423, 1.012], [0.012, 0.093, 0.11])
  }
}

function survey(k: Kit) {
  k.box(dark, [0, 1.945, 0.14], [1.539, 0.038, 1.779])
  k.tube('#272435', [0, 2.012, 0.455], 0.48, 0.48, 0.132, 12)
  k.tube('#8798a2', [0, 2.069, 0.455], 0.239, 0.239, 0.034, 10)
  for (const s of [-1, 1]) {
    k.box('#d7361c', [s * 0.33, 2.003, -0.377], [0.587, 0.112, 0.381])
    k.box(dark, [s * 0.33, 2.023, -0.377], [0.078, 0.096, 0.4])
    for (const z of [-0.383, -0.02, 0.343]) k.box(dark, [s * 1.019, 0.769, z], [0.021, 0.531, 0.157], [0.549, 0, 0])
  }
}

export const regionalModels = ['post', 'ski', 'timber', 'survey'] as const
const byRegion = [7, 8, 10, 7, 9, 9, 10]
export function equipment(k: Kit, model: NpcModel, low: boolean) {
  if (model.kind === 'post') return post(k, low)
  for (const z of [-0.53, 0.906]) k.box(dark, [0, 1.893, z], [1.72, 0.102, 0.128])
  for (const s of [-1, 1]) {
    if (model.kind === 'ski') stripe(k, model, s * 0.321, 0.162, '#ff562d')
    if (model.kind === 'survey') stripe(k, model, s * 0.366, 0.291, dark)
  }
  if (model.kind === 'ski') ski(k, low)
  if (model.kind === 'timber') timber(k, low)
  if (model.kind === 'survey') survey(k)
}

export function trafficStyle({ id, path }: Pick<LocalCar, 'id' | 'path'>) {
  if (cityBus(id)) return busStyle
  // Only replace half of the two compact wagon colours. A car keeps its
  // home livery even on a loop that crosses an island boundary.
  if (id % 12 === 4 || id % 12 === 11) {
    const origin = path.points[0]
    return byRegion[regionAt(origin.x, origin.z)]
  }
  const base = id % 6
  if (id < 6) return base
  const seed = fleetSeed(id) % 100
  switch (base) {
    case 0:
      return seed < 43 ? 11 : 0
    case 1:
      return seed < 51 ? 1 : seed < 80 ? 12 : 15
    case 2:
      return seed < 43 ? 2 : seed < 75 ? 13 : 17
    case 3:
      return seed < 59 ? 3 : seed < 84 ? 14 : 16
    case 4:
      return seed < 63 ? 4 : 15
    default:
      return seed < 63 ? 5 : 12
  }
}
