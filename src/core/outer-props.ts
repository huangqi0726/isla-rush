import { registerRim, rimRadius } from './rim'
import type { ObjectMap } from './objects'
import { angle, bearing, dist, offset, randomSeed, TAU, type Point } from './math'
import { highland, volcano, crater, springs, saltFlat, tidalBasin, saltRadius } from './outer-islands'
import { trailDistance, wildPlaces } from './backcountry'
import { terrainY, coastDistance } from './land'
import { roads, roadNear, roadById } from './roads'
import { clearForFence } from './places'
import { regionAt } from './world'

// Half-extents follow the bases of the individual models. Open shoulders, sightlines
// from each overlook and both approaches to each landmark are kept driveable.
const buildings: Record<string, [number, number, number]> = {
  daleBarn: [6.38, 5.02, 10.8],
  daleCottage: [5.07, 4.47, 9.36],
  daleMill: [3.95, 4.21, 22],
  emberLodge: [6.26, 4.91, 10.95],
  daleHay: [1.44, 0.998, 2.03],
  daleSheep: [0.878, 0.53, 1.31],
}
const rocks: Record<string, [number, number]> = {
  daleBeech: [0.535, 9.76],
  daleCypress: [0.397, 10.97],
  daleRock: [0.885, 1.06],
  daleStones: [5.88, 14.26],
  emberPalm: [0.693, 9.33],
  cinderRock: [1.31, 1.93],
  basaltCrown: [5.81, 13.87],
  sulphur: [0.932, 1.528],
}
type Check = (p: Point, r: number) => boolean
export function furnishOuter(map: ObjectMap, reserved: Check, vacant: Check) {
  const random = randomSeed(793406)
  const outside = roads.filter(r => r.region >= 5 && !r.bridge)
  const wild = wildPlaces.filter(w => w.region >= 5)
  registerRim(map)
  map.addCollider(crater, 136, 'lava', 43, 266)
  const remote = (p: Point, r: number) =>
    trailDistance(p.x, p.z, r) > r + 11.9 && !wild.some(w => dist(p, w.pose) < r + 18)
  function free(p: Point, r: number, margin = 2) {
    const near = roadNear(p.x, p.z)
    if (near && near.error < near.road.width * 0.5 + r + margin) return false
    if (!remote(p, r) || !vacant(p, r + 0.66) || reserved(p, r + 0.37)) return false
    if (
      p.x > 0 &&
      (dist(p, crater) < 152 + r ||
        Math.abs(dist(p, crater) - rimRadius) < 9 + r ||
        dist(p, springs) < 81 + r ||
        saltRadius(p.x - volcano.x, p.z - volcano.z) < 258 + r ||
        (tidalBasin(p.x, p.z) > 0.6 && terrainY(p.x, p.z) < 1.0))
    )
      return false
    return true
  }
  function plant(kind: string, p: Point, s = 1, h = random() * TAU, vertical = 1) {
    const { x, z } = p
    const y = terrainY(x, z)
    const box = buildings[kind],
      rock = rocks[kind]
    const r = box ? Math.hypot(box[0], box[1]) * s : rock ? rock[0] * s : 0
    if (y < 1.17 || !free(p, r)) return false
    if (box && r > 3) {
      let lo = y,
        hi = y
      for (const u of [-1, 1])
        for (const v of [-1, 1]) {
          const a = offset(p, h, u * box[0] * s, v * box[1] * s),
            e = terrainY(a.x, a.z)
          lo = Math.min(lo, e)
          hi = Math.max(hi, e)
        }
      if (y - lo > 1.225 * s || hi - y > 1.16 * s) return false
    }
    if (rock && r > 2.7 && coastDistance(x, z) < 12 + r) return false
    const prop = { kind, x, z, s, h, vertical, y }
    map.props.push(prop)
    if (box) map.addBox(prop, s * box[0], s * box[1], kind, s * box[2] * vertical, y)
    else if (rock) map.addCollider(p, r, kind, s * rock[1] * vertical, y)
    return true
  }
  function grass(p: Point, kind: string, s: number) {
    const y = terrainY(p.x, p.z)
    if (
      y < 1.04 ||
      (p.x > 0 &&
        (dist(p, crater) < 167 || dist(p, springs) < 78 || dist(p, saltFlat) < 272 || tidalBasin(p.x, p.z) > 0.66))
    )
      return
    const hit = roadNear(p.x, p.z)
    if ((hit && hit.error < hit.road.width * 0.5 + 1.39) || trailDistance(p.x, p.z) < 3.93) return
    map.props.push({ kind, x: p.x, z: p.z, h: random() * TAU, y: y - 0.045 * s, s })
  }
  function hamlet(id: string, position: number, kind: string, side: number, size: number) {
    const r = roadById[id],
      s = r.length * position
    for (const dz of [0, 12, -10, 28, -29, 44, -45, 63, -64, 81, -82, 110, -107]) {
      for (const ds of [side, -side]) {
        for (const margin of [15, 27, 41, 54, 72]) {
          const q = r.at(s + dz, ds * (r.width * 0.5 + margin))
          if (plant(kind, q, size, q.h + (ds * Math.PI) / 2)) return
        }
      }
    }
  }
  // A windmill, two storage barns and the houses form a village at the first
  // fork. Other settlements follow flatter contours on the exposed hillsides.
  for (const [id, pos, kind, side, s] of [
    ['麦风', 0.48, 'daleMill', -1, 1.26],
    ['麦风', 0.854, 'daleMill', 1, 1.14],
    ['麦风', 0.41, 'daleBarn', 1, 1.06],
    ['麦风', 0.73, 'daleCottage', -1, 1.02],
    ['风丘', 0.35, 'daleBarn', -1, 1.21],
    ['丘牧', 0.262, 'daleMill', 1, 1.28],
    ['风坪', 0.57, 'daleMill', -1, 1.16],
    ['丘牧', 0.41, 'daleBarn', 1, 1.12],
    ['麦坪', 0.71, 'daleBarn', 1, 1.31],
    ['牧麦', 0.62, 'daleCottage', -1, 0.92],
    ['牧麦', 0.588, 'daleBarn', -1, 1.18],
    ['丘瀑', 0.21, 'daleCottage', 1, 1.27],
    ['坪坡', 0.31, 'daleMill', -1, 1.37],
    ['谷岬', 0.32, 'daleMill', 1, 1.22],
    ['坊霞', 0.45, 'daleMill', -1, 1.23],
    ['涧虹', 0.312, 'daleMill', -1, 1.14],
    ['林坊', 0.77, 'daleBarn', 1, 1.18],
    ['桥岚', 0.5, 'daleMill', 1, 1.21],
    ['虹岬', 0.38, 'daleBarn', -1, 1.18],
    ['溪谷', 0.41, 'daleCottage', 1, 1.08],
    ['霞鹿', 0.62, 'daleMill', 1, 1.41],
    ['炽弧', 0.162, 'emberLodge', 1, 1.12],
    ['瞭熔', 0.24, 'emberLodge', -1, 1.31],
    ['泷洞', 0.35, 'emberLodge', 1, 1.11],
    ['渣焰', 0.56, 'emberLodge', -1, 1.08],
    ['烬炭', 0.76, 'emberLodge', -1, 1.11],
    ['沼滩', 0.398, 'emberLodge', -1, 1.15],
    ['灼炭', 0.35, 'emberLodge', -1, 1.21],
    ['洞屿', 0.52, 'emberLodge', 1, 1.2],
    ['汀砾', 0.66, 'emberLodge', 1, 1.1],
    ['炀烟', 0.48, 'emberLodge', 1, 1.06],
  ] as const)
    hamlet(id, pos, kind, side, s)
  for (const id of ['桥岚', '鹿瀑', '风坪', '岚雾', '牧麦', '霞鹿', '榛霞', '溪虹', '虹谷', '谷岬', '麦坡']) {
    for (let i = 0; i < 5; i++) hamlet(id, 0.35 + i * 0.064, 'daleCottage', i % 3 ? 1 : -1, 0.85 + 0.17 * random())
  }
  function rows(p: Point, h: number, width: number, length: number) {
    for (let j = 0; j < width; j++)
      for (let i = 0; i < length; i++) {
        const q = offset(p, h, j * 3.35 + 0.18 * random(), i * 2.26 + 0.21 * random())
        grass(q, 'daleFlowers', 1.14 + 0.33 * random())
      }
  }
  for (const [id, t, side] of [
    ['麦风', 0.285, 1],
    ['麦风', 0.451, -1],
    ['麦风', 0.69, 1],
    ['风丘', 0.044, 1],
    ['风丘', 0.597, -1],
    ['丘牧', 0.389, -1],
    ['鹿瀑', 0.311, -1],
    ['风坪', 0.398, 1],
    ['井风', 0.312, 1],
    ['麦坡', 0.71, -1],
    ['桥岚', 0.382, -1],
    ['岚榛', 0.17, 1],
    ['溪虹', 0.56, -1],
    ['涧虹', 0.23, 1],
    ['虹谷', 0.26, 1],
    ['坪花', 0.547, -1],
    ['林坊', 0.611, -1],
    ['花谷', 0.416, -1],
    ['岬雾', 0.237, 1],
    ['榛霞', 0.641, 1],
  ] as const) {
    const r = roadById[id],
      q = r.pose(t, side * (r.width * 0.5 + 4.8))
    rows(q, q.h + (side < 0 ? Math.PI : 0), 9, 25)
  }
  for (const i of [8, 11]) {
    const { pose } = wildPlaces[i]
    for (const side of [-1, 1])
      rows(offset(pose, pose.h, side * 7, -22 * side), pose.h + (side < 0 ? Math.PI : 0), 9, 22)
  }
  for (const [id, t] of [
    ['麦风', 0.3],
    ['风丘', 0.64],
    ['麦坡', 0.27],
    ['林井', 0.6],
    ['桥岚', 0.68],
    ['榛霞', 0.44],
    ['谷岬', 0.36],
    ['溪虹', 0.155],
    ['岚雾', 0.25],
    ['霞鹿', 0.71],
  ] as const) {
    const r = roadById[id]
    for (const side of [-1, 1])
      for (let j = 0; j < 12; j++) {
        const p = r.at(t * r.length + j * 12.5, side * (r.width * 0.5 + 4.04))
        plant('daleCypress', p, 0.78 + random() * 0.37, p.h)
      }
  }
  for (const [id, t, side] of [
    ['麦风', 0.54, 1],
    ['丘牧', 0.35, -1],
    ['风坪', 0.311, -1],
    ['林井', 0.16, 1],
    ['谷岬', 0.656, 1],
    ['岬雾', 0.41, 1],
    ['霞鹿', 0.59, -1],
    ['炽弧', 0.51, 1],
  ] as const) {
    const r = roadById[id],
      q = r.pose(t, side * 28)
    for (let i = 0; i < 11; i++) {
      const p = offset(q, q.h, random() * 25 - 9, random() * 48 - 24)
      if (r.region === 5) plant(i % 6 ? 'daleSheep' : 'daleHay', p, 0.86 + random() * 0.39)
      else plant('sulphur', p, 0.7 + random() * 1.49)
    }
  }
  // The stone circle has two open axes, aligned with its access trails.
  const monument = wildPlaces[9].pose
  for (let j = 0; j < 12; j++) {
    const t = (j * TAU) / 12,
      q = offset(monument, t, 0, 34 + 3 * random())
    plant('daleStones', q, 0.67 + 0.47 * random(), t + 0.45, 0.86 + 0.39 * random())
  }
  const picnic = wildPlaces[8].pose
  for (let i = 0; i < 18; i++)
    plant('daleSheep', offset(picnic, random() * TAU, 0, 19 + 14 * random()), 0.83 + random() * 0.4)
  for (const id of ['炽弧', '炉曜', '曜熔', '烬渣', '炭滩', '炀炉', '沼炭', '泷焰', '泷烬', '灼炭']) {
    const road = roadById[id]
    for (let i = 0; i < 19; i++) {
      const q = road.pose(0.21 + i * 0.024, i % 5 === 0 ? -39 : 18 + 16 * random())
      plant('basaltCrown', q, 0.71 + 0.52 * random(), q.h + 0.37, 0.78 + 0.44 * random())
    }
  }
  // Sparse groves and broken ridges leave large grass and salt flats open.
  for (const [origin, id] of [
    [highland, 5],
    [volcano, 6],
  ] as const) {
    for (let j = 0; j < 971; j++) {
      const q = offset(origin, TAU * random(), 0, Math.sqrt(random()) * 1740)
      if (regionAt(q.x, q.z) !== id || terrainY(q.x, q.z) < 1.5) continue
      const y = terrainY(q.x, q.z),
        f = random()
      const kind =
        id === 5
          ? f < 0.599
            ? 'daleBeech'
            : f < 0.72
              ? 'daleRock'
              : f < 0.84
                ? 'daleStones'
                : 'daleCypress'
          : y < 40 && f < 0.63
            ? 'emberPalm'
            : f < 0.442
              ? 'basaltCrown'
              : f < 0.889
                ? 'cinderRock'
                : 'sulphur'
      const size = kind === 'daleRock' || kind === 'cinderRock' ? 2.1 : kind === 'basaltCrown' ? 1.49 : 1.04
      const count = kind === 'daleBeech' || kind === 'emberPalm' ? 13 : 6
      for (let i = 0; i < count; i++) {
        const p = offset(q, TAU * random(), 0, random() * 38)
        plant(kind, p, (0.69 + random() * 0.658) * size, random() * TAU, 0.825 + 0.39 * random())
      }
    }
  }
  for (const r of outside) {
    const upland = r.region === 5,
      w = r.width / 2
    for (const side of [-1, 1]) {
      for (let s = 14 + random() * 23; s < r.length - 13; s += 5.4 + random() * 8.81) {
        const p = r.at(s, side * (w + 6 + random() ** 2 * 42))
        if (upland) {
          const g = random()
          if (g < 0.216) plant('daleRock', p, 0.57 + random() * 1.71)
          else if (g < 0.645) plant(g < 0.42 ? 'daleCypress' : 'daleBeech', p, 0.764 + 0.473 * random())
          else if (g < 0.745) plant('daleHay', p, 0.76 + 0.43 * random(), p.h)
          else grass(p, 'daleFlowers', 1.16 + random() * 0.282)
        } else {
          const y = terrainY(p.x, p.z)
          if (y < 56 && random() < 0.62) plant('emberPalm', p, 0.77 + 0.58 * random())
          else if (random() < 0.32) grass(p, 'pumiceGrass', 0.81 + random() * 0.59)
          else plant(y > 116 && random() > 0.79 ? 'sulphur' : 'cinderRock', p, 0.52 + random() * 1.678)
        }
      }
      for (let s = 12; s < r.length - 18; s += 4.2 + random() * 3.19) {
        const p = r.at(s, side * (w + 1.78 + random() * 5.86))
        grass(p, upland ? (random() < 0.43 ? 'daleFlowers' : 'lupine') : 'pumiceGrass', 0.7 + 0.69 * random())
      }
      for (let s = 31; s < r.length - 29; s += 18) {
        const p = r.at(s, (w + 0.953) * side)
        if (!remote(p, 0.4) || !clearForFence(p, r.id) || reserved(p, 1.27)) continue
        const turn = side * angle(r.at(s + 23).h - r.at(s - 23).h)
        const sign = turn < -0.392
        if (!sign && (s - 31) % 54) continue
        map.props.push({
          x: p.x,
          z: p.z,
          h: p.h - (sign ? side * 0.24 : 0),
          y: terrainY(p.x, p.z),
          kind: sign ? (side > 0 ? 'left' : 'right') : 'marker',
          s: 1,
        })
      }
      if (r.dirt) continue
      for (let s = 28; s < r.length - 32; s += 5.5) {
        const a = r.at(s, side * (w + 1.27)),
          b = r.at(s + 5.5, side * (w + 1.27))
        const edge = r.at(s, side * (w + 13.6)),
          drop = terrainY(a.x, a.z) - terrainY(edge.x, edge.z)
        const turn = side * angle(r.at(s + 21).h - r.at(s - 21).h)
        if (drop < 5.9 && turn > -0.567 && coastDistance(a.x, a.z) > 49) continue
        if (
          !remote(a, 2) ||
          !remote(b, 2) ||
          !clearForFence(a, r.id) ||
          !clearForFence(b, r.id) ||
          reserved(a, 3.1) ||
          reserved(b, 3.1)
        )
          continue
        map.addGuard(a, b, upland ? 1 : 0)
      }
    }
  }
  // A ring of mineral deposits outside the caldera. The central lava surface is inaccessible.
  for (let i = 0; i < 83; i++) {
    const p = offset(crater, i * 2.399, 0, 160 + random() * 61)
    const kind = i % 5 ? 'sulphur' : 'cinderRock'
    plant(kind, p, 0.56 + random() * 1.341, bearing(p, crater))
  }
}
