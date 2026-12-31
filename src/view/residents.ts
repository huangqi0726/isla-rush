import * as T from 'three/webgpu'
import { attribute, uniform as nodeUniform } from 'three/tsl'
import { ground } from '../core/land'
import { angle, bearing, clamp, dist, offset, smooth } from '../core/math'
import { citizens, fishingSpot, type Citizen } from '../core/residents'
import type { Simulation } from '../game/sim'
import { axisY } from './kit'
import { castMotion, fishingGear } from './resident-fishing'
import { tool, workbench } from './resident-gear'
import { builds, portrait, sleeve, uniform } from './resident-model'

function rig(c: Citizen) {
  const i = c.region,
    pose = c.pose
  const root = new T.Group(),
    figure = new T.Group(),
    neck = new T.Group()
  root.name = 'resident-' + i
  root.position.set(pose.x, ground(pose.x, pose.z) + 0.012, pose.z)
  root.rotation.y = -pose.h
  const face = portrait(i),
    eyes = face.eyes.mesh(),
    mouth = face.mouth.mesh()
  mouth.position.y = -0.095
  neck.add(face.head.mesh(), eyes, mouth)
  neck.position.y = 1.624
  neck.scale.x = 1 / Math.sqrt(builds[i][0])
  neck.scale.z = 1 / Math.sqrt(builds[i][2])
  const body = uniform(i).mesh()
  figure.add(body, neck)
  root.add(figure)
  // Fit the equipment separately to the verge, including uneven slopes.
  const gear = workbench(i).mesh(),
    u = i === 0 ? -0.75 : -0.936,
    v = i === 0 ? 0.25 : 0.236
  const at = offset(pose, pose.h, u, -v)
  gear.position.set(u, ground(at.x, at.z) - root.position.y + 0.024, v)
  root.add(gear)
  const held = i === 0 ? null : tool(i).mesh()
  if (held) figure.add(held)
  const parts = sleeve(i),
    top = parts.upper.mesh(),
    lower = parts.lower.mesh()
  const arms = [
    { top, lower },
    { top: top.clone(), lower: lower.clone() },
  ]
  for (const a of arms) figure.add(a.top, a.lower)
  root.visible = false
  return { c, root, figure, gear, neck, eyes, mouth, held, arms }
}

/**
 * Two-link arms: the elbow bends out and down, and each hand meets a
 * specific grip on the held object. The bend plane follows the shoulder.
 */
function armSolver() {
  const direction = new T.Vector3(),
    bend = new T.Vector3(),
    up = new T.Vector3(),
    elbow = new T.Vector3(),
    joint = new T.Vector3()
  function align(mesh: T.Mesh, from: T.Vector3, to: T.Vector3) {
    up.subVectors(to, from)
    mesh.position.copy(from)
    mesh.scale.y = up.length()
    mesh.quaternion.setFromUnitVectors(axisY, up.normalize())
  }
  return (arm: { top: T.Mesh; lower: T.Mesh }, wrist: T.Vector3, side: number) => {
    joint.set(side * 0.213, 1.33, 0)
    direction.subVectors(wrist, joint)
    const d = Math.min(0.586, direction.length())
    direction.normalize()
    bend.set(side * 0.486, -1, 0.494)
    bend.addScaledVector(direction, -bend.dot(direction)).normalize()
    elbow
      .copy(joint)
      .addScaledVector(direction, d * 0.5)
      .addScaledVector(bend, Math.sqrt(0.299 ** 2 - d * d * 0.25))
    align(arm.top, joint, elbow)
    align(arm.lower, elbow, wrist)
  }
}

/** Seven local hosts share a single controller. Only the nearest one can
 * be visible. A conversation keeps the local time running even when parked. */
