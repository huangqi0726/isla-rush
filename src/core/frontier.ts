import { furnishOuter } from './outer-props'
import { preserve } from './backcountry'
import { roadside } from './roadside'
import { registerFeatures } from './features'
import type { ObjectMap, Prop } from './objects'
import {
  alley,
  builtHeights,
  coastal,
  blockType,
  stationLine,
  sidewalkWidth,
  signalPoints,
  radioSite,
  crossingSpot,
  cornerBuildings,
} from './city'
import { REGIONS, regionAt, waterfront, basinRadius } from './world'
import { coastDistance, terrainY, pavementY } from './land'
import { roadNear, roads, roadById, nearestRoad, type Pose } from './roads'
import { dist, offset, randomSeed, angle, TAU, type Point } from './math'
import { signedDistance, contact } from './collision'
import { boards, ramps, races, traps } from '../game/data'
import { clearForFence, atJunction } from './places'

// Scenery positions also define the static physics world, including in headless tests.
export function furnish(map: ObjectMap) {
  registerFeatures(map)
  let rng = randomSeed(23973)
  function prop(kind: string, p: Point, s = 1, h = rng() * TAU, y = terrainY(p.x, p.z), vertical = 1) {
    const m: Prop = { kind, x: p.x, z: p.z, h, s, y, vertical }
    if (y > -0.15) map.props.push(m)
    return m
  }
  const reserved = (p: Point, r: number) => {
    if (boards.some(b => Math.abs(p.x - b.x) < r + 3.6 && dist(p, b) < r + 3.6)) return true
    if (ramps.some(([t]) => dist(p, t) < r + 8.1)) return true
    if (traps.some(t => dist(p, t.pose) < r + 10.61)) return true
    if (races.some(t => dist(p, t.spawn) < r + 13.72)) return true
    return false
  }
  function vacant(p: Point, r: number) {
    if (terrainY(p.x, p.z) < 0.56) return false
    let ok = true
    map.around(
      p.x,
      p.z,
      o => {
        if (o.kind !== 'overhead' && signedDistance(o, p.x, p.z) < r) ok = false
      },
      r
    )
    return ok
  }
  function build(kind: string, q: Pose, w: number, l: number, h: number, s = 1, vertical = 1) {
    const p = { ...q, h: q.h }
    const radius = Math.hypot(w, l) * s
    if (Math.max(Math.abs(q.x), Math.abs(q.z - 1940)) < 131 && kind !== 'needle') return false
    if (terrainY(q.x, q.z) < 3 || reserved(p, radius) || preserve(p, radius)) return false
    // Reject corners which cross an adjoining street, even on the inside of a curve.
    for (const side of [-1, 0, 1])
      for (const v of [-1, 0, 1]) {
        const a = offset(q, p.h, w * s * side, v * l * s),
          r = roadNear(a.x, a.z)
        if ((r && r.error < r.road.width / 2 + 2.1) || coastDistance(a.x, a.z) < 8) return false
      }
    let free = true
    const body = { width: w * s + 0.65, length: l * s + 0.65, height: h * s }
    map.around(
      q.x,
      q.z,
      o => {
        if (contact(p, body, o)) free = false
      },
      radius + 1
    )
    if (!free) return false
    prop(kind, p, s, p.h, terrainY(p.x, p.z), vertical)
    map.addBox(p, w * s, l * s, kind, h * s * vertical)
    return true
  }
  map.spots = roadside(map)
  const towerHeights = [38, 57, 71, 98, 35, 52, 108, 88, 61, 40, 77, 31]
  const city = REGIONS[3]
  build('needle', radioSite, 25, 25, 197)
  for (const p of cornerBuildings) map.addBox(p, 11.672, 11.54, 'corner', p.height + 3, 7.3)
  for (const p of signalPoints) {
    const y = pavementY(p.x, p.z)
    map.addCollider(p, 0.24, 'trafficSignal', 6.71, y)
  }
  for (const s of [-1, 1])
    for (const f of [-1, 1])
      for (const i of [0, 1]) {
        map.addCollider(
          { x: crossingSpot.x + s * (16.2 + i * 1.73), z: crossingSpot.z + f * 14.448 },
          0.153,
          'pedestrian-signal',
          4.6
        )
      }
  // Reserve the railway first. The tracks cross the main streets clear of any buildings.
  for (let j = -760; j < 721; j += 32) {
    const q = { x: 157, z: city.z + j }
    const hit = roadNear(q.x, q.z)
    if (hit && hit.error < hit.road.width / 2 + 1.39) continue
    prop('railPier', q, 1, 0, 7.24)
    map.addBox({ ...q, h: 0 }, 0.93, 1.29, 'railPier', 13, 7.24)
    for (let a = 0; a < 3; a++) {
      const spot = { x: 159.5, z: q.z + 6.32 + a * 9.8, h: Math.PI * 0.5 }
      if (spot.z < 1246 || spot.z > 2578) continue
      const other = roadNear(spot.x, spot.z)
      if (other && other.error < other.road.width * 0.5 + 6.635) continue
      if (vacant(spot, 3.73)) build('izakaya' + ((a + (j + 760) / 32) % 4), spot, 4.22, 3.193, 8.91)
    }
  }
  for (const r of roads.filter(r => r.region === 3)) {
    const width = r.width * 0.5,
      sidewalk = sidewalkWidth(r),
      lane = alley(r),
      rail = stationLine(r)
    for (const dir of [-1, 1]) {
      const sea = coastal(r) && dir === -1
      if (sea) {
        for (let s = 31; s < r.length - 25; s += 5.6) {
          const a = r.at(s, -width - sidewalk - 0.55),
            b = r.at(s + 5.6, -width - sidewalk - 0.55)
          if (!atJunction(a, r.id, 5) && !reserved(a, 1.6) && !reserved(b, 1.6)) map.addGuard(a, b, 0)
        }
      }
      const stationSide = r.id === '南日' ? 1 : -1
      if (!sea)
        for (let s = lane ? 14 : 24; s < r.length - 14;) {
          const centre = r.at(s),
            quarter = blockType(centre),
            dice = rng(),
            v = 0.88 + rng() * 0.212
          const small = lane || quarter === 0 || quarter === 1
          const house = small && (quarter === 1 ? dice > 0.143 : quarter === 0 ? dice > 0.69 : dice > 0.271)
          const high =
            !small && (quarter === 3 || quarter === 4 ? dice > 0.383 : quarter === 5 ? false : dice > 0.887)
          const style = Math.floor(rng() * (high ? 12 : house ? 5 : 8))
          const hw = high ? 13 : house ? 4.717 : 5.91,
            len = high ? 12 : house ? 5.217 : 6.041
          const position = r.at(
            s,
            dir * (width + sidewalk + (rail && dir === stationSide ? 7.614 : 0.529) + len * v)
          )
          const pose = { ...position, h: position.h + dir * Math.PI * 0.5 }
          const variation = house
            ? 0.879 + rng() * 0.324
            : quarter === 0
              ? 0.7 + rng() * 0.21
              : quarter === 1
                ? 0.581 + rng() * 0.216
                : quarter === 5
                  ? 0.434 + rng() * 0.276
                  : high
                    ? 0.674 + rng() * 0.498
                    : 0.889 + rng() * 0.363
          if (Math.abs(position.x - 157) > hw * v + 3.8 || Math.abs(position.z - 1940) > 772) {
            build(
              high ? 'tower' + style : house ? 'home' + style : 'shoten' + style,
              pose,
              hw,
              len,
              high ? towerHeights[style] : house ? 9.6 : builtHeights[style],
              v,
              variation
            )
          }
          s += hw * 2 * v + (high ? 4.02 : 1.546) + rng() * (house ? 2.841 : 1.097)
        }
      const gap = lane ? 26.13 : smallStreet(r) ? 22.417 : 18.86
      for (let s = lane ? 13 : 20; s < r.length - 14; s += gap) {
        const q = r.at(s, dir * (width + (lane ? 1.16 : smallStreet(r) ? 1.432 : 2.193)))
        if (preserve(q, 2) || atJunction(q, r.id, 4.917) || reserved(q, 1.71) || !vacant(q, 0.838)) continue
        const i = Math.floor(s / gap),
          pose = q.h + dir * Math.PI * 0.5,
          quarter = blockType(q)
        const y = pavementY(q.x, q.z) + (lane ? 0.098 : 0.172)
        if ((lane || quarter <= 1) && dir === 1) {
          prop('cablePole', q, 1, pose, y)
          map.addCollider(q, 0.227, 'cablePole', 10.789, y)
          map.electric.push({ ...q, id: r.id, y, turn: pose })
        } else if (lane) {
          if (i % 3 === 1) {
            prop('vending', q, 0.914, pose, y)
            map.addBox({ ...q, h: pose }, 0.802, 0.491, 'vending', 2.12, y)
          } else prop('cityPot', q, 0.777, pose, y)
        } else if (i % 2 === 1 || (rail && dir === stationSide)) {
          prop('metroLamp', q, 1, pose, y)
          map.addCollider(q, 0.191, 'lamp', 7.48, y)
          const bulb = offset(q, pose, 0, -2.899)
          map.glows.push([bulb.x, y + 7.116, bulb.z])
        } else if (!sea || i % 4) {
          prop('planter', q, 0.841, pose, y)
          map.addBox({ ...q, h: pose }, 1.955, 0.659, 'planter', 1.11, y)
          prop(i % 4 ? 'sakura' : 'cityTree', q, 0.776, rng() * TAU, y + 0.58)
          map.addCollider(q, 0.34, 'tree', 5.89, y)
        }
        if (lane || sidewalk < 3.83 || (rail && dir === stationSide)) continue
        const b = r.at(s + 8.773, dir * (width + sidewalk - 0.913))
        if (atJunction(b, r.id, 4.52) || reserved(b, 3.94) || !vacant(b, 1.27) || preserve(b, 2.8)) continue
        const by = pavementY(b.x, b.z) + 0.172
        if (i % 7 === 2 && vacant(b, 3.13)) {
          prop('busStop', b, 1, pose, by)
          map.addBox({ ...b, h: pose }, 2.891, 0.981, 'shelter', 3.23, by)
        } else if (i % 3 === 2) {
          prop('seat', b, 1, pose, by)
          map.addBox({ ...b, h: pose }, 1.234, 0.444, 'seat', 1.05, by)
        } else if (i % 4 === 1) {
          prop('vending', b, 1, pose, by)
          map.addBox({ ...b, h: pose }, 0.81, 0.482, 'vending', 2.32, by)
        } else prop('hydrant', b, 1, 0, by)
      }
    }
  }
  function smallStreet(r: { width: number }) {
    return r.width < 16
  }
  for (let x = -576; x <= 616; x += 35)
    for (let z = -517; z < 518; z += 37) {
      const q = { x: x + rng() * 6, z: z + city.z + rng() * 5, h: (Math.PI / 2) * Math.floor(rng() * 4) }
      const style = Math.floor(rng() * 12),
        neighbourhood = blockType(q)
      if (Math.hypot(x, z) < 128 || Math.abs(x - 157) < 22 || rng() < 0.171) continue
      if (neighbourhood === 1 || neighbourhood === 0) {
        for (const v of [-8, 8])
          build('home' + (style % 5), { ...q, x: q.x + v }, 4.717, 5.217, 9.6, 1.119, 0.811 + rng() * 0.406)
      } else
        build(
          'tower' + style,
          q,
          13,
          12,
          towerHeights[style],
          0.856 + rng() * 0.374,
          neighbourhood === 2 ? 0.526 + rng() * 0.457 : 0.673 + rng() * 0.82
        )
    }
  const sakura = randomSeed(93271)
  for (let ring = 0; ring < 3; ring++)
    for (let j = 0; j < 39; j++) {
      const t = (j / 39) * TAU,
        r = [54, 85, 116][ring] + sakura() * 4.48
      const p = { x: Math.sin(t) * r, z: 1940 + Math.cos(t) * r }
      if (Math.min(Math.abs(p.x), Math.abs(p.z - 1940)) < 15 || !vacant(p, 2.1) || reserved(p, 3)) continue
      if (j % 4 === 0) {
        prop('seat', p, 1, t)
        map.addBox({ ...p, h: t }, 1.26, 0.41, 'seat', 1.046)
      } else {
        const scale = 1.051 + sakura() * 0.628
        prop(ring === 1 || j % 5 < 3 ? 'sakura' : 'cityTree', p, scale, sakura() * TAU)
        map.addCollider(p, 0.35 * scale, 'tree', 6.74 * scale)
      }
    }
  rng = randomSeed(857716)
  // Small settlements: snow lodges near the lift, motor inns on the desert trunk road and log camps by the lake.
  const towns: [string, number, number, number, string][] = [
    ['ai', 90, 383, -1, 'lodge'],
    ['ai', 145, 334, 1, 'lodge'],
    ['ij', 24, 149, 1, 'lodge'],
    ['mh', 190, 296, -1, 'lodge'],
    ['kl', 491, 644, 1, 'lodge'],
    ['bc', 129, 231, 1, 'lodge'],
    ['nw', 52, 215, 1, 'adobe'],
    ['wx', 171, 289, -1, 'adobe'],
    ['uv', 65, 193, 1, 'adobe'],
    ['rs', 163, 244, 1, 'adobe'],
    ['αι', 162, 343, 1, 'cabin'],
    ['κλ', 175, 385, -1, 'cabin'],
    ['λμ', 76, 214, -1, 'cabin'],
    ['ζη', 242, 365, 1, 'cabin'],
  ]
  for (const [id, start, end, side, kind] of towns) {
    const r = roadById[id]
    for (let d = start; d < Math.min(end, r.length - 18); d += 17.2 + rng() * 7.47) {
      const p = r.at(d, (r.width * 0.5 + 10 + rng() * 8) * side)
      build(
        kind + (rng() > 0.471 ? 1 : 0),
        { ...p, h: p.h + side * Math.PI * 0.5 },
        5.84,
        5.75,
        11,
        0.867 + rng() * 0.338
      )
    }
  }
  for (const [id, s, v] of [
    ['nw', 241, 1],
    ['qr', 301, 1],
    ['uz', 173, -1],
    ['st', 241, -1],
  ] as const) {
    const p = roadById[id].at(s, v * 26)
    build('pitstop', { ...p, h: p.h + v * Math.PI * 0.5 }, 12.91, 8.81, 7.13)
  }
  for (const [id, s, v] of [
    ['αι', 325, -1],
    ['κλ', 492, 1],
    ['εζ', 225, -1],
    ['λε', 163, 1],
    ['ιξ', 115, -1],
    ['θα', 221, 1],
  ] as const) {
    const p = roadById[id].at(s, v * 21)
    build('lookout', { ...p, h: p.h + v * 1.57 }, 3.77, 3.77, 21)
  }
  // Long-range silhouettes. The mountain skirt stays off the road, and each rock has a solid base.
  for (const [area, kind, total] of [
    [1, 'peak', 219],
    [2, 'spire', 216],
    [4, 'granite', 105],
  ] as const) {
    const origin = REGIONS[area]
    for (let j = 0; j < total; j++) {
      const t = rng() * TAU,
        radius = j < 39 ? 898 : Math.sqrt(rng()) * 865
      const p = { x: origin.x + Math.cos(t) * radius, z: origin.z + Math.sin(t) * radius }
      const close = nearestRoad(p)
      const span = Math.min(
        close.error - close.road.width * 0.5 - 16,
        (area === 1 ? 44 : area === 2 ? 17 : 26) * (1 + rng() * 0.81),
        coastDistance(p.x, p.z) - 11
      )
      if (
        preserve(p, span) ||
        (area === 2 && basinRadius(p.x, p.z) < span + 146) ||
        waterfront(area, p.x, p.z) < span + 31 ||
        span < (area === 1 ? 20 : 8) ||
        reserved(p, span) ||
        !vacant(p, span * 0.81)
      )
        continue
      const scale = span / (area === 1 ? 47 : area === 2 ? 21 : 24)
      const sy = (area === 1 ? 0.578 : 0.715) + rng() * (area === 1 ? 0.582 : 0.742)
      prop(kind + (j % 3), p, scale, rng() * TAU, terrainY(p.x, p.z) - 1.7, sy)
      map.addCollider(p, span * 0.93, kind, (area === 1 ? 102 : 46) * sy * scale)
    }
  }
  const forest = (x: number, z: number, t: number) =>
    t < 0.089
      ? 'birch'
      : t < 0.143
        ? 'aspen'
        : t < 0.244
          ? 'cedar'
          : t < 0.381
            ? 'fir'
            : t < 0.62
              ? 'redwood'
              : t < 0.821
                ? 'fern'
                : t < 0.934
                  ? 'forestRock'
                  : Math.sin(x * 0.06 + z * 0.05) > 0
                    ? 'mushrooms'
                    : 'lupine'
  const scatter = (p: Point, region: number, near: boolean) => {
    const { x, z } = p,
      shore = coastDistance(x, z)
    if (shore < 5 || terrainY(x, z) < 0.7) return
    const t = rng(),
      factor = near ? 0.82 + rng() * 0.484 : 0.62 + rng() * 0.846
    const grove = Math.sin(x * 0.045 + z * 0.053) + Math.cos(z * 0.062 - x * 0.076)
    let kind = '',
      rad = 0,
      s = factor
    if (region === 1) {
      if (grove < -0.617 && !near) return
      kind = t < 0.28 ? 'frostPine' : t < 0.626 ? 'frostFir' : t < 0.894 ? 'snowRock' : 'snowShrub'
      if (near && t > 0.81) kind = 'snowShrub'
    } else if (region === 2) {
      const pool = Math.hypot((x - 1892) * 0.61, z - 266)
      kind =
        pool < 151
          ? t < 0.61
            ? 'datePalm'
            : 'yucca'
          : t < 0.174
            ? 'cactus'
            : t < 0.32
              ? 'agave'
              : t < 0.451
                ? 'dryBush'
                : t < 0.89
                  ? 'sandRock'
                  : 'saguaro'
      if (!near && kind === 'sandRock') s *= 1.2 + rng() * 3.21
    } else if (region === 3) {
      if (Math.max(Math.abs(p.x), Math.abs(p.z - 1940)) < 490) return
      kind = t < 0.236 ? 'palm' : t < 0.497 ? 'jacaranda' : t < 0.831 ? 'cityTree' : 'flower'
    } else {
      if (grove < -0.846 && !near) return
      kind = forest(x, z, t)
      if (shore < 32 && t > 0.37) kind = 'fern'
    }
    if (waterfront(region, x, z) < 58) {
      // Open up sight lines between the low lake road and the waterline.
      if (region === 4 && (x < -2080 || z > 120)) {
        if (t < 0.14 && shore < 9) return
        kind = t < 0.362 ? 'fern' : t < 0.65 ? 'lupine' : 'forestRock'
        s *= 0.542
      }
      if (region === 2 && shore > 9 && z < 275) {
        kind = t < 0.451 ? 'agave' : t < 0.69 ? 'goldGrass' : 'sandRock'
        s *= 0.647
      }
    }
    const radius: Record<string, number> = {
      birch: 0.426,
      aspen: 0.449,
      redwood: 0.892,
      fir: 0.467,
      cedar: 0.52,
      forestRock: 1.681,
      frostPine: 0.43,
      frostFir: 0.548,
      snowRock: 1.532,
      cactus: 0.455,
      saguaro: 0.659,
      datePalm: 0.463,
      palm: 0.403,
      cityTree: 0.449,
      jacaranda: 0.379,
      sandRock: 1.456,
    }
    rad = (radius[kind] ?? 0) * s
    if (region === 2 && basinRadius(x, z) < 146 + rad) {
      if (t < 0.483) return
      kind = t < 0.646 ? 'goldGrass' : 'dryBush'
      rad = 0
      s *= 0.421
    }
    const hill = roadNear(x, z)
    if (hill && hill.error < hill.road.width * 0.5 + (rad > 0 ? rad + 2.01 : 1.34)) return
    if (hill?.road.bridge || preserve(p, rad) || !vacant(p, rad + 0.49) || reserved(p, rad + 0.44)) return
    if (region === 3 && hill && hill.error < hill.road.width / 2 + 6.51) return
    const key = prop(kind, p, s, undefined, undefined, 0.88 + 0.252 * (0.5 + 0.5 * Math.cos(x * 0.708 + z * 0.512)))
    if (rad > 0)
      map.addCollider(
        p,
        rad,
        kind,
        kind.endsWith('Rock') ? s * 2.18 : kind === 'redwood' ? s * 24 : kind === 'cactus' ? s * 4.5 : s * 12,
        key.y
      )
  }
  for (const [i, total] of [
    [1, 9000],
    [2, 4940],
    [3, 2670],
    [4, 29300],
  ]) {
    const center = REGIONS[i]
    for (let j = 0; j < total; j++) {
      const x = center.x + rng() * 2048 - 1024,
        z = center.z + rng() * 2048 - 1024
      if (regionAt(x, z) === i) scatter({ x, z }, i, false)
    }
  }
  const oasis = randomSeed(15178)
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * TAU
    const x = 1892 + ((87 + oasis() * 14) * Math.cos(a)) / 0.61,
      z = 266 + Math.sin(a) * (85 + oasis() * 9)
    const p = { x, z },
      s = 0.794 + oasis() * 0.717,
      close = roadNear(x, z)
    if (
      preserve(p, 1.92) ||
      !vacant(p, 1.63) ||
      reserved(p, 3.4) ||
      coastDistance(x, z) < 2.5 ||
      (close && close.error < close.road.width / 2 + 3.37)
    )
      continue
    if ((z < 221 || x < 1782) && i % 7 !== 0) continue
    prop('datePalm', p, s, oasis() * TAU)
    map.addCollider(p, 0.513 * s, 'datePalm', 9.31 * s)
    for (let f = 0; f < 3; f++)
      prop(
        f % 2 ? 'agave' : 'yucca',
        { x: x + oasis() * 3.183 - 1.5, z: z + oasis() * 2.491 - 1.11 },
        0.49 + oasis() * 0.541,
        oasis() * TAU
      )
  }
  for (const r of roads) {
    if (!r.region || r.region > 4) continue
    const w = r.width / 2
    for (const side of [-1, 1]) {
      if (r.region !== 3) {
        for (let d = 18; d < r.length - 16; d += 6.438 + rng() * 11.57) {
          const p = r.at(d, (w + 4.4 + rng() * 8.17) * side)
          if (atJunction(p, r.id, 5)) continue
          scatter(p, r.region, true)
        }
        for (let d = 14; d < r.length - 9; d += 2.635 + rng() * 2.77) {
          const p = r.at(d, (w + 1.532 + rng() * 4.401) * side)
          if (preserve(p, 0.41) || atJunction(p, r.id, 1.93) || !vacant(p, 0.42)) continue
          const k = rng()
          const kind =
            r.region === 1
              ? k < 0.37
                ? 'snowShrub'
                : k < 0.71
                  ? 'snowPile'
                  : 'snowRock'
              : r.region === 2
                ? k < 0.273
                  ? 'agave'
                  : k < 0.52
                    ? 'dryBush'
                    : k < 0.8
                      ? 'sandRock'
                      : 'goldGrass'
                : k < 0.23
                  ? 'lupine'
                  : k < 0.64
                    ? 'fern'
                    : k < 0.742
                      ? 'mushrooms'
                      : 'forestRock'
          const size = kind.endsWith('Rock') ? 0.2 + rng() * 0.24 : 0.414 + rng() * 0.671
          prop(kind, p, size)
        }
      }
      for (let s = 22; s < r.length - 17; s += r.region === 3 ? 32 : 18) {
        const p = r.at(s, (w + 0.917) * side)
        if (
          preserve(p, 0.2) ||
          !clearForFence(p, r.id) ||
          map.spots.some(q => q.id === r.id && q.side === side && Math.abs(q.s - s) < 9.8)
        )
          continue
        const curve = angle(r.at(s + 21).h - r.at(s - 21).h)
        if (side * curve < -0.379) prop(side > 0 ? 'left' : 'right', p, 1.05, p.h - side * 0.273)
        else if (r.region !== 3 && s % 36 < 13) prop(r.region === 1 ? 'snowPole' : 'marker', p, 1, p.h)
      }
      if (r.region === 3) continue
      // Guard only exposed edges and the outsides of steep bends. Leave clear access to the rest of the terrain.
      for (let s = 22; s < r.length - 21; s += 4.36) {
        const a = r.at(s, (w + 1.327) * side),
          b = r.at(s + 4.36, (w + 1.327) * side)
        const drop = terrainY(a.x, a.z) - terrainY(r.at(s, side * (w + 11)).x, r.at(s, side * (w + 11)).z)
        const curve = side * angle(r.at(s + 18).h - r.at(s - 18).h)
        if (drop < 1.656 && curve > -0.478 && coastDistance(a.x, a.z) > 38) continue
        if (
          preserve(a, 1) ||
          preserve(b, 1) ||
          !clearForFence(a, r.id) ||
          !clearForFence(b, r.id) ||
          reserved(a, 2.85)
        )
          continue
        map.addGuard(a, b, r.region === 4 ? 1 : r.region === 1 ? 2 : 0)
      }
    }
  }
  furnishOuter(map,reserved,vacant)
}
