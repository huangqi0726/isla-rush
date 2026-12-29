import assert from 'node:assert/strict'
import test from 'node:test'
import { wildPlaces } from '../src/core/backcountry'
import { contact, hulls } from '../src/core/collision'
import { angle, bearing, clamp, dist } from '../src/core/math'
import { crater, tideHere } from '../src/core/outer-islands'
import { landmarks } from '../src/core/places'
import { nearestRoad, roads, roadById, type Path } from '../src/core/roads'
import { gateways, races, ramps } from '../src/game/data'
import { discoverNext } from '../src/game/discovery'
import { driver, neutral } from '../src/game/drive'
import { outposts } from '../src/game/journeys'
import { availableTrip, captureTrip, resolveTrip, resumeTrip } from '../src/game/resume'
import { Simulation } from '../src/game/sim'
import { stunts } from '../src/game/stunts'

const map = new Simulation().map
const fresh = () => new Simulation(undefined, map)
function read(s: Simulation) {
  const text = captureTrip(s)
  assert.ok(text && text.length <= 512)
  const trip = resolveTrip(text)
  assert.ok(trip)
  return trip
}

test('only interrupted free navigation is captured, including from the pause screen', () => {
  const s = fresh()
  assert.equal(captureTrip(s), null)
  s.leaveCamp()
  assert.equal(captureTrip(s), null)
  s.setWaypoint(landmarks[4].pose, 'a')
  const trip = read(s)
  s.open('pause')
  assert.deepEqual(read(s), trip)
  s.back()
  s.teleport(landmarks[4].pose)
  s.setWaypoint(landmarks[4].pose, 'a')
  assert.equal(captureTrip(s), null)
  s.stuntRoute(stunts[1], 1, true)
  assert.equal(captureTrip(s), null)
  for (const start of [
    () => s.startRace(0),
    () => s.startRace(0, true),
    () => s.startJourney(5),
    () => s.startTour(4),
  ]) {
    start()
    const before = s.car
    resumeTrip(s, trip)
    assert.equal(s.car, before)
    assert.equal(captureTrip(s), null)
  }
})

test('known targets survive by identity and arbitrary pins cannot supply a display name', () => {
  const s = fresh(),
    back = fresh()
  s.locals = back.locals = []
  const targets = [...landmarks.map(l => l.pose), ...races.map(r => r.spawn), ...outposts, ...gateways]
  for (const target of targets) {
    s.teleport(roadById.DE.pose(0.1))
    s.setWaypoint(target, '<img src=x onerror=alert(1)>')
    const trip = read(s)
    assert.equal(trip.point, target)
    assert.ok(!trip.label.includes('<'))
    resumeTrip(back, trip)
    assert.equal(back.nav?.point, target)
    assert.equal(back.nav?.label, trip.label)
    assert.equal(back.inEvent, false)
  }
  s.setWaypoint(roadById.CD.at(89), '<b>untrusted label</b>')
  const trip = read(s)
  assert.equal(trip.label, '地图路标')
  resumeTrip(back, trip)
  assert.ok(back.nav && dist(back.nav.point, roadById.CD.at(89)) < 0.01)
})

test('a suggested road completed elsewhere no longer appears as a pending trip', () => {
  const sim = fresh()
  const next = discoverNext(sim.save.explored, sim.car, 5)!
  const { road, index } = next
  sim.setWaypoint(next.point, '探索', { id: road.id, index })
  sim.save.trip = captureTrip(sim)
  sim.home()
  assert.ok(availableTrip(sim))
  sim.save.explored[road.id] = [index]
  assert.equal(availableTrip(sim), null)
  sim.save.trip = 'invalid'
  assert.equal(availableTrip(sim), null)
})

test('section targets keep their road, exact goal and discovery condition', () => {
  const s = fresh()
  const next = discoverNext(s.save.explored, s.car, 6)!
  const section = { id: next.road.id, index: next.index }
  s.setWaypoint(next.point, 'test', section)
  const trip = read(s)
  assert.ok(dist(trip.point, next.point) < 0.01)
  assert.deepEqual(trip.section, section)
  const back = fresh()
  resumeTrip(back, trip)
  assert.deepEqual(back.nav?.section, section)
  back.save.explored[section.id] = [section.index]
  assert.equal(captureTrip(back), null)
  back.tick(neutral())
  assert.equal(back.nav, null)
})

test('every road and both headings reconstruct a safe in-lane stop, with left-hand traffic in the city', () => {
  const s = fresh()
  s.setWaypoint(gateways[4], '杉海森林')
  for (const road of roads)
    for (const direction of [-1, 1]) {
      const p = road.pose(0.47)
      if (direction === -1) p.h += Math.PI
      s.car = driver(p)
      const trip = read(s)
      const q = road.closest(trip.pose)
      assert.equal(trip.path, road)
      assert.ok(Math.cos(trip.pose.h - p.h) > 0.8)
      assert.ok(q.error < road.width / 2 && q.side * direction * (road.region === 3 ? -1 : 1) > 0)
      map.around(trip.pose.x, trip.pose.z, o => {
        if (o.from < driver(trip.pose).y + 2.51) assert.equal(contact(trip.pose, hulls[2], o), null)
      })
    }
})

