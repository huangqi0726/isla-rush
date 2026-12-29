import * as T from 'three/webgpu'
import {
  attribute,
  cameraPosition,
  cameraWorldMatrix,
  distance,
  fract,
  mix,
  positionGeometry,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { trailDistance } from '../core/backcountry'
import { terrainY } from '../core/land'
import { dist, randomSeed, smooth, TAU, type Point, type V3 } from '../core/math'
import { saltFlat, saltRadius, springs, volcano } from '../core/outer-islands'
import { roadNear } from '../core/roads'
import { Kit, blend, shade } from './kit'
import { airLight, grain, nightLight, wetness, windStrength } from './surfaces'

function clear(x: number, z: number, pad: number) {
  const road = roadNear(x, z)
  return (!road || road.error > road.road.width * 0.5 + pad + 3) && trailDistance(x, z) > 7 + pad
}

// Coordinates relative to a local origin keep even the narrow chalk seams stable.
function groundPoint(origin: Point, x: number, z: number, lift: number): V3 {
  return [x, terrainY(origin.x + x, origin.z + z) + lift, z]
}

type Pool = Point & { radius: number; phase: number; colour: string[] }
function springHeads() {
  const pools: Pool[] = [
    {
      x: 0,
      z: 0,
      radius: 18.8,
      phase: 0,
      colour: ['#103364', '#108ec9', '#33e6d5', '#bbef7a', '#fbac25', '#bc5025'],
    },
  ]
  const outlying = [
    {
      radius: 12.4,
      bearing: -1.16,
      reach: 39,
      colour: ['#144a5b', '#139883', '#82eeb2', '#fbdd63', '#ef8441', '#bf6445'],
    },
    {
      radius: 8.7,
      bearing: 2.37,
      reach: 42,
      colour: ['#383a90', '#3577ca', '#95cfff', '#d7f8ef', '#efad94', '#c57564'],
    },
    {
      radius: 6.2,
      bearing: 0.64,
      reach: 31,
      colour: ['#14636c', '#1da6b9', '#6bf6e7', '#ecea8a', '#f0b142', '#d28357'],
    },
  ]
  for (const spec of outlying) {
    for (let i = 0; i < 24; i++) {
      const a = spec.bearing + ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * TAU) / 24
      const x = Math.sin(a) * spec.reach,
        z = Math.cos(a) * spec.reach
      if (z > 24) continue // Keep the southern approach open.
      if (!clear(springs.x + x, springs.z + z, 1.22 * spec.radius)) continue
      if (pools.some(p => dist(p, { x, z }) < 1.19 * (p.radius + spec.radius))) continue
      pools.push({ ...spec, phase: spec.bearing * 2.9, x, z })
      break
    }
  }
  return pools
}

