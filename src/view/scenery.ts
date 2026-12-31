import { rimModels } from './rim'
import { highlandMotion, highlandModels } from './highlands'
import { calderaModels, calderaScene } from './caldera'
import { geyserScene } from './geysers'
import * as T from 'three/webgpu'
import { randomSeed, type Point } from '../core/math'
import { windSites } from '../core/places'
import { terrainY } from '../core/land'
import type { ObjectMap } from '../core/objects'
import { roadById } from '../core/roads'
import { races } from '../game/data'
import { camps } from './camps'
import { vintages } from './vistas'
import { lakes } from './lakes'
import { aerialLifts } from './tramway'
import { passages } from './passages'
import { farm, hay } from './countryside'
import { transit } from './transit'
import { streetDetails, parked, marketKinds } from './market'
import { localModels, streetType } from './town'
import { metroProps, metroLine, shopBatches } from './metro'
import { outposts } from './outposts'
import { terrainProps } from './wildlife'
import { crossings } from './bridges'
import { Life } from './life'
import { Meadow } from './meadow'
import { streetworks } from './streets'
import { shop, shopSign, parasol, wheel } from './village'
import { cove } from './cove'
import { grassMaterial, windTime, windStrength } from './surfaces'
import { Batch, solids, contact, sign, type Cone } from './kit'
import { templates } from './models'
import { arch, boat, lighthouse, balloon, windmill } from './landmarks'
import { livingModels, livingMotion, livingLights, livingShadows } from './living'
import { panorama } from './panorama'
import { waysideModels } from './wayside'
import { cragMaterial, botanicalDetail } from './botany'