export function residents(scene: T.Scene) {
  const people = citizens.map(rig)
  // Local bounce, strongest in dialogue at night. A vertex-colour fill
  // avoids adding a shadow-casting point light to every island.
  const fill = nodeUniform(0.04)
  const fabric = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide })
  fabric.emissiveNode = attribute('color', 'vec3').mul(fill)
  for (const { root } of people) {
    root.traverse(part => {
      if (part instanceof T.Mesh) part.material = fabric
    })
    scene.add(root)
  }
  const rod = fishingGear(scene),
    solve = armSolver()
  const grip = new T.Vector3(),
    free = new T.Vector3(),
    handWorld = new T.Vector3()
  const shore = angle(bearing(citizens[0].pose, fishingSpot.float) - citizens[0].pose.h)
  return {
    update(sim: Simulation, t: number, rodHand?: T.Object3D) {
      const car = sim.car
      rod.hide()
      for (const { c, root, figure, gear, neck, eyes, mouth, held, arms } of people) {
        const { region: i, pose } = c
        const posing = sim.together?.host === c
        const talking = posing || (sim.panel === 'chat' && sim.speaker === i)
        const playing = i === 0 && sim.panel === 'fishing'
        const range = dist(car, pose)
        if (!talking && !playing && range >= 87) {
          root.visible = false
          continue
        }
        root.visible = true
        const time = posing ? 1.08 + i * 0.78 : t + i * 2.716
        const awake = talking || playing
        fill.value = (awake ? 0.074 : 0.031) + sim.climate.night * (awake ? 0.349 : 0.194)
        const near = awake ? 1 : smooth(21, 6, range)
        const active = sim.save.errand?.region === i
        const returning = active && sim.save.errand?.leg === 2
        const friend = sim.save.favors[i]
        const beat = time % 7.43
        const greeting = smooth(0.29, 0.71, beat) * smooth(2.74, 2.19, beat)
        const wave =
          posing && (i === 0 || i === 1 || i === 3 || i === 6)
            ? 1
            : awake
              ? 0
              : near * greeting * (returning || friend ? 1 : 0.86)
        const gesture = posing ? 0 : talking ? 0.5 + 0.5 * Math.sin(time * 3.12) : 0
        const inspect = awake ? 0 : smooth(0.11, 0.79, Math.sin(time * 0.83)) * (1 - wave)
        const nod = Math.sin(time * (talking ? 4.63 : 1.426))
        const turn = clamp(angle(bearing(pose, car) - pose.h), -0.903, 0.903) * near
        const yaw = i === 0 && !talking ? shore : talking ? 0 : 0.29 * turn + 0.069 * Math.sin(time * 0.79)
        // The driver is free to cross the verge. Let the host step back
        // well before a bumper arrives, without introducing another wall.
        const onFoot = !!sim.walker
        const retreat = awake || onFoot || !i ? 0 : smooth(7.17, 3.91, range)
        figure.rotation.y = -yaw
        figure.position.z = retreat * 1.39
        figure.position.x = retreat * 1.87
        const fx = pose.x + Math.cos(pose.h) * figure.position.x - Math.sin(pose.h) * figure.position.z
        const fz = pose.z + Math.sin(pose.h) * figure.position.x + Math.cos(pose.h) * figure.position.z
        figure.position.y = retreat ? ground(fx, fz) - root.position.y + 0.012 : 0
        const clearance = awake || onFoot ? 1 : smooth(3.19, 4.07, Math.hypot(car.x - fx, car.z - fz))
        figure.scale.set(...builds[i]).multiplyScalar(clearance)
        figure.visible = clearance > 0
        gear.visible = awake || onFoot || range > 3.34
        root.scale.setScalar(awake ? 1 : smooth(87, 69, range))
        const close = awake || range < 34
        eyes.visible = mouth.visible = close
        const blink = (time * 1.061) % 4.336
        eyes.scale.y = posing ? 1 : 0.07 + 0.93 * smooth(0, 0.096, Math.abs(blink - 0.159))
        mouth.scale.y = posing
          ? 1.152
          : talking
            ? 1.017 + 1.02 * Math.abs(Math.sin(t * 12.071) * Math.cos(t * 4.991))
            : 0.803
        const look = posing
          ? 0.114
          : talking
            ? 0.142
            : i === 0
              ? 0.19 + 0.26 * wave
              : turn * 0.646 + 0.166 * Math.sin(time * 0.924)
        neck.rotation.set(
          (talking ? -0.014 : -0.066) + 0.049 * nod - inspect * 0.141,
          -look,
          0.021 * nod + 0.041 * wave,
          'YXZ'
        )
        const breath = 0.009 * Math.sin(time * 2.717)
        neck.position.y = 1.624 + breath
        grip.set(-0.309, 1.02 + breath, -0.303)
        free.set(0.283, 0.834 + breath, -0.111)
        if (i === 0) {
          const { load, cast } = castMotion(t, awake)
          grip.set(-0.167, 1.131 + 0.298 * load - 0.069 * cast, -0.388 + 0.181 * load - 0.095 * cast)
          free.set(0.002, 1.067 + 0.262 * load + 0.035 * Math.sin(time * 8), -0.321 + 0.173 * load)
          if (talking) {
            grip.set(-0.245, 0.901, -0.134)
            free.set(0.26, 0.963, -0.21)
          }
          handWorld.copy(grip)
          figure.localToWorld(handWorld)
          if (playing && rodHand) {
            rodHand.getWorldPosition(handWorld)
            grip.set(-0.256, 0.913, -0.154)
            free.set(0.259, 1.11 + 0.056 * nod, -0.278)
          }
          if (clearance > 0.99 && (awake || range < 68)) rod.update(t, handWorld, talking, playing)
        } else if (held) {
          if (i === 1) {
            grip.set(-0.19, 1.137 + 0.31 * inspect, -0.332 + 0.137 * inspect)
            held.rotation.set(0.219 * inspect, 0.019, -0.17)
          } else if (i === 2) {
            grip.set(-0.219, 1.012 + 0.166 * inspect, -0.351)
            free.set(0.219, grip.y, grip.z)
            held.rotation.x = -0.671 + 0.257 * inspect
          } else if (i === 3) {
            grip.set(-0.186, 1.249 + 0.094 * inspect, -0.268)
            held.rotation.z = -0.361
            free.set(0.32, 1.124 + 0.116 * nod, -0.236)
          } else if (i === 4) {
            grip.set(-0.147, 1.064 + 0.548 * inspect, -0.305 + 0.047 * inspect)
            free.set(0.147, grip.y, grip.z)
            neck.rotation.x *= 1 - inspect
            neck.rotation.y *= 1 - inspect
          } else if (i === 5) {
            grip.set(-0.162, 1.118 + 0.176 * inspect, -0.319)
            free.set(0.094, 1.024 + 0.107 * inspect, -0.308)
          } else {
            grip.set(-0.146, 1.12 + 0.231 * inspect, -0.363)
            held.rotation.y = Math.sin(time * 2.479) * 0.373
          }
          held.position.copy(grip)
          if (i === 2 || i === 4) held.position.x = 0
        }
        if (wave > 0) {
          free.lerp(handWorld.set(0.347 + 0.092 * Math.sin(time * 10.83), 1.695 + 0.024 * nod, -0.192), wave)
        }
        if (talking && !posing) free.lerp(handWorld.set(0.351, 1.221 + 0.116 * nod, -0.36), gesture)
        solve(arms[0], grip, -1)
        solve(arms[1], free, 1)
        for (const { top, lower } of arms) {
          top.castShadow = lower.castShadow = close
        }
      }
    },
  }
}
