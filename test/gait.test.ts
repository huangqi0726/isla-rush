import assert from 'node:assert/strict'
import test from 'node:test'
import { runSpeed, runWeight, stepLength, walkSpeed } from '../src/core/gait'

test('walk and sprint have separate adult cadences with short steps at low stick pressure', () => {
  assert.equal(walkSpeed, 1.82)
  assert.equal(runSpeed, 6.12)
  assert.ok(Math.abs(walkSpeed / stepLength(walkSpeed) - 2.25) < 1e-8)
  assert.ok(Math.abs(runSpeed / stepLength(runSpeed) - 3.6) < 1e-8)
  assert.ok(stepLength(0.4) < stepLength(walkSpeed) * 0.5)
  assert.equal(runWeight(walkSpeed), 0)
  assert.equal(runWeight(runSpeed), 1)
})

test('stride, cadence and running blend rise continuously through acceleration and a reversal', () => {
  let frequency = 0,
    length = stepLength(0),
    blend = 0
  assert.ok(length > 0)
  for (let i = 1; i <= 612; i++) {
    const speed = i * 0.01
    const step = stepLength(speed),
      rate = speed / step,
      run = runWeight(speed)
    assert.equal(stepLength(-speed), step)
    assert.equal(runWeight(-speed), run)
    assert.ok(step > length && step - length < 0.006)
    assert.ok(rate > frequency && rate - frequency < 0.071 && rate <= 3.600001)
    assert.ok(run >= blend && run <= 1 && run - blend < 0.007)
    frequency = rate
    length = step
    blend = run
  }
})