export class Scenery {
  batches = new Map<string, Batch>()
  dynamic: Batch[] = []
  animateMarkers = () => {}
  objects: T.Object3D[] = []
  balloons: { m: T.Mesh; x: number; y: number }[] = []
  turbines: T.Mesh[] = []
  arches: T.Group[] = []
  ferris: ReturnType<typeof wheel>
  life: Life
  boats: T.Mesh[] = []
  meadow: Meadow
  metro = metroLine()
  commuter: ReturnType<typeof transit>
  lifts = aerialLifts()
  waterSites = lakes()
  geothermal = geyserScene()
  volcano = calderaScene()
  windmills: ReturnType<typeof highlandMotion>
  dioramas: ReturnType<typeof vintages>
  trails: ReturnType<typeof camps>
  living: ReturnType<typeof livingMotion>
  panorama: ReturnType<typeof panorama>
  t = 0
  signalClock = 0
  lanterns: T.Vector3[] = []
  private lastNight = -1
  private signs: { color: T.Color; base: number; gain: number }[] = []
  constructor(
    public scene: T.Scene,
    public map: ObjectMap
  ) {
    this.windmills = highlandMotion(map.props)
    this.objects.push(
      ...this.windmills.objects,
      ...this.volcano.objects,
      ...this.geothermal.objects,
      ...rimModels()
    )
    this.commuter = transit(map)
    this.objects.push(...this.commuter.objects)
    this.trails = camps(map)
    this.living = livingMotion(scene, map)
    this.panorama = panorama(scene)
    this.objects.push(...this.trails.objects)
    scene.add(this.trails.flicker)
    this.dioramas = vintages(map)
    this.objects.push(...this.dioramas.objects)
    scene.add(this.dioramas.smoke)
    this.meadow = new Meadow(scene)
    this.life = new Life(scene)
    const wayside = waysideModels()
    const city = metroProps(),
      local = localModels(),
      market = streetDetails(),
      dale = highlandModels(),
      ember = calderaModels()
    const meshes: Record<string, import('./kit').Kit> = Object.assign(
        templates(),
        terrainProps(),
        outposts(),
        city.kit,
        local.kit,
        market.kit,
        dale.kit,
        ember.kit,
        livingModels(),
        wayside.kit
      ),
      foliage = grassMaterial()
    for (let i = 0; i < 5; i++) meshes['shop' + i] = shop(i)
    meshes.parasol = parasol()
    meshes.hay = hay()
    this.ferris = wheel()
    this.objects.push(this.ferris.wheel)
    const viewRanges: Record<string, number> = {
      ...wayside.ranges,
      daleMill: 480,
      daleStones: 442,
      daleBarn: 360,
      daleCottage: 304,
      daleCypress: 217,
      daleBeech: 241,
      daleRock: 138,
      daleFlowers: 86,
      daleSheep: 149,
      daleHay: 163,
      basaltCrown: 499,
      cinderRock: 194,
      pumiceGrass: 82,
      sulphur: 162,
      emberLodge: 336,
      emberPalm: 221,
    }
    const cliffs = cragMaterial(scene)
    for (const [name, kit] of Object.entries(meshes)) {
      const grass = name.endsWith('rass'),
        small = ['flower', 'bush', 'yucca', 'marker', 'cone'].includes(name)
      const tree = name === 'oak' || name.endsWith('Tree') || name === 'jacaranda'
      const large = /^(peak|spire|granite|tower|needle)/.test(name)
      const range = parked(name)
        ? 131
        : marketKinds.has(name)
          ? 76
          : name === 'needle'
            ? 1098
            : /^(shoten|home)/.test(name)
              ? 198
              : /^(izakaya|sakura|cablePole|cityPot|vending)/.test(name)
                ? 129
                : large
                  ? 527
                  : /^(fern|mushrooms|lupine|agave|snowPile|snowShrub|dryBush)/.test(name)
                    ? 96
                    : /^(birch|aspen|fir|cedar|redwood|frostFir|frostPine|cityTree)/.test(name)
                      ? 213
                      : tree
                        ? 156
                        : grass
                          ? 64
                          : small
                            ? 104
                            : name === 'mesa'
                              ? 414
                              : name === 'rock'
                                ? 169
                                : 271
      const b = new Batch(
        kit.geometry(),
        grass ? foliage : /^(peak|spire|granite)\d+$/.test(name) ? cliffs : solids,
        viewRanges[name] ?? (name.startsWith('living') ? 172 : range),
        !grass && name !== 'daleFlowers' && (!marketKinds.has(name) || parked(name) || name === 'parasolSet'),
        true
      )
      this.batches.set(name, b)
      const detail = botanicalDetail(kit)
      if (detail) this.batches.set(name + '-detail', new Batch(detail.geometry(), solids, 52, false, true))
    }
    const litMaterial = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
    this.signs.push({ color: litMaterial.color, base: 0.832, gain: 1.011 })
    for (const [name, kit] of Object.entries({
      ...city.emission,
      ...local.emission,
      ...market.emission,
      ...dale.emission,
      ...ember.emission,
      ...livingLights(),
      ...wayside.emission,
    })) {
      this.batches.set(
        name + '-lit',
        new Batch(kit.geometry(), litMaterial, this.batches.get(name)!.range, false, false)
      )
    }
    const contactPlane = contact(1, 1, 0.45)
    const shadows = new Batch(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      contactPlane.material,
      84,
      false,
      false
    )
    this.batches.set('shade', shadows)
    const rng = randomSeed(3901)
    const shadowSizes: Record<string, number> = {
      ...livingShadows,
      ...wayside.shadows,
      snowShrub: 2.81,
      dryBush: 1.96,
      fern: 1.76,
      agave: 1.68,
      hay: 3.04,
      foodTruck: 5,
      localBus: 6,
      taxiWait: 4.47,
      milkVan: 4.567,
      produce: 3.64,
      ramenCart: 3.64,
      coffee: 3.54,
      flowerBox: 2.24,
      smallMoped: 2.016,
      parasolSet: 2.326,
      birch: 4,
      aspen: 4,
      frostPine: 6,
      frostFir: 6,
      snowRock: 3,
      forestRock: 3.7,
      cedar: 5,
      redwood: 7,
      fir: 5,
      sandRock: 3.5,
      lookout: 10,
      cityTree: 3.2,
      palm: 3,
      pine: 6,
      oak: 5,
      limeTree: 5,
      coralTree: 5,
      jacaranda: 5,
      rock: 3.8,
      cactus: 2.21,
      villa: 11,
      casa: 11,
      bush: 2.87,
      flower: 2.97,
      mesa: 9.86,
      daleBeech: 5.23,
      daleCypress: 2.81,
      daleSheep: 1.81,
      daleRock: 2.1,
      daleHay: 3.1,
      daleBarn: 11,
      daleMill: 8.41,
      daleCottage: 10,
      emberPalm: 3.61,
      cinderRock: 3.07,
      sulphur: 2.23,
      emberLodge: 11,
    }
    for (const p of map.props) {
      const b = this.batches.get(p.kind)
      if (!b) throw new Error('Missing model: ' + p.kind)
      b.add(
        [p.x, p.y, p.z],
        -p.h,
        p.vertical && p.vertical !== 1 ? [p.s, p.s * p.vertical, p.s] : p.s,
        0,
        0,
        p.looseId
      )
      const lit = this.batches.get(p.kind + '-lit')
      if (lit) lit.add([p.x, p.y, p.z], -p.h, [p.s, p.s * (p.vertical ?? 1), p.s], 0, 0, p.looseId)
      const detail = this.batches.get(p.kind + '-detail')
      if (detail) detail.add([p.x, p.y, p.z], -p.h, [p.s, p.s * (p.vertical ?? 1), p.s], 0, 0, p.looseId)
      const size = shadowSizes[p.kind] * p.s
      if (size) {
        const pitch = terrainY(p.x, p.z - 0.5) - terrainY(p.x, p.z + 0.5),
          roll = terrainY(p.x + 0.5, p.z) - terrainY(p.x - 0.5, p.z)
        shadows.add([p.x, p.y + 0.093, p.z], 0, [size, 1, size], pitch, roll, p.looseId)
      }
    }
    for (const store of map.sites) {
      const h = store.h,
        style = Number(store.kind.slice(4))
      const s = store.scale,
        r = style === 4 ? 3.923 : 5.487
      const x = store.x - Math.sin(h) * r * s,
        z = store.z + Math.cos(h) * r * s
      const board = sign(
        shopSign(style),
        [x, store.y + s * (style === 4 ? 4.057 : 3.514), z],
        4.626 * s,
        0.89 * s,
        -h
      )
      this.objects.push(board)
      if (style === 0 || style === 2) {
        const p = roadById[store.road].at(
          store.along + 5.786,
          store.side * (roadById[store.road].width * 0.5 + 3.53)
        )
        this.batches.get('parasol')!.add([p.x, terrainY(p.x, p.z), p.z], -h, s)
      }
    }
    for (const b of this.batches.values()) {
      b.build(scene)
      if (b.loose) this.dynamic.push(b)
    }

    for (const lamp of map.glows) this.lanterns.push(new T.Vector3(...lamp))
    streetType(scene, map).forEach((b, i) => {
      this.batches.set('kanban-' + i, b)
      this.signs.push({ color: (b.material as T.MeshBasicMaterial).color, base: 0.853, gain: 0.473 })
    })
    shopBatches(scene, map).forEach((batch, i) => {
      this.batches.set((i < 12 ? 'ad-' : 'display-') + i, batch)
      this.signs.push({
        color: (batch.material as T.MeshBasicMaterial).color,
        base: i < 12 ? 0.832 : 0.632,
        gain: i < 12 ? 1.011 : 0.489,
      })
    })
    scene.add(...this.metro.trains)
    this.objects.push(...this.metro.structures, ...this.lifts.objects, ...this.waterSites.objects, ...passages())
    const fields = farm()
    this.turbines.push(...fields.rotors)
    this.objects.push(lighthouse(), cove(), ...fields.list, ...crossings())
    for (const race of races) {
      const g = arch(race)
      this.arches.push(g)
      this.objects.push(g)
    }
    for (const [i, [x, y, z, s]] of [
      [-556, 22.3, 142, 1.05],
      [-672, 34, -57, 0.86],
      [-643, 59, -169, 1.16],
      [-200, 100, -423, 1.36],
      [269, 98, 91, 1.2],
      [52, 93, 413, 1.56],
      [91, 70, 447, 0.94],
      [311, 73, -390, 1.15],
    ].entries()) {
      const m = balloon(['#ff5155', '#17c4cb', '#fba633'][i % 3], ['#ed3848', '#2e83bc', '#e86834'][i % 3])
      m.position.set(x, y, z)
      m.scale.setScalar(s)
      this.objects.push(m)
      this.balloons.push({ m, x, y })
    }
    for (const [x, z] of [
      [-586, 241],
      [-604, 205],
      [-747, 84],
      [-664, -217],
      [689, 242],
      [15, 692],
      [-467, 554],
      [358, 657],
    ]) {
      const sail = boat()
      sail.position.set(x, 0.067, z)
      sail.rotation.y = rng() * 1.51 + 0.639
      sail.scale.setScalar(0.684 + rng() * 0.66)
      this.objects.push(sail)
      this.boats.push(sail)
    }
    for (const [x, z] of windSites) {
      const { g, blades } = windmill()
      g.position.set(x, terrainY(x, z), z)
      g.rotation.y = -0.8 + rng() * 1.49
      this.objects.push(g)
      this.turbines.push(blades)
    }
    scene.add(...this.objects)
    this.objects.push(...streetworks(scene, map, this.lanterns))
  }
  update(center: Point, factor: number, cone?: Cone, rotate = false) {
    if (!rotate) this.meadow.update(center, factor)
    for (const b of this.batches.values()) if (!rotate || b.range * factor > 83) b.update(center, factor, cone)
    const limit = (480 * factor) ** 2
    for (const obj of this.objects)
      obj.visible = (center.x - obj.position.x) ** 2 + (center.z - obj.position.z) ** 2 < limit
  }
  animate(dt: number, p: Point, night: number) {
    this.animateMarkers()
    this.metro.update(this.t, p)
    this.commuter.update(this.signalClock)
    this.lifts.update(this.t, p)
    this.waterSites.update(this.t, p)
    this.dioramas.update(p, this.t, windStrength.value)
    this.trails.update(p, this.t)
    this.living.update(this.t, p, night)
    this.panorama.update(p, this.t, night)
    this.windmills.update(this.t, p)
    this.volcano.update(this.t, p)
    this.geothermal.update(this.t, p)
    if (night !== this.lastNight) {
      this.lastNight = night
      for (const sign of this.signs) sign.color.setScalar(sign.base + night * sign.gain)
    }
    this.t += dt
    windTime.value = this.t
    this.ferris.update(this.t)
    this.boats.forEach((sail, i) => {
      sail.position.y = 0.065 + Math.sin(this.t * 1.42 + i) * 0.123
      sail.rotation.z = 0.058 * Math.sin(this.t * 0.921 + i * 1.72)
    })
    this.balloons.forEach(({ m, x, y }, i) => {
      m.position.y = y + Math.sin(this.t * 0.39 + i) * 1.7
      m.position.x = x + Math.sin(this.t * 0.132 + i) * 4.35
      m.rotation.y += dt * 0.047
    })
    this.turbines.forEach(m => (m.rotation.z -= dt * 0.74))
  }
}
