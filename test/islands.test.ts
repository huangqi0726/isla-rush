import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulation } from '../src/game/sim'
import { Climate } from '../src/game/climate'
import { beginJourney, adventures, levels, outposts, journeyStars, updateJourney } from '../src/game/journeys'
import { defaultSave, parseSave, canEquip } from '../src/game/save'
import { driver, neutral, resolveObstacles, toLocal } from '../src/game/drive'
import { roads, roadById, bridges, nearestRoad } from '../src/core/roads'
import { CollisionWorld, contact, hulls, carPair } from '../src/core/collision'
import { wildPlaces, wildRoutes, routeAcrossTerrain } from '../src/core/backcountry'
import { REGIONS, straits } from '../src/core/world'
import { dist, offset, bearing } from '../src/core/math'
import { ground, terrainY, pavementY } from '../src/core/land'
import { gateways, races, ramps, carSpecs } from '../src/game/data'
import { civilHull, liveTraffic } from '../src/game/explore'
import { fieldDrive } from './wild-driver'
import { tryAdventure } from './tour-driver'

const world = new Simulation()
const sim = () => new Simulation(defaultSave(), world.map)
const step = (s: Simulation, n: number, input = {}) => {
  const q = { ...neutral(), ...input }
  for (let i = 0; i < n; i++) s.tick(q)
}

