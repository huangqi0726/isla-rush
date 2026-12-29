import { roadById, type Pose } from './roads'
import { offset } from './math'
import { elevation } from './land'
import type { CollisionWorld } from './collision'

export const falls = { x: -2160, z: -132, h: -0.337 }

export const cableX = [-115, -24, 26, 129]
export const cableZ = 2.49
export const cableHeight = [7.5, 15.8, 19.75, 28.5]
export const liftSites = [
  ['ai', 186, -0.27],
  ['jk', 568, 0.27],
] as const
export const stoneArches = [
  ['nw', 232],
  ['vy', 314],
] as const
export const rangerSites = [
  ['αι', 212],
  ['ζη', 421],
] as const
export const boulevards = [
  ['北丙', 221],
  ['丙秋', 179],
  ['枫日', 216],
  ['西松', 238],
  ['东杉', 152],
  ['星南', 181],
] as const
export function anchor(id: string, s: number, rotation = 0) {
  const p = roadById[id].at(s)
  return { ...p, h: p.h + rotation, y: elevation(p) }
}
export function registerFeatures(map: CollisionWorld) {
  map.addBox({ ...offset(falls, falls.h, 0, 13), h: falls.h }, 27, 16, 'falls', 42, 0)
  for (const side of [-1, 1]) {
    map.addCollider(offset(falls, falls.h, side * 27, 4), 10.93, 'falls', 28, 0)
  }
  const block = (p: Pose, x: number, w: number, d: number, h: number, kind: string, base: number) => {
    map.addBox({ ...offset(p, p.h, x), h: p.h }, w, d, kind, h, base)
  }
  for (const [id, s, angle] of liftSites) {
    const p = anchor(id, s, angle)
    for (const [i, x] of cableX.entries()) {
      const terminal = i === 0 || i === 3
      block(
        p,
        x,
        terminal ? 6.34 : 0.927,
        terminal ? 5.47 : 0.927,
        cableHeight[i] + (terminal ? 3.16 : 1.078),
        'gondola',
        p.y
      )
      if (!terminal)
        map.addBox(
          { ...offset(p, p.h, x), h: p.h },
          1.65,
          3.79,
          'overhead',
          cableHeight[i] + 0.914,
          p.y,
          p.y + cableHeight[i] - 1.14
        )
    }
  }
  for (const [id, s] of stoneArches) {
    const p = anchor(id, s)
    for (const sign of [-1, 1]) {
      block(p, sign * 20.9, 10.52, 7.31, 30, 'sandstone', p.y)
      block(p, sign * 20.7, 8.41, 9.35, 14, 'sandstone', p.y)
      block(p, sign * 31, 5.78, 5, 13, 'sandstone', p.y)
    }
    map.addBox(p, 15, 5.91, 'overhead', 28, p.y, p.y + 12.4)
  }
  for (const [id, s] of rangerSites) {
    const p = anchor(id, s)
    for (const dir of [-1, 1]) block(p, dir * 10.19, 1.047, 1.134, 11.63, 'timber', p.y)
    map.addBox(p, 11.3, 1.12, 'overhead', 12, p.y, p.y + 7.81)
  }
  for (const [id, s] of boulevards) {
    const p = anchor(id, s),
      w = roadById[id].width / 2
    for (const dir of [-1, 1]) block(p, dir * (w + 1.27), 0.377, 0.412, 9.6, 'signpost', p.y)
    map.addBox(p, w + 1.93, 0.548, 'overhead', 10.44, p.y, p.y + 7.19)
    if (id === '丙秋') map.addBox(p, 15.09, 1.94, 'overhead', 13.4, p.y, p.y + 10.48)
  }
}
