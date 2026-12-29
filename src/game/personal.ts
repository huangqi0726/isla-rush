import { races, type Race } from './data'
import { GHOST_LIMIT, parseGhost, type Ghost } from './ghost'

export type PersonalRecord = {
  time: number
  splits: number[]
  sectors: [number, number, number]
  ghost: Ghost
}

/** Inclusive zero-based gate indices. A short final checkpoint is still a full finish. */
export function sectorGates(r: Race): [number, number, number] {
  const finish = r.gates.length - 1
  function nearest(target: number, first: number, last: number) {
    let best = first
    for (let i = first + 1; i <= last; i++)
      if (Math.abs(r.gates[i] - target) < Math.abs(r.gates[best] - target)) best = i
    return best
  }
  const first = nearest(r.path.length / 3, 0, finish - 2)
  return [first, nearest((2 * r.path.length) / 3, first + 1, finish - 1), finish]
}

function validate(r: Race, model: number, time: number, data: unknown): PersonalRecord | null {
  if (!Number.isFinite(time) || time <= 0 || time > GHOST_LIMIT || r.gates.length < 3) return null
  const ghost = parseGhost(data, time)
  if (!ghost || ghost.model !== model || ghost.splits.length !== r.gates.length) return null
  const splits = ghost.splits
  let previous = 0
  for (const split of splits) {
    if (split <= previous) return null
    previous = split
  }
  if (Math.abs(previous - time) > 0.00501) return null
  const [a, b] = sectorGates(r)
  const sectors: PersonalRecord['sectors'] = [
    splits[a],
    Number((splits[b] - splits[a]).toFixed(5)),
    Number((time - splits[b]).toFixed(5)),
  ]
  return { time, splits, sectors, ghost }
}

// Structured cloning a typed array keeps the trace at 24 bytes per sample.
// The ordinary game save and its legacy time-trial ghost are independent.
const storeName = 'bests'
const key = (r: Race, model: number) => r.id + ':' + model

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('isla.rush.personal', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: ['race', 'model'] })
    request.onsuccess = () => resolve(request.result)
    request.onerror = reject
    request.onblocked = () => {
      request.onsuccess = () => request.result.close()
      reject()
    }
  })
}

export class PersonalBests {
  private records = new Map<string, PersonalRecord>()
  private db: IDBDatabase | null = null
  private loading?: Promise<void>

  get memoryOnly() {
    return !this.db
  }
  get(r: Race, model: number) {
    return this.records.get(key(r, model)) ?? null
  }
  load() {
    return (this.loading ??= this.read())
  }
  private disconnect() {
    const db = this.db
    this.db = null
    db?.close()
  }
  private async read() {
    try {
      if (typeof indexedDB === 'undefined') return
      const db = await openDatabase()
      this.db = db
      db.onversionchange = db.onclose = () => this.disconnect()
      const rows = await new Promise<unknown[]>((resolve, reject) => {
        const request = db.transaction(storeName).objectStore(storeName).getAll()
        request.onsuccess = () => resolve(request.result)
        request.onerror = reject
      })
      for (const row of rows) {
        if (!row || typeof row !== 'object') continue
        const data = row as { race: string; model: number; time: number }
        const race = races.find(r => r.id === data.race)
        if (!race) continue
        const pb = validate(race, data.model, data.time, data)
        if (pb && pb.time <= (this.get(race, data.model)?.time ?? Infinity))
          this.records.set(key(race, data.model), pb)
      }
    } catch {
      this.disconnect()
    }
  }
  /** A true result means the best changed. Check memoryOnly for persistence. */
  async save(r: Race, model: number, time: number, ghost: Ghost) {
    if (time >= (this.get(r, model)?.time ?? Infinity)) return false
    const pb = validate(r, model, time, ghost)
    if (!pb) return false
    const id = key(r, model)
    // Publish synchronously for the results panel, even while the disk is busy.
    this.records.set(id, pb)
    await this.load()
    if (this.records.get(id) !== pb) return false
    const db = this.db
    if (!db) return true
    try {
      await new Promise<void>((resolve, reject) => {
        // Compare inside the write transaction too. A faster lap saved by
        // another window since startup must survive this finish.
        const tx = db.transaction(storeName, 'readwrite')
        tx.oncomplete = () => resolve()
        tx.onabort = reject
        const store = tx.objectStore(storeName)
        const request = store.get([r.id, model])
        request.onsuccess = () => {
          const old = request.result
          const existing = old && validate(r, model, old.time, old)
          if (existing && existing.time <= time) {
            if (existing.time <= this.records.get(id)!.time) this.records.set(id, existing)
          } else {
            try {
              store.put({
                race: r.id,
                model,
                time,
                splits: pb.splits,
                end: pb.ghost.end,
                points: Int32Array.from(pb.ghost.points),
              })
            } catch (error) {
              reject(error)
            }
          }
        }
      })
    } catch {
      this.disconnect()
    }
    return this.records.get(id) === pb
  }
}
