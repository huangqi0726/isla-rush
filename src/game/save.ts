import { parseExplored, type Explored } from './discovery'
import { REGIONS } from '../core/world'
import { carSpecs, paints, races, traps, boards, ramps } from './data'
import { parseGhost, type Ghost } from './ghost'
import { zones } from './stunts'
import { landmarks } from '../core/places'
import { clamp } from '../core/math'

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
  explored: Explored
  prefs: Preferences
}
export const SAVE_KEY = 'isla.rush.v1'
export function defaultSave(): SaveData {
  return {
    version: 1,
    model: 2,
    paints: carSpecs.map(c => c.default),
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
    explored: {},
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
export function parseSave(json: string | null): SaveData {
  const data = defaultSave()
  if (!json) return data
  try {
    const val = JSON.parse(json)
    if (val?.version !== 1) return data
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
    data.visited = data.visited.map((_, i) => val.visited?.[i] === true)
    data.paints = data.paints.map((x, i) => index(val.paints?.[i], x, paints.length - 1))
    for (const k of ['sound', 'music', 'guide'] as const) data.prefs[k] = val.prefs?.[k] !== false
    for (const k of ['light', 'quality', 'difficulty', 'camera', 'flow', 'weather'] as const)
      data.prefs[k] = index(
        val.prefs?.[k],
        data.prefs[k],
        k === 'weather' ? 7 : k === 'light' ? 4 : k === 'camera' ? 3 : 2
      )
    if (!unlocked(data, data.model)) data.model = 2
    return data
  } catch {
    return data
  }
}
export function canEquip(save: SaveData, item: number) {
  if (item === 0) return true
  // Charm 6 is the original five-island crown. Preserve it across world expansions.
  if (item === 6) return save.stamps.slice(0, 5).every(Boolean)
  return save.stamps[item < 6 ? item - 1 : item - 2] > 0
}
export function unlocked(save: SaveData, i: number) {
  return i !== 3 || save.medals.reduce((a, b) => a + b, 0) >= 6 || save.xp >= 8000
}
export const getSave = () => {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY))
  } catch {
    return defaultSave()
  }
}
export function writeSave(data: SaveData) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
