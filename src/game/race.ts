import { angle, bearing, clamp, damp, dist, type Point } from '../core/math'
import type { Pose } from '../core/roads'
import { type Race, segmentPose } from './data'
import { carPair, hulls } from '../core/collision'
import { rivalModel } from './data'
import { carContact, toLocal, type Driver } from './drive'

export type Rival = Pose & { speed: number; s: number; lane: number; index: number; finish: number; bump: number }
export type RaceStatus = {
  time: number
  count: number
  gate: number
  progress: number
  place: number
  wrong: number
  outside: number
  missed: boolean
  rivals: Rival[]
  notice: number
  lastSplit: number
}
const speeds = new Map<Race, Float32Array>()
const spacing = 3
function speedProfile(r: Race) {
  if (speeds.has(r)) return speeds.get(r)!
  const samples = Math.ceil(r.path.length / spacing) + 1,
    limit = new Float32Array(samples)
  const base = r.id === 'dust' ? 40.3 : 48.1
  for (let i = 0; i < samples; i++) {
    const s = i * spacing
    const p = r.path.at(s - 11),
      q = r.path.at(s + 11)
    const curve = Math.abs(angle(p.h - q.h)) / 22
    limit[i] = clamp(Math.sqrt(17.9 / Math.max(curve, 0.0001)), 15, base)
  }
  for (let i = samples - 2; i >= 0; i--)
    limit[i] = Math.min(limit[i], Math.sqrt(limit[i + 1] ** 2 + 2 * spacing * 13.6))
  speeds.set(r, limit)
  return limit
}
export function createRace(r: Race): RaceStatus {
  const rivals: Rival[] = []
  for (let i = 0; i < (r.solo ? 0 : 5); i++) {
    const lane = i % 2 === 0 ? -2.58 : 2.58,
      s = -i * 3.82 - 1.56
    rivals.push({ ...segmentPose(r.path, s, lane), index: i, s, lane, speed: 0, finish: 0, bump: 0 })
  }
  return {
    time: 0,
    count: 3.25,
    gate: 0,
    place: r.solo ? 1 : 6,
    progress: -21,
    wrong: 0,
    outside: 0,
    missed: false,
    rivals,
    notice: 0,
    lastSplit: 0,
  }
}
export function resetPose(r: Race, run: RaceStatus) {
  const last = r.gates[run.gate - 1] ?? 0
  return r.path.at(clamp(run.progress - 4, last, r.gates[run.gate] - 24), 1.11)
}
export function nextGate(r: Race, run: RaceStatus) {
  return r.path.at(r.gates[run.gate] ?? r.path.length)
}
function updateRival(
  r: Race,
  run: RaceStatus,
  bot: Rival,
  d: Driver,
  dt: number,
  difficulty: number,
  model: number
) {
  const id = bot.index
  const profile = speedProfile(r)
  const pace = [0.682, 0.852, 1.033][difficulty] * (1.017 - id * 0.034)
  let target = profile[clamp(Math.round(bot.s / spacing), 0, profile.length - 1)] * pace
  const base = (id % 2 ? 1 : -1) * (2.399 + 0.672 * Math.sin(bot.s * 0.016 + id * 4.21))
  let lane = base
  for (const other of run.rivals) {
    if (other === bot || Math.abs(bot.lane - other.lane) > 2.81) continue
    const delta = other.s - bot.s
    if (delta > 0 && delta < 8.96) {
      lane = bot.lane > other.lane ? 3.613 : -3.613
      target = Math.min(target, other.speed + delta - 6)
    }
  }
  bot.bump = damp(bot.bump, 0, 2.1, dt)
  const stagger = r.id === 'dust' ? 3.28 : 4.11
  // Make passing room before the contact solver has to separate the chassis.
  if (dist(d, bot) < 11 && d.air < 1.7) {
    const p = toLocal(bot, d)
    if (Math.abs(p.side) < 3.18 && Math.abs(p.along) < 8.25) {
      const sign = Math.abs(p.side) < 0.27 ? Math.sign(base) : -Math.sign(p.side)
      lane = clamp(bot.lane + sign * (3.22 - Math.abs(p.side)), -stagger, stagger)
      if (p.along > 2.31 && Math.abs(p.side) < 1.974)
        target = Math.min(target, Math.max(0, d.speed * Math.cos(d.vel - bot.h)) + p.along - 4)
    }
  }
  bot.lane = damp(bot.lane, clamp(lane + bot.bump, -stagger, stagger), 3.616, dt)
  const velocity = clamp((target - bot.speed) * 2, -18, (11.11 - id * 0.697) * pace)
  bot.speed = Math.max(1, bot.speed + velocity * dt)
  bot.s += bot.speed * dt
  if (bot.s >= r.path.length && !bot.finish) bot.finish = run.time
  const q = segmentPose(r.path, bot.s, bot.lane)
  const f = segmentPose(r.path, bot.s + 3.75, bot.lane)
  bot.x = q.x
  bot.z = q.z
  bot.h += angle(bearing(q, f) - bot.h) * (1 - Math.exp(-dt * 17.2))
  if (dist(d, bot) < 5.814 && d.air < 1.77) {
    const local = toLocal(bot, d)
    const push = carPair(d, hulls[model], bot, hulls[rivalModel[id]])
    if (push) {
      const { nx, nz, depth: depenetrate } = push
      const side = local.side > 0 ? 1 : -1
      bot.bump = clamp(bot.bump - side * depenetrate * 6, -3.39, 3.39)
      const deltaSpeed = carContact(d, bot.h, bot.speed, nx, nz, depenetrate + 0.001)
      bot.speed = clamp(bot.speed + deltaSpeed, 0, 63)
      bot.lane = clamp(bot.lane - side * depenetrate * 0.187, -stagger, stagger)
    }
  }
}

export function raceStep(
  r: Race,
  run: RaceStatus,
  d: Driver,
  prev: Point,
  dt: number,
  difficulty: number,
  model = 2
) {
  run.time = Math.round((run.time + dt) * 100000) / 100000
  run.notice = Math.max(0, run.notice - dt)
  for (const rival of run.rivals) updateRival(r, run, rival, d, dt, difficulty, model)
  const min = r.gates[run.gate - 1] ?? 0,
    max = r.gates[run.gate]
  const q = r.path.closest(d, Math.max(0, min - 26), max + 48)
  const gate = nextGate(r, run)
  const delta = toLocal(gate, d)
  const passed =
    (Math.abs(delta.side) < 11.154 && delta.along >= 0 && toLocal(gate, prev).along < 0) ||
    (dist(d, gate) < 7.65 && q.s > max - 1.5 && Math.cos(d.vel - gate.h) * d.speed > 0)
  run.progress = clamp(q.s, Math.max(0, min - 18), max)
  if (run.gate === 0 && q.s < 0.1) run.progress = toLocal(r.spawn, d).along
  if (passed) {
    run.gate++
    run.notice = 1.48
    run.lastSplit = run.time
    run.progress = max
  }
  run.missed = !passed && delta.along > 9 && q.s >= max - 4
  run.outside = q.error > 28 || run.missed ? run.outside + dt : 0
  run.wrong = Math.cos(d.h - q.h) * d.speed < -2.6 && run.progress > 1 ? run.wrong + dt : 0
  run.place = 1 + run.rivals.filter(a => a.s > run.progress).length
}
