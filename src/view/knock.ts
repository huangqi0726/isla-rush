import * as T from 'three/webgpu'
import { clamp, smooth } from '../core/math'
import { ground } from '../core/land'
import type { Knock } from '../game/knock'
import type { Batch } from './kit'

const axis = new T.Vector3(),
  size = new T.Vector3(),
  turn = new T.Matrix4(),
  result = new T.Matrix4()
const settleTime = 3.9

// Deterministic transforms allow lights, painted surfaces, projected shade and
// the rewound scene to follow the same impact without any rigid-body allocation.
export function knockMatrix(event: Knock, age: number, base: T.Matrix4, shadow = false) {
  const { item, x, z, strength: f } = event
  const { motion, prop: p } = item
  const t = Math.max(0, age)
  if (t >= settleTime) return result.makeScale(0.001, 0.001, 0.001).setPosition(p.x, p.y - 5, p.z)
  if (t === 0) return result.copy(base)
  const rooted = motion === 'bend' || motion === 'topple'
  const light = motion === 'scatter',
    round = motion === 'roll'
  // The roof reaches a struck pole within a few metres. At motorway speed
  // the pole must fold much earlier than an object pushed at walking pace.
  const duration = rooted
    ? clamp(2.85 / event.speed, 0.054, 0.385)
    : (round ? 1.35 : light ? 0.695 : 0.62) + f * 0.23
  const v = clamp(t / duration)
  const ease = rooted || round ? v * (2 - v) : 1 - (1 - v) ** 3
  const distance =
    ease *
    (rooted
      ? motion === 'bend'
        ? 0.32
        : 0.54 + f * 0.64
      : (round ? 2.15 : 1.32) + (light ? 9.2 : round ? 6.8 : 4.51) * f)
  const sweep = rooted ? 0 : event.side * (round ? 1.74 : 2.71) * smooth(0, 18, event.speed) * ease
  const px = p.x + x * distance - z * sweep,
    pz = p.z + z * distance + x * sweep
  const floor = ground(px, pz) + (p.y - ground(p.x, p.z)) * (1 - ease)
  const spin = Math.sin(item.id * 4.37)
  const hop = Math.max(0, Math.sin(v * Math.PI * 1.499)) * (rooted ? 0 : light ? 0.46 + f * 1.51 : 0.07 + f * 0.48)
  const bounce = Math.abs(Math.sin(v * Math.PI * 3)) * Math.max(0, 1 - v) * 0.31 * f
  const fade = smooth(settleTime, 2.94, t)
  if (shadow) {
    return result
      .copy(base)
      .scale(size.setScalar(fade * (1 - 0.41 * clamp(hop))))
      .setPosition(px, floor + 0.09, pz)
  }
  const lean = rooted
    ? 1.51 * smooth(0, 0.9, v) - bounce
    : round
      ? distance / Math.max(0.52, item.shape.radius * 0.67)
      : light
        ? ease * (1.43 + (f > 0.43 ? Math.PI * 2 : 0))
        : ease * (0.37 + f * 0.52) + bounce
  const lift = round
    ? Math.abs(Math.sin(0.5 * lean)) * Math.min(0.9, item.shape.radius * 0.79) * p.s
    : rooted
      ? 0
      : Math.sin(Math.min(1.56, Math.abs(lean))) * Math.min(0.44, item.shape.radius * 0.46)
  axis.set(z, 0, -x)
  result.makeRotationAxis(axis, lean)
  if (!rooted) result.multiply(turn.makeRotationY(spin * ease * (light ? 4.6 : round ? 0.44 : 1.04)))
  return result
    .multiply(base)
    .scale(size.setScalar(fade))
    .setPosition(px, floor + (hop + lift) * fade, pz)
}

// Mixed batches keep their original slot order. Only upload changing slots,
// including the last restoration frame after a teleport or a rewind.
export function animateLoose(
  batches: Batch[],
  shade: Batch | undefined,
  knocked: ReadonlyMap<number, Knock>,
  now: number
) {
  for (const batch of batches) {
    let first = Infinity,
      last = -1
    for (const it of batch.visible) {
      const event = knocked.get(it.id!)
      if (!event && !it.displaced) continue
      const settled = !!event && now - event.at >= settleTime
      if (settled && it.settled) continue
      const slot = it.slot!
      batch.mesh.setMatrixAt(slot, event ? knockMatrix(event, now - event.at, it.m, batch === shade) : it.m)
      it.displaced = !!event
      it.settled = settled
      first = Math.min(first, slot)
      last = Math.max(last, slot)
    }
    batch.upload(first, last)
  }
}
