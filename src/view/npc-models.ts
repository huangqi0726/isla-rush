import { type V3 } from '../core/math'
import { color } from './kit'

type Cabin = [windscreen: number, frontRoof: number, rearRoof: number, rearPillar: number]
type Lamps = 'round' | 'blade' | 'square' | 'band'
type Rim = 'steel' | 'touring' | 'sport' | 'trail'

// Metres, nose towards -Z. A hull family allows several different bodies
// without changing the physical footprint used by the traffic simulation.
function model<K extends string>(
  kind: K,
  family: 0 | 1 | 2 | 6,
  roof: number,
  belt: number,
  cabin: Cabin,
  rim: Rim,
  lamps: Lamps,
  colors: string[]
) {
  const bus = family === 6
  const length = bus ? 4.241 : family === 2 ? 2.328 : family === 0 ? 2.232 : 1.967
  const width = bus ? 1.224 : family === 2 ? 1.041 : 1.012
  const wheelZ = bus ? 2.475 : family === 2 ? 1.49 : family === 0 ? 1.453 : rim === 'sport' ? 1.251 : 1.314
  const radius = bus
    ? 0.467
    : rim === 'trail'
      ? 0.454
      : rim === 'sport'
        ? 0.348
        : family === 0 || family === 2
          ? 0.402
          : 0.374
  const wheelX = bus ? 1.138 : rim === 'trail' ? 0.963 : 0.953
  const drop =
    bus || cabin[0] < -1.65
      ? 0.027
      : rim === 'sport'
        ? 0.153
        : rim === 'trail'
          ? 0.066
          : kind === 'electric'
            ? 0.149
            : 0.103
  const front: V3 = [width * 0.664, belt - drop - (lamps === 'round' ? 0.198 : 0.153), -length - 0.056]
  const rear: V3 = [width * 0.674, belt - 0.173, length + 0.053]
  return {
    kind,
    family,
    roof,
    belt,
    drop,
    cabin,
    rim,
    lamps,
    colors: colors.map(color),
    length,
    width,
    wheelX,
    wheelZ,
    radius,
    front,
    rear,
  }
}

// The first eleven slots preserve the established traffic and regional roles.
export const npcFleet = [
  model('surf', 0, 2.014, 1.229, [-1.946, -1.66, 1.856, 2.07], 'steel', 'round', [
    '#18b7b5',
    '#37ba8d',
    '#3a93da',
    '#ea743c',
  ]),
  model('taxi', 1, 1.649, 1.049, [-1.096, -0.479, 0.654, 1.326], 'steel', 'square', [
    '#ffc12f',
    '#ffc12f',
    '#e87a27',
  ]),
  model('pickup', 2, 1.884, 1.182, [-1.084, -0.613, 0.309, 0.42], 'trail', 'square', [
    '#da5535',
    '#87614a',
    '#4778a9',
    '#778c51',
  ]),
  model('touring', 1, 1.696, 1.071, [-1.063, -0.421, 1.431, 1.789], 'touring', 'square', [
    '#56a2d2',
    '#e0b168',
    '#a65747',
    '#8bb8a5',
  ]),
  model('hatch', 1, 1.575, 0.977, [-1.325, -0.482, 0.898, 1.737], 'steel', 'round', [
    '#f28a99',
    '#75c1eb',
    '#e6d5a4',
    '#c53a3d',
  ]),
  model('saloon', 1, 1.471, 0.968, [-1.17, -0.329, 0.561, 1.489], 'touring', 'blade', [
    '#8b51b9',
    '#336990',
    '#d9d9dd',
    '#416d64',
  ]),
  model('bus', 6, 2.868, 1.334, [-4.184, -4.113, 4.128, 4.179], 'steel', 'square', ['#efe8cf']),
  model('post', 1, 1.819, 1.114, [-1.473, -1.172, -0.034, 0.061], 'steel', 'square', ['#c72c32']),
  model('ski', 1, 1.866, 1.127, [-1.179, -0.559, 1.359, 1.741], 'touring', 'blade', ['#11629f', '#144676']),
  model('timber', 1, 1.857, 1.152, [-1.024, -0.618, 0.108, 0.237], 'trail', 'round', ['#146343', '#355f41']),
  model('survey', 1, 1.867, 1.148, [-1.002, -0.731, 1.553, 1.766], 'trail', 'square', ['#eb8b21']),
  model('camper', 0, 2.073, 1.167, [-2.016, -1.69, 1.992, 2.122], 'touring', 'square', [
    '#e3b369',
    '#98baa1',
    '#d0694f',
    '#7296a2',
  ]),
  model('coupe', 1, 1.305, 0.87, [-1.164, -0.233, 0.436, 1.385], 'sport', 'blade', [
    '#e83735',
    '#f69821',
    '#135cce',
    '#e2e4e4',
  ]),
  model('freight', 2, 1.874, 1.169, [-2.142, -1.776, -0.671, -0.58], 'steel', 'square', [
    '#397463',
    '#225c95',
    '#c64941',
    '#ed9e2a',
  ]),
  model('roadster', 1, 1.288, 0.878, [-1.046, -0.437, 0.53, 0.994], 'sport', 'round', [
    '#299c8a',
    '#f6c239',
    '#a42f4c',
    '#7aabe0',
  ]),
  model('electric', 1, 1.629, 1.021, [-1.583, -0.707, 0.831, 1.461], 'touring', 'band', [
    '#9fb7f6',
    '#dbe9eb',
    '#5fa286',
    '#364768',
  ]),
  model('service', 1, 1.789, 1.135, [-1.211, -0.746, 1.357, 1.741], 'trail', 'blade', ['#e0e3d8']),
  model('ranger', 2, 1.945, 1.202, [-1.119, -0.829, 1.457, 1.621], 'trail', 'round', [
    '#93754c',
    '#4d795d',
    '#3d5869',
    '#bd6b2d',
  ]),
]
export type NpcModel = (typeof npcFleet)[number]
export const busStyle = npcFleet.findIndex(v => v.kind === 'bus')
export const rims: Rim[] = ['steel', 'touring', 'sport', 'trail']

// A stable mix prevents consecutive cars on a loop from repeating the
// same body/paint sequence, including after a rewind or teleport.
export function fleetSeed(id: number) {
  let n = Math.imul(id + 253, 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return (n ^ (n >>> 16)) >>> 0
}
