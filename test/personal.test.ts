import test from 'node:test'
import assert from 'node:assert/strict'
import { EDGE } from '../src/core/world'
import { carSpecs, races, type Race } from '../src/game/data'
import { driver } from '../src/game/drive'
import { GHOST_LIMIT, ghostAt, parseGhost, recordGhost, type Ghost } from '../src/game/ghost'
import { PersonalBests, sectorGates } from '../src/game/personal'

function recording(r: Race, model: number, time: number) {
  const d = driver(r.spawn)
  const ghost: Ghost = {
    model,
    points: [],
    splits: r.gates.map(s => Number(((s * time) / r.path.length).toFixed(2))),
  }
  for (let i = 0; i <= Math.floor(time * 10); i++) {
    Object.assign(d, r.path.at((r.path.length * i) / (time * 10)))
    recordGhost(ghost, d, i / 10)
  }
  return ghost
}

test('sector boundaries are real checkpoints nearest the distance thirds on every course', () => {
  for (const r of races) {
    const [a, b, end] = sectorGates(r)
    assert.ok(0 <= a && a < b && b < end && end === r.gates.length - 1)
    for (const [gate, target] of [
      [a, r.path.length / 3],
      [b, (2 * r.path.length) / 3],
    ]) {
      const delta = Math.abs(r.gates[gate] - target)
      assert.ok(
        r.gates.every(s => Math.abs(s - target) >= delta - 1e-6),
        r.id
      )
    }
  }
})

test('personal bests are per race and car, synchronous in memory, and only improve', async () => {
  const pb = new PersonalBests(),
    r = races[0]
  await pb.load()
  assert.equal(pb.memoryOnly, true)
  const ghost = recording(r, 2, 42.03)
  const saving = pb.save(r, 2, 42.03, ghost)
  const best = pb.get({ ...r }, 2)!
  assert.equal(best.time, 42.03)
  assert.deepEqual(best.ghost, ghost)
  const [a, b] = sectorGates(r)
  assert.equal(best.sectors[0], ghost.splits[a])
  assert.ok(Math.abs(best.sectors[1] - (ghost.splits[b] - ghost.splits[a])) < 1e-6)
  assert.ok(Math.abs(best.sectors.reduce((sum, n) => sum + n, 0) - best.time) < 1e-6)
  ghost.points.length = ghost.splits.length = 0
  assert.ok(await saving)
  assert.ok(best.ghost.points.length > 100 && best.splits.length === r.gates.length)
  assert.equal(pb.get(r, 1), null)
  assert.equal(pb.get(races[1], 2), null)
  assert.ok(!(await pb.save(r, 2, 42.03, recording(r, 2, 42.03))))
  assert.ok(!(await pb.save(r, 2, 42.8, recording(r, 2, 42.8))))
  assert.equal(pb.get(r, 2), best)
  assert.ok(await pb.save(r, 2, 41.97, recording(r, 2, 41.97)))
  assert.equal(pb.get(r, 2)?.time, 41.97)
})

test('a 25-minute trace spans long routes and distant islands without clipping', async () => {
  const r = races.reduce((a, b) => (a.gates.length > b.gates.length ? a : b))
  assert.ok(r.gates.length > 128)
  const g = recording(r, 3, GHOST_LIMIT)
  const d = driver(r.spawn)
  d.x = EDGE - 12
  d.z = 12 - EDGE
  recordGhost(g, d, GHOST_LIMIT)
  const parsed = parseGhost(JSON.parse(JSON.stringify(g)))!
  assert.equal(ghostAt(parsed, GHOST_LIMIT)?.x, d.x)
  assert.equal(ghostAt(parsed, GHOST_LIMIT)?.z, d.z)
  assert.equal(ghostAt(parsed, GHOST_LIMIT + 1), null)
  const pb = new PersonalBests()
  assert.ok(await pb.save(r, 3, GHOST_LIMIT, parsed))
  assert.equal(pb.get(r, 3)?.splits.length, r.gates.length)
  recordGhost(g, d, GHOST_LIMIT + 0.1)
  assert.deepEqual(g.points, parsed.points)
})

