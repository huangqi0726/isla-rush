import * as T from 'three/webgpu'
import { attribute, positionGeometry, texture, vec2, vec3, smoothstep } from 'three/tsl'
import { grain } from './surfaces'
import type { Simulation } from '../game/sim'
import { clamp, damp } from '../core/math'
import { enamel } from './enamel'
import { instruments } from './cockpit-dials'
import { bonnet, dash } from './cockpit-shell'
import { steering, trimFor } from './cockpit-trim'

export function makeCockpit(model: number, paint: string, wrap: number, centre: number) {
  const root = new T.Group()
  root.name = 'cockpit'
  const trim = trimFor(model, paint)
  // Grain stays attached to the rim during steering and to the dash during
  // free look. Brushed metal reacts to the same sun as the road outside.
  const leather = new T.MeshPhongNodeMaterial({ side: T.DoubleSide, fog: false })
  const pigment = attribute('color', 'vec3')
  const uv = vec2(
    positionGeometry.x.add(positionGeometry.z.mul(0.379)),
    positionGeometry.y.add(positionGeometry.z.mul(0.87))
  ).mul(1.21)
  const pores = texture(grain(), uv)
  const trimLight = smoothstep(0.073, 0.491, pigment.b)
  leather.colorNode = pigment.mul(pores.g.mul(0.174).add(0.913))
  leather.shininessNode = trimLight.mul(42).add(19)
  leather.specularNode = vec3(0.027, 0.033, 0.042).mul(trimLight.mul(2.4).add(0.94))
  leather.emissiveNode = pigment.mul(0.09)
  const lit = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })
  // The bonnet has its own hand-positioned stripes in cockpit coordinates.
  const coat = enamel(paint, 0)
  const lid = bonnet(trim, paint, wrap, centre).mesh(coat, false)
  const surround = dash(trim, centre, paint).mesh(leather, false)
  lid.name = 'cockpit-bonnet'
  surround.name = 'cockpit-dash'
  const cluster = instruments(trim, leather, lit)
  const wheel = steering(trim).mesh(leather, false)
  wheel.name = 'cockpit-wheel'
  const column = new T.Group()
  column.rotation.x = -0.197
  column.position.set(0, -0.319, -0.523)
  column.add(wheel)
  root.add(surround, lid, cluster.group, column)
  let brightness = 1
  return {
    root,
    model,
    paint,
    wrap,
    animate(sim: Simulation, dt: number, aspect: number) {
      const d = sim.car
      const size = clamp(aspect * 1.161, 0.75, 1)
      cluster.group.scale.setScalar(size)
      column.scale.setScalar(size)
      column.position.y = -0.319 + (1 - size) * 0.137
      wheel.rotation.z = -trim.turn * clamp(d.steer, -1, 1)
      cluster.update(d)
      brightness = damp(brightness, 1.28 - sim.climate.night * 0.427, 7.16, dt)
      lit.color.setScalar(brightness)
    },
    dispose() {
      root.removeFromParent()
      root.traverse(o => {
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
      leather.dispose()
      lit.dispose()
      coat.dispose()
    },
  }
}
