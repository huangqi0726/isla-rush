import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { wildPlaces } from '../src/core/backcountry'
import { gateways, races } from '../src/game/data'
import { neutral } from '../src/game/drive'
import { Controls, drivingAction, drivingHint, padShortcut, resultAction } from '../src/game/input'
import { journeyGuide, outposts } from '../src/game/journeys'
import { Simulation } from '../src/game/sim'
import { stunts } from '../src/game/stunts'

// Dispatch the same button edges and pointer IDs as the browser, without a GPU
// or a page. Each test restores the host globals after polling the real Controls.
function controls(t: TestContext) {
  class Surface extends EventTarget {
    dataset = { hold: '' }
    classList = { add() {}, remove() {} }
    closest() {
      return this
    }
    setPointerCapture() {}
    querySelectorAll() {
      return []
    }
  }
  const win = new EventTarget(),
    doc = new Surface()
  const pad = { connected: true, buttons: Array.from({ length: 16 }, () => ({ value: 0 })), axes: [0, 0, 0, 0] }
  for (const [key, value] of Object.entries({
    window: win,
    document: doc,
    Element: Surface,
    HTMLInputElement: Surface,
    HTMLButtonElement: Surface,
    navigator: { getGamepads: () => [null, pad] },
  })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  return { c: new Controls(new Surface() as unknown as HTMLCanvasElement), pad, doc, win }
}

test('Held A and B never confirm or close the results screen until released and pressed again', t => {
  const { c, pad } = controls(t)
  for (const button of [0, 1]) {
    const events: string[] = []
    let panel = false
    c.onPadAction = key => {
      events.push(key)
      return panel
    }
    pad.buttons[button].value = 1
    const first = c.poll()
    assert.equal(button === 0 ? first.boost : first.handbrake, true)
    assert.equal(c.mode, 'gamepad')
    panel = true
    c.clear()
    for (let i = 0; i < 8; i++) assert.deepEqual(c.poll(), neutral())
    assert.equal(events.length, 1)
    pad.buttons[button].value = 0
    c.poll()
    pad.buttons[button].value = 1
    assert.deepEqual(c.poll(), neutral())
    assert.equal(events.length, 2)
    pad.buttons[button].value = 0
    c.poll()
  }
})

test('RB interactions consume look-back only until release, without affecting keyboard Q', t => {
  const { c, pad, win } = controls(t)
  let prompt = true
  c.onPadAction = key => key === 'KeyQ' && prompt
  pad.buttons[5].value = 1
  c.poll()
  assert.equal(c.lookBack, false)
  prompt = false
  c.poll()
  assert.equal(c.lookBack, false)
  pad.buttons[5].value = 0
  c.poll()
  pad.buttons[5].value = 1
  c.poll()
  assert.equal(c.lookBack, true)
  pad.connected = false
  c.poll()
  assert.equal(c.lookBack, false)
  win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyQ' }))
  c.poll()
  assert.equal(c.lookBack, true)
  assert.equal(c.mode, 'keyboard')
})

test('Touch steering and throttle release independently and return to pad mode on trigger input', t => {
  const { c, pad, doc, win } = controls(t)
  for (const [i, hold] of ['KeyA', 'KeyW'].entries()) {
    doc.dataset.hold = hold
    doc.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: i, pointerType: 'touch' }))
  }
  assert.equal(c.mode, 'touch')
  assert.deepEqual(c.poll(), { ...neutral(), steer: -1, throttle: 1 })
  win.dispatchEvent(Object.assign(new Event('pointercancel'), { pointerId: 0 }))
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
  win.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 1 }))
  assert.deepEqual(c.poll(), neutral())
  pad.buttons[7].value = 0.7
  assert.equal(c.poll().throttle, 0.7)
  assert.equal(c.mode, 'gamepad')
})

const map = new Simulation().map
const fresh = () => new Simulation(undefined, map)

test('Keyboard, touch and RB all use the same nearby card, speed threshold and route priority', () => {
  const s = fresh()
  assert.equal(drivingAction(s), undefined)
  for (const point of [races[0].spawn, outposts[0]]) {
    s.teleport(point)
    s.car.speed = 47 / 3.6
    assert.equal(drivingAction(s), 'near')
    assert.equal(padShortcut(s, 'KeyQ'), 'near')
    s.car.speed = 48 / 3.6
    assert.equal(padShortcut(s, 'KeyQ'), undefined)
    s.car.speed = 0
    s.notify('消息')
    assert.equal(drivingAction(s), undefined)
    s.setWaypoint(gateways[5], '高原')
    s.toast.time = 0
    assert.equal(drivingAction(s), undefined)
  }
})

