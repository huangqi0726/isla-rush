import { tideLevel, tidePool } from '../core/outer-islands'
import * as T from 'three/webgpu'
import { buildLand, grid } from '../core/land'
import { setReflections, reflectionMix, reflectionTint } from './enamel'
import { vistaDistance } from './distance'
import { coastMap, distantIslands, horizonParallax, unitsPerMetre, waterline } from './sky-coast'
import { Climate } from '../game/climate'
import {
  grain,
  wetness,
  storm,
  nightLight,
  airLight,
  skyHigh,
  sunAxisWorld,
  neon,
  windStrength,
  cloudShade,
  terrainFog,
} from './surfaces'
import {
  atan,
  attribute,
  texture,
  vec2,
  cameraPosition,
  dot,
  distance,
  float,
  max,
  mix,
  normalWorld,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl'
import { randomSeed, TAU, mix as lerp, clamp, smooth, type Point, type V3 } from '../core/math'
import { Weather } from './weather'
import { Kit, blend } from './kit'

const skies = [
  // horizon, haze, zenith, sky fill, shadow bounce, sun glow, sun disc, water, cloud, fog
  ['#ffd196', '#ff9990', '#667de7', '#ffd6ea', '#bd7cbc', '#ff9c42', '#fffad6', '#2889a6', '#ffe1b2', '#ffc599'],
  ['#ffefc4', '#82dffa', '#3786df', '#fff5e4', '#8da6d4', '#ffeb99', '#fffce8', '#2084bc', '#fffbe2', '#c4e2ed'],
  ['#ed8896', '#5f579f', '#171c4b', '#9ea3fa', '#8757ac', '#fe8a66', '#feefc2', '#23447c', '#c78abc', '#ad738f'],
  ['#8858a1', '#372f84', '#0a1037', '#9ea0ff', '#a467bb', '#937fff', '#fff3de', '#211e62', '#7d6bdb', '#564486'],
  ['#ffcd9d', '#fa99a0', '#5e86cb', '#ffe4ec', '#ab8bd6', '#ff9344', '#fff5c8', '#3a93bd', '#ffe7cf', '#f7c1a2'],
]
const colorLUT = skies.map(s => s.map(c => new T.Color(c)))
const scratch = new T.Color(),
  darkStorm = new T.Color('#383956'),
  fogDay = new T.Color('#9fbbcd')
const mainColors = ['#ffc488', '#fff1c9', '#ffa285', '#c1caff', '#ffcdad']
const rimColors = ['#ffdeed', '#e6ecff', '#a7b8ff', '#ad68dc', '#ffd5c5']
const tints = ['#ffffff', '#ffece3', '#ac6db6', '#3c328b', '#ffe3f3']
const shallows = ['#35e0ca', '#85e8fa', '#3bceb7', '#36afdd', '#41c9a0', '#52d8bf', '#3cd6d4']
const ridgeTones = ['#704678', '#345d8c', '#503a75', '#1a1646', '#815575']
const lunarTint = new T.Color('#a9d6ff')
const suns = [
  [-0.648, 0.112, -0.762],
  [-0.56, 0.79, -0.43],
  [-0.745, 0.118, -0.69],
  [-0.632, 0.168, -0.76],
]
export class Sky {
  dome: T.Mesh
  water: T.Mesh
  far = new T.Group()
  sun = new T.DirectionalLight('#ffe1b1', 2.13)
  fill = new T.HemisphereLight('#ffe3e3', '#bb8cbe', 1.93)
  rim = new T.DirectionalLight('#ffe2e1', 0.6)
  mist = new T.FogExp2('#ffd399', 0.00383)
  t = uniform(0)
  palette = skies[0].map(c => uniform(new T.Color(c)))
  dir = uniform(new T.Vector3(...suns[0]).normalize())
  skyTex = new T.TextureLoader().load(__ISLA_SKY__)
  dayTex = new T.TextureLoader().load(__ISLA_DAY__)
  daylight = uniform(0)
  skyMix = uniform(1)
  stars: T.Mesh
  private local = new Climate()
  climate = this.local
  cloudiness = uniform(0)
  veilTint = uniform(new T.Color('#8b97b2'))
  moon = uniform(new T.Vector3(0.76, 0.47, 0.71))
  moonLight = uniform(0)
  get preset() {
    return this.climate.preset
  }
  weather: Weather
  halo = uniform(1)
  disc = uniform(0.0018)
  waterColor = uniform(new T.Color('#46d7cb'))
  private waterAxis = uniform(new T.Vector3())
  private glint = uniform(new T.Color())
  private ridge = uniform(new T.Color())
  private tide = uniform(0)
  skyTint = uniform(new T.Color('#ffffff'))
  constructor(public scene: T.Scene) {
    const p = this.palette
    const sky = new T.MeshBasicNodeMaterial({ side: T.BackSide, fog: false, depthWrite: false })
    const dir = normalize(positionLocal)
    const skyHeight = dir.y
    const sunDot = max(0, dot(dir, this.dir))
    const grad = mix(mix(p[0], p[1], smoothstep(-0.045, 0.199, skyHeight)), p[2], smoothstep(0.08, 0.51, skyHeight))
    setReflections(this.skyTex, this.dayTex)
    this.skyTex.colorSpace = T.SRGBColorSpace
    this.skyTex.wrapS = T.MirroredRepeatWrapping
    this.dayTex.colorSpace = T.SRGBColorSpace
    this.dayTex.wrapS = T.MirroredRepeatWrapping
    const longitude = atan(dir.x, dir.z.negate())
      .mul(1 / Math.PI)
      .add(0.726)
    const drift = sin(this.t.mul(0.031)).mul(0.011)
    const skyUV = vec2(longitude.add(drift), skyHeight.mul(2.165).add(0.061))
    const panorama = mix(texture(this.skyTex, skyUV), texture(this.dayTex, skyUV), this.daylight)
    const skyColor = mix(
      grad,
      panorama.rgb.mul(this.skyTint),
      this.skyMix.mul(smoothstep(0.295, 0.432, skyHeight).oneMinus()).mul(smoothstep(-0.093, 0.006, skyHeight))
    )
    // Tint high cloud tops toward the light while retaining the painted
    // shadows. A soft horizon and a small solar core keep the road legible.
    const lowSky = smoothstep(0.006, 0.127, skyHeight).oneMinus()
    const clear = mix(skyColor, airLight, lowSky.mul(0.436))
    const cloudEdge = smoothstep(0.317, 0.829, panorama.r).mul(smoothstep(0.31, 0.51, skyHeight).oneMinus())
    const scattering = pow(sunDot, 5)
    const sunHalo = scattering.mul(0.093).add(pow(sunDot, 87).mul(0.332)).add(pow(sunDot, 361).mul(0.383))
    const disc = smoothstep(float(1).sub(this.disc), float(1.00017).sub(this.disc), sunDot)
    const sunlit = mix(
      clear.add(p[5].mul(sunHalo.add(cloudEdge.mul(scattering).mul(0.198))).mul(this.halo)),
      p[6].mul(1.62),
      disc.mul(smoothstep(-0.085, 0.066, this.dir.y))
    )
    const lunar = max(0, dot(dir, this.moon))
    const moonGlow = pow(lunar, 115)
      .mul(0.29)
      .add(smoothstep(0.99914, 0.99924, lunar).mul(1.56))
    const litSky = sunlit.add(vec3(0.712, 0.793, 1).mul(moonGlow).mul(this.moonLight))
    // Two wind-sheared cloud banks occlude the sun, moon and high sky together.
    const cloudUV = dir.xz.div(max(0.109, dir.y.add(0.163))).mul(0.083)
    const gust = this.t.mul(0.00216)
    const loft = texture(grain(), cloudUV.add(vec2(gust, gust.mul(0.47))))
    const wisp = texture(grain(), cloudUV.mul(2.841).add(vec2(gust.mul(1.9), gust.mul(0.174))))
    const density = loft.r.mul(0.531).add(wisp.r.mul(0.229)).add(loft.b.mul(0.24))
    const weight = smoothstep(0.531, 0.768, density.add(this.cloudiness.mul(0.254)))
    const tops = smoothstep(0.33, 0.727, density)
    const body = this.veilTint.mul(tops.mul(0.646).add(0.548))
    const lining = p[8].mul(scattering.mul(0.178).add(0.117)).mul(tops).mul(this.halo)
    const volume = mix(body.add(lining), airLight, lowSky.mul(0.74))
    sky.colorNode = mix(litSky, volume, weight.mul(0.796).add(0.204).mul(this.cloudiness))
    this.dome = new T.Mesh(new T.SphereGeometry(2300, 48, 24), sky)
    // Opaque geometry hides most of these pixels from a chase camera. Shade
    // the uncovered sky last, before transparent mist, lamps and particles.
    this.dome.renderOrder = 100
    this.dome.frustumCulled = false
    scene.add(this.dome)
    // The ocean uses view-dependent glints in flat, wind-driven bands.
    const sea = new T.MeshBasicNodeMaterial({ fog: false, side: T.DoubleSide })
    // The rotated plane lies in XZ. Its origin follows the camera, while the tide
    // is sampled at each vertex in world coordinates, independent of the driver.
    const uv = vec2(positionLocal.x, positionLocal.y.negate()).add(cameraPosition.xz)
    const basin = uv.sub(vec2(tidePool.x, tidePool.z)).mul(vec2(0.74, 1))
    const tideWeight = smoothstep(185, 405, basin.length()).oneMinus()
    sea.positionNode = positionLocal.add(vec3(0, 0, tideWeight.mul(this.tide)))
    const v = normalize(positionWorld.sub(cameraPosition)),
      x = positionWorld.x,
      z = positionWorld.z
    const waves = texture(
      grain(),
      vec2(x.mul(0.012).add(z.mul(0.006)), z.mul(0.041).sub(x.mul(0.008)).add(this.t.mul(0.011)))
    )
    const ripples = texture(grain(), vec2(x.mul(0.052).add(this.t.mul(0.018)), z.mul(0.196).sub(this.t.mul(0.028))))
    const wave = waves.r.mul(0.58).add(ripples.r.mul(0.42))
    const swell = waves.b.sub(0.5)
    // Use the exact driving height field at the waterline. Two broken arcs
    // of foam travel toward the shore without moving the physical tide.
    buildLand()
    const coast = new T.DataTexture(coastMap(grid.heights, grid.shore), grid.res, grid.res, T.RedFormat)
    coast.minFilter = coast.magFilter = T.LinearFilter
    coast.needsUpdate = true
    const bed = texture(coast, positionWorld.xz.add(grid.edge + grid.step * 0.5).div(grid.res * grid.step)).r
    const depth = bed
      .mul(-255 / unitsPerMetre)
      .add(waterline / unitsPerMetre)
      .add(positionWorld.y)
    const surf = depth.add(wave.sub(0.5).mul(1.381)).add(swell.mul(0.36))
    const breaker = sin(surf.mul(4.51).add(this.t.mul(1.57)))
    const broken = smoothstep(0.62, 0.972, breaker).mul(smoothstep(0.396, 0.571, wave))
    const foam = smoothstep(0.128, 0.794, surf)
      .oneMinus()
      .add(broken.mul(smoothstep(0.724, 2.634, surf).oneMinus()).mul(0.424))
      .clamp(0, 1)
    const shallower = smoothstep(0.019, 0.51, bed.add(swell.mul(0.197)))
    const plunge = smoothstep(0.014, 0.378, v.y.negate())
    const ocean = mix(p[7].mul(0.748), this.waterColor, shallower.mul(0.584).add(plunge.mul(0.341)).add(0.054))
    const distant = smoothstep(0.003, 0.237, v.y.negate()).oneMinus()
    const reflectionUV = vec2(
      atan(v.x, v.z.negate())
        .mul(1 / Math.PI)
        .add(0.726)
        .add(drift),
      v.y.negate().mul(2.165).add(0.061).add(wave.sub(0.5).mul(0.416)).add(swell.mul(0.093))
    )
    const skyReflection = mix(texture(this.skyTex, reflectionUV), texture(this.dayTex, reflectionUV), this.daylight)
    const reflected = mix(skyReflection.rgb.mul(this.skyTint), this.veilTint, this.cloudiness.mul(0.748))
    const seaColor = mix(ocean, reflected, distant.mul(0.517)).mul(wave.mul(0.464).add(swell.mul(0.157)).add(0.751))
    const sandbar = smoothstep(0.08, 0.48, positionWorld.y)
    const shoalTint = mix(seaColor, this.waterColor, sandbar.mul(0.36).mul(foam))
    // One reflection lobe follows the sun by day and the moon at night.
    // Wide, low-contrast bands carry the light between isolated bright flecks.
    const glancing = max(0, dot(v, this.waterAxis))
    const stripe = smoothstep(0.658, 0.733, wave).mul(this.halo.mul(0.433).add(0.064))
    const sheen = pow(glancing, 109)
      .mul(smoothstep(0.392, 0.661, wave))
      .mul(1.918)
    const path = pow(glancing, 29)
      .mul(smoothstep(0.276, 0.561, wave))
      .mul(0.293)
    const white = mix(airLight, p[6], this.halo.mul(0.641))
    sea.colorNode = mix(shoalTint, white, foam.mul(sandbar.mul(0.48).oneMinus()).mul(0.821))
      .add(white.mul(stripe))
      .add(this.glint.mul(path.add(sheen)))
    sea.colorNode = mix(
      sea.colorNode,
      uniform(this.mist.color),
      smoothstep(182, 542, distance(cameraPosition, positionWorld).mul(vistaDistance.mul(0.412).oneMinus())).mul(
        this.cloudiness.mul(0.31).add(0.61)
      )
    )
    this.water = new T.Mesh(new T.PlaneGeometry(4300, 4300, 128, 128), sea)
    this.water.rotation.x = -Math.PI / 2
    this.water.renderOrder = 92
    scene.add(this.water)

    const points = new Kit(),
      starRng = randomSeed(22601)
    for (let i = 0; i < 2100; i++) {
      const t = starRng() * TAU,
        y = 0.031 + starRng() * 0.881,
        x = Math.sin(t) * Math.sqrt(1 - y * y),
        z = -Math.cos(t) * Math.sqrt(1 - y * y)
      const r = starRng() ** 4 * 3.486 + 0.699
      const c = blend('#ffffff', '#8995ff', starRng())
      const star = (a: number, b: number): V3 => [
        x * 2220 + a * r * Math.cos(t),
        y * 2220 + b * r,
        z * 2220 + a * r * Math.sin(t),
      ]
      points.quad(star(1, 0), star(0, 1.161), star(-1, 0), star(0, -1.161), c)
      if (i % 44 === 0) {
        points.quad(star(0.296, 0), star(0, 2.967), star(-0.296, 0), star(0, -2.967), c)
        points.quad(star(2.216, 0), star(0, 0.262), star(-2.216, 0), star(0, -0.264), c)
      }
    }
    this.stars = points.mesh(
      new T.MeshBasicMaterial({
        vertexColors: true,
        fog: false,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
      false
    )
    this.stars.renderOrder = -92
    scene.add(this.stars)
    const mountainsMat = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false })
    const cliff = attribute('color', 'vec3')
    const light = max(0, dot(normalWorld, this.dir)).mul(this.halo)
    const towardSun = max(0, dot(normalize(positionWorld.sub(cameraPosition)), this.dir))
    const tint = mix(this.ridge.mul(cliff.b), p[8], cliff.g.mul(light).mul(0.326))
    const veil = cliff.r.add(this.cloudiness.mul(0.193)).add(pow(towardSun, 6).mul(this.halo).mul(0.178))
    const spray = smoothstep(-4, 53, positionWorld.y).oneMinus().mul(0.66)
    mountainsMat.colorNode = mix(tint, airLight, veil.add(spray).clamp(0, 0.971))
    const mountains = new T.Mesh(distantIslands(), mountainsMat)
    mountains.renderOrder = 93
    this.far.add(mountains)
    scene.add(this.far)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    Object.assign(this.sun.shadow.camera, { left: -49, right: 49, bottom: -49, top: 49, near: 1, far: 228 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.bias = -0.00022
    this.sun.shadow.normalBias = 0.038
    this.sun.shadow.radius = 1.74
    this.rim.position.set(4, 5, 7)
    scene.fog = this.mist
    this.weather = new Weather(scene, this.mist)
    scene.add(this.sun, this.sun.target, this.fill, this.rim)
    this.setTime(0)
  }
  setTime(index: number) {
    this.climate.setTime(index)
  }
  private light() {
    const env = this.climate,
      a = env.from,
      b = env.to,
      f = env.blend
    const number = (v: number[]) => lerp(v[a], v[b], f)
    const tint = (dest: T.Color, v: string[]) => dest.set(v[a]).lerp(scratch.set(v[b]), f)
    const wet = env.rain,
      cloud = env.cloud,
      haze = env.mist,
      dust = env.dust,
      night = env.night
    this.daylight.value = number([0, 1, 0, 0, 0.29])
    this.stars.visible = night > 0.32
    ;(this.stars.material as T.MeshBasicMaterial).opacity = number([0, 0, 0.276, 0.936, 0]) * (1 - cloud * 0.934)
    this.halo.value = number([0.98, 0.91, 0.712, 0.021, 0.917]) * (1 - 0.858 * cloud)
    this.disc.value = number([0.00173, 0.00119, 0.00197, 0.000721, 0.00143])
    tint(this.waterColor.value, ['#49dcca', '#39dfe8', '#584ba4', '#302d83', '#52d7d1'])
    this.palette.forEach((p, i) => p.value.lerpColors(colorLUT[a][i], colorLUT[b][i], f))
    this.mist.color.copy(this.palette[9].value)
    tint(this.sun.color, mainColors)
    this.sun.intensity = number([3.17, 2.478, 1.48, 0.772, 2.94]) * (1 - cloud * 0.697 - haze * 0.22)
    this.fill.color.copy(this.palette[3].value)
    this.fill.groundColor.copy(this.palette[4].value)
    this.fill.intensity = number([1.43, 1.88, 1.291, 0.915, 1.561]) * (1 + cloud * 0.133)
    tint(this.rim.color, rimColors)
    this.rim.intensity = number([0.791, 0.641, 1.13, 0.875, 0.864])
    this.skyMix.value = number([1, 0.962, 0.86, 0.469, 0.929])
    tint(this.skyTint.value, tints)
    tint(this.ridge.value, ridgeTones)
    const phi = env.phase
    const sx = 0.69 * Math.cos(phi),
      sy = Math.sin(phi),
      sz = -0.705 - 0.102 * Math.cos(2 * phi)
    this.dir.value.set(sx, sy * 0.919, sz).normalize()
    cloudShade.value = smooth(-0.07, 0.37, this.dir.value.y) * (0.66 + cloud * 0.32) * (1 - 0.87 * wet)
    this.moon.value.set(-sx, -sy * 0.69, -0.91).normalize()
    this.moonLight.value = smooth(0.66, 0.991, night) * (1 - cloud * 0.89)
    this.cloudiness.value = clamp(cloud + 0.36 * haze + 0.153 * dust)
    this.veilTint.value
      .copy(fogDay)
      .lerp(darkStorm, clamp(0.174 * wet + 0.842 * night))
      .lerp(scratch.set('#efab6c'), dust * 0.787)
    this.sun.color.lerp(scratch.set('#c0d5ef'), cloud * 0.37)
    this.fill.color.lerp(this.veilTint.value, cloud * 0.377)
    this.mist.color.lerp(this.veilTint.value, cloud * 0.568).lerp(scratch.set('#edb779'), dust * 0.919)
    this.waterColor.value
      .lerp(scratch.set(shallows[env.region]), 0.42 * env.weight * (1 - night))
      .lerp(this.veilTint.value, cloud * 0.28)
      .multiplyScalar(1 - cloud * 0.214)
    const lunar = smooth(-0.104, -0.494, this.dir.value.y)
    this.waterAxis.value.copy(this.dir.value).lerp(this.moon.value, lunar).normalize()
    this.waterAxis.value.y = -Math.abs(this.waterAxis.value.y)
    const sunGlare = smooth(-0.064, 0.118, this.dir.value.y) * this.halo.value
    this.glint.value
      .copy(this.palette[6].value)
      .lerp(lunarTint, lunar)
      .multiplyScalar(sunGlare + 0.48 * this.moonLight.value)
    reflectionMix.value = this.daylight.value
    reflectionTint.value.copy(this.skyTint.value).multiplyScalar(1 - cloud * 0.431)
    wetness.value = env.wet
    storm.value = wet
    nightLight.value = night
    neon.value = env.region === 3 ? env.weight : 0
    windStrength.value = env.wind
    skyHigh.value.copy(this.palette[2].value)
    sunAxisWorld.value.copy(this.dir.value)
  }
  update(camera: T.Camera, center: Point, y: number, dt: number) {
    this.t.value += dt
    if (this.climate === this.local)
      this.local.sync(center, { flow: 0, weather: 0, light: this.local.preset }, 0, undefined, true)
    this.light()
    this.weather.update(camera, center, y, this.t.value, this.climate, this.mist, this.sun)
    airLight.value.copy(this.mist.color)
    terrainFog.value = this.mist.density
    this.dome.position.copy(camera.position)
    this.stars.position.copy(camera.position)
    this.far.position.set(camera.position.x * horizonParallax, 0, camera.position.z * horizonParallax)
    this.tide.value = tideLevel(this.climate.hour)
    this.water.position.set(camera.position.x, 0, camera.position.z)
    const sun = this.sun,
      dir = this.dir.value
    const sx = Math.round(center.x * 4) / 4,
      sz = Math.round(center.z * 4) / 4
    const lunar = smooth(-0.112, -0.535, dir.y)
    const dx = lerp(dir.x, this.moon.value.x, lunar)
    const sunUp = clamp(Math.abs(dir.y))
    sun.position.set(sx + dx * 89, y + 51 + sunUp * 58, sz + (dir.z - 0.098) * 79)
    sun.target.position.set(sx, y, sz)
  }
}
