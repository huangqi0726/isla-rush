import test from 'node:test'
import assert from 'node:assert/strict'
import { wildPlaces } from '../src/core/backcountry'
import { hulls } from '../src/core/collision'
import { angle, bearing, clamp, dist } from '../src/core/math'
import { crater, springs, tideHere } from '../src/core/outer-islands'
import { landmarks } from '../src/core/places'
import { rimRadius } from '../src/core/rim'
import { nearestRoad, roadById, roads } from '../src/core/roads'
import { REGIONS } from '../src/core/world'
import { hours } from '../src/game/climate'
import { gateways, races } from '../src/game/data'
import { discoverNext, explore, surveyed, type Explored } from '../src/game/discovery'
import { driver, neutral, type Input } from '../src/game/drive'
import { defaultSave, parseSave } from '../src/game/save'
import { Simulation } from '../src/game/sim'
import { stunts, zones } from '../src/game/stunts'
import { pilot } from './pilot'

const world = new Simulation()
const fresh = () => new Simulation(defaultSave(), world.map)
const sprint = races.findIndex(r => r.id === 'sunset')
function step(s: Simulation, count: number, input: Partial<Input> = {}) {
  const controls = { ...neutral(), ...input }
  for (let i = 0; i < count; i++) s.tick(controls)
}
function waitForStart(s: Simulation) {
  for (let i = 0; i < 400 && s.run!.count > 0; i++) s.tick(neutral())
  assert.equal(s.run!.count, 0)
}
async function finish(s: Simulation) {
  for (let i = 0; i < 12000 && !s.results; i++) s.tick(pilot(s))
  assert.ok(s.results)
  assert.equal(s.run!.gate, s.race!.gates.length)
  assert.equal(s.panel, 'results')
  await Promise.resolve()
  return s.results
}

test('clean trials update only the same-car ghost, while a normal race still pays medals and XP', async () => {
  const s = fresh(),
    race = races[sprint]
  await s.personal.load()
  s.save.model = 1
  const original = structuredClone(s.save)
  s.startRace(sprint, true)
  assert.ok(s.trial && s.recording && !s.referenceGhost)
  assert.equal(s.run!.rivals.length, 0)
  waitForStart(s)
  // Delay the first launch to obtain a real, beatable reference without editing the clock.
  step(s, 200)
  const first = await finish(s)
  assert.ok(first.best && !first.stars && !first.xp)
  const old = s.personal.get(race, 1)!
  assert.equal(old.time, first.time)
  assert.equal(old.ghost.end, first.time)
  assert.equal(old.splits.length, race.gates.length)
  assert.equal(s.sectorTimes.length, 3)
  assert.ok(s.sectorTimes.every((t, i) => t > 0 && Math.abs(t - old.sectors[i]) < 1e-6))
  assert.ok(Math.abs(s.sectorTimes.reduce((a, b) => a + b, 0) - first.time) < 1e-6)

  s.retry()
  assert.ok(s.trial && !s.trial.assisted && s.run!.count > 0)
  assert.equal(s.referenceGhost, old.ghost)
  assert.deepEqual(s.sectorTimes, [0, 0, 0])
  const fast = await finish(s)
  const best = s.personal.get(race, 1)!
  assert.ok(fast.best && fast.time < first.time)
  assert.equal(best.time, fast.time)
  assert.equal(s.trial.previous, old)
  s.retry()
  waitForStart(s)
  step(s, 100)
  const slower = await finish(s)
  assert.ok(!slower.best && slower.time > fast.time)
  assert.equal(s.personal.get(race, 1), best)
  assert.deepEqual(s.save, original)

  s.back()
  s.swapCar(0)
  s.startRace(sprint, true)
  assert.equal(s.referenceGhost, null)
  assert.equal(s.personal.get(race, 0), null)
  s.finishFree()
  s.swapCar(1)
  s.startRace(sprint)
  assert.ok(!s.trial && !s.recording && !s.referenceGhost)
  assert.equal(s.run!.rivals.length, 5)
  const normal = await finish(s)
  assert.ok(normal.stars > 0 && normal.xp > 0)
  assert.equal(s.save.times[sprint], normal.time)
  assert.equal(s.save.medals[sprint], normal.stars)
  assert.equal(s.personal.get(race, 1), best)
})