test('The pickup clears seven parallel lines on every road including 16 sea crossings and three river bridges', () => {
  assert.equal(bridges.length, 19)
  assert.equal(straits.length, 16)
  assert.ok(roads.reduce((sum, r) => sum + r.length, 0) > 160000)
  for (const road of roads)
    for (const side of [-1, -0.72, -0.43, 0, 0.43, 0.72, 1]) {
      for (let s = 0; s < road.length; s += 1.68) {
        const p = road.at(s, side * (road.width * 0.5 - hulls[2].width)),
          y = pavementY(p.x, p.z)
        assert.ok(terrainY(p.x, p.z) <= y + 0.025, road.id + ' surface at ' + s)
        world.map.around(p.x, p.z, o => {
          if (o.from < y + hulls[2].height && o.top > y)
            assert.ok(!contact(p, hulls[2], o), road.id + ' / ' + o.kind + ' / ' + s)
        })
      }
    }
})
test('High-speed diagonal impacts cannot tunnel through a wall spanning multiple spatial cells', () => {
  const box = new CollisionWorld()
  const a = { x: -117, z: -117 },
    b = { x: 78, z: 78 }
  box.addWall(a, b, 0.097, 'rail', 2)
  for (const [i, shape] of hulls.entries())
    for (const h of [-0.45, 0, 0.396, 1.92]) {
      const car = driver({ x: -4, z: 4, h })
      for (let n = 0; n < 40; n++) {
        car.x += 0.628
        car.z -= 0.628
        resolveObstacles(car, box, i)
        assert.ok(car.x < car.z && !contact(car, shape, box.obstacles[0]))
      }
    }
})
test('Camera line of sight clears ground, blocks buildings and passes below beams', () => {
  const map = new CollisionWorld(),
    p = roadById.AB.at(121),
    a = offset(p, p.h, 0, -8),
    b = offset(p, p.h, 0, 8),
    y = ground(p.x, p.z)
  map.addBox(p, 8, 1, 'overhead', 9, y, y + 5)
  assert.equal(map.sightline(a, y + 2, b, y + 3), 1)
  assert.ok(map.sightline(a, y + 2, b, y + 14) < 0.6)
  map.addBox(p, 3.2, 2.5, 'house', 14, y)
  assert.ok(map.sightline(a, y + 2, b, y + 3) < 0.35)
})
test('Race contact is scored once on impact, before the next drive tick clears it', () => {
  const s = sim()
  s.startRace(0)
  const run = s.run!,
    r = s.race!
  run.count = 0
  const q = r.path.at(22, 2.58)
  s.car = driver(q)
  s.car.speed = 50
  run.rivals = [{ ...r.path.at(26.63, 2.58), speed: 10, s: 26.63, lane: 2.58, index: 1, finish: 0, bump: 0 }]
  let crashes = 0
  s.fx = c => {
    if (c === 'crash') crashes++
  }
  s.combo = 129
  s.comboTime = 2.3
  step(s, 5)
  assert.equal(crashes, 1)
  assert.equal(s.combo, 0)
})
test('E selects the nearest event and honours a navigation target at overlapping starts', () => {
  const s = sim()
  for (const [i, r] of races.entries()) {
    s.teleport(r.spawn)
    assert.equal(s.near, i)
    assert.equal(s.nearPost, -1, r.name)
  }
  for (const [i, p] of outposts.entries()) {
    s.teleport(p)
    assert.equal(s.nearPost, i)
  }
  s.teleport(races[13].spawn)
  s.setWaypoint(outposts[4], 'post')
  step(s, 1)
  assert.equal(s.nearPost, 4)
  s.teleport(outposts[4])
  s.setWaypoint(races[13].spawn, 'race')
  step(s, 1)
  assert.equal(s.nearPost, -1)
})
test('The high end of a jump is solid when approached backwards', () => {
  const s = sim()
  s.locals = []
  for (const [p] of ramps) {
    s.teleport({ ...offset(p, p.h, 0, 15), h: p.h + Math.PI })
    s.car.speed = 50
    let nearest = Infinity
    for (let i = 0; i < 35; i++) {
      s.tick(neutral())
      nearest = Math.min(nearest, toLocal(p, s.car).along)
    }
    assert.ok(nearest > 6.7)
  }
})
test('Replaying a landing cannot award the same leap twice', () => {
  const s = sim()
  s.locals = []
  s.save.visited.fill(true)
  const p = ramps[0][0]
  s.teleport({ ...offset(p, p.h, 0, -10), h: p.h })
  s.car.speed = 24
  step(s, 49, { throttle: 1 })
  for (let i = 0; i < 250 && !s.car.landing; i++) s.tick(neutral())
  assert.ok(s.car.landing > 13)
  step(s, 249, { brake: 0.21 })
  const xp = s.save.xp
  step(s, 124, { rewind: true })
  assert.equal(s.car.flight, 1)
  step(s, 55)
  step(s, 260, { brake: 0.21 })
  assert.equal(s.save.xp, xp)
})
test('Clock and rainfall change continuously, pause correctly and rewind even at the history boundary', () => {
  const s = sim()
  s.save.prefs.flow = 2
  s.startRace(3)
  s.run!.count = 0
  const hour = s.climate.hour
  step(s, 682, { throttle: 1 })
  assert.ok(s.climate.hour > hour + 0.67)
  step(s, 498, { rewind: true })
  assert.ok(Math.abs(s.climate.hour - hour) < 0.000001)
  const metres = s.save.metres
  step(s, 500, { rewind: true })
  assert.equal(s.save.metres, metres)
  assert.ok(Math.abs(s.climate.hour - hour) < 0.000001)
  s.open('pause')
  step(s, 200)
  assert.equal(s.climate.hour, hour)
  const c = new Climate()
  const prefs = defaultSave().prefs
  c.sync(gateways[0], prefs, 0)
  for (let i = 0; i < 157; i++) c.sync(gateways[0], prefs, 1)
  assert.ok(c.rain > 0.42 && c.wet > 0.48)
  const wet = c.wet
  for (let i = 0; i < 80; i++) c.sync(gateways[0], prefs, 1)
  assert.ok(c.rain < 0.015 && c.wet < wet && c.wet > 0.07)
  const q = new Climate()
  q.sync(gateways[1], { light: 1, flow: 0, weather: 0 }, 0)
  assert.ok(q.snow > 0.62)
  q.sync(gateways[1], { light: 1, flow: 0, weather: 0 }, 800)
  assert.equal(q.clock, '12:21')
})
test('All 32 off-road approaches work in both directions with every car, dry and wet', () => {
  const s = sim()
  s.locals = []
  for (const weather of [1, 7])
    for (const [i, p] of wildRoutes.entries())
      for (const reverse of [false, true])
        for (const model of carSpecs.keys()) {
          s.save.model = model
          s.save.prefs.weather = weather
          const run = fieldDrive(s, p, reverse)
          assert.ok(
            run.metres < 5.24 && !run.hits && !run.recovery,
            JSON.stringify({ weather, i, reverse, model, ...run })
          )
        }
})
test('Navigation connects an off-road descent to the next ascent and starts at the car', () => {
  for (const a of wildPlaces)
    for (const b of [...wildPlaces.map(p => p.pose), ...gateways]) {
      if (a.pose === b) continue
      const q = routeAcrossTerrain(a.pose, b)
      assert.ok(dist(q.points[0], a.pose) < 0.2 && dist(q.points.at(-1)!, b) < 3)
      for (let k = 1; k < q.points.length; k++) assert.ok(dist(q.points[k], q.points[k - 1]) < 6)
    }
})
test('A deep-water recovery puts the car on the near bank, then R returns to pavement', () => {
  for (const [i, centre] of [
    [6, { x: -1990, z: -18 }],
    [4, { x: 1892, z: 266 }],
  ] as const) {
    const s = sim()
    s.locals = []
    const p = wildPlaces[i].pose
    s.teleport({ ...p, h: bearing(p, centre) })
    let wet = false
    for (let n = 0; n < 600 && s.toast.title !== '已回到岸边'; n++) {
      s.tick({ ...neutral(), throttle: 1 })
      wet ||= s.car.shallow
    }
    assert.ok(wet && s.car.y > 0.6 && dist(s.car, p) < 35 && nearestRoad(s.car).error > 38)
    assert.equal(s.toast.title, '已回到岸边')
    s.reset()
    assert.ok(nearestRoad(s.car).error < 0.2)
  }
})
test('Timer equality on the last simulation tick honours each adventure medal boundary', () => {
  for (const id of [0, 3])
    for (const [i, limit] of levels[id].entries())
      for (const delta of [-0.01, 0, 0.01]) {
        const a = adventures[id],
          j = beginJourney(id),
          end = a.end
        j.next = a.marks.length
        j.count = 0
        for (let n = 0; n < Math.round((limit + delta - 0.01) * 100); n++) j.time += 0.01
        const status = updateJourney(j, driver(end), offset(end, end.h, 0, -1), 0.01)
        assert.equal(status, i === 0 && delta > 0 ? 'lost' : 'won')
        assert.equal(journeyStars(id, j.time), i + 1 - (delta > 0 ? 1 : 0))
      }
})
test('Every vehicle can earn every passport stamp and unlock persistent keepsakes', () => {
  const s = sim()
  for (const weather of [0, 7])
    for (const a of adventures)
      for (const model of carSpecs.keys()) {
        s.save.prefs.weather = weather
        const r = tryAdventure(s, a.id, model)
        assert.ok(r.stars > 0 && r.resets === 0, JSON.stringify(r))
      }
  assert.ok(s.save.stamps.every(Boolean) && canEquip(s.save, 6))
  assert.equal(parseSave(JSON.stringify(s.save)).charm, 8)
  const crown = parseSave(JSON.stringify({ version: 1, charm: 6, stamps: [3, 2, 2, 1, 3] }))
  assert.equal(crown.charm, 6)
  assert.deepEqual(crown.stamps, [3, 2, 2, 1, 3, 0, 0])
  assert.equal(canEquip(crown, 7), false)
  assert.equal(canEquip(crown, 8), false)
  const v1 = parseSave(
    JSON.stringify({ version: 1, xp: 173, medals: [2, 1], times: [68.42], visited: [true], charm: 6 })
  )
  assert.deepEqual(v1.medals.slice(0, 3), [2, 1, 0])
  assert.equal(v1.times[0], 68.42)
  assert.equal(v1.charm, 0)
})
test('Automated tours pass each regional loop without rewards, impacts or resets in transit', () => {
  for (const [i, area] of REGIONS.entries()) {
    const s = sim()
    s.startTour(i)
    let n = 0,
      hits = 0
    while (s.tour && n++ < Math.ceil(s.tour.path.length / 0.145)) {
      s.tick(neutral())
      if (s.car.impact > 2) hits++
    }
    assert.ok(hits === 0 && !s.tour && n > 11000 && s.save.xp === 0, area.name)
  }
})
test('Visible city traffic maintains separate vehicle footprints, including bus lengths', () => {
  const s = sim(),
    cars = s.locals.filter(v => v.hand < 0)
  for (const id of ['丙秋', '夏秋', '甲乙', '东湾', '星南']) {
    s.teleport(roadById[id].pose(0.5, 14))
    for (let t = 0; t < 3800; t++) {
      liveTraffic(cars, s.car, t * 0.01, 0.01, 2)
      if (t % 21) continue
      for (const a of cars) {
        if (dist(a, s.car) > 225) continue
        const body = civilHull(a.id),
          y = ground(a.x, a.z)
        s.map.around(a.x, a.z, o => {
          if (y + body.height > o.from && y < o.top) assert.ok(!contact(a, body, o), o.kind + ' / ' + a.id)
        })
        for (const b of cars)
          if (b.id > a.id && Math.abs(a.x - b.x) < 10 && Math.abs(a.z - b.z) < 10)
            assert.ok(!carPair(a, body, b, civilHull(b.id)), a.id + ' and ' + b.id)
      }
    }
  }
})
