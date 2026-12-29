export type Point = { x: number; z: number }
export type V3 = [number, number, number]
export type Pair = [number, number]
export const TAU = Math.PI * 2
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(n, hi))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (lo: number, hi: number, x: number) => {
  const t = clamp((x - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}
export const damp = (a: number, b: number, rate: number, dt: number) => mix(a, b, 1 - Math.exp(-dt * rate))
export const mod = (n: number, m: number) => ((n % m) + m) % m
export const angle = (n: number) => mod(n + Math.PI, TAU) - Math.PI
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const bearing = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z)
export const offset = (p: Point, h: number, side: number, along = 0) => ({
  x: p.x + side * Math.cos(h) + along * Math.sin(h),
  z: p.z + side * Math.sin(h) - along * Math.cos(h),
})
export function randomSeed(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const km = (n: number) => (n >= 1000 ? (n / 1000).toFixed(2) + ' km' : Math.round(n) + ' m')
export const timeText = (t: number) => {
  const ms = Math.round(t * 1000)
  return (
    String(Math.floor(ms / 60000)).padStart(2, '0') +
    ':' +
    String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
    '.' +
    String(ms % 1000).padStart(3, '0')
  )
}
export const gridKey = (x: number, z: number, cell: number) =>
  ((Math.floor(x / cell) + 2048) << 12) + (Math.floor(z / cell) + 2048)