test('the original timed event and personal trials keep independent reference laps', async () => {
  const s = fresh(),
    id = races.findIndex(r => r.solo)
  s.startRace(id)
  await finish(s)
  const reference = s.save.ghost
  assert.ok(reference)
  s.startRace(id, true)
  assert.equal(s.referenceGhost, null)
  await finish(s)
  assert.ok(s.personal.get(races[id], s.save.model))
  assert.equal(s.save.ghost, reference)
  s.startRace(id)
  assert.equal(s.referenceGhost, reference)
})

test('rewinding a sector or resetting the car disqualifies even a faster trial', async () => {
  const s = fresh()
  s.startRace(sprint, true)
  waitForStart(s)
  step(s, 400)
  const clean = await finish(s)
  const reference = s.personal.get(races[sprint], s.save.model)
  assert.ok(reference)
  for (const assist of ['rewind', 'reset']) {
    s.retry()
    assert.ok(s.trial && !s.trial.assisted)
    waitForStart(s)
    if (assist === 'rewind') {
      const firstGate = s.trial.gates[0]
      for (let i = 0; i < 3000 && s.run!.gate <= firstGate; i++) s.tick(pilot(s))
      assert.equal(s.run!.gate, firstGate + 1)
      assert.deepEqual(s.sectorTimes, [s.run!.lastSplit, 0, 0])
      const oldSamples = s.recording!.points.length
      step(s, 90, { rewind: true })
      assert.ok(s.rewind && s.run!.gate <= firstGate)
      assert.equal(s.recording!.splits.length, s.run!.gate)
      assert.ok(s.recording!.points.length < oldSamples)
      assert.deepEqual(s.sectorTimes, [0, 0, 0])
    } else {
      s.tick(pilot(s))
      s.reset()
    }
    assert.ok(s.trial.assisted)
    const result = await finish(s)
    assert.ok(result.time < clean.time && !result.best, assist)
    assert.equal(s.personal.get(races[sprint], s.save.model), reference)
  }
})

test('trial retries keep a dry midday and leaving restores the running clock and road wetness', async () => {
  const s = fresh()
  Object.assign(s.save.prefs, { light: 3, weather: 7, flow: 2 })
  s.leaveCamp()
  step(s, 150)
  const before = s.climate.snapshot()
  assert.ok(before.wet > 0 && before.wet < 1)
  s.startRace(sprint, true)
  step(s, 570, { throttle: 1 })
  s.retry()
  await finish(s)
  assert.equal(s.climate.hour, hours[1])
  assert.equal(s.climate.condition, 1)
  assert.equal(s.climate.wet, 0)
  s.back()
  assert.equal(s.trial, null)
  assert.equal(s.climate.condition, before.condition)
  assert.equal(s.climate.hour, before.hour)
  assert.equal(s.climate.elapsed, before.elapsed)
  assert.equal(s.climate.wet, before.wet)
  s.tick(neutral())
  assert.ok(s.climate.hour > before.hour && s.climate.wet > before.wet)
})

