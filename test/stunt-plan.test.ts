import test from 'node:test'
import assert from 'node:assert/strict'
import { angle, bearing, clamp, dist } from '../src/core/math'
import { nearestRoad } from '../src/core/roads'
import { carSpecs } from '../src/game/data'
import { neutral } from '../src/game/drive'
import { Simulation } from '../src/game/sim'
import { approach, planStunt, stunts, zones, type StuntPlan } from '../src/game/stunts'

const map = new Simulation().map
const directions = [1, -1] as const

test('Stunt plans connect the spawn, entry and finish without changing the source paths', () => {
  for (const stunt of stunts) {
    const forward = planStunt(stunt)
    assert.deepEqual(approach(stunt), forward.spawn)
    for (const dir of directions) {
      const { direction, spawn, entry, finish, approachPath: path } = planStunt(stunt, dir)
      const label = stunt.name + ' / ' + dir
      assert.equal(direction, stunt.group === 'ramps' ? 1 : dir, label)
      assert.ok(dist(path.at(0), spawn) < 0.001 && dist(path.at(path.length), finish) < 0.001, label)
      assert.ok(Math.cos(path.at(0).h - spawn.h) > 0.99, label)
      if (stunt.group === 'ramps') {
        assert.equal(path.points.length, 2, label)
        assert.deepEqual(spawn, forward.spawn, label)
        assert.ok(dist(finish, stunt.pose) < 0.001, label)
        continue
      }
      const approachLength = path.closest(entry).s
      assert.ok(approachLength > (stunt.group === 'traps' ? 110 : 30), label)
      assert.ok(
        path.points.every((p, i) => !i || (p.s > path.points[i - 1].s && p.s - path.points[i - 1].s < 4)),
        label
      )
      const road = nearestRoad(spawn)
      if (road.road.region === 3) assert.ok(road.side * direction < 0, label)
      if (stunt.group === 'traps') {
        assert.ok(dist(finish, stunt.pose) < 0.001, label)
      } else {
        const zone = zones[stunt.i].path
        assert.ok(dist(entry, zone.at(dir === 1 ? 0 : zone.length)) < 0.001, label)
        assert.ok(dist(finish, zone.at(dir === 1 ? zone.length : 0)) < 0.001, label)
        assert.ok(Math.abs(path.length - approachLength - zone.length) < 0.001, label)
      }
    }
  }
})

// Use the same physics, static obstacles and scoring as free driving. Moving traffic
// is omitted so an unrelated car cannot change the result of a run-up test.
function attempt(plan: StuntPlan, model: number) {
  const { stunt, direction, spawn, approachPath: path } = plan
  const s = new Simulation(undefined, map)
  s.locals = []
  s.save.model = model
  s.teleport(spawn)
  const label = [stunt.name, direction, carSpecs[model].name].join(' / ')
  let hits = 0
  s.fx = cue => {
    if (cue === 'crash' || cue === 'reset') hits++
  }
  const trap = stunt.group === 'traps'
  const avenue = trap && nearestRoad(stunt.pose).road.id === '秋枫'
  const target = trap ? (avenue ? 68 : (stunt.targets[1] + 7) / 3.6) : 20
  for (let i = 0; i < 3000 && !s.save[stunt.group][stunt.i]; i++) {
    const input = neutral()
    if (stunt.group === 'ramps') {
      input.throttle = 1
    } else {
      const d = s.car,
        q = path.closest(d)
      const aim = path.at(q.s + clamp(5 + 0.52 * d.speed, 8, 20))
      const correction = angle(bearing(d, aim) - d.h) - 0.56 * d.slip - 0.058 * d.yaw
      input.steer = clamp(correction * 2.69, -1, 1)
      input.throttle = clamp((target - d.speed + 0.6) * 0.62)
      input.brake = clamp((d.speed - target - 0.7) * 0.2)
      input.boost = trap && d.speed < target - 1
      if (s.zone) {
        assert.equal(s.zone.direction, direction, label)
        const phase = s.zone.clock % 1.78
        if (phase > 0.25 && phase < 0.585 && path.length - q.s > 22) {
          input.handbrake = true
          input.steer = angle(path.at(q.s + 12).h - q.h) > 0 ? 1 : -1
        }
      }
    }
    s.tick(input)
    if (trap) assert.equal(s.car.ramp, -1, label)
  }
  assert.equal(hits, 0, label)
  const score = s.save[stunt.group][stunt.i]
  assert.ok(score >= stunt.targets[avenue ? 2 : trap ? 1 : 0], label + ' scored ' + score)
}

for (const group of ['ramps', 'traps', 'drifts'] as const) {
  test('All four cars can score on every supported approach for ' + group, () => {
    for (const stunt of stunts.filter(t => t.group === group))
      for (const direction of group === 'ramps' ? ([1] as const) : directions)
        for (const model of carSpecs.keys()) attempt(planStunt(stunt, direction), model)
  })
}