test('A stopped vista offers a photo, and six coins unlock early banking with device-specific hints', () => {
  const s = fresh()
  s.teleport(wildPlaces.find(a => a.kind === 'crater')!.pose)
  assert.equal(drivingAction(s), 'photo')
  assert.equal(padShortcut(s, 'KeyQ'), 'photo')
  s.car.speed = 4.1
  assert.equal(drivingAction(s), undefined)
  s.startJourney(2)
  s.journey!.count = 0
  s.journey!.found = 5
  assert.equal(padShortcut(s, 'KeyQ'), undefined)
  s.journey!.found = 6
  assert.equal(padShortcut(s, 'KeyQ'), 'bank')
  const hint = journeyGuide(s.journey!, s.car)
  assert.match(drivingHint(hint, 'gamepad'), /RB/)
  assert.match(drivingHint(hint, 'keyboard'), /Enter/)
  assert.doesNotMatch(drivingHint(hint, 'touch'), /Enter|RB/)
  s.rewind = true
  assert.equal(drivingAction(s), undefined)
  s.rewind = false
  s.bankTreasure()
  assert.equal(s.report?.won, true)
})

test('X retries the current stunt and otherwise remains reset; default results action follows the primary button', () => {
  const s = fresh()
  s.locals = []
  s.leaveCamp()
  assert.equal(padShortcut(s, 'KeyR'), undefined)
  s.stuntRoute(
    stunts.find(t => t.name === '中央大道')!,
    1,
    true
  )
  assert.equal(padShortcut(s, 'KeyR'), 'retryStunt')
  for (let i = 0; i < 650 && !s.attempt; i++) s.tick({ ...neutral(), throttle: 1 })
  assert.ok(s.attempt)
  assert.equal(padShortcut(s, 'KeyR'), 'retryStunt')
  s.startRace(0, true)
  assert.equal(padShortcut(s, 'KeyR'), undefined)
  assert.equal(resultAction(s), 'retry')
  s.retry()
  assert.ok(s.trial && !s.run?.rivals.length)
  s.startRace(0)
  assert.equal(resultAction(s), 'retire')
  assert.equal(s.run?.rivals.length, 5)
})

test('stick rotation takes equal real time at 30 to 144 Hz, and walking uses the full left stick', t => {
  const { c, pad } = controls(t)
  c.onFoot = () => true
  pad.axes = [0, -1, 0, 0]
  assert.equal(c.poll().throttle, 1)
  assert.equal(c.mode, 'gamepad')
  pad.axes = [0, 1, 1, -0.58]
  for (const hz of [30, 60, 90, 120, 144]) {
    c.orbit = c.elevation = 0
    for (let i = 0; i < hz; i++) assert.equal(c.poll(1 / hz).brake, 1)
    assert.ok(Math.abs(c.orbit - 2.28) < 0.00001)
    assert.ok(Math.abs(c.elevation + 0.58 * 1.56) < 0.00001)
  }
  c.onFoot = () => false
  assert.equal(c.poll().brake, 0)
})
test('stick clicks map to walking and the driver journal only on the down edge', t => {
  const { c, pad } = controls(t)
  const edges: string[] = []
  c.onPadAction = key => {
    edges.push(key)
    return true
  }
  for (const i of [10, 11]) {
    pad.buttons[i].value = 1
    c.poll()
    c.poll()
    pad.buttons[i].value = 0
    c.poll()
  }
  assert.deepEqual(edges, ['KeyY', 'KeyN'])
})

test('returning to the parked car clears running, braking and held analog controls before polling', t => {
  const { c, pad, win } = controls(t)
  let walking = true
  c.onFoot = () => walking
  c.onPadAction = key => {
    if (key === 'KeyR') {
      walking = false
      c.changeVehicleMode()
      return true
    }
  }
  win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyW' }))
  win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'ShiftLeft' }))
  pad.axes = [0.5, -0.9, 0, 0]
  pad.buttons[7].value = 1
  pad.buttons[0].value = 1
  assert.equal(c.poll().throttle, 1)
  pad.buttons[2].value = 1
  assert.deepEqual(c.poll(), neutral())
  assert.deepEqual(c.poll(), neutral())
  pad.buttons[6].value = 0.73
  assert.equal(c.poll().brake, 0.73)
  pad.buttons[7].value = pad.buttons[6].value = pad.buttons[0].value = pad.buttons[2].value = 0
  pad.axes.fill(0)
  assert.deepEqual(c.poll(), neutral())
  pad.buttons[7].value = 0.52
  assert.equal(c.poll().throttle, 0.52)
})
