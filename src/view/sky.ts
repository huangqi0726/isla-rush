import { tideLevel, tidePool } from '../core/outer-islands'
import * as T from 'three/webgpu'
import { buildLand, grid } from '../core/land'
import { setReflections, reflectionMix, reflectionTint } from './enamel'
import { vistaDistance } from './distance'
import { Climate } from '../game/climate'
import { grain, wetness, storm, nightLight, airLight, skyHigh, sunAxisWorld, neon, windStrength } from './surfaces'
import {
  atan,
  texture,
  vec2,
  cameraPosition,
  dot,
  distance,
  float,
  max,
  mix,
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
  private tide = uniform(0)
  skyTint = uniform(new T.Color('#ffffff'))
  farMat = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })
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
      this.skyMix.mul(smoothstep(0.32, 0.56, skyHeight).oneMinus()).mul(smoothstep(-0.093, 0.006, skyHeight))
    )
    const sunHalo = pow(sunDot, 11).mul(0.16).add(pow(sunDot, 123).mul(0.53)).add(pow(sunDot, 341).mul(0.51))
    const disc = smoothstep(float(1).sub(this.disc), float(1.00017).sub(this.disc), sunDot)
    const sunlit = mix(
      skyColor.add(p[5].mul(sunHalo).mul(this.halo)),
      p[6].mul(2.51),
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
    const density = loft.r.mul(0.671).add(wisp.r.mul(0.217)).add(loft.b.mul(0.112))
    const weight = smoothstep(0.575, 0.739, density.add(this.cloudiness.mul(0.307)))
    const volume = this.veilTint.mul(density.mul(0.84).add(0.614)).add(p[5].mul(sunHalo.mul(0.177)).mul(this.halo))
    sky.colorNode = mix(litSky, volume, weight.mul(0.791).add(0.199).mul(this.cloudiness))
    this.dome = new T.Mesh(new T.SphereGeometry(2300, 48, 24), sky)
    this.dome.renderOrder = -100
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
    const waves = texture(grain(), vec2(x.mul(0.034).add(z.mul(0.014)), z.mul(0.091).add(this.t.mul(0.022))))
    const ripples = texture(grain(), vec2(x.mul(0.052).add(this.t.mul(0.018)), z.mul(0.247).sub(this.t.mul(0.029))))
    const wave = waves.r.mul(0.68).add(ripples.r.mul(0.32))
    const sunAxis = normalize(vec3(this.dir.x, this.dir.y.negate(), this.dir.z))
    const gloss = pow(max(0, dot(v, sunAxis)), 70)
    const stripe = smoothstep(0.673, 0.714, wave)
    const sheen = gloss.mul(smoothstep(0.436, 0.713, wave))
    // Use the exact driving height field to create a breaking foam line at the water's edge.
    buildLand()
    const heights = Uint8Array.from(grid.heights, h => Math.min(255, Math.max(0, (h + 3) * 21.25)))
    const coast = new T.DataTexture(heights, grid.res, grid.res, T.RedFormat)
    coast.minFilter = coast.magFilter = T.LinearFilter
    coast.needsUpdate = true
    const waterDepth = texture(coast, positionWorld.xz.add(grid.edge + grid.step * 0.5).div(grid.res * grid.step)).r
    const foam = smoothstep(0.114, 0.219, waterDepth.sub(positionWorld.y.div(12)).add(wave.sub(0.5).mul(0.289)))
    const ocean = mix(p[7], this.waterColor, smoothstep(0.004, 0.28, v.y.negate()).mul(0.94))
    const distant = smoothstep(0.007, 0.173, v.y.negate()).oneMinus()
    const reflectionUV = vec2(
      atan(v.x, v.z.negate())
        .mul(1 / Math.PI)
        .add(0.726),
      v.y.negate().mul(2.12).add(0.035).add(wave.sub(0.5).mul(0.34))
    )
    const skyReflection = mix(texture(this.skyTex, reflectionUV), texture(this.dayTex, reflectionUV), this.daylight)
    const seaColor = mix(ocean, skyReflection.rgb.mul(this.skyTint), distant.mul(0.51)).mul(
      wave.mul(0.37).add(0.814)
    )
    const sandbar = smoothstep(0.08, 0.48, positionWorld.y)
    const shoalTint = mix(seaColor, this.waterColor, sandbar.mul(0.36).mul(foam))
    sea.colorNode = mix(shoalTint, p[6], foam.mul(sandbar.mul(0.48).oneMinus()).mul(0.725).mul(this.halo))
      .add(p[6].mul(stripe.mul(0.59).add(sheen.mul(2.9)).mul(this.halo.mul(0.72).add(0.28))))
      .add(p[5].mul(gloss.mul(0.156)))
    sea.colorNode = mix(
      sea.colorNode,
      uniform(this.mist.color),
      smoothstep(158, 503, distance(cameraPosition, positionWorld).mul(vistaDistance.mul(0.412).oneMinus())).mul(
        0.914
      )
    )
    this.water = new T.Mesh(new T.PlaneGeometry(4300, 4300, 128, 128), sea)
    this.water.rotation.x = -Math.PI / 2
    scene.add(this.water)

    const rng = randomSeed(922)
    const points = new Kit(),
      starRng = randomSeed(22601)
    for (let i = 0; i < 2100; i++) {
      const t = starRng() * TAU,
        y = 0.031 + starRng() * 0.881,
        x = Math.sin(t) * Math.sqrt(1 - y * y),
        z = -Math.cos(t) * Math.sqrt(1 - y * y)
      const r = starRng() ** 4 * 2.624 + 0.527
      const c = blend('#ffffff', '#8995ff', starRng())
      const star = (a: number, b: number): V3 => [
        x * 1671 + a * r * Math.cos(t),
        y * 1671 + b * r,
        z * 1671 + a * r * Math.sin(t),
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
    const islands = new Kit()
    // A layered silhouette avoids a hard seam at the end of the playable island.
    for (let layer = 0; layer < 3; layer++) {
      const d = 1760 - 325 * layer,
        steps = 224
      const rings: V3[][] = []
      for (let i = 0; i < steps; i++) {
        const theta = (i / steps) * TAU
        const rise = Math.max(
          0,
          Math.sin(theta * 6 + layer * 7.4) * 0.61 + Math.cos(theta * 12 + layer * 2.3) * 0.19 + 0.27 - layer * 0.23
        )
        const h = rise * (97 + rng() * 90) + 13 * Math.sin(theta * 17 + layer * 2) + rng() * 27 - 17 + layer * 3
        const u = theta + (rng() - 0.5) * 0.02
        rings.push([
          [Math.sin(theta) * d, -38, -Math.cos(theta) * d],
          [Math.sin(u) * (d + 56 * rng()), h, -Math.cos(u) * (d + 56 * rng())],
          [Math.sin(theta) * (d - 36), h * 0.46, -Math.cos(theta) * (d - 36)],
        ])
      }
      for (let i = 0; i < steps; i++) {
        const [a, b, c] = rings[i],
          [e, f, g] = rings[(i + 1) % steps]
        const top = blend(['#f199a5', '#b7719e', '#755185'][layer], '#ffba90', rng() * 0.29)
        const base = blend(top, '#ffbaa3', 0.54)
        islands.quad(a, b, f, e, base, top, top, base)
        islands.tri(b, c, g, blend(top, '#ffb898', 0.29))
        islands.tri(b, f, g, blend(top, '#ffca98', 0.38))
      }
    }
    const mountains = islands.mesh(this.farMat, false)
    mountains.renderOrder = -85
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
    tint(this.farMat.color, ['#fff4ff', '#92d1ff', '#976cb7', '#332b75', '#ffebea'])
    const phi = env.phase
    const sx = 0.69 * Math.cos(phi),
      sy = Math.sin(phi),
      sz = -0.705 - 0.102 * Math.cos(2 * phi)
    this.dir.value.set(sx, sy * 0.919, sz).normalize()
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
    this.farMat.color.lerp(this.mist.color, cloud * 0.573)
    reflectionMix.value = this.daylight.value
    reflectionTint.value.copy(this.skyTint.value).multiplyScalar(1 - cloud * 0.431)
    wetness.value = env.wet
    storm.value = wet
    nightLight.value = night
    neon.value = env.region === 3 ? env.weight : 0
    windStrength.value = env.wind
    skyHigh.value.copy(this.palette[2].value)
    airLight.value.copy(this.mist.color)
    sunAxisWorld.value.copy(this.dir.value)
  }
  update(camera: T.Camera, center: Point, y: number, dt: number) {
    this.t.value += dt
    if (this.climate === this.local)
      this.local.sync(center, { flow: 0, weather: 0, light: this.local.preset }, 0, undefined, true)
    this.light()
    this.weather.update(camera, center, y, this.t.value, this.climate, this.mist, this.sun)
    this.dome.position.copy(camera.position)
    this.stars.position.copy(camera.position)
    this.far.position.set(camera.position.x * 0.85, 0, camera.position.z * 0.85)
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