test('legacy saves start with no road coverage and malformed section IDs are discarded', () => {
  const legacy = { version: 1, xp: 5231, medals: [3, 2], times: [35.1, 119.2], stamps: [1, 3, 2, 2, 1], charm: 6 }
  const migrated = parseSave(JSON.stringify(legacy))
  assert.deepEqual(migrated.explored, {})
  assert.equal(migrated.xp, legacy.xp)
  assert.deepEqual(migrated.times.slice(0, 2), legacy.times)
  assert.equal(migrated.times.length, races.length)
  assert.deepEqual(migrated.stamps, [...legacy.stamps, 0, 0])
  assert.equal(migrated.charm, 6)
  const explored = { AB: [2, 1, 2, -1, 0.5, '2', 999, null, 0], unknown: [1], 麦风: [1, 1], 炽弧: false }
  const cleaned = parseSave(JSON.stringify({ ...legacy, explored }))
  assert.deepEqual(cleaned.explored, { AB: [0, 1, 2], 麦风: [1] })
  assert.deepEqual(parseSave(JSON.stringify(cleaned)).explored, cleaned.explored)
})

test('surveying counts driven length once and includes a short junction remainder', () => {
  const seen: Explored = {},
    road = roadById.榛霞
  const d = driver(road.at(80))
  explore(seen, d)
  d.speed = 12
  d.air = 2
  explore(seen, d)
  d.air = 0
  Object.assign(d, road.at(80, road.width / 2 + 3))
  explore(seen, d)
  assert.deepEqual(seen, {})
  Object.assign(d, road.at(80))
  explore(seen, d)
  d.speed = -5
  explore(seen, d)
  assert.equal(surveyed(seen).driven, 50)
  Object.assign(d, road.at(road.length - 8))
  explore(seen, d)
  const remainder = road.length % 50
  assert.ok(remainder > 0 && remainder < 7)
  assert.ok(Math.abs(surveyed(seen, 5).driven - (100 + remainder)) < 1e-6)
  assert.equal(surveyed(seen, 6).driven, 0)
})

// Follow the waypoint selected by the game, including any live reroute.
function driveWaypoint(s: Simulation) {
  const target = s.nav!.point
  let hits = 0,
    resets = 0
  s.fx = cue => {
    if (cue === 'crash') hits++
    if (cue === 'reset') resets++
  }
  for (let i = 0; i < 2200 && s.nav; i++) {
    const line = s.nav.route,
      d = s.car
    const point = line.at(line.closest(d).s + clamp(5.5 + 0.55 * d.speed, 7, 14))
    const steer = clamp((angle(bearing(d, point) - d.h) - 0.53 * d.slip - 0.058 * d.yaw) * 2.7, -1, 1)
    s.tick({ ...neutral(), steer, throttle: clamp((13 - d.speed) * 0.45), brake: clamp((d.speed - 14) * 0.3) })
  }
  assert.ok(!s.nav && !hits && !resets, JSON.stringify({ target, hits, resets }))
  return dist(s.car, target)
}

test('one reverse pass on the right covers the network and a final gap can be navigated', () => {
  const s = fresh(),
    seen = s.save.explored
  const d = driver(gateways[0])
  // At 90 m/s the driver moves 90 cm per tick. An offset lane exercises
  // junctions where the closest road changes before the centre line ends.
  d.speed = 90
  for (const r of roads)
    for (let travelled = 0; travelled < r.length; travelled += d.speed / 100) {
      const p = r.at(r.length - travelled, -2.765)
      d.x = p.x
      d.z = p.z
      d.h = p.h + Math.PI
      explore(seen, d)
    }
  const all = surveyed(seen)
  assert.equal(all.percent, 100)
  assert.ok(Math.abs(all.driven - roads.reduce((sum, r) => sum + r.length, 0)) < 1e-6)
  const byIsland = REGIONS.map((_, i) => surveyed(seen, i))
  assert.ok(Math.abs(byIsland.reduce((sum, a) => sum + a.driven, 0) - all.driven) < 1e-6)
  const r = roadById.炽弧
  seen[r.id] = seen[r.id].filter(i => i !== 3)
  assert.equal(surveyed(seen, 6).percent, 99)
  assert.equal(surveyed(seen, 5).percent, 100)
  assert.equal(discoverNext(seen, gateways[5], 5), undefined)
  s.teleport(r.at(110))
  const next = discoverNext(seen, s.car, 6)
  assert.ok(next && next.road === r && next.index === 3 && next.length === 50)
  assert.ok(dist(next.point, r.at(175)) < 1e-5)
  s.setWaypoint(next.point, '未探索公路', { id: next.road.id, index: next.index })
  assert.ok(driveWaypoint(s) <= next.length / 2)
  assert.deepEqual(surveyed(seen), all)
  assert.equal(discoverNext(seen, s.car, 6), undefined)
})

