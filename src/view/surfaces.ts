import * as T from 'three/webgpu'
import {
  dot,
  max,
  reflect,
  normalWorld,
  normalize,
  pow,
  mix,
  vec2,
  abs,
  positionWorld,
  texture,
  cameraPosition,
  distance,
  smoothstep,
  vec3,
  attribute,
  sin,
  uniform,
  varying,
  densityFogFactor,
  fog,
  positionLocal,
  positionGeometry,
} from 'three/tsl'
import { mix as lerp, randomSeed, clamp } from '../core/math'

// The three channels carry soft weathering, fine aggregate and broad wavelength noise.
let noiseMap: T.DataTexture
export function grain() {
  if (noiseMap) return noiseMap
  const size = 512
  const rng = randomSeed(352)
  const data = new Uint8Array(size * size * 4)
  const tables = [4, 8, 16, 32, 64, 128, 256].map(k => {
    const v = Float32Array.from({ length: k * k }, rng)
    const at = (x: number, y: number) => v[(x % k) + (y % k) * k]
    return (u: number, w: number) => {
      const x = (u * k) / size,
        y = (w * k) / size
      const i = Math.floor(x),
        j = Math.floor(y)
      let a = x - i,
        b = y - j
      a = a * a * (3 - 2 * a)
      b = b * b * (3 - 2 * b)
      return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b)
    }
  })
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const n = tables.map(t => t(x, y))
      const i = (y * size + x) * 4
      data[i] = clamp(n[1] * 0.29 + n[2] * 0.24 + n[3] * 0.211 + n[4] * 0.141 + n[5] * 0.081 + n[6] * 0.037) * 255
      data[i + 1] = rng() * 255
      data[i + 2] = clamp(n[0] * 0.64 + n[1] * 0.3 + n[2] * 0.06) * 255
      data[i + 3] = 255
    }
  noiseMap = new T.DataTexture(data, size, size)
  noiseMap.minFilter = T.LinearMipmapLinearFilter
  noiseMap.magFilter = T.LinearFilter
  noiseMap.wrapS = noiseMap.wrapT = T.RepeatWrapping
  noiseMap.generateMipmaps = true
  noiseMap.needsUpdate = true
  return noiseMap
}

export const wetness = uniform(0),
  storm = uniform(0),
  nightLight = uniform(0),
  windStrength = uniform(0.15),
  neon = uniform(0)
export const skyHigh = uniform(new T.Color('#696df4')),
  airLight = uniform(new T.Color('#ffdb8c'))
export const sunAxisWorld = uniform(new T.Vector3(0, 1, 0))
export const cloudShade = uniform(0)
export const terrainFog = uniform(0.0038)

// The last visible coastal tiles can sit between the water and the painted
// ridge. Give them a cool silhouette instead of a solid sky-coloured gap.
function coastalHaze(material: T.MeshLambertNodeMaterial) {
  const coast = smoothstep(246, 537, distance(positionWorld, cameraPosition))
    .mul(smoothstep(61, 159, positionWorld.y).oneMinus())
    .mul(storm.oneMinus())
  material.fog = false
  material.outputNode = fog(
    mix(airLight, skyHigh, coast.mul(0.313)),
    densityFogFactor(terrainFog.mul(coast.mul(0.148).oneMinus()))
  )
}