// Each closed contour is shared by the bands on both sides. The shallow
// travertine rims never rise more than six centimetres above the terrain.
function terraces(pools: Pool[]) {
  const k = new Kit(),
    coords: number[] = []
  const clock = uniform(0)
  for (const p of pools) {
    const [deep, blue, edge, algae, yellow, iron] = p.colour
    const bands: [number, number, string][] = [
      [0.095, 0.024, deep],
      [0.344, 0.024, blue],
      [0.558, 0.024, edge],
      [0.627, 0.025, '#d3ffef'],
      [0.65, 0.043, algae],
      [0.704, 0.053, yellow],
      [0.815, 0.034, iron],
      [0.842, 0.057, '#fff1bd'],
      [0.887, 0.049, '#ead5b2'],
      [0.916, 0.034, '#cda890'],
      [0.937, 0.052, '#ffefe0'],
      [1, 0.018, '#efd7b5'],
    ]
    const start = k.p.length,
      count = p.radius > 15 ? 104 : 68
    const centre = groundPoint(springs, p.x, p.z, 0.024)
    let last: { point: V3; paint: T.Color }[] = []
    for (const [f, height, tint] of bands) {
      const ring = Array.from({ length: count }, (_, i) => {
        const a = (TAU * i) / count,
          phase = p.phase
        const shore =
          1 +
          0.084 * Math.sin(a * 3 + phase) +
          0.05 * Math.sin(a * 7 + 2 * phase) +
          0.032 * Math.sin(a * 13 + 4.3 * f) +
          0.019 * Math.sin(a * 23 + 1.7 * f + phase)
        const radius = f * p.radius * shore
        const x = p.x + radius * (Math.sin(a) + 0.11 * f * Math.cos(a))
        const z = p.z + radius * (Math.cos(a) * 0.846 + 0.068 * f)
        const streak = 0.53 + 0.278 * Math.sin(a * 21 + phase) + 0.17 * Math.cos(a * 9 + f * 6)
        const mineral = smooth(0.59, 0.764, f) * smooth(0.94, 0.814, f)
        const paint = blend(tint, '#fff6cd', smooth(0.55, 0.83, streak) * mineral * 0.565)
        return { point: groundPoint(springs, x, z, height), paint: shade(paint, 0.861 + streak * 0.21) }
      })
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count,
          a = ring[i],
          b = ring[j]
        if (!last.length) k.tri(centre, a.point, b.point, deep, a.paint, b.paint)
        else k.quad(last[i].point, a.point, b.point, last[j].point, last[i].paint, a.paint, b.paint, last[j].paint)
      }
      last = ring
    }
    for (let i = start; i < k.p.length; i += 3) coords.push(k.p[i] - p.x, k.p[i + 2] - p.z, p.radius, p.phase)
  }
  const geo = k.geometry()
  geo.setAttribute('spring', new T.Float32BufferAttribute(coords, 4))
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
  const colour = attribute('color', 'vec3'),
    data = attribute('spring', 'vec4')
  const radius = data.xy.length(),
    water = smoothstep(0.04, 0.25, colour.b.sub(colour.r))
  const uv = positionLocal.xz.mul(0.044)
  const moving = texture(grain(), uv.add(vec2(clock.mul(0.012), clock.mul(0.018))))
  const stone = texture(grain(), uv.mul(1.71)).r
  const range = distance(positionWorld, cameraPosition)
  const rings = sin(radius.mul(3.74).sub(clock.mul(3.43)).add(moving.b.mul(6.4)))
  const glints = smoothstep(0.53, 0.83, moving.r).mul(smoothstep(0.26, 1, rings))
  const surge = sin(clock.mul(0.832).add(data.w)).mul(0.5).add(0.5)
  const vent = smoothstep(0, 0.251, radius.div(data.z)).oneMinus().mul(surge)
  const ripple = glints
    .mul(0.69)
    .add(vent.mul(0.53))
    .mul(water)
    .mul(smoothstep(62, 169, range).oneMinus())
  const daylight = nightLight.mul(-0.74).add(1)
  const patina = mix(stone, moving.r, water).mul(0.31).add(0.855)
  m.colorNode = colour
    .mul(daylight)
    .mul(patina)
    .add(vec3(0.61, 0.94, 0.96).mul(ripple))
  m.opacityNode = smoothstep(216, 338, range).oneMinus()
  const mesh = new T.Mesh(geo, m)
  mesh.renderOrder = -2
  return { mesh, clock }
}

