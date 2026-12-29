import { lap } from '../test/pilot'
import { Simulation } from '../src/game/sim'
import { races } from '../src/game/data'
const s = new Simulation()
const arr = []
const levels = process.argv.includes('--all') ? [0, 1, 2] : [1]
for (const difficulty of levels) {
  s.save.prefs.difficulty = difficulty
  for (const id of [2, 0, 1, 3]) for (const i in races) arr.push({ difficulty, ...lap(s, +i, id) })
}
console.table(arr)
if (!arr.every(r => r.finish && r.gate === r.count && r.restores === 0)) process.exitCode = 1