test('the last 16.7 m of 麦风 stays targeted inside the arrival radius until driven', () => {
  const s = fresh(),
    r = roadById.麦风
  const seen = s.save.explored
  for (const road of roads) seen[road.id] = Array.from({ length: Math.ceil(road.length / 50) }, (_, i) => i)
  const last = seen[r.id].pop()!
  const start = last * 50
  s.teleport(r.at(start - 6))
  const next = discoverNext(seen, s.car, 5)
  assert.ok(next && next.road === r && next.index === last)
  assert.ok(next.length > 16 && next.length < 17 && dist(s.car, next.point) < 17)
  s.setWaypoint(next.point, '未探索公路', { id: next.road.id, index: next.index })
  step(s, 60)
  assert.ok(s.nav && !seen[r.id].includes(last))
  for (let i = 0; i < 100 && s.nav && s.car.speed < 6; i++) s.tick({ ...neutral(), throttle: 1 })
  assert.ok(s.car.speed >= 6 && s.nav && r.closest(s.car).s < start && !seen[r.id].includes(last))
  driveWaypoint(s)
  assert.ok(r.closest(s.car).s >= start && seen[r.id].includes(last))
  assert.equal(surveyed(seen, 5).percent, 100)
})

function completeStunt(s: Simulation, target: number, boost = false) {
  const guidance = s.nav!,
    plan = guidance.plan!,
    path = plan.approachPath
  let entered = false,
    nearExit = false
  for (let i = 0; i < 3000 && !s.attempt; i++) {
    assert.equal(s.nav, guidance, plan.stunt.name)
    const d = s.car,
      q = path.closest(d),
      aim = path.at(q.s + clamp(5 + d.speed * 0.53, 8, 20))
    const input = neutral()
    input.steer = clamp((angle(bearing(d, aim) - d.h) - 0.56 * d.slip - 0.058 * d.yaw) * 2.69, -1, 1)
    input.throttle = clamp((target + 0.6 - d.speed) * 0.62)
    input.brake = clamp((d.speed - target - 0.7) * 0.2)
    input.boost = boost && d.speed < target - 1
    if (s.zone && plan.stunt.group === 'drifts') {
      assert.equal(s.zone.zone, plan.stunt.i)
      assert.equal(s.zone.direction, plan.direction)
      entered = true
      nearExit ||= dist(d, plan.finish) < 12
      const phase = s.zone.clock % 1.78
      if (phase > 0.25 && phase < 0.585 && path.length - q.s > 22) {
        input.handbrake = true
        input.steer = angle(path.at(q.s + 12).h - q.h) > 0 ? 1 : -1
      }
    }
    s.tick(input)
  }
  if (plan.stunt.group === 'drifts') assert.ok(entered && nearExit && !s.zone, plan.stunt.name)
  assert.ok(s.attempt && !s.attempt.interrupted && s.attempt.value > 0, plan.stunt.name)
  assert.equal(s.attempt.stunt, plan.stunt)
  assert.equal(s.attempt.direction, plan.direction)
  assert.equal(s.nav, null)
  return s.attempt
}

