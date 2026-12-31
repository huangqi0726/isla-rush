import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import {
  SAVE_KEY,
  defaultSave,
  getSave,
  nextCarModel,
  openSave,
  parseSave,
  unlocked,
  writeSave,
} from '../src/game/save'
import { carSpecs, paints } from '../src/game/data'

// Captured after finishing Sunset Coast in the five-island v1 game. Keep
// the historical array sizes here, independent of today's defaultSave().
const classic = {
  version: 1,
  model: 2,
  paints: [0, 2, 1, 7],
  stamps: [0, 0, 0, 0, 0],
  journeyBest: [0, 0, 0, 0, 0],
  charm: 0,
  xp: 1508,
  metres: 1294.5862081829985,
  speed: 185,
  medals: [3, ...Array(15).fill(0)],
  times: [33.18, ...Array(15).fill(0)],
  traps: Array(7).fill(0),
  ramps: Array(8).fill(0),
  ghost: null,
  drifts: Array(7).fill(0),
  boards: Array(54).fill(false),
  visited: Array(28).fill(false),
  prefs: {
    sound: true,
    music: true,
    camera: 0,
    quality: 1,
    light: 0,
    flow: 1,
    weather: 0,
    difficulty: 1,
    guide: true,
  },
}
const oldSlot = JSON.stringify(classic)

function storage(t: TestContext, value: string | null) {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const state = { value, blocked: false, readErrors: 0, quota: false, writes: 0, key: '' }
  const fake = {
    getItem(key: string) {
      state.key = key
      if (state.readErrors > 0) {
        state.readErrors--
        throw new DOMException('Unavailable', 'SecurityError')
      }
      return state.value
    },
    setItem(key: string, raw: string) {
      state.key = key
      state.writes++
      if (state.quota) throw new DOMException('Full', 'QuotaExceededError')
      state.value = raw
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (state.blocked) throw new DOMException('Denied', 'SecurityError')
      return fake
    },
  })
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  return state
}

test('five-island progress migrates without overwriting the v1 slot on startup', t => {
  const store = storage(t, oldSlot),
    session = openSave()
  assert.equal(SAVE_KEY, 'isla.rush.v1')
  assert.equal(store.key, SAVE_KEY)
  assert.equal(session.status, 'ok')
  assert.equal(store.writes, 0)
  assert.equal(store.value, oldSlot)
  const d = session.data
  assert.equal(d.xp, classic.xp)
  assert.equal(d.metres, classic.metres)
  assert.equal(d.speed, classic.speed)
  assert.deepEqual(d.prefs, classic.prefs)
  assert.deepEqual(d.explored, {})
  assert.equal(d.trip, null)
  for (const field of [
    'paints',
    'stamps',
    'journeyBest',
    'medals',
    'times',
    'traps',
    'ramps',
    'drifts',
    'boards',
    'visited',
  ] as const) {
    assert.deepEqual(d[field].slice(0, classic[field].length), classic[field])
    assert.equal(d[field].length, defaultSave()[field].length)
  }
  d.explored.麦风 = [4, 2]
  assert.ok(session.persist(d))
  assert.equal(store.key, SAVE_KEY)
  assert.deepEqual(JSON.parse(store.value!), d)
  const resumed = openSave()
  assert.equal(resumed.status, 'ok')
  assert.deepEqual(resumed.data.explored.麦风, [2, 4])
  assert.equal(resumed.data.times[0], 33.18)
})

test('the four-car garage gains new paints without resetting the selected model or legacy colours', t => {
  const colours = [6, 5, 4, 1]
  const store = storage(t, JSON.stringify({ ...classic, model: 3, xp: 8000, paints: colours }))
  const session = openSave()
  assert.equal(session.status, 'ok')
  assert.equal(store.writes, 0)
  assert.equal(session.data.model, 3)
  assert.deepEqual(session.data.paints, [...colours, ...carSpecs.slice(4).map(c => c.default)])
  for (const model of carSpecs.keys()) {
    session.data.model = model
    session.data.paints[model] = (carSpecs[model].default + 1) % paints.length
    assert.ok(session.persist(session.data))
    const restored = openSave()
    assert.equal(restored.status, 'ok')
    assert.equal(restored.data.model, model)
    assert.deepEqual(restored.data.paints, session.data.paints)
  }
})

