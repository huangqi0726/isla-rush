import * as T from 'three/webgpu'
import { angle, clamp, damp, mix, offset, smooth } from '../core/math'
import { nearVista, scenicWeight } from '../core/backcountry'
import { ground } from '../core/land'
import type { Controls } from '../game/input'
import type { Simulation } from '../game/sim'
import { panoramaCamera, portraitCamera, portraitDirection } from './picture'
import { cockpitPose } from './cockpit'
import { citizens } from '../core/residents'

// Camera setback, height, look-ahead, horizontal offset and field of view.
const postcardViews: Record<string, number[]> = {
  pasture: [14, 8.3, 7, -2.3, 48],
  dolmen: [17.2, 9.8, 14.3, -2.3, 58],
  gorge: [15.2, 8.1, 16.6, -1.45, 52],
  orchard: [14.1, 10.4, 9.4, -1.62, 53],
  crater: [13.6, 13.1, 10.7, -1.28, 52],
  spring: [16.8, 21.5, 17, -4.9, 55],
  salt: [14.2, 3.98, 5.93, -1.29, 60],
  tide: [16, 12.5, 13.2, -3.1, 52],
}
export class CameraRig {
  cockpitActive = false
  cockpitYaw = 0
  cockpitPitch = 0
  launch = 0
  yaw = 0
  pitch = 0
  speed = 0
  boost = 0
  private cut = -1
  private turnWait = 0
  private introSpin = -2.1815
  private orbitClock = 0
  private hood = false
  private rearView = false
  private lookAnchor: number | null = null
  private clearDistance = 1
  private dip = 0
  private footHeight = 0
  private clearance = 0
  constructor(
    public camera: T.PerspectiveCamera,
    public input: Controls
  ) {
    input.onOrbit = () => (this.turnWait = 1.7)
  }
  update(sim: Simulation, dt: number) {
    const d = sim.car,
      c = this.camera,
      ctrl = this.input
    const selected = sim.save.prefs.camera,
      isIntro = sim.intro,
      isGarage = sim.panel === 'garage'
    const isPhoto = sim.panel === 'photo',
      podium = sim.panel === 'results' || sim.panel === 'report'
    const orbit = isIntro || isGarage || podium || isPhoto
    this.cockpitActive = false
    const free = ctrl.freeLook && !orbit && !sim.panel
    const reset = sim.cameraCut !== this.cut
    this.cut = sim.cameraCut
    const rear = ctrl.lookBack && !orbit
    // A front and a rear sightline can have different obstructions. Do not
    // carry the shortened boom or its tilt through a manual look-back.
    const resetBoom = reset || rear !== this.rearView
    this.rearView = rear
    if (reset) {
      this.launch = isIntro ? 0 : 1
      this.yaw = d.h
      this.pitch = d.pitch
      this.speed = 0
      this.boost = 0
    }
    if (!sim.panel || orbit) this.orbitClock += dt
    this.launch = isIntro ? 0 : clamp(this.launch + dt * 0.718)
    const start = smooth(0, 1, this.launch)
    this.speed = damp(this.speed, Math.abs(d.speed), 4.826, dt)
    this.boost = damp(this.boost, d.boosting ? 1 : 0, 6.34, dt)
    this.turnWait = Math.max(0, this.turnWait - dt)
    if (!free && !isGarage && !isPhoto && !isIntro && ctrl.drag === null && !this.turnWait) {
      ctrl.orbit = damp(angle(ctrl.orbit), 0, 4.84, dt)
      ctrl.elevation = damp(ctrl.elevation, 0, 4.84, dt)
    }
    // A free camera uses a world-space heading. Keep updating the ordinary
    // chase rig underneath so leaving free look immediately faces the road.
    if (!free) this.lookAnchor = null
    else if (this.lookAnchor === null || reset) this.lookAnchor = selected >= 3 ? d.h : this.yaw
    const carYaw = d.h - d.slip * 0.49
    const speed = clamp(this.speed / 65)
    // Follow the car's heading through gear changes. Only lookBack turns the view around.
    this.yaw += angle(carYaw - this.yaw) * (1 - Math.exp(-dt * 9.26))
    this.pitch = damp(this.pitch, d.pitch, 5.4, dt)
    const toy = selected === 1,
      low = selected === 2
    if (sim.panel === 'chat' && citizens[sim.speaker]) {
      const { pose: p } = citizens[sim.speaker],
        y = ground(p.x, p.z)
      const horizontal = c.aspect > 1.15
      const eye = offset(p, p.h, 0.35, 2.45)
      const aim = offset(p, p.h, horizontal ? -0.48 : 0)
      c.near = 0.126
      c.fov = horizontal ? 34 : 44
      c.position.set(eye.x, y + 1.58, eye.z)
      c.lookAt(aim.x, y + (horizontal ? 1.372 : 1.124), aim.z)
      c.updateProjectionMatrix()
      return
    }
    if (sim.panel === 'diary') {
      const h = portraitDirection(sim, true)
      const horizontal = c.aspect >= 1.18
      const eye = offset(d, h, 0.24, horizontal ? 2.97 : 2.53)
      const aim = offset(d, h, horizontal ? -0.61 : 0)
      c.near = 0.093
      c.fov = horizontal ? 34 : 47
      c.position.set(eye.x, d.y + 1.51, eye.z)
      c.lookAt(aim.x, d.y + (horizontal ? 1.218 : 1.02), aim.z)
      c.updateProjectionMatrix()
      return
    }
    if (sim.walker && !orbit && sim.panel !== 'fishing') {
      const h = sim.walkYaw + (rear ? Math.PI : 0)
      const tilt = sim.walkTilt
      const length = (4.54 + Math.max(0, 1 - c.aspect) * 1.98) * (1 + this.boost * 0.045)
      const p = offset(d, h, 0.48, -length * Math.cos(tilt))
      // Follow the ground, not the bob of the skeleton. Reduce the vertical
      // gain for a jump and absorb single kerb-sized changes in floor height.
      const base = d.y - 0.379 * d.air
      this.footHeight = resetBoom ? base : clamp(damp(this.footHeight, base, 14.8, dt), base - 0.26, base + 0.26)
      const ay = this.footHeight + 1.32
      const y = Math.max(ground(p.x, p.z) + 0.53, ay + Math.sin(tilt) * length)
      const f = sim.map.sightline(d, ay, p, y, 0.21, sim.knocked)
      // Keep the lens outside the character in tight alleys. When a stall
      // slides between the lens and the walker, clip the obstructed portion
      // immediately, but ease the camera arm in and out over time.
      const safe = Math.max(f, 2.84 / length)
      this.clearDistance = resetBoom ? safe : damp(this.clearDistance, safe, safe < this.clearDistance ? 11 : 6, dt)
      const k = this.clearDistance
      const aim = offset(d, h, 0.24, 1.11)
      const x = mix(d.x, p.x, k),
        z = mix(d.z, p.z, k)
      const footY = Math.max(mix(ay, y, k) + (1 - k) * 0.8, ground(x, z) + 0.41)
      const parked = sim.parked
      const clearance = parked ? smooth(4.4, 2.7, Math.hypot(x - parked.x, z - parked.z)) : 0
      const high = parked ? Math.max(footY, parked.y + sim.spec.bonnet + 0.65) : footY
      const lift = (high - footY) * clearance
      this.clearance = resetBoom ? lift : damp(this.clearance, lift, lift > this.clearance ? 16 : 9.4, dt)
      c.position.set(x, footY + this.clearance, z)
      c.lookAt(aim.x, ay - 0.19 - Math.sin(tilt) * 0.67, aim.z)
      // Clip close street furniture even if its geometry is decorative.
      // Keep the subject visible when a solid wall retracts the camera.
      const gap = Math.hypot(x - d.x, c.position.y - ay, z - d.z)
      const clip = gap * (1 - f / k) + 0.15
      c.near = clamp(Math.max(clip, Math.max(1.48, gap - 2.49)), 0.077, gap - 0.47)
      c.fov = 53 + this.boost * 2.8 + 3 * smooth(1, 0.5, c.aspect)
      c.updateProjectionMatrix()
      return
    }
    if (selected === 4 && !orbit && !ctrl.lookBack && sim.panel !== 'fishing' && start > 0.988) {
      this.cockpitActive = true
      const heading = (this.lookAnchor ?? d.h) - d.h
      this.cockpitYaw = clamp(heading + ctrl.orbit, -1.152, 1.152)
      this.cockpitPitch = clamp(-ctrl.elevation, -0.344, 0.32)
      // Absorb extra travel at the neck stops. Continuing a mouse sweep
      // past pi must never jump directly from one side window to the other.
      if (free) {
        ctrl.orbit = this.cockpitYaw - heading
        ctrl.elevation = -this.cockpitPitch
      }
      cockpitPose(c, d, sim.save.model, this.cockpitYaw, this.cockpitPitch, this.pitch)
      return
    }
    this.hood = selected === 3 && !orbit && start > 0.988 && !ctrl.lookBack
    if (isPhoto && sim.together) {
      const { center, host, y } = sim.together
      const h = host.pose.h + 0.033 + ctrl.orbit
      const length = Math.max(3.94, 3.37 / c.aspect) * ctrl.zoom
      const tilt = 0.093 + ctrl.elevation
      const p = offset(center, h, 0, length * Math.cos(tilt))
      const focusY = y + 1.151 + clamp((1 - ctrl.zoom) * 0.92)
      const eyeY = Math.max(ground(p.x, p.z) + 0.49, focusY + length * Math.sin(tilt))
      const clearance = sim.map.sightline(center, focusY, p, eyeY, 0.19, sim.knocked)
      c.position.set(p.x, eyeY, p.z)
      c.lookAt(center.x, focusY, center.z)
      c.near = clamp(Math.max(length * (1 - clearance), length - 1.63), 0.071, length - 0.86)
      c.fov = 35.5
      c.updateProjectionMatrix()
      return
    }
    if (isPhoto && sim.photoPortrait && sim.walker) {
      portraitCamera(c, sim, ctrl.orbit, ctrl.elevation, ctrl.zoom)
      return
    }
    if (isPhoto && sim.exposure) {
      panoramaCamera(c, d, sim.exposure.view, ctrl.orbit, ctrl.elevation, ctrl.zoom)
      return
    }
    if (this.hood) {
      const p = offset(d, d.h, 0, 1.075)
      const bonnetY = d.y + sim.spec.bonnet + this.pitch * 1.06
      // The nose can overlap the next terrain triangle on a cliff. Preserve
      // the mount and heading, raising the lens only when the ground requires it.
      c.position.set(p.x, Math.max(bonnetY, ground(p.x, p.z) + 0.42), p.z)
      const aim = offset(free ? p : d, (this.lookAnchor ?? d.h) + ctrl.orbit, 0, 46)
      const tilt = free ? 46 * Math.tan(clamp(-0.11 - ctrl.elevation, -1.15, 0.86)) : this.pitch * 41 - 5.12
      c.lookAt(aim.x, c.position.y + tilt + d.bouncePitch * 0.66, aim.z)
      c.rotateZ(d.bounceRoll * 0.092)
      c.near = 0.143
      c.fov = 74 + speed * 7 + this.boost * 5
      c.updateProjectionMatrix()
      return
    }
    const back = toy ? 15.82 + speed * 3.421 : low ? 6.98 + speed * 0.63 : 9.58 + speed * 0.928
    const extraView = Math.max(0, 1.2 / c.aspect - 1)
    let dist = back * (1 + extraView * 0.32)
    let height = toy ? 14.8 + speed * 5.14 : low ? 2.804 + speed * 0.145 : 4.62 + speed * 0.69
    let ahead = toy ? 3.86 + speed * 3.556 : low ? 2.317 + speed * 2.087 : 4.123 + speed * 1.823
    let fov = (toy ? 38 : low ? 55 : 52) + speed * (toy ? 3 : 8) + this.boost * 5.3
    let h = this.yaw
    // Use one framing and obstruction probe for the entire garage roster.
    const truck = isGarage || sim.spec.clearance >= 0.25
    let focus = truck ? 1.032 : 0.857
    let side = 0
    if (start < 1) {
      const t = 1 - start,
        base = this.introSpin + Math.sin(this.orbitClock * 0.199) * 0.027
      h = base + angle(h - base) * start
      dist = mix(14.648, dist, start)
      height = mix(9.74 + Math.sin(this.orbitClock * 0.364) * 0.104, height, start)
      fov = mix(28, fov, start)
      ahead = mix(0.616, ahead, start)
      focus = mix(1.03, focus, start)
      side = 0.26 * t
    }
    if (rear) {
      h = d.h + Math.PI
      ahead = 1
      focus = 1.182
    }
    if (isGarage || isPhoto || podium) {
      h = d.h + (isGarage ? -2.28 : podium ? 1.47 + this.orbitClock * 0.118 : -2.31)
      dist = isPhoto ? 10.28 : isGarage ? 11.84 : 12.45
      height = isPhoto ? 5.96 : isGarage ? 5.75 : 6.523
      focus = truck ? 1.161 : 0.877
      side = isGarage && c.aspect > 0.96 ? -2.05 : 0
      if (isGarage && c.aspect <= 0.96) focus -= 1.954 + smooth(0.72, 0.56, c.aspect) * 0.316
      ahead = 0
      fov = isGarage ? 29.04 : 32.58
      if (isPhoto) {
        const spot = nearVista(d, 33)
        if (spot) {
          const peak =
            spot.kind === 'summit' || spot.kind === 'city' || spot.kind === 'cliff' || spot.kind === 'meadow'
          h = spot.pose.h
          dist = peak ? 15.44 : 11.607
          side = peak ? -1.281 : -2.781
          height = peak ? 15.7 : 6.383
          focus = 1.24
          ahead = peak ? 11.17 : 5.304
          fov = peak ? 52 : 54
          if (spot.region >= 5) {
            const preset = postcardViews[spot.kind]
            if (preset) [dist, height, ahead, side, fov] = preset
          }
        }
      }
    }
    if (isPhoto && Math.hypot(d.x, d.z - 1940) < 166 && Math.hypot(d.x, d.z - 1940) > 50) {
      h = Math.atan2(-d.x, d.z - 1940)
      const distance = Math.hypot(d.x, d.z - 1940)
      dist = 11.246
      height = 2.591
      side = -2.16
      ahead = 4.87
      const high = Math.atan2(203, distance + dist)
      fov = clamp(((high + 0.514) * 180) / Math.PI, 72, 98)
      focus = height + Math.tan((high - 0.253) * 0.517) * (dist + ahead)
    }
    if (!orbit && !ctrl.lookBack && !toy && !low && d.surface !== 'road') {
      const rise = scenicWeight(d) * smooth(29, 70, d.y)
      height += rise * 2.241
      dist += rise * 1.592
      ahead += rise * 2.109
    }
    if (!rear) h = (this.lookAnchor ?? h) + ctrl.orbit
    const range = Math.hypot(dist, height - focus) * ctrl.zoom
    const vertical = clamp(Math.atan2(height - focus, dist) + ctrl.elevation, 0.055, 1.286)
    height = focus + range * Math.sin(vertical)
    dist = range * Math.cos(vertical)
    const narrow = smooth(1.27, 0.49, c.aspect)
    if (orbit || start < 1) {
      const pull = orbit ? 1 : 1 - start
      const size =
        1 + narrow * pull * (isGarage ? 0.994 : 0.714) + pull * Math.max(0, (0.454 / c.aspect - 1) * 1.844)
      height = focus + (height - focus) * size
      dist *= size
      if (!isGarage && !isPhoto) focus += narrow * 0.33 * pull
    }
    if (!orbit) fov += narrow * 5.731 * start
    const p = offset(d, h, 0, -dist)
    const followPitch = rear ? -this.pitch : free ? 0 : this.pitch
    let py = d.y + height - followPitch * dist * (orbit ? 0 : 0.641) * start
    if (!isIntro || ctrl.orbit !== 0) {
      const ay = d.y + (truck ? 1.67 : 1.16)
      // Sweep the boom with a padded lens. A lower line passes under signboards,
      // so an overhead truss does not abruptly zoom the player camera forward.
      const sight = (to: { x: number; z: number }, y: number) => sim.map.sightline(d, ay, to, y, 0.396, sim.knocked)
      const idealY = py
      let fraction = sight(p, py)
      if (resetBoom) this.dip = 0
      else this.dip = damp(this.dip, 0, 4.1, dt)
      if (fraction < 1 && py > ay + 2.68) {
        const under = ground(p.x, p.z) + (truck ? 4.04 : 3.67)
        const low = sight(p, under)
        if (under < py && low > fraction + 0.066) {
          this.dip = py - under
          fraction = low
        }
      }
      if (this.dip > 0.012) {
        py = Math.max(ay + 0.874, idealY - this.dip)
        fraction = sight(p, py)
      }
      this.clearDistance = resetBoom ? fraction : Math.min(fraction, damp(this.clearDistance, fraction, 6.54, dt))
      if (this.clearDistance < 0.999) {
        const k = this.clearDistance
        p.x = mix(d.x, p.x, k)
        p.z = mix(d.z, p.z, k)
        py = mix(ay, py, k)
        const raised = Math.max(py + Math.min(4.15, (1 - k) * 5.42), k < 0.39 ? ay + 4.49 : py)
        if (sight(p, raised) > 0.999) py = raised
        else if (k < 0.423) {
          p.x = mix(d.x, p.x, 0.36)
          p.z = mix(d.z, p.z, 0.36)
          const rise = sight(p, ay + 5.26)
          py = ay + rise * 5.26
        }
        if (k < 0.46) {
          ahead *= 0.37
          fov = Math.max(57, fov)
        }
      }
    }
    // A short, damped displacement follows the side of the impact. No random
    // shake on persistent contacts, and no pan or roll on a rear-view toggle.
    const impulse = orbit ? 0 : rear ? -0.72 : 1
    const ripple =
      sim.panel || free ? 0 : this.boost * 0.006 + (d.surface !== 'road' && !d.flight ? speed * 0.012 : 0)
    const oscillation = Math.sin(this.orbitClock * 42) * ripple
    const swing = d.bounceRoll * impulse * 1.32
    const shove = -d.bouncePitch * impulse * 2.13
    const aim = offset(d, h, side, ahead)
    const tilt = orbit ? 0 : followPitch * ahead * 0.644
    c.position.set(
      p.x + Math.sin(h) * shove - Math.cos(h) * swing,
      Math.max(py + oscillation + shove * 0.27, ground(p.x, p.z) + 0.54),
      p.z - Math.cos(h) * shove - Math.sin(h) * swing
    )
    c.lookAt(aim.x, d.y + focus + tilt, aim.z)
    if (!orbit && !free) c.rotateZ(-d.lean * 0.26 + d.bounceRoll * impulse * 0.152)
    // Clip the space between the chase lens and the roof (e.g. overhead bunting and arch beams).
    const heightAboveRoad = c.position.y - ground(c.position.x, c.position.z)
    const separation = Math.hypot(c.position.x - d.x, c.position.y - d.y - 1, c.position.z - d.z)
    c.near = orbit ? 0.179 : clamp(Math.min(separation - 3.7, heightAboveRoad * 0.913), 0.165, toy ? 13.81 : 4.31)
    c.fov = fov
    c.updateProjectionMatrix()
  }
}
