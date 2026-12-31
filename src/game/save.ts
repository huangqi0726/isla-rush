import { parseExplored, type Explored } from './discovery'
import { REGIONS } from '../core/world'
import { carSpecs, paints, races, traps, boards, ramps } from './data'
import { parseGhost, type Ghost } from './ghost'
import { zones } from './stunts'
import { landmarks } from '../core/places'
import { clamp } from '../core/math'
import { stopKeys } from './stops'

export type Preferences = {
  sound: boolean
  music: boolean
  camera: number
  quality: number
  light: number
  flow: number
  weather: number
  difficulty: number
  guide: boolean
}
export type SaveData = {
  version: 1
  model: number
  paints: number[]
  photos: boolean[]
  wraps: number[]
  favors: boolean[]
  errand: { region: number; leg: 0 | 1 | 2 } | null
  fish: number[]
  stamps: number[]
  journeyBest: number[]
  charm: number
  xp: number
  metres: number
  speed: number
  medals: number[]
  times: number[]
  traps: number[]
  ramps: number[]
  boards: boolean[]
  ghost: Ghost | null
  drifts: number[]
  visited: boolean[]
  stops: string[]
  explored: Explored
  trip: string | null
  prefs: Preferences
}
export const SAVE_KEY = 'isla.rush.v1'
export function defaultSave(): SaveData {
  return {
    version: 1,
    model: 2,
    paints: carSpecs.map(c => c.default),
    photos: REGIONS.map(() => false),
    wraps: carSpecs.map(() => 0),
    favors: REGIONS.map(() => false),
    errand: null,
    fish: Array.from({ length: 6 }, () => 0),
    stamps: REGIONS.map(() => 0),
    journeyBest: REGIONS.map(() => 0),
    charm: 0,
    xp: 0,
    metres: 0,
    speed: 0,
    medals: races.map(() => 0),
    times: races.map(() => 0),
    traps: traps.map(() => 0),
    ramps: ramps.map(() => 0),
    ghost: null,
    drifts: zones.map(() => 0),
    boards: boards.map(() => false),
    visited: landmarks.map(() => false),
    stops: [],
    explored: {},
    trip: null,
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
}
// Migration can add defaults, but a field that had to be discarded or
// repaired must not be written back over the only copy of the original.
function intact(raw: Record<string, unknown>, data: SaveData) {
  let recognized = false
  for (const [key, value] of Object.entries(data)) {
    if (key === 'version' || !Object.hasOwn(raw, key)) continue
    recognized = true
    // Resuming a waypoint is optional. A bad hint cannot lock progression.
    if (key === 'trip') continue
    const old = raw[key]
    if (key === 'errand') {
      if (
        old !== null &&
        (!data.errand ||
          !old ||
          typeof old !== 'object' ||
          !('region' in old && 'leg' in old) ||
          data.errand.region !== old.region ||
          data.errand.leg !== old.leg)
      )
        return false
    } else if (key === 'ghost') {
      if (old !== null && !data.ghost) return false
    } else if (key === 'prefs' || key === 'explored') {
      if (!old || typeof old !== 'object' || Array.isArray(old)) return false
      for (const [id, item] of Object.entries(old)) {
        if (key === 'prefs') {
          if (Object.hasOwn(data.prefs, id) && data.prefs[id as keyof Preferences] !== item) return false
        } else {
          const sections = data.explored[id]
          if (!Array.isArray(item) || item.some(i => !Array.isArray(sections) || !sections.includes(i)))
            return false
        }
      }
    } else if (Array.isArray(value)) {
      if (!Array.isArray(old) || old.some((entry, i) => entry !== value[i])) return false
    } else if (old !== value) return false
  }
  return recognized
}
function decodeSave(json: string | null) {
  const data = defaultSave()
  if (json === null) return { data, readable: true }
  try {
    const val = JSON.parse(json)
    if (val?.version !== 1) return { data, readable: false }
    const safe = (x: unknown, def: number, max = 1e9) =>
      typeof x === 'number' && Number.isFinite(x) ? clamp(x, 0, max) : def
    const index = (x: unknown, def: number, max: number) => Math.floor(safe(x, def, max))
    data.model = index(val.model, 2, carSpecs.length - 1)
    for (const k of ['xp', 'speed', 'metres'] as const) data[k] = safe(val[k], 0)
    for (const k of ['times', 'traps', 'ramps', 'drifts', 'journeyBest'] as const)
      data[k] = data[k].map((x, i) => safe(val[k]?.[i], x))
    data.stamps = data.stamps.map((_, i) => index(val.stamps?.[i], 0, 3))
    const item = index(val.charm, 0, REGIONS.length + 1)
    data.charm = canEquip(data, item) ? item : 0
    data.medals = data.medals.map((_, i) => index(val.medals?.[i], 0, 3))
    data.boards = data.boards.map((_, i) => val.boards?.[i] === true)
    data.ghost = parseGhost(val.ghost)
    data.explored = parseExplored(val.explored)
    data.trip = typeof val.trip === 'string' && val.trip.length <= 1024 ? val.trip : null
    data.visited = data.visited.map((_, i) => val.visited?.[i] === true)
    if (Array.isArray(val.stops)) {
      for (const key of val.stops) if (stopKeys.has(key) && !data.stops.includes(key)) data.stops.push(key)
    }
    data.paints = data.paints.map((x, i) => index(val.paints?.[i], x, paints.length - 1))
    data.photos = data.photos.map((_, i) => val.photos?.[i] === true)
    data.favors = data.favors.map((_, i) => val.favors?.[i] === true)
    data.fish = data.fish.map((_, i) => index(val.fish?.[i], 0, 300))
    const task = val.errand
    if (
      task &&
      Number.isInteger(task.region) &&
      task.region > 0 &&
      task.region < REGIONS.length &&
      [0, 1, 2].includes(task.leg)
    ) {
      data.errand = { region: task.region, leg: task.leg }
    }
    data.wraps = data.wraps.map((_, i) => {
      const id = val.wraps?.[i]
      return Number.isInteger(id) && data.photos[id - 1] ? id : 0
    })
    for (const k of ['sound', 'music', 'guide'] as const) data.prefs[k] = val.prefs?.[k] !== false
    for (const k of ['light', 'quality', 'difficulty', 'camera', 'flow', 'weather'] as const)
      data.prefs[k] = index(
        val.prefs?.[k],
        data.prefs[k],
        k === 'weather' ? 7 : k === 'light' || k === 'camera' ? 4 : 2
      )
    if (!unlocked(data, data.model)) data.model = 2
    return { data, readable: intact(val, data) }
  } catch {
    return { data, readable: false }
  }
}
export function parseSave(json: string | null): SaveData {
  return decodeSave(json).data
}
export function canEquip(save: SaveData, item: number) {
  if (item === 0) return true
  // Charm 6 is the original five-island crown. Preserve it across world expansions.
  if (item === 6) return save.stamps.slice(0, 5).every(Boolean)
  return save.stamps[item < 6 ? item - 1 : item - 2] > 0
}
export function unlocked(save: SaveData, i: number) {
  if (!Number.isInteger(i) || i < 0 || i >= carSpecs.length) return false
  return i !== 3 || save.medals.reduce((a, b) => a + b, 0) >= 6 || save.xp >= 8000
}
// A locked car may sit in the middle of the roster. Keep the persisted model
// number stable and skip unavailable entries in either direction.
export function nextCarModel(save: SaveData, direction: 1 | -1) {
  const count = carSpecs.length
  for (let n = 1; n <= count; n++) {
    const i = (save.model + direction * n + count) % count
    if (unlocked(save, i)) return i
  }
  return save.model
}
export type SaveStatus = 'ok' | 'unreadable' | 'unsaved'
export type SaveSession = {
  data: SaveData
  readonly status: SaveStatus
  persist(data: SaveData): boolean
}
// Keep the original getSave()/writeSave(data) calls protected as well, without
// adding session state to the serialized v1 data.
const sessions = new WeakMap<SaveData, SaveSession>()
export function openSave(): SaveSession {
  let data: SaveData
  let status: SaveStatus = 'ok'
  let verifyEmpty = false
  try {
    const slot = decodeSave(localStorage.getItem(SAVE_KEY))
    data = slot.data
    if (!slot.readable) status = 'unreadable'
  } catch {
    data = defaultSave()
    status = 'unreadable'
    verifyEmpty = true
  }
  const session: SaveSession = {
    data,
    get status() {
      return status
    },
    persist(progress) {
      if (verifyEmpty) {
        // A transient read failure is recoverable only for a genuinely new slot.
        // Keep checking until the first successful write, including quota retries.
        try {
          if (localStorage.getItem(SAVE_KEY) !== null) {
            status = 'unreadable'
            verifyEmpty = false
            return false
          }
        } catch {
          status = 'unreadable'
          return false
        }
      } else if (status === 'unreadable') return false
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(progress))
        status = 'ok'
        verifyEmpty = false
        return true
      } catch {
        status = 'unsaved'
        return false
      }
    },
  }
  sessions.set(data, session)
  return session
}
export const getSave = () => {
  return openSave().data
}
export function writeSave(data: SaveData) {
  const session = sessions.get(data) ?? openSave()
  sessions.set(data, session)
  return session.persist(data)
}
