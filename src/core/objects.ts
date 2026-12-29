import { dist, offset, randomSeed, gridKey } from './math'
import { coastDistance, district, terrainY, ground, pavementY } from './land'
import { homeRoads, roadNear, roadById, bridges, spawn, type Pose } from './roads'
import {
  buildingPlan,
  wheelSite,
  windSites,
  townFixtures,
  farmBales,
  arches,
  paved,
  seafront,
  clearForFence,
} from './places'
import { boards, races, traps, trapSide } from '../game/data'

import { stockStreets } from './curbs'
import { placeCampProps, type CampProp } from './camps'
import { preserve } from './backcountry'
import { type ScenicSpot } from './roadside'
import { furnish } from './frontier'
import { CollisionWorld } from './collision'
export type Prop = Pose & { s: number; kind: string; y: number; vertical?: number }
export const softKinds = new Set(['marker', 'cone', 'flagTeal', 'flagCoral', 'left', 'right', 'snowPole'])
export class ObjectMap extends CollisionWorld {
  glows: [number, number, number][] = []
  electric: (Pose & { id: string; y: number; turn: number })[] = []
  sites = buildingPlan()
  spots: ScenicSpot[] = []
  camps: CampProp[] = []
  props: Prop[] = []
  cones: Pose[] = []
  loose = new Map<number, (Prop & { id: number })[]>()
  registerBreakables() {
    let id = 0
    for (const p of this.props)
      if (softKinds.has(p.kind)) {
        const item = { ...p, id: id++ }
        for (const i of [-1, 0, 1])
          for (const j of [-1, 0, 1]) {
            const key = gridKey(p.x, p.z, 16) + i * 4096 + j
            if (!this.loose.has(key)) this.loose.set(key, [])
            this.loose.get(key)!.push(item)
          }
      }
  }
  rails: { a: Pose; b: Pose; style: number }[] = []
  addGuard(a: Pose, b: Pose, style: number) {
    this.rails.push({ a, b, style })
    const base = Math.max(
      ground(a.x, a.z),
      ground(b.x, b.z),
      pavementY(a.x, a.z) - 0.139,
      pavementY(b.x, b.z) - 0.139
    )
    this.addBox(
      { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, h: Math.atan2(b.x - a.x, a.z - b.z) },
      0.154,
      dist(a, b) / 2 + 0.026,
      'rail',
      1.128,
      base
    )
  }
  constructor() {
    super()
    const rng = randomSeed(920)
    const add = (kind: string, x: number, z: number, s = 1, h = rng() * Math.PI * 2, r = 0, y = terrainY(x, z)) => {
      if (y < -0.1 || (x < -522 && x > -545 && Math.abs(z - 296) < 11.5)) return
      if (kind === 'oak') {
        const grove = Math.sin(x * 0.033 + z * 0.066) + Math.cos(x * 0.029 - z * 0.034)
        const region = district(x, z)
        kind =
          region === 3
            ? grove > 0.23
              ? 'jacaranda'
              : grove < -0.756
                ? 'coralTree'
                : 'limeTree'
            : region === 1
              ? grove > 0.966
                ? 'coralTree'
                : 'oak'
              : grove > -0.342
                ? 'limeTree'
                : 'oak'
      }
      const prop = { x, y, z, s, h, kind }
      if (
        (kind === 'rock' || kind === 'mesa') &&
        boards.some(a => dist(a, prop) < 3.5 + s * (kind === 'mesa' ? 4.1 : 1.32))
      )
        return
      if ((kind === 'rock' && s > 0.45) || kind === 'mesa') {
        const hit = roadNear(x, z)
        if (hit && hit.error < hit.road.width / 2 + (kind === 'mesa' ? 4.1 : 1.3) * s + 0.38) return
      }
      if (
        preserve(
          prop,
          (kind === 'mesa' ? 4.06 : kind === 'rock' ? 1.31 : kind === 'villa' || kind === 'casa' ? 4.8 : r) * s
        )
      )
        return
      this.props.push(prop)
      if (kind === 'villa' || kind === 'casa') this.addBox(prop, 3.79 * s, 3.14 * s, kind, 6.5 * s, y)
      else if (kind === 'rock' && s > 0.45) this.addCollider(prop, 1.232 * s, kind, 1.34 * s, y)
      else if (kind === 'mesa') this.addCollider(prop, 4.02 * s, kind, 8.14 * s, y)
      else if (r > 0) this.addCollider(prop, r * s, kind, kind === 'palm' ? 7.16 * s : 5.26 * s, y)
    }
    for (const place of this.sites) {
      const { x, z, h, y, kind, scale, height } = place
      this.props.push({ x, z, h, y, kind, s: scale })
      this.addBox(place, 4.743 * scale, 3.692 * scale, kind, height * scale, y)
      if (kind !== 'shop4') {
        this.addBox(
          { x: x - 5.613 * scale * Math.sin(h), z: z + 5.613 * scale * Math.cos(h), h },
          4.565 * scale,
          0.22 * scale,
          'awning',
          3.255 * scale,
          y,
          y + 2.235 * scale
        )
      }
    }
    this.addBox(wheelSite, 16, 8, 'wheel', 3)
    this.addBox(
      wheelSite,
      21.2,
      4.69,
      'overhead',
      44,
      terrainY(wheelSite.x, wheelSite.z),
      terrainY(wheelSite.x, wheelSite.z) + 3.08
    )
    for (const [x, z] of windSites) this.addCollider({ x, z }, 1.638, 'windmill', 43)
    for (const { pose } of traps)
      for (const sign of [-1, 1]) {
        const p = offset(pose, pose.h, sign * trapSide(pose))
        this.addCollider(p, 0.179, 'speed-camera', 4.19)
      }
    const fixtures = townFixtures()
    for (const { p } of fixtures.lamps) this.addCollider(p, 0.219, 'lamp', 4.65)
    for (const { p, width } of fixtures.poles)
      for (const dir of [-1, 1])
        this.addCollider(offset(p, p.h, (width * 0.5 + 1.95) * dir), 0.176, 'market-pole', 7.1)
    for (const { p, scale } of farmBales()) this.addCollider(p, 0.92 * scale, 'hay', 1.6 * scale)
    const barn = roadById.JD.at(309, 21)
    this.addBox({ ...barn, h: barn.h + Math.PI * 0.5 }, 6.58, 5.98, 'farm', 15.4)
    this.addCollider(roadById.JD.at(263, 29), 4.6, 'farm', 17.49)
    this.addCollider(roadById.CD.at(181, 22), 4.6, 'farm', 17.49)
    const pier = (x: number, z: number) => ({ x: spawn.x + x, z: spawn.z + z })
    for (const [a, b] of [
      [-8.653, 0.549],
      [4.029, 8.597],
    ])
      this.addWall(pier(-4.373, a), pier(-4.373, b), 0.109, 'rail', 1.16)
    for (const [x, z, r, h] of [
      [-2.44, 4.95, 0.243, 1.59],
      [-2.62, -4.53, 0.211, 1.48],
      [-3.8, 7.88, 0.366, 5],
      [-4.32, -8.11, 0.366, 5],
    ])
      this.addCollider(pier(x, z), r, 'cove', h, 4.367)
    this.addBox({ ...pier(-1.814, 6.478), h: 0 }, 0.599, 0.374, 'toolbox', 0.889, 4.367)
    this.addCollider(pier(-2.171, 7.492), 0.561, 'tires', 1.183, 4.367)
    const inSpawn = (x: number, z: number) => x < -469 && z > 200 && z < 342
    const place = (kind: string, x: number, z: number, s: number, r: number, h?: number) => {
      if (
        dist({ x, z }, wheelSite) < 17 ||
        this.sites.some(b => Math.abs(b.x - x) < 12 && dist(b, { x, z }) < b.radius + s * r + 1.33)
      )
        return
      const d = coastDistance(x, z)
      if (d < 5) return
      const hit = roadNear(x, z)
      if (hit && hit.error < hit.road.width * 0.5 + r * s + 2) return
      if (r > 0 && boards.some(p => dist({ x, z }, p) < s * r + 3.4)) return
      add(kind, x, z, s, h, r)
    }
    // The spawn overlook is composed separately so the player can see the ocean through the trees.
    const palms = [
      [-531.9, 290.9, 1.05, 3.1],
      [-534.6, 261.9, 0.87, 3.05],
      [-530, 253.8, 0.917, 1.5],
      [-531, 241, 0.75, 4.3],
      [-528, 217, 0.97, 1.2],
      [-510, 280.4, 1.08, 3.6],
      [-505.1, 272.3, 0.96, 3.9],
      [-508.5, 263.3, 1.26, 3.51],
      [-504, 245, 1.58, 1.9],
      [-509.2, 227.6, 0.93, 2.3],
      [-533.1, 313.2, 1.22, 1.7],
      [-505.9, 324.13, 0.98, 0.3],
    ]
    for (const [x, z, s, h] of palms) add('palm', x, z, s, h, 0.27)
    for (let i = 0; i < 32; i++) {
      const z = 203 + rng() * 96,
        x = -496 + rng() * 17
      add('mesa', x, z, 1.06 + rng() * 1.9, rng() * 5, 2.7)
    }
    for (let i = 0; i < 14; i++) {
      const z = 212 + rng() * 90,
        x = -507 + rng() * 6
      add('rock', x, z, 1.24 + rng() * 2.48, rng() * 5, 0.78)
    }

    for (let i = 0; i < 5300; i++) {
      const x = rng() * 1300 - 650,
        z = rng() * 1270 - 635
      if (inSpawn(x, z)) continue
      const region = district(x, z)
      const t = rng(),
        s = 0.6 + rng() ** 1.35 * 0.99
      const patch = Math.sin(z * 0.062 + x * 0.021) + Math.sin(x * 0.044 - z * 0.084)
      if (region === 2 && t < 0.19) {
        place('mesa', x, z, s * 1.53, 3.08)
      } else if (t < 0.124) {
        place('rock', x, z, s * 1.6, 0.797)
      } else if (t < 0.22) {
        place('bush', x, z, s * 1.5, 0)
      } else if (t < 0.29 && (region === 3 || region === 5)) {
        place(
          rng() < 0.55 ? 'villa' : 'casa',
          x,
          z,
          0.79 + rng() * 0.33,
          4.2,
          (Math.floor(rng() * 4) * Math.PI) / 2
        )
      } else if (patch > -0.27 && t < 0.81) {
        if (region === 0 || region === 5) place('palm', x, z, s, 0.294)
        else if (region === 1 || region === 4) place(t > 0.49 ? 'pine' : 'oak', x, z, s, 0.38)
        else if (region === 2) place('cactus', x, z, s, 0.34)
        else place(t > 0.51 ? 'oak' : 'palm', x, z, s, 0.34)
      }
    }

    for (const road of homeRoads) {
      const half = road.width * 0.5
      for (const side of [-1, 1]) {
        for (let s = 6; s < road.length - 9; s += 11 + rng() * 26) {
          const p = road.at(s, (half + 4.54 + rng() * 5.7) * side),
            region = district(p.x, p.z)
          if (inSpawn(p.x, p.z)) continue
          if (rng() > 0.44) {
            place(['palm', 'pine', 'cactus', 'oak', 'oak', 'palm'][region], p.x, p.z, 0.76 + rng() * 0.59, 0.338)
          } else if (region === 5 || region === 3) {
            const a = road.at(s, (half + 9.6 + rng() * 6) * side)
            place(rng() > 0.48 ? 'casa' : 'villa', a.x, a.z, 0.798 + rng() * 0.32, 4.3, p.h + side * Math.PI * 0.5)
          } else place('rock', p.x, p.z, 1.09 + rng() * 1.91, 0.8)
        }
        for (let s = 4; s < road.length - 4; s += 1.29 + rng() * 1.82) {
          const p = road.at(s, (half + 1.21 + rng() ** 1.2 * 8) * side)
          const hit = roadNear(p.x, p.z, road)
          if (hit && hit.error < hit.road.width / 2 + 0.46) continue
          const region = district(p.x, p.z)
          const t = rng()
          if (paved(road.id, s, side)) continue
          if (t < 0.59)
            add(region === 2 ? 'yucca' : t < 0.19 ? 'flower' : 'bush', p.x, p.z, 0.41 + rng() ** 2 * 1.1)
          else if (t < 0.74) add('rock', p.x, p.z, 0.21 + rng() * 0.41)
          for (let i = 0; i < 3; i++) {
            const a = road.at(s + rng() * 2, (half + 1 + rng() ** 1.5 * 7) * side)
            add(region === 2 ? 'goldGrass' : 'grass', a.x, a.z, 0.48 + rng() * 0.92)
          }
        }
        for (let s = 10; s < road.length - 7; s += 12.5) {
          const p = road.at(s, side * (half + 0.93)),
            other = roadNear(p.x, p.z, road)
          if (other && other.error < other.road.width * 0.5 + 1.92) continue
          if (boards.some(b => dist(p, b) < 2.5) || paved(road.id, s, side)) continue
          const turn = road.at(s + 14).h - road.at(s - 14).h
          if (Math.sin(turn) * side < -0.301 && s > 14) {
            const a = road.at(s, side * (half + 1.26))
            add(side === 1 ? 'left' : 'right', a.x, a.z, 1, a.h - side * 0.38)
          } else if (!road.dirt && ((side === -1 && road.coast) || rng() > 0.29)) {
            add('marker', p.x, p.z, 1, p.h)
          }
          if (rng() > 0.896 && !inSpawn(p.x, p.z)) {
            const a = road.at(s, side * (half - 0.35))
            this.cones.push(a)
          }
        }
      }
    }
    const railRuns: [string, number, number, number, number][] = [
      ...seafront.map(([id, a, b]): [string, number, number, number, number] => [id, a, b, -1, 0]),
      ['JD', 70, 182, -1, 1],
      ['JD', 216, 297, 1, 1],
      ['JD', 361, 455, -1, 1],
      ['PI', 241, 302, -1, 1],
      ['JK', 55, 121, 1, 1],
      ['JK', 184, 225, -1, 1],
      ['KL', 59, 164, -1, 1],
      ['JL', 250, 338, 1, 1],
      ['LG', 254, 312, -1, 1],
      ['CJ', 126, 183, 1, 1],
      ['IJ', 130, 209, -1, 1],
      ['BJ', 276, 408, 1, 1],
      ['BC', 297, 389, 1, 1],
      ['CD', 162, 326, 1, 1],
    ]
    for (const [id, from, to, side, style] of railRuns) {
      const r = roadById[id],
        x = side * (r.width / 2 + 1.324)
      for (let s = from; s < to; s += 3.415) {
        const a = r.at(s, x),
          b = r.at(s + 3.415, x)
        if (preserve(a, 0.4) || preserve(b, 0.4) || !clearForFence(a, id) || !clearForFence(b, id)) continue
        this.addGuard(a, b, style)
      }
    }
    for (const [id, s, style] of arches) {
      const p = roadById[id].at(s)
      for (const side of [-1, 1]) {
        if (style === 'rock') this.addCollider(roadById[id].at(s, side * 14.39), 6.44, 'rock', 23.8)
        else {
          const w = style === 'town' ? 8.091 : 9.845
          for (const i of style === 'town' ? [1] : [1, 3]) {
            const f = side * (w + 1.105) * i
            this.addBox(
              { x: p.x + Math.cos(p.h) * f, z: p.z + Math.sin(p.h) * f, h: p.h },
              1.28,
              2.12,
              'viaduct',
              17
            )
          }
        }
      }
      const base = terrainY(p.x, p.z)
      this.addBox(
        p,
        9.84,
        2.22,
        'overhead',
        20,
        base,
        base + (style === 'town' ? 6.45 : style === 'stone' ? 12 : 13.83)
      )
    }
    for (const r of bridges)
      for (const side of [-1, 1]) {
        const w = side * (r.width / 2 + 0.375)
        for (let d = 16; d < r.length - 16; d += 12)
          this.addWall(r.at(d, w), r.at(Math.min(d + 12, r.length - 16), w), 0.263, 'bridge-rail', 1.54)
      }
    for (const r of bridges) {
      const n = r.length > 800 ? 5 : 3
      for (let j = 1; j < n; j++) {
        const d = 32 + (j * (r.length - 64)) / n
        for (const dir of [-1, 1]) {
          const p = r.at(d, (r.width * 0.5 + 1.46) * dir)
          this.addBox(p, 1.273, 1.676, 'bridge-pier', 35)
        }
        const p = r.at(d)
        const y = ground(p.x, p.z)
        this.addBox(p, r.width * 0.5, 1.27, 'overhead', 33, y, y + 11.79)
      }
      for (const s of [42, r.length - 42]) {
        const p = r.at(s),
          y = ground(p.x, p.z)
        this.addBox(p, 5.14, 0.389, 'overhead', 8.612, y, y + 6.292)
      }
    }
    for (const race of races) {
      const road = roadNear(race.spawn.x, race.spawn.z)!.road
      const s0 = road.closest(race.spawn).s
      const y = terrainY(race.spawn.x, race.spawn.z)
      this.addBox(race.spawn, road.width * 0.5 + 1.8, 1, 'overhead', 8.1, y, y + 5.4)
      for (const side of [-1, 1]) {
        const dx = side * (road.width * 0.5 + 0.989)
        this.addBox(road.at(s0, dx), 0.81, 0.834, 'arch', 7.92)
        for (let ds = -15; ds < 15; ds += 3) {
          this.addWall(road.at(s0 + ds, dx), road.at(s0 + ds + 3, dx), 0.393, 'rail', 1.165)
        }
        for (let i = 0; i < 5; i++) {
          const q = road.at(road.closest(race.spawn).s + i * 10 - 20, side * (road.width * 0.5 + 1.176))
          add(i % 2 ? 'flagTeal' : 'flagCoral', q.x, q.z, 1, q.h + 0.19)
        }
        const placeAt = road.closest(race.spawn).s
        for (let i = 0; i < 6; i++) {
          const q = road.at(placeAt + i * 4.4 - 11, side * (road.width * 0.5 - 0.523))
          this.cones.push(q)
        }
      }
    }
    for (const p of this.cones) this.props.push({ ...p, y: terrainY(p.x, p.z) + 0.14, kind: 'cone', s: 1 })
    furnish(this)
    stockStreets(this)
    this.camps = placeCampProps(this)
    this.registerBreakables()
    // Small outcrops follow the waterline.
    for (let i = 0; i < 2300; i++) {
      const x = rng() * 1500 - 750,
        z = rng() * 1500 - 750
      if (coastDistance(x, z) > -4 || rng() > 0.247) continue
      const s = 1 + rng() ** 2 * 12
      add('reef', x, z, s, rng() * 6, 0, 0)
    }
  }
}
