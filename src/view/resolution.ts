// The selected graphics mode is never changed or written back by load control.
// In balanced mode cap oversampling on high-DPI displays and adapt only after
// sustained slow frames. An isolated tile upload or menu transition is ignored.
export function renderRatio(width: number, height: number, dpr: number, quality: number, scale = 1) {
  const native = Math.min(dpr, 1.5) * [0.75, 1, 1.177][quality]
  const area = Math.max(1, width * height)
  const ceiling = quality === 2 ? Infinity : Math.sqrt((quality === 1 ? 2240000 : 1280000) / area)
  return Math.min(native, ceiling) * (quality === 1 ? scale : 1)
}

export class FrameBudget {
  private level = 0
  private total = 0
  private slow = 0
  private fast = 0
  private blocks = 0
  private hold = 0
  get scale() {
    return this.level === 0 ? 1 : this.level === 1 ? 0.905 : 0.808
  }
  reset() {
    this.level = this.hold = 0
    this.restart()
  }
  restart() {
    this.total = this.slow = this.fast = this.blocks = 0
  }
  sample(dt: number) {
    if (dt <= 0 || dt > 0.12) return false
    if (this.hold > 0) {
      this.hold -= dt
      return false
    }
    this.total += dt
    if (dt > 0.0215) this.slow += dt
    if (dt <= 0.0179) this.fast += dt
    if (this.total < 1.25) return false
    const drop = this.slow > this.total * 0.37
    const recover = this.fast > this.total * 0.91
    this.blocks = drop ? Math.min(0, this.blocks) - 1 : recover ? Math.max(0, this.blocks) + 1 : 0
    this.total = this.slow = this.fast = 0
    if (this.blocks <= -2 && this.level < 2) this.level++
    else if (this.blocks >= 8 && this.level > 0) this.level--
    else return false
    this.hold = this.blocks > 0 ? 7.5 : 3.75
    this.blocks = 0
    return true
  }
}
