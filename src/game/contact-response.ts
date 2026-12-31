import { angle, clamp, smooth } from '../core/math'
import type { Driver } from './drive'

// Contact position is constrained immediately. Body roll, pitch and yaw react
// over several steps instead of rotating the whole collision box in one tick.
export function contactStep(d: Driver, dt: number) {
  d.impact = 0
  d.blocked = Math.max(0, d.blocked - dt)
  d.impactLock = Math.max(0, d.impactLock - dt)
  if (d.scrape > 0) d.scrape = d.scrape < 0.003 ? 0 : d.scrape * Math.exp(-dt * 11)
  if (d.crash > 0) d.crash = d.crash < 0.0005 ? 0 : d.crash * Math.exp(-dt * 6.8)
  if (d.collisionTurn) {
    const delta = clamp(d.collisionTurn * (1 - Math.exp(-dt * 10.8)), -2.24 * dt, 2.24 * dt)
    d.h += delta
    d.collisionTurn -= delta
    if (Math.abs(d.collisionTurn) < 0.00005) d.collisionTurn = 0
  }
  // Two damped springs. Clamp only the cosmetic displacement at the end of
  // the travel. No contact or impact energy is fed into the jump velocity.
  if (!d.springPitch && !d.springRoll && !d.bouncePitch && !d.bounceRoll) return
  d.springPitch -= dt * (459 * d.bouncePitch + 22 * d.springPitch)
  d.springRoll -= dt * (398 * d.bounceRoll + 20 * d.springRoll)
  d.bouncePitch = clamp(d.bouncePitch + dt * d.springPitch, -0.056, 0.056)
  d.bounceRoll = clamp(d.bounceRoll + dt * d.springRoll, -0.071, 0.071)
  if (Math.abs(d.springPitch) + Math.abs(d.bouncePitch) * 18 < 0.001) d.springPitch = d.bouncePitch = 0
  if (Math.abs(d.springRoll) + Math.abs(d.bounceRoll) * 18 < 0.001) d.springRoll = d.bounceRoll = 0
}

function impulse(d: Driver, nx: number, nz: number, normal: number, tangent: number, kind: string, turn: number) {
  const lateral = Math.abs(tangent)
  const side = -nx * Math.cos(d.h) - nz * Math.sin(d.h)
  const end = nz * Math.cos(d.h) - nx * Math.sin(d.h)
  const rub = smooth(2, 25, lateral) * smooth(0.02, 1.18, normal) * smooth(0.5 * normal, 1.32 * normal + 1, lateral)
  // Short pressure oscillations at each rail seam count as one contact.
  const continuing = d.hitKind === kind && d.impactLock > 0 && nx * d.normalX + nz * d.normalZ > 0.8
  const fresh = normal > 1.5 && (!d.impactLock || normal > d.lastImpact * 1.5 + 1) && normal > d.impact
  if (continuing) {
    d.impactLock = Math.max(0.23, d.impactLock)
    // Let a long rail guide a sliding bumper without a second impact.
    if (kind.includes('rail') && Math.abs(turn) > Math.abs(d.collisionTurn) && Math.abs(d.steer) < 0.48) {
      d.collisionTurn = clamp(turn, -0.48, 0.48)
    }
  }
  if (fresh || (rub > d.scrape && !d.impact)) {
    d.hitKind = kind
    d.hitSide = side
    d.hitEnd = end
  }
  d.scrape += Math.max(0, rub - d.scrape) * 0.38
  if (!fresh) return
  const force = clamp((normal - 0.85) / 34)
  d.normalX = nx
  d.normalZ = nz
  d.lastImpact = d.impact = normal
  d.impactLock = 0.205
  d.crash = Math.max(d.crash, force)
  d.springPitch = clamp(d.springPitch - 1.97 * end * force, -2.1, 2.1)
  d.springRoll = clamp(d.springRoll - 2.12 * side * force, -2.33, 2.33)
  d.collisionTurn = clamp(turn, -0.484, 0.484)
  // Keep a handbrake slide controllable when only the rear corner brushes a rail.
  d.slide *= 1 - 0.86 * force
}