// Droplets and steam share a billboard batch. An individual droplet's
// visibility is fixed at launch, and gravity sets its time of flight.
function fountains(pools: Pool[]) {
  const clock = uniform(0),
    car = uniform(new T.Vector2())
  const r = randomSeed(73302)
  const centres: number[] = [],
    seeds: number[] = [],
    details: number[] = [],
    corners: number[] = [],
    indices: number[] = []
  for (const p of pools) {
    const strength = p.radius / 18.8
    const n = Math.ceil(127 * strength)
    const base = groundPoint(springs, p.x, p.z, 0.062)
    for (let i = 0; i < n; i++) {
      const steam = i % 5 === 0,
        spout = i % 5 === 1,
        u = spout ? 0.46 + r() * 0.54 : r(),
        phase = r(),
        angle = TAU * r()
      const height = (steam ? 6.7 + r() * 9.4 : 0.26 + 12.14 * u ** 2) * strength
      const duration = steam ? 4.9 + r() * 4.6 : Math.sqrt((8 * height) / 9.81)
      const radius =
        (steam ? 0.82 + r() * 1.37 : spout ? 0.23 + 0.174 * r() : 0.081 + 0.127 * r()) * Math.sqrt(strength)
      const start = centres.length / 3
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        centres.push(...base)
        seeds.push(phase, duration, height, angle)
        details.push(spout ? -1 : +steam, radius, u, p.phase)
        corners.push(x, y)
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(centres, 3))
  geo.setAttribute('jet', new T.Float32BufferAttribute(seeds, 4))
  geo.setAttribute('source', new T.Float32BufferAttribute(details, 4))
  geo.setAttribute('corner', new T.Float32BufferAttribute(corners, 2))
  geo.setIndex(indices)
  geo.computeBoundingSphere()
  geo.boundingSphere!.radius += 26
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
  const seed = attribute('jet', 'vec4'),
    data = attribute('source', 'vec4'),
    corner = attribute('corner', 'vec2')
  const age = fract(clock.div(seed.y).add(seed.x)),
    steam = data.x.max(0),
    spout = data.x.negate().max(0)
  const launch = clock.sub(age.mul(seed.y))
  const push = sin(launch.mul(0.832).add(data.w)).mul(0.5).add(0.5)
  const pressure = smoothstep(-0.12, 0.13, push.sub(data.z.mul(0.94)))
  const mist = age.mul(seed.z)
  const rise = mix(age.mul(age.oneMinus()).mul(seed.z).mul(4), mist, steam)
  const breeze = age.mul(age).mul(windStrength.mul(0.78).add(0.27)).mul(seed.z)
  const radius = age.mul(seed.y).mul(seed.x.mul(0.72).add(0.613)).mul(spout.mul(0.71).oneMinus())
  const x = sin(seed.w).mul(radius).add(breeze.mul(0.43))
  const z = sin(seed.w.add(Math.PI / 2))
    .mul(radius)
    .add(breeze.mul(0.18))
  const size = data.y.mul(age.mul(steam).mul(1.32).add(0.92))
  const stretch = age.sub(0.5).abs().mul(6).add(0.82).mul(spout).add(1)
  const billboard = cameraWorldMatrix.mul(vec4(corner.mul(vec2(size, size.mul(stretch))), 0, 0)).xyz
  m.positionNode = positionGeometry.add(vec3(x, rise, z)).add(billboard)

  const range = distance(cameraPosition, positionWorld)
  const clearance = distance(positionGeometry.xz, car)
  const fade = smoothstep(2.6, 11, range).mul(smoothstep(3, 10, clearance))
  const vapour = texture(grain(), corner.mul(0.18).add(vec2(seed.x, age.mul(-0.26))))
  const edge = corner.length().add(vapour.r.sub(0.5).mul(0.32).mul(steam))
  const soft = smoothstep(0.08, 0.93, edge).oneMinus()
  const life = smoothstep(0, 0.127, age).mul(smoothstep(0.61, 1, age).oneMinus())
  const opacity = mix(pressure.mul(0.824), vapour.b.mul(0.172).add(0.128), steam)
  const far = smoothstep(68, 174, range).oneMinus()
  m.opacityNode = fade.mul(soft).mul(life).mul(opacity).mul(far)
  const tint = mix(vec3(0.43, 0.971, 1.14), vec3(1, 0.981, 0.927), steam)
  m.colorNode = tint.mul(nightLight.mul(-0.48).add(1))
  const mesh = new T.Mesh(geo, m)
  mesh.renderOrder = 2
  return { mesh, clock, car }
}

// Low scalloped shelves with a fringe of partly buried cubic salt crystals.
// Reject the entire patch at roads, suggested approaches and steep ledges.
function deposits(k: Kit, pools: Pool[], salt: boolean) {
  const origin = salt ? saltFlat : springs,
    r = randomSeed(salt ? 4671 : 894)
  const n = salt ? 144 : 65
  for (let i = 0; i < n; i++) {
    const angle = i * 2.39996
    const reach = salt ? 220 + 11 * Math.sin(angle * 7) + 18 * (r() - 0.5) : 29 + r() * 74
    const x = (Math.sin(angle) * reach) / (salt ? 0.904 : 1),
      z = Math.cos(angle) * reach
    const length = 1.64 + (salt ? 5.12 : 3.71) * r()
    if (!clear(origin.x + x, origin.z + z, length + 1)) continue
    if (pools.some(p => dist(p, { x, z }) < p.radius * 1.22 + length)) continue
    const base = groundPoint(origin, x, z, 0.027)
    const white = blend('#fffbe4', salt ? '#cfeaf6' : '#f3d6a4', r())
    const rim = blend(salt ? '#e4c8c0' : '#cc8159', '#ffeab9', r())
    const ring = Array.from({ length: 9 }, (_, j) => {
      const t = (TAU * j) / 9,
        a = Math.cos(t) * length * (0.81 + 0.25 * r())
      const b = Math.sin(t) * length * (0.21 + 0.26 * r())
      const dx = Math.cos(angle) * a + Math.sin(angle) * b
      const dz = -Math.sin(angle) * a + Math.cos(angle) * b
      return groundPoint(origin, x + dx, z + dz, 0.024)
    })
    if (ring.some(p => Math.abs(p[1] - base[1]) > 0.042)) continue
    for (let j = 0; j < ring.length; j++) {
      k.tri(base, ring[(j + 1) % 9], ring[j], white, rim, rim)
      if (j % 2) continue
      const [a, , b] = ring[j],
        w = 0.18 + 0.632 * r()
      const point = groundPoint(origin, a, b, 0.018)
      k.box(white, point, [w * 1.18, 0.057 + r() * 0.076, w], [0.019, angle + r() * 0.61, 0.016], 0.38)
    }
  }
}

// Adjacent cells use the same jittered lattice vertices. Emit just three of
// the six edges per cell so no two hairline ribbons occupy the same plane.
function saltCracks(k: Kit) {
  const radius = 7.29,
    r = randomSeed(6525)
  const vertex = (u: number, v: number) => {
    const x = u * radius * 0.866,
      z = v * radius * 0.5
    return {
      x: x + 2.1 * Math.sin(x * 0.068 + z * 0.103) + Math.sin(5.3 * u - v * 1.649),
      z: z + 1.76 * Math.sin(x * 0.091 - z * 0.032) + Math.cos(1.436 * u + v * 2.64),
    }
  }
  for (let row = -22; row <= 22; row++) {
    for (let col = -21; col <= 21; col++) {
      const u = 2 * col + (row & 1),
        v = 3 * row,
        centre = vertex(u, v)
      const x = saltFlat.x + centre.x,
        z = saltFlat.z + centre.z
      const radial = saltRadius(x - volcano.x, z - volcano.z)
      if (radial > 226 + 5 * Math.sin(z * 0.18) || !clear(x, z, radius + 3.2)) continue
      const edge = [vertex(u - 1, v + 1), vertex(u, v + 2), vertex(u + 1, v + 1), vertex(u + 1, v - 1)]
      const dark = blend('#958289', '#80a7b2', r())
      for (let j = 0; j < 3; j++) {
        if (r() < 0.102) continue
        const a = edge[j],
          b = edge[j + 1],
          length = dist(a, b)
        const nx = (b.z - a.z) / length,
          nz = (a.x - b.x) / length
        const rim = 0.164 + 0.191 * r()
        const q = (p: Point, w: number) =>
          groundPoint(saltFlat, p.x + nx * w, p.z + nz * w, w === 0 ? 0.033 : 0.019)
        const left = q(a, 0),
          right = q(b, 0)
        k.quad(q(a, -rim), q(b, -rim), right, left, '#fffdf1', '#f7e1d8', dark, dark)
        k.quad(left, right, q(b, rim * 0.72), q(a, rim * 0.72), dark, dark, '#fff4de', '#efffff')
      }
    }
  }
}

function minerals(salt: boolean, pools: Pool[] = []) {
  const k = new Kit()
  if (salt) saltCracks(k)
  const chalkStart = k.p.length / 3
  deposits(k, pools, salt)
  const g = k.geometry()
  const chalk = new Float32Array(k.p.length / 3).fill(1, chalkStart)
  g.setAttribute('chalk', new T.Float32BufferAttribute(chalk, 1))
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
  const c = attribute('color', 'vec3'),
    broad = attribute('chalk', 'float')
  const graininess = texture(grain(), positionLocal.xz.mul(0.06)).r
  const range = distance(positionWorld, cameraPosition)
  // A grazing view resolves less of a horizontal seam than a high camera.
  const footprint = cameraPosition.y.sub(positionWorld.y).abs().div(range.mul(range).max(1))
  const fine = smoothstep(0.0011, 0.005, footprint).mul(smoothstep(42, 114, range).oneMinus())
  const coarse = smoothstep(112, 232, range).oneMinus()
  m.opacityNode = mix(fine.mul(0.693), coarse.mul(0.893), broad)
  const light = nightLight.mul(-0.76).add(0.93).mul(graininess.mul(0.36).add(0.81))
  m.colorNode = mix(c.mul(light), airLight, wetness.mul(0.19))
  const mesh = new T.Mesh(g, m)
  mesh.renderOrder = -1
  return mesh
}

export function geyserScene(): { objects: T.Object3D[]; update(t: number, p: Point): void } {
  const pools = springHeads(),
    basins = terraces(pools),
    spray = fountains(pools)
  const field = new T.Group()
  field.position.set(springs.x, 0, springs.z)
  field.add(basins.mesh, minerals(false, pools), spray.mesh)
  const salt = minerals(true)
  salt.position.set(saltFlat.x, 0, saltFlat.z)
  return {
    objects: [field, salt],
    update(t, p) {
      const range = dist(p, springs)
      field.visible = range < 426
      salt.visible = dist(p, saltFlat) < 540
      if (!field.visible) return
      basins.clock.value = t
      spray.mesh.visible = range < 253
      spray.clock.value = t
      spray.car.value.set(p.x - springs.x, p.z - springs.z)
    },
  }
}
