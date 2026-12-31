import { clamp } from '../core/math'
import { nearVista } from '../core/backcountry'
import { type Input } from './drive'
import type { Simulation } from './sim'

export type ControlMode = 'keyboard' | 'gamepad' | 'touch'

// The HUD and every input method must agree on whether a driving prompt can fire.
export function drivingAction(sim: Simulation) {
  if (!sim.driving || sim.tour || sim.rewind) return
  if (sim.journey?.id === 2 && sim.journey.found >= 6) return 'bank'
  if (sim.inEvent) return
  const host = sim.nearbyHost
  if (
    host &&
    Math.abs(sim.car.speed) < 3.34 &&
    !sim.attempt &&
    !sim.zone &&
    (!sim.nav || sim.nav.point === host.stop)
  )
    return 'chat'
  if (sim.nearbyTask?.action === 'horn') return 'horn'
  if (sim.nearbyTask?.action === 'photo') return 'photo'
  const scene = sim.scenicSpot
  if (
    Math.abs(sim.car.speed) < 4 &&
    scene &&
    sim.toast.time < 0.1 &&
    (!sim.nav || sim.nav.point === scene.pose) &&
    (Math.hypot(sim.car.x - scene.pose.x, sim.car.z - scene.pose.z) < 18 || (sim.near < 0 && sim.nearPost < 0))
  )
    return 'photo'
  if (
    !sim.attempt &&
    !sim.zone &&
    (!sim.nav || sim.nav.distance < 23) &&
    sim.speed < 48 &&
    sim.toast.time < 0.1 &&
    (sim.nearPost >= 0 || sim.near >= 0)
  )
    return 'near'
  if (Math.abs(sim.car.speed) < 4 && nearVista(sim.car, 32)) return 'photo'
}

export function padShortcut(sim: Simulation, key: string) {
  if (key === 'KeyQ') return drivingAction(sim)
  if (key === 'KeyR' && sim.driving && !sim.inEvent && !sim.tour && !sim.rewind && (sim.attempt || sim.nav?.plan))
    return 'retryStunt'
}

export function resultAction(sim: Simulation) {
  return sim.trial ? 'retry' : 'retire'
}

export function drivingHint(text: string, mode: ControlMode) {
  if (mode === 'keyboard') return text
  const pad = mode === 'gamepad'
  return text
    .replace('按 Enter 结算', pad ? '按 RB 结算' : '点「收下金币」结算')
    .replace(/按住 Shift (?:奔跑|跑步)/, pad ? '按住 A 奔跑' : '点「奔跑」切换')
    .replace('R 复位', pad ? 'X 复位' : '点按复位')
    .replace('Z 倒带', pad ? 'LB 倒带' : '按住倒带')
}

const padKeys = [
  'ShiftLeft',
  'Space',
  'KeyR',
  'KeyC',
  'KeyZ',
  'KeyQ',
  '',
  '',
  'KeyM',
  'Escape',
  'KeyY',
  'KeyN',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]

