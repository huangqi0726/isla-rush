import { fleetWheel, type Panels, type WheelStyle } from './fleet-kit'
import { iron, voyage } from './fleet-road'
import { kestrel, pulse } from './fleet-special'

// Axles are centred at (±(width − .081), radius, ±wheelZ), facing -Z.
// Lens positions and decals follow each car's bumper and door surfaces.
type Style = Panels['size'] & {
  build: (panels: Panels) => void
  wheels: WheelStyle
  badge: [x: number, y: number, z: number, size: number]
  plate: [y: number, z: number]
  front: [x: number, y: number, z: number]
  rear: [x: number, y: number, z: number]
  glow: string
}
export const fleetShapes: Style[] = [
  {
    build: iron,
    wheels: 'classic',
    width: 1.114,
    length: 2.335,
    wheelZ: 1.441,
    radius: 0.467,
    roof: 1.551,
    deck: 1.088,
    rearPillar: 1.692,
    rearRoof: 0.815,
    frontRoof: -0.281,
    frontPillar: -1.092,
    outletX: 0.753,
    outletY: 0.329,
    outletZ: 2.455,
    badge: [1.123, 0.701, -0.077, 0.47],
    plate: [0.649, 2.413],
    front: [0.761, 0.78, -2.47],
    rear: [0.703, 0.805, 2.477],
    glow: '#ffbd60',
  },
  {
    build: kestrel,
    wheels: 'trail',
    width: 1.136,
    length: 2.132,
    wheelZ: 1.514,
    radius: 0.585,
    roof: 1.896,
    deck: 1.168,
    rearPillar: 1.15,
    rearRoof: 0.648,
    frontRoof: -0.489,
    frontPillar: -1.064,
    outletX: 0.516,
    outletY: 0.758,
    outletZ: 2.189,
    badge: [0.982, 0.88, -0.241, 0.336],
    plate: [0.657, 2.162],
    front: [0.336, 0.85, -2.115],
    rear: [0.697, 1.067, 2.172],
    glow: '#ffbd60',
  },
  {
    build: voyage,
    wheels: 'touring',
    width: 1.075,
    length: 2.368,
    wheelZ: 1.464,
    radius: 0.457,
    roof: 1.848,
    deck: 1.184,
    rearPillar: 2.241,
    rearRoof: 1.932,
    frontRoof: -0.503,
    frontPillar: -1.294,
    outletX: 0.795,
    outletY: 0.393,
    outletZ: 2.469,
    badge: [1.082, 0.822, -0.317, 0.453],
    plate: [0.778, 2.434],
    front: [0.729, 0.93, -2.445],
    rear: [0.769, 1.029, 2.465],
    glow: '#bbfaff',
  },
  {
    build: pulse,
    wheels: 'aero',
    width: 1.19,
    length: 2.355,
    wheelZ: 1.482,
    radius: 0.408,
    roof: 1.251,
    deck: 0.878,
    rearPillar: 1.618,
    rearRoof: 0.421,
    frontRoof: -0.384,
    frontPillar: -1.505,
    outletX: 0.527,
    outletY: 0.282,
    outletZ: 2.378,
    badge: [1.272, 0.482, -0.04, 0.302],
    plate: [0.377, 2.357],
    front: [0.91, 0.58, -2.28],
    rear: [0.906, 0.592, 2.424],
    glow: '#6dfffd',
  },
]

export function buildFleetBody(size: Style, panels: Omit<Panels, 'size'>) {
  size.build({ ...panels, size })
  return fleetWheel(size.wheels, size.radius, panels.low)
}
