import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { wildPlaces } from '../src/core/backcountry'
import { runSpeed, walkSpeed } from '../src/core/gait'
import { roadById } from '../src/core/roads'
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

// Use the event clock rather than real sleeps to cover both tap boundaries.
function key(win: EventTarget, code: string, time: number, up = false, repeat = false) {
  const e = Object.assign(new Event(up ? 'keyup' : 'keydown'), { code, repeat })
  Object.defineProperty(e, 'timeStamp', { value: time })
  win.dispatchEvent(e)
}

test('double-tap and hold either forward key on foot, release it to stop running', t => {
  const { c, win } = controls(t)
  c.onFoot = () => true
  for (const code of ['KeyW', 'ArrowUp']) {
    key(win, code, 0)
    assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
    key(win, code, 92, true)
    assert.deepEqual(c.poll(), neutral())
    key(win, code, 203)
    key(win, code, 270, false, true)
    key(win, 'KeyA', 452)
    for (let i = 0; i < 60; i++) assert.deepEqual(c.poll(), { ...neutral(), throttle: 1, steer: -1, boost: true })
    key(win, code, 1400, true)
    assert.deepEqual(c.poll(), { ...neutral(), steer: -1 })
    key(win, 'KeyA', 1410, true)
    key(win, code, 1431)
    assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
    c.clear()
  }
})

test('key repeats, ordinary held walks, mixed taps and interrupted taps never latch a sprint', t => {
  const { c, win, doc } = controls(t)
  let walking = true
  c.onFoot = () => walking
  key(win, 'KeyW', 0)
  key(win, 'KeyW', 92, false, true)
  key(win, 'KeyW', 157)
  assert.equal(c.poll().boost, false)
  for (const [release, next] of [
    [457, 490],
    [58, 451],
    [202, 382],
  ]) {
    c.clear()
    key(win, 'KeyW', 0)
    key(win, 'KeyW', release, true)
    key(win, 'KeyW', next)
    assert.equal(c.poll().boost, false)
  }
  for (const stop of ['ArrowUp', 'KeyS', 'clear', 'door', 'blur', 'menu', 'hidden']) {
    c.clear()
    key(win, 'KeyW', 0)
    key(win, 'KeyW', 64, true)
    if (stop === 'door') c.changeVehicleMode()
    else if (stop === 'blur') win.dispatchEvent(new Event('blur'))
    else if (stop === 'menu') {
      walking = false
      c.poll()
      walking = true
    } else if (stop === 'hidden') {
      Object.assign(doc, { hidden: true })
      doc.dispatchEvent(new Event('visibilitychange'))
      Object.assign(doc, { hidden: false })
    } else if (stop === 'clear') c.clear()
    else {
      key(win, stop, 78)
      key(win, stop, 112, true)
    }
    key(win, 'KeyW', 160)
    assert.equal(c.poll().boost, false, stop)
  }
  walking = false
  for (const code of ['KeyW', 'ArrowUp']) {
    c.clear()
    key(win, code, 0)
    key(win, code, 70, true)
    key(win, code, 144)
    assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
  }
})

test('both Shift keys and gamepad A retain the hold-to-run path independently of the movement direction', t => {
  const { c, win, pad } = controls(t)
  c.onFoot = () => true
  key(win, 'KeyD', 0)
  for (const code of ['ShiftLeft', 'ShiftRight']) {
    key(win, code, 38)
    assert.deepEqual(c.poll(), { ...neutral(), steer: 1, boost: true })
    key(win, code, 71, true)
    assert.deepEqual(c.poll(), { ...neutral(), steer: 1 })
  }
  key(win, 'KeyD', 95, true)
  pad.axes[1] = -1
  pad.buttons[0].value = 1
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1, boost: true })
  pad.buttons[0].value = 0
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
})

test('touch toggles running on foot while steering independently and still holds nitro in a car', t => {
  const { c, win, doc } = controls(t)
  let walking = true
  c.onFoot = () => walking
  const press = (id: number, hold: string) => {
    doc.dataset.hold = hold
    doc.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'touch', pointerId: id }))
  }
  const release = (id: number, cancel = false) =>
    win.dispatchEvent(Object.assign(new Event(cancel ? 'pointercancel' : 'pointerup'), { pointerId: id }))
  press(1, 'KeyW')
  press(2, 'ShiftLeft')
  assert.equal(c.poll().boost, true)
  release(2, true)
  assert.equal(c.poll().boost, false)
  press(3, 'ShiftLeft')
  release(3)
  assert.equal(c.runLatched, true)
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1, boost: true })
  press(4, 'KeyA')
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1, boost: true, steer: -1 })
  release(1)
  release(4)
  press(5, 'KeyW')
  assert.equal(c.poll().boost, true)
  press(6, 'ShiftLeft')
  release(6)
  assert.equal(c.runLatched, false)
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
  press(7, 'ShiftLeft')
  release(7)
  c.changeVehicleMode()
  walking = false
  assert.equal(c.runLatched, false)
  assert.deepEqual(c.poll(), neutral())
  press(8, 'ShiftLeft')
  assert.equal(c.poll().boost, true)
  release(8)
  assert.deepEqual(c.poll(), neutral())
})