export function hit(d: Driver, nx: number, nz: number, penetration: number, elastic = 0.168, kind = 'solid') {
  d.x += nx * penetration
  d.z += nz * penetration
  const vx = Math.sin(d.vel) * d.speed,
    vz = -Math.cos(d.vel) * d.speed
  const closing = -(nx * vx + nz * vz)
  if (closing <= 0) return
  const along = vx * nz - vz * nx
  const rail = kind.includes('rail')
  // Coulomb-style friction acts along the obstacle. A glancing hit only
  // spends a small proportion of its tangential speed.
  const friction = rail ? 0.042 : kind === 'ramp' ? 0.069 : 0.118
  const slide =
    Math.sign(along) * Math.max(0, Math.abs(along) - Math.min(Math.abs(along) * 0.166, closing * friction))
  const rebound = Math.min(rail ? 1.55 : 2.86, closing * elastic * (rail ? 0.83 : 0.53)) * smooth(1.4, 11, closing)
  const outX = nx * rebound + nz * slide,
    outZ = nz * rebound - nx * slide
  const forward = outX * Math.sin(d.h) - outZ * Math.cos(d.h)
  const magnitude = Math.hypot(outX, outZ)
  const sign = forward < 0 ? -1 : 1
  const turn = magnitude > 0.03 ? angle(Math.atan2(outX * sign, -outZ * sign) - d.h) : 0
  // Bleed energy when a nearly perpendicular hit can no longer be resolved
  // with the available tyre slip. This prevents a sideways kick into reverse.
  const excess = Math.max(0, Math.abs(turn) - 0.956)
  const reversing = d.speed * sign < 0
  const speed = reversing ? Math.min(rebound, magnitude) : magnitude * Math.cos(excess)
  d.speed = speed < 0.035 ? 0 : clamp(sign * speed, -16, 90)
  if (closing > 0.012 && Math.abs(d.speed) < 2.8) d.blocked = 0.35
  d.vel = d.h + clamp(turn, -0.956, 0.956)
  impulse(
    d,
    nx,
    nz,
    closing,
    along,
    kind,
    reversing ? 0 : turn * (rail ? 0.89 : 0.691) * smooth(1.25, 8, Math.abs(slide))
  )
}

/** Equal-mass impulse in the moving frame. Return the signed speed transfer
 * along the other car's heading for its lane follower. */
export function carContact(
  d: Driver,
  otherHeading: number,
  otherSpeed: number,
  nx: number,
  nz: number,
  depth: number
) {
  d.x += nx * depth
  d.z += nz * depth
  const vx = Math.sin(d.vel) * d.speed,
    vz = -Math.cos(d.vel) * d.speed
  const sn = Math.sin(otherHeading),
    cs = Math.cos(otherHeading)
  const along = sn * nx - cs * nz
  const closing = otherSpeed * along - vx * nx - vz * nz
  if (closing <= 0) return 0
  const exchange = closing * (0.502 + 0.036 * smooth(2, 21, closing))
  const x = vx + nx * exchange,
    z = vz + nz * exchange
  const fwd = x * Math.sin(d.h) - z * Math.cos(d.h)
  const deflect = angle(Math.atan2(x, -z) + (fwd < 0 ? Math.PI : 0) - d.h)
  const turn = clamp(deflect, -0.814, 0.814)
  d.vel = d.h + turn
  d.speed = clamp(Math.sign(fwd) * Math.hypot(x, z) * Math.cos(deflect - turn), -16, 90)
  const relative = (vx - sn * otherSpeed) * nz - (vz + cs * otherSpeed) * nx
  impulse(d, nx, nz, closing * 0.63, relative, 'vehicle', turn * 0.25 * smooth(2, 12, Math.abs(d.speed)))
  return -exchange * along
}