test('an exact finish frame interpolates over the partial last tenth and coexists with older traces', async () => {
  const r = races[0],
    time = 32.47,
    pb = new PersonalBests()
  const g = recording(r, 1, time)
  const last = ghostAt(g, 32.4)!
  const d = driver(r.path.at(r.path.length))
  recordGhost(g, d, time, true)
  assert.ok(await pb.save(r, 1, time, g))
  const trace = pb.get(r, 1)!.ghost
  const finish = ghostAt(trace, time)!,
    mid = ghostAt(trace, 32.435)!
  assert.ok(Math.hypot(d.x - finish.x, d.z - finish.z) < 0.008)
  assert.ok(Math.abs(mid.x - (last.x + finish.x) / 2) < 1e-6)
  assert.equal(ghostAt(trace, time + 0.001), null)
  assert.equal(parseGhost({ ...trace, end: time + 1 }), null)
  assert.ok(parseGhost(recording(r, 1, time), time))
})

test('corrupt traces, incomplete runs and mismatched cars never replace a valid best', async () => {
  const pb = new PersonalBests(),
    r = races[0]
  await pb.save(r, 1, 39, recording(r, 1, 39))
  const valid = pb.get(r, 1)
  const invalid: ((g: Ghost) => void)[] = [
    g => (g.model = 0),
    g => (g.model = 9),
    g => g.splits.pop(),
    g => (g.splits[0] = NaN),
    g => (g.splits[2] = g.splits[1]),
    g => (g.splits[g.splits.length - 1] -= 1),
    g => (g.points[0] = EDGE * 100 + 1),
    g => (g.points[3] = 99999),
    g => (g.points.length -= 6),
    g => delete g.points[2],
  ]
  for (const corrupt of invalid) {
    const g = recording(r, 1, 38)
    corrupt(g)
    assert.ok(!(await pb.save(r, 1, 38, g)))
    assert.equal(pb.get(r, 1), valid)
  }
  assert.equal(await pb.save(r, 1, NaN, recording(r, 1, 38)), false)
})

test('structured-clone storage shares bests across sessions and isolates a failed write', async t => {
  // Only the asynchronous IndexedDB operations used here are modelled. The
  // stored values really are cloned, as they would be in a browser.
  const rows = new Map<string, unknown>()
  let fail = false
  function request<T>(result: T, done?: () => void) {
    const req = { result, onsuccess: () => {} }
    queueMicrotask(() => {
      req.onsuccess()
      done?.()
    })
    return req
  }
  const db = {
    close() {},
    transaction() {
      const tx = {
        oncomplete() {},
        onabort() {},
        objectStore: () => ({
          getAll: () => request(structuredClone([...rows.values()])),
          get: (key: [string, number]) =>
            request(structuredClone(rows.get(key.join(':'))), () => (fail ? tx.onabort() : tx.oncomplete())),
          put(data: { race: string; model: number; points: Int32Array }) {
            if (!fail) rows.set(data.race + ':' + data.model, structuredClone(data))
          },
        }),
      }
      return tx
    },
  }
  const old = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB')
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: { open: () => request(db) } })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'indexedDB', old)
    else Reflect.deleteProperty(globalThis, 'indexedDB')
  })
  const r = races[0],
    first = new PersonalBests(),
    other = new PersonalBests()
  await Promise.all([first.load(), other.load()])
  assert.equal(first.memoryOnly, false)
  assert.ok(await first.save(r, 0, 35, recording(r, 0, 35)))
  assert.ok(!(await other.save(r, 0, 37, recording(r, 0, 37))))
  assert.equal(other.get(r, 0)?.time, 35)
  for (const model of carSpecs.keys()) {
    if (model < 4) continue
    const time = 33 + model
    assert.ok(await first.save(r, model, time, recording(r, model, time)))
  }
  const restored = new PersonalBests()
  rows.set('invalid', { race: r.id, model: 1, time: 23, points: [0] })
  await restored.load()
  assert.deepEqual(restored.get(r, 0), first.get(r, 0))
  assert.equal(restored.get(r, 1), null)
  for (const model of carSpecs.keys()) {
    if (model < 4) continue
    const best = restored.get(r, model)
    assert.equal(best?.time, 33 + model)
    assert.equal(best?.ghost.model, model)
    assert.deepEqual(best, first.get(r, model))
  }
  fail = true
  assert.ok(await restored.save(r, 0, 34, recording(r, 0, 34)))
  assert.equal(restored.memoryOnly, true)
  assert.equal(restored.get(r, 0)?.time, 34)
  const reopened = new PersonalBests()
  await reopened.load()
  assert.equal(reopened.get(r, 0)?.time, 35)
})