export class Controls {
  down = new Set<string>()
  private pad = new Set<string>()
  private consumed = new Set<string>()
  private pointerLocked = false
  private heldThrottle = false
  private heldBrake = false
  private heldStick = false
  private transitions = 0
  private forwardTap?: { key: string; pressed: number; released?: number }
  private runKey?: string
  private touchRun = false
  get runLatched() {
    return this.touchRun
  }
  touch = new Map<number, string>()
  private fingers = new Map<number, { x: number; y: number }>()
  private coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches
  mode: ControlMode = this.coarse ? 'touch' : 'keyboard'
  orbit = 0
  elevation = 0
  zoom = 1
  lookBack = false
  drag: number | null = null
  freeLook = false
  canFreeLook: () => boolean = () => false
  onFreeLook: (enabled: boolean) => void = () => {}
  onAction: (key: string) => void = () => {}
  onPadAction: (key: string) => boolean | void = () => {}
  onGesture: () => void = () => {}
  onOrbit: () => void = () => {}
  onBlur: () => void = () => {}
  onZoom: () => boolean = () => false
  onFoot: () => boolean = () => false
  constructor(private canvas: HTMLCanvasElement) {
    const add = (key: string) => {
      if (!this.down.has(key)) this.onAction(key)
      this.down.add(key)
    }
    // Some browsers release the pointer before delivering the same Esc key.
    let ignoreEscapeUntil = 0,
      previous: MouseEvent | undefined
    document.addEventListener('pointerlockchange', () => {
      previous = undefined
      const wasLocked = this.pointerLocked
      this.pointerLocked = document.pointerLockElement === canvas
      if (this.pointerLocked) {
        // A pending request can complete after a menu or blur cancelled it.
        if (!this.freeLook) document.exitPointerLock?.()
        else if (!this.canFreeLook()) this.resetOrbit()
      } else if (wasLocked && this.freeLook) {
        ignoreEscapeUntil = performance.now() + 180
        this.resetOrbit()
      }
    })
    window.addEventListener('keydown', e => {
      if (
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        (e.target instanceof HTMLInputElement && e.code.startsWith('Arrow'))
      )
        return
      if (
        ['Space', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(
          e.code
        )
      ) {
        if (e.target instanceof HTMLButtonElement && e.code === 'Space' && e.target.matches(':focus-visible'))
          return
        e.preventDefault()
      }
      if (e.code === 'Enter' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
      if (e.code === 'Escape') e.preventDefault()
      if (e.repeat) return
      this.mode = 'keyboard'
      this.onGesture()
      if (this.onFoot() && !this.down.has(e.code)) {
        const first = this.forwardTap
        this.forwardTap = undefined
        if (e.code === 'KeyS' || e.code === 'ArrowDown') this.runKey = undefined
        // A deliberate short tap followed by a hold on the same key. A held
        // key, auto-repeat or switching between W and ↑ cannot start a run.
        if (
          (e.code === 'KeyW' || e.code === 'ArrowUp') &&
          !this.runKey &&
          !e.shiftKey &&
          !this.down.has('KeyS') &&
          !this.down.has('ArrowDown')
        ) {
          if (
            first?.key === e.code &&
            first.released !== undefined &&
            e.timeStamp >= first.released &&
            e.timeStamp - first.released <= 265 &&
            e.timeStamp - first.pressed <= 363
          )
            this.runKey = e.code
          else this.forwardTap = { key: e.code, pressed: e.timeStamp }
        }
      }
      if (e.code === 'KeyL') {
        e.preventDefault()
        this.toggleFreeLook()
        return
      }
      if (e.code === 'Escape' && (this.freeLook || performance.now() < ignoreEscapeUntil)) {
        ignoreEscapeUntil = 0
        if (this.freeLook) this.resetOrbit()
        return
      }
      add(e.code)
    })
    window.addEventListener('keyup', e => {
      this.down.delete(e.code)
      if (this.runKey === e.code) this.runKey = undefined
      const tap = this.forwardTap
      if (tap?.key === e.code && tap.released === undefined) {
        if (e.timeStamp - tap.pressed <= 215 && this.onFoot()) tap.released = e.timeStamp
        else this.forwardTap = undefined
      }
      if (e.code === 'Escape') ignoreEscapeUntil = 0
    })
    window.addEventListener('blur', () => {
      previous = undefined
      this.clear()
      this.onBlur()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.clear()
        this.onBlur()
      }
    })
    document.addEventListener('pointerdown', e => {
      this.onGesture()
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-hold]') : null
      const run = el?.dataset.hold === 'ShiftLeft' && this.onFoot()
      if (e.pointerType === 'touch' || run) this.mode = 'touch'
      else if (e.pointerType === 'mouse' && !this.touch.size) this.mode = 'keyboard'
      if (!el?.dataset.hold) return
      e.preventDefault()
      if (run && [...this.touch.values()].includes('RunToggle')) return
      el.setPointerCapture(e.pointerId)
      this.touch.set(e.pointerId, run ? 'RunToggle' : el.dataset.hold)
      el.classList.add('held')
    })
    let lastX = 0,
      lastY = 0,
      click = false,
      lockedTravel = 0
    const up = (e: PointerEvent) => {
      if (this.fingers.delete(e.pointerId) && this.fingers.size) {
        const [id, point] = this.fingers.entries().next().value!
        this.drag = id
        lastX = point.x
        lastY = point.y
        click = false
      }
      if (this.drag === e.pointerId) {
        this.drag = null
        if (
          click &&
          e.type === 'pointerup' &&
          e.button === 0 &&
          Math.hypot(e.clientX - lastX, e.clientY - lastY) < 4
        )
          this.toggleFreeLook()
        click = false
      }
      // Commit the switch only on release. Cancellations and menu changes
      // never leave a latched key behind on the vehicle's nitro control.
      if (this.touch.get(e.pointerId) === 'RunToggle' && e.type === 'pointerup' && this.onFoot())
        this.touchRun = !this.touchRun
      this.touch.delete(e.pointerId)
      if (e.target instanceof Element) e.target.closest('[data-hold]')?.classList.remove('held')
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' && this.onZoom()) {
        if (this.fingers.size === 2) return
        this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      }
      this.drag = e.pointerId
      click = e.pointerType === 'mouse' && e.button === 0 && this.canFreeLook()
      lockedTravel = 0
      if (click) previous = e
      if (!this.freeLook || e.pointerType !== 'mouse') canvas.setPointerCapture?.(e.pointerId)
      lastX = e.clientX
      lastY = e.clientY
    })
    canvas.addEventListener('pointermove', e => {
      const touch = this.fingers.get(e.pointerId)
      if (touch) {
        const other =
          this.fingers.size === 2 ? [...this.fingers.values()].find(point => point !== touch) : undefined
        if (other) {
          const before = Math.hypot(touch.x - other.x, touch.y - other.y)
          const after = Math.hypot(e.clientX - other.x, e.clientY - other.y)
          if (before > 9 && after > 9 && this.onZoom()) this.zoom = clamp((this.zoom * before) / after, 0.53, 2.45)
        }
        touch.x = e.clientX
        touch.y = e.clientY
        if (other) return
      }
      if (this.drag !== e.pointerId) return
      if (click && Math.hypot(e.clientX - lastX, e.clientY - lastY) >= 4) click = false
      if (click || (this.freeLook && e.pointerType === 'mouse')) return
      this.orbit += (lastX - e.clientX) * 0.00591
      this.elevation = clamp(this.elevation + (e.clientY - lastY) * 0.005, -0.26, 0.886)
      this.onOrbit()
      lastX = e.clientX
      lastY = e.clientY
    })
    const look = (dx = 0, dy = 0) => {
      if (!this.freeLook || (!dx && !dy)) return
      if (!this.canFreeLook()) return this.resetOrbit()
      if (click && this.pointerLocked) {
        lockedTravel += Math.hypot(dx, dy)
        if (lockedTravel >= 4) click = false
      }
      this.orbit += dx * 0.0038
      this.elevation = clamp(this.elevation + dy * 0.0038, -0.26, 0.886)
      this.onOrbit()
    }
    document.addEventListener('mousemove', e => {
      if (document.pointerLockElement === canvas) look(e.movementX, e.movementY)
    })
    // Without Pointer Lock the cursor may cross menus or leave the window.
    // Only compare positions received inside this canvas on the same visit.
    canvas.addEventListener('mouseleave', () => {
      previous = undefined
      if (!this.pointerLocked) click = false
    })
    canvas.addEventListener('mousemove', e => {
      if (document.pointerLockElement) return
      if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return look(e.movementX, e.movementY)
      if (previous) look(e.clientX - previous.clientX, e.clientY - previous.clientY)
      previous = e
    })
    canvas.addEventListener(
      'wheel',
      e => {
        if (this.onZoom()) {
          e.preventDefault()
          this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.00092), 0.53, 2.45)
        }
      },
      { passive: false }
    )
    canvas.oncontextmenu = e => e.preventDefault()
  }
  toggleFreeLook() {
    if (this.freeLook) return this.resetOrbit()
    if (
      !this.canFreeLook() ||
      document.hidden ||
      (document.pointerLockElement && document.pointerLockElement !== this.canvas)
    )
      return
    this.drag = null
    this.freeLook = true
    this.onFreeLook(true)
    // Older browsers return void. A missing API, sandbox denial or a rejected
    // promise all leave ordinary canvas mouse movement available.
    try {
      void this.canvas.requestPointerLock?.()?.catch(() => {})
    } catch {}
  }
  resetOrbit() {
    this.fingers.clear()
    this.orbit = 0
    this.elevation = 0
    this.zoom = 1
    this.drag = null
    if (this.freeLook) {
      this.freeLook = false
      this.pointerLocked = false
      if (document.pointerLockElement === this.canvas) document.exitPointerLock?.()
      this.onFreeLook(false)
    }
  }
  clear() {
    this.releaseControls(false)
  }
  private releaseControls(steppingOut: boolean) {
    if (this.freeLook) this.resetOrbit()
    // The player can start holding forward or sprint before opening the
    // door. Preserve the physical holds, never a tap sequence or toggle.
    const carry = (code?: string) =>
      steppingOut && (code === 'KeyW' || code === 'ArrowUp' || code === 'ShiftLeft' || code === 'ShiftRight')
    for (const key of this.down) if (!carry(key)) this.down.delete(key)
    for (const [pointer, key] of this.touch) if (!carry(key)) this.touch.delete(pointer)
    this.forwardTap = undefined
    this.runKey = undefined
    this.touchRun = false
    this.fingers.clear()
    // Do not turn a held boost / handbrake into a new confirm / back press
    // when the finish opens the results screen. Wait for physical release.
    for (const key of this.pad) if (!carry(key)) this.consumed.add(key)
    document.querySelectorAll<HTMLElement>('.held').forEach(e => {
      if (!carry(e.dataset.hold)) e.classList.remove('held')
    })
    this.drag = null
  }
  // Keep the movement stick active on exit, but never turn held controls
  // into acceleration, steering, or nitro when getting back in the car.
  changeVehicleMode(onFoot = false) {
    this.transitions++
    this.releaseControls(onFoot)
    const pad = this.gamepad()
    this.heldThrottle = (pad?.buttons[7]?.value ?? 0) > 0.12
    this.heldBrake = (pad?.buttons[6]?.value ?? 0) > 0.12
    this.heldStick = !onFoot && Math.hypot(pad?.axes[0] ?? 0, pad?.axes[1] ?? 0) > 0.18
  }
  private gamepad() {
    try {
      return navigator.getGamepads?.().find(p => p?.connected)
    } catch {
      return undefined
    }
  }
  poll(dt = 1 / 60): Input {
    if (this.freeLook && !this.canFreeLook()) this.resetOrbit()
    const transition = this.transitions
    const btns = new Set<string>([...this.down, ...this.touch.values()])
    const g = this.gamepad()
    let axis = 0,
      throttle = 0,
      brake = 0
    this.lookBack = false
    if (g) {
      const button = (i: number) => g.buttons[i]?.value ?? 0
      padKeys.forEach((key, i) => {
        if (!key) return
        if (button(i) <= 0.3) {
          this.pad.delete(key)
          this.consumed.delete(key)
          return
        }
        if (!this.pad.has(key)) {
          this.mode = 'gamepad'
          this.pad.add(key)
          this.onGesture()
          if (this.onPadAction(key)) this.consumed.add(key)
        }
        if (!this.consumed.has(key)) btns.add(key)
      })
      if (button(7) <= 0.12) this.heldThrottle = false
      if (button(6) <= 0.12) this.heldBrake = false
      if (Math.hypot(g.axes[0] ?? 0, g.axes[1] ?? 0) <= 0.18) this.heldStick = false
      const walking = this.onFoot(),
        y = this.heldStick ? 0 : (g.axes[1] ?? 0)
      const x = this.heldStick ? 0 : g.axes[0] || 0
      axis = Math.sign(x) * clamp((Math.abs(x) - 0.135) / 0.865)
      throttle = this.heldThrottle ? 0 : button(7)
      brake = this.heldBrake ? 0 : button(6)
      if (
        !this.touch.size &&
        this.mode !== 'gamepad' &&
        (Math.abs(axis) > 0.08 ||
          throttle > 0.1 ||
          brake > 0.1 ||
          Math.abs(g.axes[2]) > 0.21 ||
          (walking && (Math.abs(y) > 0.155 || Math.abs(g.axes[3]) > 0.21)))
      ) {
        this.mode = 'gamepad'
        this.onGesture()
      }
      if (Math.abs(g.axes[2]) > 0.21) {
        // The stick reports a rate. Mouse and touch events supply distances.
        this.orbit += g.axes[2] * 2.28 * dt
        this.onOrbit()
      }
      if (walking) {
        if (Math.abs(y) > 0.155) {
          const amount = clamp((Math.abs(y) - 0.155) / 0.845)
          if (y < 0) throttle = Math.max(throttle, amount)
          else brake = Math.max(brake, amount)
        }
        if (Math.abs(g.axes[3]) > 0.21) this.elevation += g.axes[3] * 1.56 * dt
      }
    }
    if (!g) {
      this.heldStick = this.heldBrake = this.heldThrottle = false
      this.pad.clear()
      this.consumed.clear()
      if (this.mode === 'gamepad') this.mode = this.coarse ? 'touch' : 'keyboard'
    }
    if (this.transitions !== transition)
      return { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false, rewind: false }
    const walking = this.onFoot()
    if (!walking || this.mode !== 'keyboard') {
      this.forwardTap = undefined
      this.runKey = undefined
    }
    if (!walking || this.mode !== 'touch') this.touchRun = false
    const held = (...keys: string[]) => keys.some(k => btns.has(k))
    this.lookBack = held('KeyQ')
    return {
      throttle: held('KeyW', 'ArrowUp') ? 1 : throttle,
      brake: held('KeyS', 'ArrowDown') ? 1 : brake,
      steer: clamp(+held('KeyD', 'ArrowRight') - +held('KeyA', 'ArrowLeft') + axis, -1, 1),
      handbrake: held('Space'),
      boost: held('ShiftLeft', 'ShiftRight') || (walking && (this.touchRun || held('RunToggle') || !!this.runKey)),
      rewind: held('KeyZ'),
    }
  }
}
