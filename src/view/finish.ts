import * as T from 'three/webgpu'
import {
  abs,
  screenSize,
  vec2,
  max,
  mix,
  pass,
  screenUV,
  smoothstep,
  vec3,
  vec4,
  luminance,
  rand,
  screenCoordinate,
  uniform,
} from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'

/** Small-radius contact occlusion, warm halation and a gentle highlight roll-off. */
export class Finish {
  pipeline: T.RenderPipeline
  focusDistance = uniform(12)
  lens = uniform(0.14)
  speed = uniform(0)
  glow = uniform(0.234)
  constructor(renderer: T.WebGPURenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
    this.pipeline = new T.RenderPipeline(renderer)
    const main = pass(scene, camera, { samples: 4 })
    const beauty = main.getTextureNode('output')
    const depth = main.getTextureNode('depth')
    const ambient = ao(depth, null as unknown as T.Node, camera)
    ambient.resolutionScale = 0.58
    ambient.radius.value = 1.064
    ambient.samples.value = 12
    ambient.thickness.value = 0.91
    ambient.scale.value = 1.412
    const aoFactor = mix(1, ambient.getTextureNode().r, 0.72)
    const glow = bloom(beauty, 0.23, 0.48, 0.774)
    const z = main.getViewZNode('depth').negate()
    // Depth-driven lens blur keeps both the vehicle and the next bend legible.
    // A finite focus band prevents the roof rails and mirrors from softening.
    const radius = abs(z.sub(this.focusDistance)).sub(2.87).max(0)
    const far = smoothstep(0, 0.74, radius.div(max(z, 1)))
    const aperture = far.mul(this.lens).mul(screenSize.y.div(816))
    const coc = vec2(aperture).div(screenSize)
    const uv = screenUV.sub(0.5)
    const push = uv.mul(uv.dot(uv)).mul(this.speed).mul(0.037)
    let bokeh = beauty.rgb.mul(2.24)
    for (let i = 0; i < 8; i++) {
      const a = i * 2.399964,
        d = 0.73 + Math.sqrt((i + 1) / 8) * 0.712
      const tap = screenUV.add(coc.mul(vec2(Math.cos(a) * d, Math.sin(a) * d))).sub(push.mul(i * 0.146))
      bokeh = bokeh.add(beauty.sample(tap).rgb)
    }
    const base = bokeh.div(10.24)
    const rich = base.mul(aoFactor).add(glow.rgb.mul(this.glow))
    const shadows = smoothstep(0.012, 0.218, luminance(rich)).oneMinus()
    // A gentle shoulder protects bright snow and lamp filaments from clipping.
    const knee = max(rich.sub(0.714), 0)
    const rolled = rich.sub(knee).add(knee.div(knee.mul(2.51).add(1)))
    const grade = rolled.mul(vec3(1.032, 0.99, 1.033)).add(vec3(0.009, 0.0031, 0.017).mul(shadows))
    const tone = mix(vec3(luminance(grade)), grade, 1.047)
    const focus = uv.mul(1.626)
    const vignette = focus.dot(focus).mul(0.157).oneMinus()
    const film = rand(screenCoordinate).sub(0.5).mul(0.0034)
    const result = tone.mul(vignette).add(film)
    this.pipeline.outputNode = vec4(result, 1)
  }
  render() {
    this.pipeline.render()
  }
}
