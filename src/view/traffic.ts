import * as T from 'three/webgpu'
import { van } from './van'
import { Kit, matrix, solids } from './kit'
import { type Simulation } from '../game/sim'
import { ground } from '../core/land'
import { grade } from '../game/drive'
import { bus } from './market'
import { dist } from '../core/math'
import { busStyle, regionalModels, trafficStyle } from './regional-traffic'

function wagonLights(style: number) {
  const lights = new Kit(),
    len = style === 0 ? 2.25 : style === 2 ? 2.362 : 1.983
  for (const side of [-1, 1]) {
    lights.box('#fffde2', [side * 0.748, 0.969, -len - 0.041], [0.398, 0.233, 0.017])
    lights.box('#f43026', [side * 0.757, 0.917, len + 0.029], [0.357, 0.196, 0.026])
  }
  return lights.geometry()
}

export class TrafficViews {
  buckets: T.InstancedMesh[] = []
  bulbs: T.InstancedMesh[] = []
  beam = new T.MeshBasicMaterial({ color: new T.Color(3.23, 2.771, 2.49), vertexColors: true })
  constructor(scene: T.Scene) {
    const bodies = ['#27c5c2', '#f9c451', '#dc5e38', '#6eb8db', '#f1afd4', '#bd6ef3'].map((c, i) => van(i, c))
    const coach = bus()
    bodies.push(coach.k.geometry(), ...regionalModels.map(make => make().geometry()))
    for (const [i, body] of bodies.entries()) {
      const lights = i === busStyle ? coach.lit.geometry() : wagonLights(i)
      if (i > busStyle) {
        // Fit the wagon's exhaust and tyres inside the compact civil hull.
        for (const g of [body, lights]) g.scale(1, 1, 0.956).translate(0, 0.005, 0)
      }
      const inst = new T.InstancedMesh(body, solids, 96)
      inst.castShadow = true
      inst.receiveShadow = true
      inst.count = 0
      inst.frustumCulled = false
      this.buckets.push(inst)
      const bulbs = new T.InstancedMesh(lights, this.beam, 96)
      bulbs.instanceMatrix = inst.instanceMatrix
      bulbs.count = 0
      bulbs.frustumCulled = false
      this.bulbs.push(bulbs)
      scene.add(inst, bulbs)
    }
  }
  update(sim: Pick<Simulation, 'inEvent' | 'tour' | 'intro' | 'locals' | 'car' | 'climate'>) {
    for (const b of this.buckets) b.count = 0
    if (!sim.inEvent && !sim.tour && !sim.intro)
      for (const a of sim.locals) {
        const distance = dist(a, sim.car)
        if (distance > 226) continue
        const b = this.buckets[trafficStyle(a)]
        if (b.count >= b.instanceMatrix.count) continue
        const slope = grade(a)
        b.setMatrixAt(b.count++, matrix([a.x, ground(a.x, a.z) + 0.035, a.z], -a.h, 1, slope.pitch, slope.roll))
      }
    for (const [i, b] of this.buckets.entries()) {
      const bulbs = this.bulbs[i]
      bulbs.count = b.count
      bulbs.visible = b.count > 0 && sim.climate.night > 0.347
      b.visible = b.count > 0
      b.instanceMatrix.needsUpdate = b.visible
    }
  }
}
