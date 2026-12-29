import { clamp } from '../core/math'
import { type Input } from './drive'

export class Controls {
  down = new Set<string>()
  pad = new Set<string>()
  touch = new Map<number, string>()
  touchUsed = false
  orbit = 0
  elevation = 0
  zoom = 1
  lookBack = false
  drag: number | null = null
  onAction: (key: string) => void = () => {}
  onPadAction: (key: string) => void = () => {}
  onGesture: () => void = () => {}
  onOrbit: () => void = () => {}
  onBlur: () => void = () => {}
  onZoom: () => boolean = () => false
  constructor(canvas: HTMLCanvasElement) {
    const add = (key: string) => {
      if (!this.down.has(key)) this.onAction(key)
      this.down.add(key)
    }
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
      this.onGesture()
      add(e.code)
    })
    window.addEventListener('keyup', e => this.down.delete(e.code))
    window.addEventListener('blur', () => {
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
      if (e.pointerType === 'touch' && !this.touchUsed) {
        this.touchUsed = true
        document.body.classList.add('touch')
      }
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-hold]') : null
      if (!el?.dataset.hold) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      this.touch.set(e.pointerId, el.dataset.hold)
      el.classList.add('held')
    })
    const up = (e: PointerEvent) => {
      if (this.drag === e.pointerId) this.drag = null
      this.touch.delete(e.pointerId)
      if (e.target instanceof Element) e.target.closest('[data-hold]')?.classList.remove('held')
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    let lastX = 0,
      lastY = 0
    canvas.addEventListener('pointerdown', e => {
      this.drag = e.pointerId
      canvas.setPointerCapture(e.pointerId)
      lastX = e.clientX
      lastY = e.clientY
    })
    canvas.addEventListener('pointermove', e => {
      if (this.drag !== e.pointerId) return
      this.orbit += (lastX - e.clientX) * 0.00591
      this.elevation = clamp(this.elevation + (e.clientY - lastY) * 0.005, -0.26, 0.886)
      this.onOrbit()
      lastX = e.clientX
      lastY = e.clientY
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
  resetOrbit() {
    this.orbit = 0
    this.elevation = 0
    this.zoom = 1
    this.drag = null
  }
  clear() {
    this.down.clear()
    this.touch.clear()
    this.pad.clear()
    document.querySelectorAll('.held').forEach(e => e.classList.remove('held'))
    this.drag = null
  }
  private gamepad() {
    try {
      return navigator.getGamepads?.().find(p => p?.connected)
    } catch {
      return undefined
    }
  }
  poll(): Input {
    const btns = new Set<string>([...this.down, ...this.touch.values()])
    const g = this.gamepad()
    let axis = 0,
      throttle = 0,
      brake = 0
    this.lookBack = false
    if (g) {
      const button = (i: number) => g.buttons[i]?.value ?? 0
      const buttons = [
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
        '',
        '',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
      ]
      const active = new Set<string>()
      buttons.forEach((key, i) => {
        if (key && button(i) > 0.3) {
          active.add(key)
          btns.add(key)
          if (!this.pad.has(key)) {
            this.onGesture()
            this.onPadAction(key)
          }
        }
      })
      this.pad = active
      const x = g.axes[0] || 0
      axis = Math.sign(x) * clamp((Math.abs(x) - 0.135) / 0.865)
      throttle = button(7)
      brake = button(6)
      if (Math.abs(g.axes[2]) > 0.21) {
        this.orbit -= g.axes[2] * 0.038
        this.onOrbit()
      }
    }
    if (!g) this.pad.clear()
    const held = (...keys: string[]) => keys.some(k => btns.has(k))
    this.lookBack = held('KeyQ')
    return {
      throttle: held('KeyW', 'ArrowUp') ? 1 : throttle,
      brake: held('KeyS', 'ArrowDown') ? 1 : brake,
      steer: clamp(+held('KeyD', 'ArrowRight') - +held('KeyA', 'ArrowLeft') + axis, -1, 1),
      handbrake: held('Space'),
      boost: held('ShiftLeft', 'ShiftRight'),
      rewind: held('KeyZ'),
    }
  }
}
