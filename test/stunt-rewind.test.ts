import test from 'node:test'
import assert from 'node:assert/strict'
import { dist } from '../src/core/math'
import { roadById } from '../src/core/roads'
import { gateways } from '../src/game/data'
import { driver, neutral, toLocal, type Input } from '../src/game/drive'
import { Simulation } from '../src/game/sim'
import { planStunt, stunts, zones } from '../src/game/stunts'

const map = new Simulation().map
const avenue = stunts.find(t => t.name === '中央大道')!
const palms = stunts.find(t => t.name === '飞越椰林')!
const gas = { throttle: 1 }
const rewind = { rewind: true }

function fresh() {
  const s = new Simulation(undefined, map)
  s.locals = []
  s.save.visited.fill(true)
  s.save.boards.fill(true)
  return s
}
function step(s: Simulation, count: number, change: Partial<Input>) {
  const input = { ...neutral(), ...change }
  for (let i = 0; i < count; i++) s.tick(input)
}
function finish(s: Simulation, boost = false) {
  for (let i = 0; i < 800 && !s.attempt; i++) s.tick({ ...neutral(), ...gas, boost })
  assert.ok(s.attempt && !s.attempt.interrupted)
  return s.attempt
}

test('Rewinding a completed speed run restores its direction and accepts the faster crossing inside four seconds', () => {
  for (const direction of [1, -1] as const) {
    const s = fresh()
    s.save.model = 0
    s.stuntRoute(avenue, direction, true)
    const plan = s.nav!.plan!
    const first = finish(s)
    const crossed = s.elapsed
    step(s, 10, gas)
    step(s, 75, rewind)
    assert.ok(toLocal(plan.finish, s.car).along < -30)
    assert.equal(s.attempt, null)
    assert.equal(s.nav?.plan, plan)
    assert.equal(s.nav?.route, plan.approachPath)
    const second = finish(s, true)
    assert.ok(s.elapsed - crossed < 4)
    assert.equal(second.direction, direction)
    assert.equal(second.previous, first.value)
    assert.ok(second.value > first.value)
    assert.equal(s.save.traps[avenue.i], second.value)
    assert.equal(s.nav, null)
  }
})

test('A free-drive trap keeps its near-line debounce, then re-arms after backing up far enough', () => {
  const s = fresh()
  s.teleport(planStunt(avenue).spawn)
  const first = finish(s)
  const xp = s.save.xp,
    crossed = s.elapsed
  step(s, 6, rewind)
  assert.ok(toLocal(avenue.pose, s.car).along < 0 && dist(avenue.pose, s.car) < 30)
  step(s, 27, gas)
  assert.ok(toLocal(avenue.pose, s.car).along > 0)
  assert.equal(s.attempt, null)
  assert.equal(s.save.xp, xp)
  step(s, 65, rewind)
  assert.ok(toLocal(avenue.pose, s.car).along < -30 && !s.nav)
  const second = finish(s, true)
  assert.ok(s.elapsed - crossed < 4 && second.value > first.value)
})

test('Rewind restores the staging phase before the run-up rather than a mutated route', () => {
  const s = fresh()
  const start = roadById.秋枫.at(28, -1.1)
  s.teleport(start)
  s.stuntRoute(avenue)
  const original = s.nav!.route,
    plan = s.nav!.plan!
  assert.notEqual(original, plan.approachPath)
  for (let i = 0; i < 500 && s.nav?.route === original; i++) s.tick({ ...neutral(), ...gas })
  assert.equal(s.nav?.route, plan.approachPath)
  step(s, 41, rewind)
  assert.equal(s.nav?.route, original)
  assert.equal(s.nav?.point, plan.spawn)
})

test('Rewind never reinstates a completed stunt over a manual pin, another run or a cancelled route', () => {
  for (const choice of ['pin', 'reversed stunt', 'cancelled'] as const) {
    const s = fresh()
    s.stuntRoute(avenue, 1, true)
    finish(s)
    if (choice === 'pin') s.setWaypoint(gateways[5], '高原')
    else if (choice === 'reversed stunt') s.stuntRoute(avenue, -1)
    else s.nav = null
    const selected = s.nav
    step(s, 72, rewind)
    assert.equal(s.nav, selected, choice)
    assert.equal(s.attempt, null)
  }
})

test('Rewinding a reverse drift exit restores the run, points and route without a second record payout', () => {
  const s = fresh()
  const drift = stunts.find(t => t.group === 'drifts')!
  s.stuntRoute(drift, -1, true)
  const route = s.nav!.route
  s.car = driver(route.at(route.length - 2))
  s.car.speed = 20
  s.zone = { zone: drift.i, direction: -1, high: zones[drift.i].path.length - 2, points: 241, clock: 12 }
  const first = finish(s)
  const xp = s.save.xp
  step(s, 8, rewind)
  assert.equal(s.nav?.route, route)
  assert.equal(s.zone?.direction, -1)
  assert.equal(s.zone?.points, first.value)
  assert.equal(finish(s).value, first.value)
  assert.equal(s.save.xp, xp)
})

test('Replaying the same run-up cannot bank a second jump, but an explicit retry is a fresh attempt', () => {
  for (const guided of [false, true]) {
    const s = fresh()
    if (guided) s.stuntRoute(palms, 1, true)
    else s.teleport(planStunt(palms).spawn)
    const first = finish(s)
    step(s, 242, { brake: 1 })
    const xp = s.save.xp,
      metres = s.save.metres
    for (const ticks of [115, 152, 180]) {
      step(s, ticks, rewind)
      assert.equal(!!s.car.flight, ticks === 115)
      assert.equal(s.nav?.plan?.stunt, guided ? palms : undefined)
      const replay = finish(s)
      assert.equal(replay.value, first.value)
      step(s, 242, { brake: 1 })
      assert.equal(s.save.xp, xp)
      assert.ok(Math.abs(s.save.metres - metres) < 0.01)
    }
    s.retryStunt()
    const freshJump = finish(s)
    step(s, 242, { brake: 1 })
    assert.equal(freshJump.value, first.value)
    assert.equal(s.save.xp, xp + first.value * 3)
  }
})

test('Rewinding before a landing combo is deposited keeps the record and pays the combo once', () => {
  const s = fresh()
  s.stuntRoute(palms, 1, true)
  const first = finish(s)
  const xp = s.save.xp
  assert.equal(s.combo, first.value * 3)
  step(s, 21, rewind)
  assert.equal(s.car.flight, 1)
  assert.equal(s.save.ramps[palms.i], first.value)
  finish(s)
  step(s, 242, { brake: 1 })
  assert.equal(s.save.xp, xp + first.value * 3)
})
