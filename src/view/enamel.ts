import * as T from 'three/webgpu'
import {
  abs,
  atan,
  attribute,
  cameraPosition,
  dot,
  float,
  fract,
  max,
  mix,
  normalWorld,
  normalize,
  positionGeometry,
  positionWorld,
  pow,
  reflect,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl'
import { skyHigh, neon, nightLight, airLight, wetness, storm, grain, sunAxisWorld, windTime } from './surfaces'
import { liveryMap } from './livery'

let warm: T.Texture, day: T.Texture
export const reflectionMix = uniform(0),
  reflectionTint = uniform(new T.Color('white'))
export function setReflections(sunset: T.Texture, noon: T.Texture) {
  warm = sunset
  day = noon
}

// Environment reflections use the same moving sky as the world. Low, broken
// glints approximate the dark silhouette of the treeline or illuminated shops.
function reflected() {
  const eye = normalize(positionWorld.sub(cameraPosition))
  const n = normalize(normalWorld)
  const ray = reflect(eye, n)
  const fresnel = pow(abs(dot(n, eye)).clamp(0, 1).oneMinus(), 3)
  const angle = atan(ray.x, ray.z.negate()).mul(1 / Math.PI)
  const azimuth = angle.add(positionGeometry.x.mul(0.019)).add(positionGeometry.y.mul(0.012))
  const high = ray.y.clamp(0, 1)
  const uv = vec2(azimuth.add(0.726).add(sin(windTime.mul(0.031)).mul(0.011)), high.mul(1.97).add(0.066))
  const panorama = mix(texture(warm, uv).rgb, texture(day, uv).rgb, reflectionMix).mul(reflectionTint)
  const horizon = mix(panorama, skyHigh, smoothstep(0.285, 0.64, high))
  const sun = pow(max(0, dot(ray, sunAxisWorld)), 178).mul(storm.mul(0.81).oneMinus())
  const rail = abs(sin(azimuth.mul(16).add(positionWorld.x.mul(0.082)).add(positionWorld.z.mul(0.104))))
  const line = smoothstep(0.889, 0.997, rail).mul(neon.mul(0.88).add(0.12))
  const tint = mix(
    vec3(0.094, 0.69, 0.963),
    vec3(0.94, 0.087, 0.416),
    smoothstep(-0.03, 0.13, sin(azimuth.mul(11)))
  )
  const lights = tint.mul(line).mul(0.263).mul(nightLight.add(0.28))
  const skyline = texture(grain(), vec2(azimuth.mul(0.786).add(positionWorld.x.mul(0.002)), 0.158)).r
  const band = skyline.sub(0.414).mul(0.683).add(neon.mul(0.227))
  const top = smoothstep(band.sub(0.047), band.add(0.014), ray.y)
  const env = mix(airLight.mul(0.091).add(lights), horizon.add(sun.mul(1.7)), top)
  const streak = smoothstep(0.87, 0.979, rail)
    .mul(smoothstep(-0.07, 0.437, ray.y))
    .mul(0.188)
  return { fresnel, env: env.add(streak), ray }
}
export function glazed() {
  const mat = new T.MeshPhongNodeMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false })
  const r = reflected(),
    base = attribute('color', 'vec3')
  const angle = r.ray.y.add(positionGeometry.x.mul(0.183)).add(positionGeometry.z.mul(0.273))
  const pulse = fract(angle.mul(2.17).add(positionGeometry.x.mul(0.38)))
  const trim = smoothstep(0.781, 0.802, pulse).mul(smoothstep(0.88, 0.91, pulse).oneMinus())
  const uv = vec2(positionGeometry.x.add(positionGeometry.z).mul(0.449), positionGeometry.y.mul(0.58))
  const drop = smoothstep(0.758, 0.83, texture(grain(), uv).r).mul(wetness)
  mat.colorNode = base.mul(0.291)
  // Face-on the cabin is legible through smoked glass. At grazing angles
  // the curved outer skin primarily reflects the sky and street lights.
  mat.opacityNode = r.fresnel.mul(0.37).add(0.46).add(wetness.mul(0.057)).clamp(0.45, 0.91)
  const film = smoothstep(1.413, 2.142, positionGeometry.y).mul(0.481).add(0.574)
  mat.emissiveNode = vec3(0.006, 0.012, 0.028)
    .add(
      r.env
        .mul(r.fresnel.mul(0.39).add(0.139))
        .mul(film)
        .mul(vec3(0.621, 0.916, 1.37))
    )
    .add(airLight.mul(trim.mul(0.048)))
    .add(drop.mul(0.113))
    .add(vec3(0.006, 0.032, 0.071).mul(film))
  mat.specularNode = vec3(0.147, 0.172, 0.194)
  mat.shininessNode = float(124)
  return mat
}
export function enamel(basePaint: string, wrap: number) {
  const mat = new T.MeshPhongNodeMaterial({ side: T.DoubleSide })
  const r = reflected(),
    base = attribute('color', 'vec3')
  const paint = smoothstep(0.047, 0.213, max(max(base.r, base.g), base.b))
  const edge = r.fresnel.mul(0.348).add(0.061).add(wetness.mul(0.046))
  const clear = paint.mul(0.78).add(0.217)
  let body = base.mul(1)
  if (wrap) {
    const ink = new T.Color(basePaint)
    const unit = new T.Vector3(ink.r, ink.g, ink.b).normalize()
    const tint = dot(normalize(base.add(0.00001)), vec3(unit.x, unit.y, unit.z))
    const mask = smoothstep(0.964, 0.993, tint).mul(paint)
    const uv = vec2(
      positionGeometry.z.mul(0.172).add(positionGeometry.x.mul(0.043)).add(0.5),
      positionGeometry.y.mul(0.355).add(abs(positionGeometry.x).mul(-0.139)).add(0.197)
    ).clamp(0.001, 0.999)
    const art = texture(liveryMap(wrap), uv).rgb
    body = mix(base, art, mask)
  }
  const pigment = body.mul(paint.mul(0.096).add(1.028))
  const uv = vec2(
    positionGeometry.x.add(positionGeometry.z.mul(0.92)),
    positionGeometry.y.add(positionGeometry.z.mul(0.43))
  )
  const flecks = texture(grain(), uv.mul(0.216)).g
  mat.colorNode = pigment.mul(flecks.sub(0.5).mul(0.047).add(1))
  mat.shininessNode = paint.mul(98).add(29)
  mat.specularNode = vec3(0.189, 0.177, 0.17).mul(clear)
  mat.emissiveNode = r.env
    .mul(clear.mul(edge))
    .add(pigment.mul(nightLight.mul(0.108).add(0.023)))
    .add(airLight.mul(r.fresnel).mul(clear).mul(0.054))
  return mat
}
