import test from 'node:test'
import assert from 'node:assert/strict'
import { races } from '../src/game/data'
import { createRace } from '../src/game/race'
import { cornerPose } from '../src/view/rival-pose'

test('switching between race grids cannot tip the body off its wheels', () => {
  for (const race of races) {
    for (const bot of createRace(race).rivals)
      assert.deepEqual(cornerPose(race.path, bot.s, bot.speed, 2.9), { steer: 0, roll: 0 })
    let lean = 0
    for (let s = 1; s < race.path.length; s += 7) {
      const fast = cornerPose(race.path, s, 40, 3.24)
      const slow = cornerPose(race.path, s, 15, 3.24)
      assert.ok(Math.abs(fast.roll) <= 0.087 && Math.abs(fast.steer) <= 1)
      assert.ok(Math.abs(slow.roll) <= Math.abs(fast.roll))
      assert.equal(fast.steer, slow.steer)
      lean = Math.max(lean, Math.abs(fast.roll))
    }
    assert.ok(lean > 0.005, race.name)
  }
})