test('quick retries score again inside each speed trap cooldown and guidance lasts through drift exits', () => {
  const s = fresh()
  s.locals = []
  s.save.model = 1
  s.save.prefs.weather = 1
  const traps = stunts.filter(t => t.group === 'traps')
  assert.ok(traps.length >= 9)
  for (const stunt of traps) {
    const direction = stunt.i % 2 === 0 ? 1 : -1
    s.stuntRoute(stunt, direction, true)
    const first = completeStunt(s, 35)
    const crossed = s.elapsed
    s.retryStunt()
    assert.ok(!s.attempt && s.nav?.plan?.stunt === stunt && s.nav.plan.direction === direction)
    const second = completeStunt(s, 46, true)
    assert.ok(s.elapsed - crossed < 4, stunt.name)
    assert.equal(second.previous, first.value)
    assert.ok(second.value > first.value)
    assert.equal(s.save.traps[stunt.i], second.value)
  }
  const drifts = stunts.filter(t => t.group === 'drifts' && ['林井', '烬渣'].includes(zones[t.i].id))
  assert.equal(drifts.length, 2)
  for (const [i, stunt] of drifts.entries()) {
    s.stuntRoute(stunt, i === 0 ? 1 : -1, true)
    const attempt = completeStunt(s, 20)
    assert.ok(attempt.stars > 0 && s.save.drifts[stunt.i] === attempt.value)
  }
})

test('both tidal approaches slow the pickup in shallow water and dry out at low tide', () => {
  const s = fresh(),
    spit = wildPlaces.find(p => p.kind === 'tide')!
  s.locals = []
  Object.assign(s.save.prefs, { flow: 0, weather: 1 })
  assert.equal(spit.paths.length, 2)
  for (const path of spit.paths) {
    const start = path.at(path.length * 0.55)
    const traverse = (light: number) => {
      s.save.prefs.light = light
      s.teleport(start)
      s.tick(neutral())
      const water = tideHere(start, s.climate.hour)
      const shallow = s.car.shallow
      step(s, 200, { throttle: 1 })
      assert.equal(s.car.shallow, shallow)
      return { water, shallow, speed: s.car.speed, metres: dist(start, s.car) }
    }
    const high = traverse(0),
      low = traverse(3)
    assert.ok(high.water > low.water && high.shallow && !low.shallow)
    assert.ok(high.speed > 0 && high.speed < low.speed * 0.7)
    assert.ok(high.metres < low.metres)
  }
})

test('the ebb stops applying shallow-water drag once the sand rises two centimetres above the tide', () => {
  const s = fresh(),
    path = wildPlaces.find(p => p.kind === 'tide')!.paths[0]
  s.locals = []
  Object.assign(s.save.prefs, { flow: 2, light: 0, weather: 1 })
  const p = path.at(path.length * 0.55)
  s.teleport(p)
  for (const margin of [0.012, 0.022]) {
    for (let i = 0; i < 800 && s.car.y - tideHere(p, s.climate.hour) < margin; i++) s.refreshClimate(0.1)
    s.tick(neutral())
    const gap = s.car.y - tideHere(p, s.climate.hour)
    assert.ok(gap >= margin && gap < margin + 0.003)
    assert.equal(s.car.shallow, margin < 0.02)
  }
})

test('driving off a tidal path restores that path and direction before a second reset returns to pavement', () => {
  const spit = wildPlaces.find(p => p.kind === 'tide')!
  for (const path of spit.paths)
    for (const light of [0, 3])
      for (const turn of [1.25, -1.9]) {
        const s = fresh(),
          start = path.at(path.length * 0.55)
        s.locals = []
        Object.assign(s.save.prefs, { flow: 0, weather: 1, light })
        // Leave diagonally so the return heading distinguishes both directions.
        s.teleport({ ...start, h: start.h + turn })
        let resets = 0,
          previous = { ...s.car }
        s.fx = cue => {
          if (cue === 'reset') resets++
        }
        for (let i = 0; i < 1400 && !resets; i++) {
          previous = { ...s.car }
          s.tick({ ...neutral(), throttle: 1 })
        }
        const recovered = { ...s.car },
          strip = path.closest(recovered)
        assert.equal(resets, 1)
        assert.ok(previous.y < 0 && recovered.y > 0 && dist(previous, recovered) < 50)
        assert.ok(strip.error < 0.1 && nearestRoad(recovered).error > 50)
        assert.ok(Math.cos(recovered.h - strip.h) * Math.sign(Math.cos(turn)) > 0.99)
        step(s, 100, { throttle: 1 })
        assert.equal(resets, 1)
        assert.ok(dist(s.car, recovered) > 0.3)
        assert.equal(s.car.shallow, light === 0)
        s.reset()
        assert.ok(nearestRoad(s.car).error < 0.05 && s.car.y > 0.8)
      }
})

