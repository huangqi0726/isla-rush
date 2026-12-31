import { clamp, type Point } from '../core/math'

export type MapFrame = Point & { span: number }

// Coordinates are relative to the original sheet, so a resize never changes
// the location under the centre of the chart.
export class AtlasWindow {
  zoom = 1
  private x = 0
  private z = 0
  private canvas?: WeakRef<HTMLCanvasElement>
  private resize?: ResizeObserver
  private enabled = false
  private redraw?: (canvas: HTMLCanvasElement) => void
  private target?: Point
  private pending = false

  frame(base: MapFrame): MapFrame {
    return { x: base.x + this.x * base.span, z: base.z + this.z * base.span, span: base.span / this.zoom }
  }
  private move(x: number, z: number) {
    const edge = (1 - 1 / this.zoom) * 0.5
    this.x = clamp(x, -edge, edge)
    this.z = clamp(z, -edge, edge)
  }
  pan(dx: number, dz: number) {
    this.move(this.x + dx / this.zoom, this.z + dz / this.zoom)
  }
  scale(factor: number, u = 0.5, v = 0.5) {
    const before = this.zoom
    this.zoom = clamp(before * factor, 1, 3)
    if (this.zoom < 1.001) this.zoom = 1
    const shift = 1 / before - 1 / this.zoom
    this.move(this.x + (u - 0.5) * shift, this.z + (v - 0.5) * shift)
  }
  zoomBy(factor: number) {
    const canvas = this.canvas?.deref()
    if (!canvas || !this.enabled || !this.redraw || !Number.isFinite(factor)) return
    if (this.zoom === 1 && factor > 1) this.target = undefined
    this.scale(factor)
    this.redraw(canvas)
  }
  private requestPaint() {
    if (this.pending) return
    this.pending = true
    requestAnimationFrame(() => {
      this.pending = false
      const canvas = this.canvas?.deref()
      if (canvas?.isConnected) this.redraw?.(canvas)
    })
  }
  prepare(
    canvas: HTMLCanvasElement,
    base: MapFrame,
    enabled: boolean,
    target: Point | undefined,
    redraw: (canvas: HTMLCanvasElement) => void
  ) {
    if (this.canvas?.deref() !== canvas) {
      this.canvas = new WeakRef(canvas)
      this.scale(0)
      this.bind(canvas)
    }
    this.enabled = enabled
    this.redraw = redraw
    if (!enabled) this.scale(0)
    if (target && target !== this.target && this.zoom > 1) {
      const f = this.frame(base)
      // List and keyboard selections may be outside a manually zoomed crop.
      if (Math.max(Math.abs(f.x - target.x), Math.abs(f.z - target.z)) > f.span * 0.36)
        this.move((target.x - base.x) / base.span, (target.z - base.z) / base.span)
    }
    this.target = target
    canvas.tabIndex = enabled ? 0 : -1
    canvas.style.cursor = this.zoom > 1 ? 'grab' : enabled ? 'crosshair' : 'pointer'
    canvas.style.touchAction = this.zoom > 1 ? 'none' : 'pan-y'
    const controls = canvas.closest('.book')?.querySelector<HTMLElement>('.map-zoom')
    if (!controls) return
    controls.hidden = !enabled
    for (const button of controls.querySelectorAll<HTMLButtonElement>('[data-map-zoom]')) {
      const key = button.dataset.mapZoom
      const scale = Number(this.zoom.toFixed(1)) + '×'
      if (key === 'reset' && button.textContent !== scale) button.textContent = scale
      button.disabled = key === 'in' ? this.zoom >= 3 : this.zoom === 1
    }
  }
  private bind(canvas: HTMLCanvasElement) {
    this.resize?.disconnect()
    if (typeof ResizeObserver !== 'undefined') {
      let width = canvas.clientWidth
      this.resize = new ResizeObserver(([entry], observer) => {
        const chart = entry.target
        if (!chart.isConnected || this.canvas?.deref() !== chart) {
          observer.disconnect()
          return
        }
        if (chart.clientWidth && chart.clientWidth !== width) {
          width = chart.clientWidth
          this.requestPaint()
        }
      })
      this.resize.observe(canvas)
    }
    let drag: { id: number; x: number; y: number } | undefined
    let moved = false
    canvas.style.outlineOffset = '-4px'
    canvas.addEventListener('keydown', e => {
      if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key
      if (key === '0') this.scale(0)
      else if (key === '+' || key === '=') {
        if (this.zoom === 1) this.target = undefined
        this.scale(1.4)
      } else if (key === '-') this.scale(1 / 1.4)
      else if (this.zoom > 1 && key.startsWith('Arrow')) {
        this.pan(
          key === 'ArrowLeft' ? -0.15 : key === 'ArrowRight' ? 0.15 : 0,
          key === 'ArrowUp' ? -0.15 : key === 'ArrowDown' ? 0.15 : 0
        )
      } else return
      e.preventDefault()
      e.stopPropagation()
      this.requestPaint()
    })
    canvas.addEventListener(
      'wheel',
      e => {
        if (!this.enabled || e.ctrlKey || e.metaKey || !e.deltaY) return
        if (e.deltaY > 0 && this.zoom === 1) return
        const r = canvas.getBoundingClientRect()
        const delta = clamp(e.deltaY * (e.deltaMode ? 0.33 : 0.01), -1, 1)
        this.scale(1.4 ** -delta, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
        e.preventDefault()
        e.stopPropagation()
        this.requestPaint()
      },
      { passive: false }
    )
    canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return
      moved = false
      if (!this.enabled || this.zoom === 1) return
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
      canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = drag.x - e.clientX,
        dy = drag.y - e.clientY
      if (!moved && dx * dx + dy * dy < 25) return
      moved = true
      drag.x = e.clientX
      drag.y = e.clientY
      this.pan(dx / canvas.clientWidth, dy / canvas.clientHeight)
      this.requestPaint()
    })
    const finish = (e: PointerEvent) => {
      if (drag?.id === e.pointerId) drag = undefined
    }
    canvas.addEventListener('pointerup', finish)
    canvas.addEventListener('pointercancel', finish)
    canvas.addEventListener('lostpointercapture', finish)
    // The browser still dispatches a click after a captured pointerup. Eat
    // that single click before the panel's own click-to-pin handler runs.
    canvas.addEventListener(
      'click',
      e => {
        if (!moved) return
        moved = false
        e.preventDefault()
        e.stopImmediatePropagation()
      },
      true
    )
  }
}