test('resuming is stationary, clears nearby traffic and does not replay rewards, jumps or history', () => {
  const s = fresh()
  s.teleport(roadById.秋枫.pose(0.44, -2.4))
  s.setWaypoint(races[0].spawn, races[0].name)
  s.car.speed = 23
  const trip = read(s)
  const back = fresh()
  back.save.xp = 1250
  back.save.metres = 59000
  back.save.stamps[3] = 2
  const before = JSON.stringify(back.save)
  resumeTrip(back, trip)
  assert.equal(back.car.speed, 0)
  assert.equal(back.car.flight, 0)
  assert.equal(back.history.length, 0)
  assert.equal(back.attempt, null)
  assert.equal(back.intro, false)
  assert.equal(back.nav?.point, races[0].spawn)
  assert.ok(back.locals.every(c => dist(c, back.car) > 12))
  assert.equal(JSON.stringify(back.save), before)
  for (const [p] of ramps) {
    s.car = driver(p)
    const stop = read(s).pose
    assert.ok(dist(stop, p) >= 9)
    assert.ok(nearestRoad(stop).error < 3)
  }
})

function follow(s: Simulation, path: Path) {
  let hits = 0
  s.fx = cue => {
    if (cue === 'crash' || cue === 'reset') hits++
  }
  for (let n = 0; n < 5100 && s.nav; n++) {
    const d = s.car,
      q = path.closest(d),
      aim = path.at(q.s + clamp(6 + d.speed * 0.53, 8, 18))
    const turn = angle(bearing(d, aim) - d.h)
    const target = Math.min(16, Math.sqrt(12 * (path.length - q.s)), Math.abs(turn) > 0.49 ? 9 : 22)
    s.tick({
      ...neutral(),
      steer: clamp((turn - 0.53 * d.slip - 0.058 * d.yaw) * 2.648, -1, 1),
      throttle: clamp((target - d.speed + 1) * 0.47),
      brake: clamp((d.speed - target - 0.28) * 0.28),
    })
  }
  assert.equal(hits, 0)
  assert.equal(s.nav, null)
  assert.ok(dist(s.car, path.at(path.length)) < 11)
}

test('all 32 authored entrances survive a second interruption, including high-tide and mountain restarts', () => {
  const s = fresh(),
    back = fresh()
  s.locals = back.locals = []
  back.save.prefs.flow = 0
  for (const site of wildPlaces)
    for (const path of site.paths) {
      for (const ratio of [0, 0.61, 0.82]) {
        const p = path.at(path.length * ratio)
        s.teleport(p)
        s.nav = { point: site.pose, label: site.name, route: path, distance: path.length - p.s }
        const trip = read(s)
        assert.equal(trip.path, path)
        assert.equal(trip.region, site.region)
        assert.ok(trip.pose.s <= p.s + 0.01)
        if (site.kind !== 'tide') assert.ok(p.s - trip.pose.s < 30)
        resumeTrip(back, trip)
        assert.equal(back.nav?.point, site.pose)
        assert.equal(back.nav?.route, path)
        assert.ok(Math.abs(back.nav.distance - (path.length - trip.pose.s)) < 0.01)
        assert.ok(back.car.y > tideHere(back.car, 17.36))
        assert.ok(dist(back.car, crater) >= 194)
        assert.equal(read(back).path, path)
        if (ratio === 0.61 && ['summit', 'pasture', 'gorge', 'crater', 'spring', 'tide'].includes(site.kind))
          follow(back, path)
      }
    }
})

test('invalid or stale references cannot create a trip or inject markup', () => {
  for (const raw of [null, '', '{', '[]', 'null', 'x'.repeat(513), '[1,"AB",0,1,["pin",1e999,5]]'])
    assert.equal(resolveTrip(raw), null)
  for (const raw of [
    [2, 'AB', 5, 1, 'wild:tide'],
    [1, '__proto__', 3, 1, 'place:a'],
    [1, 'constructor', 3, 1, 'wild:ice'],
    [1, 'AB', -5, 1, 'wild:ice'],
    [1, 'AB', 1e5, 1, 'wild:ice'],
    [1, 'AB', 5, 0, 'wild:ice'],
    [1, 'AB', 2, 1, '<img>'],
    [1, 'AB', 3, 1, ['pin', 1, 1e5]],
    [1, 'AB', 3, 1, ['pin', 99, '4']],
    [1, 0, 12, 1, 'race:sunset'],
    [1, 2, 12, 1, 'wild:tide'],
    [1, 1, 25, -1, 'wild:tide'],
    [1, 'AB', 10, 1, ['section', 'CD', 1, 120]],
    [1, 'AB', 10, 1, ['section', 'constructor', 0, 5]],
  ])
    assert.equal(resolveTrip(JSON.stringify(raw)), null)
})