test('live off-road navigation registers all sixteen scenic destinations on arrival', () => {
  const s = fresh()
  s.locals = []
  assert.equal(wildPlaces.length, 16)
  for (const [i, site] of wildPlaces.entries()) {
    const approach = site.paths[i % site.paths.length]
    s.teleport(approach.at(approach.length - 75))
    const mark = landmarks.findIndex(m => m.pose === site.pose)
    assert.ok(mark >= 0 && !s.save.visited[mark], site.name)
    s.setWaypoint(site.pose, site.name)
    assert.ok(dist(s.nav!.route.at(0), s.car) < 0.1)
    assert.ok(dist(s.nav!.route.at(s.nav!.route.length), site.pose) < 0.1)
    assert.ok(driveWaypoint(s) < 11 && s.save.visited[mark], site.name)
  }
})

test('the main geothermal pool and spring parking spot share one discovery', () => {
  const s = fresh(),
    spring = wildPlaces.find(p => p.kind === 'spring')!
  const id = landmarks.findIndex(p => p.pose === spring.pose)
  assert.ok(id >= 0 && dist(springs, spring.pose) > 13.3)
  s.teleport({ ...springs, h: 0 })
  s.tick(neutral())
  assert.ok(s.save.visited[id])
  const xp = s.save.xp
  s.teleport(spring.pose)
  s.tick(neutral())
  assert.equal(s.save.xp, xp)
})

test('the visible crater rail stops every car on level ground and leaves room to reverse', () => {
  const s = fresh(),
    rim = wildPlaces.find(p => p.kind === 'crater')!.pose
  s.locals = []
  for (const [model, hull] of hulls.entries())
    for (const speed of [0, 70]) {
      s.save.model = model
      s.teleport(rim)
      s.car.speed = speed
      let crashes = 0,
        resets = 0
      s.fx = cue => {
        if (cue === 'crash') crashes++
        if (cue === 'reset') resets++
      }
      for (let i = 0; i < 330; i++) {
        s.tick({ ...neutral(), throttle: 1 })
        assert.ok(dist(s.car, crater) - hull.length >= rimRadius - 0.05)
        assert.ok(Math.abs(s.car.pitch) < 0.15)
      }
      assert.equal(crashes, 1)
      assert.equal(resets, 0)
      assert.ok(Math.abs(s.car.speed) < 0.2)
      step(s, 200, { brake: 1 })
      assert.ok(dist(s.car, crater) > dist(rim, crater))
    }
})

test('a car clearing the safety rail in flight is recovered once and faces away from the crater', () => {
  const s = fresh(),
    rim = wildPlaces.find(p => p.kind === 'crater')!.pose
  s.teleport(rim)
  Object.assign(s.car, { speed: 60, flight: 1, air: 3, y: s.car.y + 3 })
  let resets = 0
  s.fx = cue => {
    if (cue === 'reset') resets++
  }
  for (let i = 0; i < 100 && !resets; i++) s.tick(neutral())
  assert.equal(resets, 1)
  assert.ok(!s.car.flight && s.car.speed === 0 && dist(s.car, rim) < 0.01)
  assert.ok(Math.cos(s.car.h - bearing(s.car, crater)) < -0.99)
  step(s, 100, { throttle: 1 })
  assert.ok(dist(s.car, crater) > dist(rim, crater))
  assert.equal(resets, 1)
})