// Road and ground tiles share world coordinates. Shade their vertices with
// the same slowly travelling bank, so there are no screen-space streaks or
// extra fragment texture reads when the driver crosses from tarmac to dirt.
function openSkyLight() {
  const x = positionLocal.x.add(windTime.mul(1.34))
  const z = positionLocal.z.add(windTime.mul(0.56))
  const bank = sin(x.mul(0.021).add(z.mul(0.027)))
    .add(sin(x.mul(0.043).sub(z.mul(0.014))).mul(0.713))
    .add(sin(x.mul(0.011).sub(z.mul(0.063))).mul(0.361))
  const cover = varying(smoothstep(0.013, 1.261, bank).mul(cloudShade))
  return vec3(0.236, 0.178, 0.087).mul(cover).oneMinus()
}
let surfaceMap: T.CanvasTexture
// A tile of aggregate, worn tar repairs and short branching fissures. Repeat
// with two independent world scales to avoid an obvious pattern on straights.
function roadWear() {
  if (surfaceMap) return surfaceMap
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!,
    r = randomSeed(64321)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)
  const values = ctx.getImageData(0, 0, size, size)
  for (let i = 0; i < values.data.length; i += 4) {
    const chip = 128 + (r() + r() - 1) * 61 + (r() > 0.977 ? 45 : 0)
    values.data[i] = values.data[i + 1] = values.data[i + 2] = chip
  }
  ctx.putImageData(values, 0, 0)
  ctx.lineJoin = 'round'
  for (let i = 0; i < 2748; i++) {
    const x = size * r(),
      z = size * r(),
      v = 1 + r() * 1.786
    ctx.fillStyle = r() > 0.61 ? '#eaeaeb82' : '#1919296f'
    ctx.fillRect(x, z, v, 0.542 * v)
  }
  for (let i = 0; i < 54; i++) {
    const cx = size * r(),
      cz = size * r(),
      w = r() * 32 + 4
    ctx.fillStyle = r() > 0.49 ? '#1919231b' : '#eaeaf416'
    ctx.beginPath()
    for (let u = 0; u < 9; u++) {
      const a = (u * Math.PI) / 4.5,
        k = 0.536 + r() * 0.663
      ctx.lineTo(cx + Math.sin(a) * w * k, cz + Math.cos(a) * w * k)
    }
    ctx.fill()
  }
  function fissure(x: number, y: number, d: number, l: number, branch: boolean) {
    const line = new Path2D()
    line.moveTo(x, y)
    for (let i = 0; i < l; i++) {
      d += (r() - 0.5) * 1.13
      x += Math.sin(d) * (3 + r() * 9)
      y += Math.cos(d) * (2 + r() * 9)
      if (x < 4 || x > 1020 || y < 4 || y > 1020) break
      line.lineTo(x, y)
      if (!branch && r() < 0.077) fissure(x, y, d + (r() > 0.5 ? 1 : -1), 4 + 11 * r(), true)
    }
    ctx.strokeStyle = '#2823363d'
    ctx.lineWidth = branch ? 0.8 : 3.72
    ctx.stroke(line)
    ctx.strokeStyle = '#170e1cb7'
    ctx.lineWidth = branch ? 0.52 : 1.04
    ctx.stroke(line)
  }
  for (let i = 0; i < 14; i++) fissure(80 + r() * 844, 68 + r() * 867, r() * 6, 11 + r() * 26, false)
  const tex = (surfaceMap = new T.CanvasTexture(canvas))
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 6
  return tex
}
export function asphaltMaterial() {
  const material = new T.MeshLambertNodeMaterial({ side: T.DoubleSide })
  coastalHaze(material)
  const uv = positionWorld.xz
  const n1 = texture(grain(), uv.mul(0.069))
  const n2 = texture(grain(), uv.mul(0.209))
  const mottling = n1.r.sub(0.5).mul(0.39).add(n2.r.sub(0.5).mul(0.17))
  const grit = n1.g.sub(0.5).mul(0.165).add(n2.g.sub(0.5).mul(0.16))
  const worn = smoothstep(0.66, 0.75, n1.r.mul(0.68).add(n2.b.mul(0.32))).mul(0.07)
  const c = attribute('color', 'vec3')
  const sheen = smoothstep(3, 60, distance(positionWorld, cameraPosition)).mul(
    smoothstep(0.08, 0.28, c.r).oneMinus()
  )
  const wear = texture(roadWear(), uv.mul(0.0421)).r.sub(0.5)
  const pits = texture(grain(), uv.mul(0.0472)).r
  const water = smoothstep(
    0.437,
    0.62,
    pits.mul(0.53).add(n2.b.mul(0.216)).add(wetness.mul(0.349)).add(wear.mul(0.126))
  ).mul(wetness)
  const coat = wetness
    .mul(0.283)
    .add(water.mul(0.713))
    .mul(smoothstep(0.028, 0.093, c.b))
  const base = c
    .mul(mottling.mul(1.39).add(grit).add(worn).add(wear.mul(0.796)).add(1))
    .add(vec3(0.045, 0.026, 0.036).mul(sheen))
  material.colorNode = base.mul(coat.mul(0.534).oneMinus()).mul(openSkyLight())
  const incident = normalize(positionWorld.sub(cameraPosition))
  const micro = n1.g.sub(0.5).mul(0.022).add(n2.r.sub(0.5).mul(0.086)).add(wear.mul(0.086))
  const bounce = reflect(incident, normalize(normalWorld.add(vec3(micro, 0, micro.mul(0.66)))))
  const fresnel = pow(abs(dot(incident, normalWorld)).clamp(0, 1).oneMinus(), 2.7)
  const gloss = pow(max(dot(bounce, sunAxisWorld), 0), 56)
    .mul(storm.oneMinus())
    .mul(1.248)
  const env = mix(airLight, skyHigh, smoothstep(0.04, 0.631, bounce.y)).mul(neon.mul(0.31).oneMinus())
  const bright = texture(
    grain(),
    vec2(positionWorld.x.add(positionWorld.z).mul(0.12), positionWorld.z.mul(0.066).add(windTime.mul(0.033)))
  ).r
  const glints = neon
    .mul(nightLight)
    .mul(smoothstep(0.41, 0.774, bright))
    .mul(coat)
    .mul(fresnel.mul(0.72).add(0.127))
  const shop = mix(vec3(0.863, 0.058, 0.26), vec3(0.108, 0.627, 1), smoothstep(0.461, 0.531, n1.b))
  material.emissiveNode = env
    .mul(fresnel.mul(0.432).add(0.105))
    .mul(coat)
    .add(gloss.mul(coat).mul(vec3(1, 0.713, 0.482)))
    .add(shop.mul(glints.mul(0.067)))
  return material
}
export function earthMaterial() {
  const material = new T.MeshLambertNodeMaterial({ side: T.DoubleSide })
  coastalHaze(material)
  const n = texture(grain(), positionWorld.xz.mul(0.077)),
    n2 = texture(grain(), positionWorld.xz.mul(0.023))
  const p = positionWorld.xz
  const dried = smoothstep(842, 1119, p.x)
  const ripple = sin(p.x.mul(9.71).add(p.y.mul(6.16)).add(n.r.mul(14)))
    .mul(0.033)
    .mul(dried)
  const textureVariation = n.r.mul(0.391).add(n2.b.mul(0.19)).add(0.712).add(ripple).add(n.g.sub(0.5).mul(0.116))
  material.colorNode = attribute('color', 'vec3')
    .mul(textureVariation)
    .mul(wetness.mul(0.185).oneMinus())
    .mul(openSkyLight())
  return material
}
export const windTime = uniform(0)
export function grassMaterial() {
  const m = new T.MeshLambertNodeMaterial({ side: T.DoubleSide, vertexColors: true })
  const motion = positionGeometry.y.max(0).pow(2).mul(windStrength.mul(0.233).add(0.105))
  const w = sin(windTime.mul(1.95).add(positionLocal.x.mul(3))).mul(motion)
  m.positionNode = positionLocal.add(vec3(w, 0, w.mul(0.42)))
  return m
}