test('garage arrows wrap both ways through all eight models, skipping only the locked Lumen', () => {
  const save = defaultSave()
  assert.deepEqual(
    carSpecs.slice(0, 4).map(c => c.id),
    ['gt', 'rally', 'trail', 'x']
  )
  assert.equal(carSpecs.length, 8)
  for (const bad of [NaN, -1, 1.1, carSpecs.length]) assert.equal(unlocked(save, bad), false)
  const cycle = (ids: number[]) => {
    for (const [n, model] of ids.entries()) {
      save.model = model
      assert.equal(nextCarModel(save, 1), ids[(n + 1) % ids.length])
      assert.equal(nextCarModel(save, -1), ids[(n + ids.length - 1) % ids.length])
    }
  }
  cycle([0, 1, 2, 4, 5, 6, 7])
  save.medals[0] = save.medals[1] = 3
  cycle([...carSpecs.keys()])
  save.medals.fill(0)
  save.xp = 8000
  cycle([...carSpecs.keys()])
})

test('trip hints stay opaque up to 1024 characters and invalid hints cannot lock the main record', t => {
  const store = storage(t, null)
  const boundary = '  岚川'.padEnd(1024, '路')
  for (const trip of [null, '{not yet resolved}', boundary, boundary + '!', { road: 'AB' }, 7]) {
    store.value = JSON.stringify({ ...classic, trip })
    const session = openSave()
    assert.equal(session.status, 'ok')
    assert.equal(session.data.xp, classic.xp)
    const expected = typeof trip === 'string' && trip.length <= 1024 ? trip : null
    assert.equal(session.data.trip, expected)
    assert.ok(session.persist(session.data))
    assert.equal(getSave().trip, expected)
  }
})

test('malformed, incompatible and damaged slots remain read-only for the whole session', t => {
  const store = storage(t, null)
  for (const raw of [
    '',
    'null',
    '[]',
    '{broken',
    '{}',
    '{"version":2,"xp":8432}',
    '{"version":1}',
    '{"version":1,"medals":"missing","xp":1200}',
    '{"version":1,"ghost":{"points":[]}}',
    '{"version":1,"xp":"8000"}',
    '{"version":1,"prefs":{"camera":900}}',
  ]) {
    store.value = raw
    const session = openSave()
    assert.equal(session.status, 'unreadable', raw)
    assert.deepEqual(session.data, parseSave(raw))
    assert.equal(session.persist(session.data), false)
    assert.equal(store.value, raw)
    store.value = null
    assert.equal(session.persist(defaultSave()), false)
    assert.equal(session.status, 'unreadable')
  }
  assert.equal(store.writes, 0)
})

test('a transient read error cannot replace an existing save with new progress', t => {
  const store = storage(t, oldSlot)
  store.readErrors = 1
  const session = openSave()
  assert.equal(session.status, 'unreadable')
  assert.deepEqual(session.data, defaultSave())
  session.data.xp = 250
  assert.equal(session.persist(session.data), false)
  assert.equal(store.value, oldSlot)
  assert.equal(openSave().data.xp, classic.xp)
  store.value = null
  assert.equal(session.persist(session.data), false)
  assert.equal(store.writes, 0)
})

test('after a blocked startup only a confirmed empty slot can start saving', t => {
  const store = storage(t, null)
  store.blocked = true
  const session = openSave()
  assert.equal(session.status, 'unreadable')
  assert.equal(session.persist(session.data), false)
  store.blocked = false
  store.readErrors = 1
  assert.equal(session.persist(session.data), false)
  assert.equal(store.writes, 0)
  session.data.xp = 500
  assert.equal(session.persist(session.data), true)
  assert.equal(session.status, 'ok')
  session.data.xp += 250
  assert.equal(session.persist(session.data), true)
  assert.equal(getSave().xp, 750)
})

test('quota errors preserve the old bytes and a successful retry clears unsaved', t => {
  const store = storage(t, oldSlot),
    session = openSave()
  session.data.xp += 250
  store.quota = true
  assert.equal(session.persist(session.data), false)
  assert.equal(session.status, 'unsaved')
  assert.equal(store.value, oldSlot)
  store.quota = false
  assert.equal(session.persist(session.data), true)
  assert.equal(session.status, 'ok')
  assert.equal(openSave().data.xp, classic.xp + 250)
})

test('a save appearing between an empty-slot check and a failed first write is protected', t => {
  const store = storage(t, null)
  store.readErrors = 1
  const session = openSave()
  store.quota = true
  assert.equal(session.persist(session.data), false)
  assert.equal(session.status, 'unsaved')
  store.value = oldSlot
  store.quota = false
  assert.equal(session.persist(session.data), false)
  assert.equal(session.status, 'unreadable')
  assert.equal(store.value, oldSlot)
  assert.equal(store.writes, 1)
})

test('the legacy helpers still save new progress and respect failed reads', t => {
  const store = storage(t, null)
  const data = getSave()
  data.xp = 372
  assert.ok(writeSave(data))
  assert.equal(getSave().xp, 372)
  const saved = store.value
  store.readErrors = 1
  const fallback = getSave()
  assert.equal(writeSave(fallback), false)
  assert.equal(writeSave(fallback), false)
  assert.equal(store.value, saved)
  assert.equal(store.writes, 1)
})