test('switching devices, pausing or blurring drops the run toggle and its pending gesture', t => {
  const { c, win, doc, pad } = controls(t)
  c.onFoot = () => true
  doc.dataset.hold = 'ShiftLeft'
  const press = () =>
    doc.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'touch', pointerId: 2 }))
  const up = () => win.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 2 }))
  press()
  c.clear()
  up()
  assert.deepEqual(c.poll(), neutral())
  press()
  up()
  key(win, 'KeyW', 220)
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
  assert.equal(c.runLatched, false)
  c.clear()
  press()
  up()
  pad.axes[1] = -1
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
  assert.equal(c.runLatched, false)
  pad.axes[1] = 0
  press()
  up()
  win.dispatchEvent(new Event('blur'))
  assert.equal(c.runLatched, false)
  assert.deepEqual(c.poll(), neutral())
  const message = '移动时按住 Shift 奔跑'
  assert.equal(drivingHint(message, 'keyboard'), message)
  assert.equal(drivingHint(message, 'gamepad'), '移动时按住 A 奔跑')
  assert.equal(drivingHint(message, 'touch'), '移动时点「奔跑」切换')
})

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

test('the same walker goes from walking to running and back without carrying sprint into the car', t => {
  const s = fresh()
  s.locals = []
  s.teleport(roadById.Da.pose(0.5))
  assert.ok(s.toggleWalk())
  const { c, win } = controls(t)
  c.onFoot = () => !!s.walker && s.driving
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) s.tick(c.poll(0.01))
  }
  key(win, 'KeyW', 0)
  advance(64)
  assert.ok(!s.walker?.boosting && Math.abs(s.car.speed - walkSpeed) < 0.02)
  key(win, 'ShiftRight', 640)
  advance(84)
  assert.ok(s.walker?.boosting && Math.abs(s.car.speed - runSpeed) < 0.02)
  key(win, 'ShiftRight', 1480, true)
  advance(64)
  assert.ok(!s.walker?.boosting && Math.abs(s.car.speed - walkSpeed) < 0.02)
  key(win, 'KeyW', 2120, true)
  key(win, 'KeyW', 2371)
  key(win, 'KeyW', 2423, true)
  key(win, 'KeyW', 2498)
  advance(84)
  assert.ok(s.walker?.boosting && Math.abs(s.car.speed - runSpeed) < 0.02)
  s.reset()
  c.changeVehicleMode()
  advance(25)
  assert.ok(!s.walker)
  assert.equal(s.car.speed, 0)
  assert.equal(s.car.nitro, 1)
})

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

test('holding Shift before opening a door starts running without releasing the key first', t => {
  const { c, win } = controls(t)
  const sim = fresh()
  sim.locals = []
  c.onFoot = () => !!sim.walker && sim.driving
  c.onAction = code => {
    if (code === 'KeyY') sim.toggleWalk()
    if (code === 'KeyR') sim.reset()
  }
  let onFoot = false
  sim.onChange = () => {
    if (onFoot !== !!sim.walker) {
      onFoot = !!sim.walker
      c.changeVehicleMode(onFoot)
    }
  }
  for (const [shift, forward, early] of [
    ['ShiftLeft', 'KeyW', false],
    ['ShiftRight', 'ArrowUp', true],
  ] as const) {
    c.clear()
    sim.teleport(roadById.Da.pose(0.52))
    key(win, shift, 10)
    if (early) key(win, forward, 20)
    key(win, 'KeyY', 30)
    key(win, 'KeyY', 59, true)
    if (!early) key(win, forward, 68)
    key(win, shift, 70, false, true)
    for (let i = 0; i < 100; i++) sim.tick(c.poll(0.01))
    assert.ok(sim.walker?.boosting && Math.abs(sim.car.speed - runSpeed) < 0.02)
    key(win, 'KeyR', 1200)
    assert.deepEqual(c.poll(), neutral())
    assert.equal(sim.car.nitro, 1)
  }
})

test('pressing the movement stick with A already held preserves sprint, not a held handbrake or pedals', t => {
  const { c, pad } = controls(t)
  let walking = false
  c.onFoot = () => walking
  c.onPadAction = key => {
    if (key === 'KeyY') {
      walking = !walking
      c.changeVehicleMode(walking)
      return true
    }
  }
  pad.axes[1] = -1
  for (const i of [0, 1, 6, 7, 10]) pad.buttons[i].value = 1
  assert.deepEqual(c.poll(), neutral())
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1, boost: true })
  pad.axes[1] = 0
  pad.buttons[10].value = 0
  assert.deepEqual(c.poll(), { ...neutral(), boost: true })
  pad.axes[1] = -1
  pad.buttons[10].value = 1
  assert.deepEqual(c.poll(), neutral())
  assert.deepEqual(c.poll(), neutral())
})

test('a held menu confirmation never becomes a run when stepping out', t => {
  const { c, pad } = controls(t)
  c.onPadAction = key => key === 'ShiftLeft'
  pad.buttons[0].value = 1
  c.poll()
  c.onPadAction = () => false
  c.onFoot = () => true
  c.changeVehicleMode(true)
  assert.deepEqual(c.poll(), neutral())
  pad.buttons[0].value = 0
  c.poll()
  pad.buttons[0].value = 1
  assert.equal(c.poll().boost, true)
})

test('touch crossing the door retains forward and held boost only until each original finger lifts', t => {
  const { c, doc, win } = controls(t)
  for (const [i, code] of ['KeyW', 'ShiftLeft', 'Space', 'KeyS'].entries()) {
    doc.dataset.hold = code
    doc.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: i, pointerType: 'touch' }))
  }
  c.onFoot = () => true
  c.changeVehicleMode(true)
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1, boost: true })
  win.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 1 }))
  assert.equal(c.runLatched, false)
  assert.deepEqual(c.poll(), { ...neutral(), throttle: 1 })
  win.dispatchEvent(Object.assign(new Event('pointercancel'), { pointerId: 0 }))
  assert.deepEqual(c.poll(), neutral())
})
