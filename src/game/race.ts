import { angle, clamp, damp, type Point } from '../core/math'
import type { Pose } from '../core/roads'
import { type Race, segmentPose } from './data'
import { carPair, hulls } from '../core/collision'
import { carContact, toLocal, type Driver } from './drive'
import { racingLine } from './pace'

export type Rival = Pose & {
  speed: number
  s: number
  lane: number
  index: number
  model: number
  finish: number
  bump: number
  braking?: boolean
  hand?: number
  laneSpeed?: number
}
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
const gridStart = -21.49
export function createRace(r: Race, solo = !!r.solo): RaceStatus {
  const rivals: Rival[] = []
  // Build the route while entering the event, before the first live driving tick.
  if (!solo) {
    racingLine(r.path)
    for (const [index, model] of r.grid.entries()) {
      const lane = index % 2 === 0 ? -2.58 : 2.58,
        s = -index * 3.82 - 1.56
      rivals.push({ ...segmentPose(r.path, s, lane), index, model, s, lane, speed: 0, finish: 0, bump: 0 })
    }
  }
  return {
    time: 0,
    count: 3.25,
    gate: 0,
    place: 1 + rivals.length,
    progress: gridStart,
    wrong: 0,
    outside: 0,
    missed: false,
    rivals,
    notice: 0,
    lastSplit: 0,
  }
}
export function resetPose(r: Race, run: RaceStatus) {
  const last = r.gates[run.gate - 1] ?? gridStart
  const next = r.gates[run.gate] ?? r.path.length
  const s = clamp(run.progress - 4, last, next - 24)
  const gridLane = run.rivals.length ? 2.58 : 0
  const preferred = s < 0 || !run.rivals.length ? gridLane : 1.11
  // Keep the run-up before the start line. Try other lanes, then move back
  // through the pack until there is space for even the longest vehicle.
  for (let back = 0; back <= 36; back += 6) {
    for (const lane of [preferred, -3.55, 3.55, 0]) {
      const p = segmentPose(r.path, Math.max(gridStart, s - back), lane)
      if (run.rivals.every(a => a.finish || !carPair(p, hulls[2], a, hulls[a.model]))) return p
    }
  }
  return segmentPose(r.path, gridStart, gridLane)
}
export function nextGate(r: Race, run: RaceStatus) {
  return r.path.at(r.gates[run.gate] ?? r.path.length)
}
function follow(speed: number, gap: number, clearance = 7.3) {
  const safe = Math.sqrt(Math.max(0, speed ** 2 + 2 * 15 * (gap - clearance)))
  return Math.max(speed * 0.58, safe)
}
function within(a: Point, b: Point, radius: number) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < radius * radius
}
function updateRival(
  r: Race,
  run: RaceStatus,
  bot: Rival,
  d: Driver,
  dt: number,
  difficulty: number,
  model: number,
  playerLane: number
) {
  if (bot.finish) {
    // Brief visible run-out. A finisher has left the race and cannot hit anyone.
    if (run.time - bot.finish < 0.165) {
      bot.s += bot.speed * dt
      Object.assign(bot, segmentPose(r.path, bot.s, bot.lane))
    }
    return
  }
  const line = racingLine(r.path)
  const plan = line.pace(bot.s, bot.speed, bot.model, difficulty)
  let target = plan.target
  const local = within(d, bot, 65) && d.air < 1.77 ? toLocal(bot, d) : null
  const gap = local && Math.abs(run.progress - bot.s) < 65 ? run.progress - bot.s : (local?.along ?? Infinity)
  const speed = local ? Math.max(0, d.speed * Math.cos(d.vel - bot.h)) : 0
  const side = local && Math.abs(run.progress - bot.s) >= 65 ? local.side + bot.lane : playerLane
  bot.hand ??= bot.index % 2 ? 1 : -1
  const hand = bot.hand
  // A faster car commits to the open side. Check the blind spot as well as
  // the entry gap so two cars never both dive into the same gap.
  let canPass =
    bot.speed > 7 &&
    plan.headway < 14 &&
    Math.abs(bot.lane - 2.7 * hand) < 1.4 &&
    !(Math.abs(gap) < 20 && side * hand < 0.7)
  let blocked = false
  let low = -plan.edge,
    high = plan.edge
  for (const a of run.rivals) {
    if (a === bot || a.finish) continue
    const delta = a.s - bot.s
    const width = bot.lane - a.lane
    if (canPass) {
      if (Math.abs(delta) < 13 && (a.hand === -hand || a.lane * hand < 0.65)) canPass = false
      else if (
        delta > 0 &&
        delta < 14 + Math.max(0, bot.speed - a.speed) &&
        Math.abs(width) < 3.15 &&
        plan.target > a.speed + 1.5
      )
        blocked = true
    }
    if (Math.abs(delta) < 8 && Math.abs(width) > 2.7) {
      if (bot.lane > a.lane) low = Math.max(low, a.lane + 3.35)
      else high = Math.min(high, a.lane - 3.35)
    }
    if (delta <= 0) continue
    const closing = (bot.laneSpeed ?? 0) - (a.laneSpeed ?? 0)
    const merging = Math.abs(width) < 3.15 || Math.abs(width + 0.45 * closing) < 3.15
    const headway = merging ? plan.headway : plan.singleFile
    if (headway > 0) target = Math.min(target, follow(a.speed, delta, headway))
  }
  if (canPass && blocked) bot.hand = -hand
  let lane = bot.hand * 2.7 + clamp(plan.bend * 26, -0.55, 0.55)
  // Leave a passing corridor when the player approaches from behind. If the
  // player is ahead and stops, take the wider side before resorting to braking.
  if (local && gap > -12 - Math.max(0, speed - bot.speed) && gap < 16 + Math.max(0, bot.speed - speed) * 1.4) {
    const clearance = hulls[model].width + hulls[bot.model].width + 0.84
    let sign = Math.abs(bot.lane - side) < 1.05 || plan.headway > 13 ? bot.hand : Math.sign(bot.lane - side)
    if (
      gap > 6 &&
      side * sign > plan.edge - clearance + 0.6 &&
      (Math.abs(d.speed) < 4 || (Math.abs(d.speed) < bot.speed - 3 && plan.headway < 13))
    )
      sign = -sign
    if (sign > 0) lane = Math.max(lane, side + clearance)
    else lane = Math.min(lane, side - clearance)
    if (gap > 0 && Math.abs(bot.lane - side) < clearance - 0.52) target = Math.min(target, follow(speed, gap))
  }
  bot.bump = damp(bot.bump, 0, 2.1, dt)
  const desired = clamp(clamp(lane + bot.bump, low, high), -plan.edge, plan.edge)
  const rate = Math.min(5.6, bot.speed * 0.4 + 0.75)
  const steer = clamp((desired - bot.lane) * 4, -rate, rate)
  bot.laneSpeed = steer
  bot.lane += steer * dt
  const velocity = clamp((target - bot.speed) / dt, -20, plan.accel)
  bot.braking = velocity < -2
  bot.speed = Math.max(0, bot.speed + velocity * dt)
  bot.s += bot.speed * dt
  const q = line.pose(bot.s, bot.lane)
  bot.x = q.x
  bot.z = q.z
  const yaw = angle(q.h + Math.atan2(steer, Math.max(14, bot.speed)) - bot.h)
  bot.h += clamp(yaw * (1 - Math.exp(-dt * 17.2)), -2.7 * dt, 2.7 * dt)
  if (bot.s >= r.path.length) {
    bot.finish = run.time - (bot.speed ? (bot.s - r.path.length) / bot.speed : 0)
    return
  }
  if (local && within(d, bot, 5.9)) {
    const push = carPair(d, hulls[model], bot, hulls[bot.model])
    if (push) {
      const { nx, nz, depth: depenetrate } = push
      const lateral = Math.cos(bot.h) * nx + Math.sin(bot.h) * nz
      bot.bump = clamp(bot.bump - lateral * depenetrate * 6, -3.39, 3.39)
      const deltaSpeed = carContact(d, bot.h, bot.speed, nx, nz, depenetrate + 0.001)
      bot.speed = clamp(bot.speed + deltaSpeed, 0, 63)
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
  if (dt <= 0 || run.gate >= r.gates.length) return
  run.time = Math.round((run.time + dt) * 100000) / 100000
  run.notice = Math.max(0, run.notice - dt)
  if (run.rivals.length) {
    const playerLane = toLocal(r.path.at(run.progress), d).side
    for (const rival of run.rivals) updateRival(r, run, rival, d, dt, difficulty, model, playerLane)
  }
  const min = r.gates[run.gate - 1] ?? 0,
    max = r.gates[run.gate]
  const q = r.path.closest(d, Math.max(0, min - 26), max + 48)
  const gate = nextGate(r, run)
  const delta = toLocal(gate, d),
    before = toLocal(gate, prev)
  const final = run.gate === r.gates.length - 1
  const passed =
    (Math.abs(delta.side) < 11.154 && delta.along >= 0 && before.along <= 0 && delta.along > before.along) ||
    (!final && within(d, gate, 7.65) && q.s > max - 1.5 && Math.cos(d.vel - gate.h) * d.speed > 0)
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
  if (passed && final) {
    // Compare both centres at the line within this tick, preserving the fixed
    // race clock used by ghost samples and split times. Exact ties favour the player.
    const finish = run.time - (dt * delta.along) / (delta.along - before.along)
    run.place = 1 + run.rivals.filter(a => a.finish && a.finish < finish - 1e-8).length
  } else {
    // Early checkpoint credit must not briefly move the car ahead of its
    // actual centre. Hold the displayed order while side by side within 10 cm.
    const progress = passed ? Math.min(run.progress, q.s) : run.progress
    let position = 1,
      tied = 0
    for (const a of run.rivals) {
      if (a.finish || a.s > progress + 0.1) position++
      else if (a.s >= progress - 0.1) tied++
    }
    run.place = clamp(run.place, position, position + tied)
  }
}
