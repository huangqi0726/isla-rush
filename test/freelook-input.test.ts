import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { Controls } from '../src/game/input'

const emit = (target: EventTarget, name: string, props = {}) =>
  target.dispatchEvent(Object.assign(new Event(name), props))

// Dispatch real input handlers, with independent lock requests and grants.
// The browser may deny, delay, or release a lock without a keyboard event.
function setup(t: TestContext) {
  class Surface extends EventTarget {
    setPointerCapture() {}
    querySelectorAll() {
      return []
    }
    closest() {
      return null
    }
  }
  const win = new EventTarget()
  const state = { requests: 0, exits: 0, actions: [] as string[], transitions: [] as boolean[], driving: true }
  const canvas = Object.assign(new Surface(), {
    requestPointerLock: (() => {
      state.requests++
    }) as (() => void | Promise<void>) | undefined,
  })
  const doc = Object.assign(new Surface(), {
    pointerLockElement: null as Surface | null,
    hidden: false,
    exitPointerLock() {
      state.exits++
      setLock(null)
    },
  })
  const setLock = (element: Surface | null) => {
    doc.pointerLockElement = element
    emit(doc, 'pointerlockchange')
  }
  for (const [key, value] of Object.entries({
    window: win,
    document: doc,
    Element: Surface,
    HTMLInputElement: Surface,
    HTMLButtonElement: Surface,
    navigator: { getGamepads: () => [] },
  })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const c = new Controls(canvas as unknown as HTMLCanvasElement)
  c.canFreeLook = () => state.driving
  c.onFreeLook = value => state.transitions.push(value)
  c.onAction = code => state.actions.push(code)
  const key = (code: string) => {
    emit(win, 'keydown', { code })
    emit(win, 'keyup', { code })
  }
  const pointer = (event: string, x: number, button = 0, pointerType = 'mouse') =>
    emit(event === 'pointerup' || event === 'pointercancel' ? win : canvas, event, {
      pointerId: 5,
      pointerType,
      button,
      clientX: x,
      clientY: 50,
    })
  return { c, state, win, doc, canvas, setLock, key, pointer }
}

test('L enables relative look during a drive without losing throttle or remapping sound', t => {
  const { c, state, win, doc, canvas, setLock, key } = setup(t)
  state.driving = false
  key('KeyL')
  state.driving = true
  emit(canvas, 'mousemove', { clientX: 10, clientY: 20 })
  key('KeyV')
  emit(win, 'keydown', { code: 'KeyW' })
  assert.equal(state.requests, 0)
  key('KeyL')
  emit(win, 'keydown', { code: 'KeyL', repeat: true })
  assert.equal(state.requests, 1)
  setLock(canvas)
  emit(canvas, 'mousemove', { clientX: 60, clientY: 30 })
  emit(doc, 'mousemove', { movementX: 50, movementY: 10 })
  assert.equal(c.orbit, 50 * 0.0038)
  assert.equal(c.elevation, 10 * 0.0038)
  for (let i = 0; i < 150; i++) assert.equal(c.poll().throttle, 1)
  assert.equal(c.orbit, 50 * 0.0038)
  emit(doc, 'mousemove', { movementX: -15, movementY: -1000 })
  assert.equal(c.elevation, -0.26)
  key('Escape')
  assert.deepEqual([c.freeLook, c.orbit, c.elevation, state.exits], [false, 0, 0, 1])
  assert.equal(c.poll().throttle, 1)
  assert.deepEqual(state.actions, ['KeyV', 'KeyW'])
  key('Escape')
  assert.deepEqual(state.actions, ['KeyV', 'KeyW', 'Escape'])
  assert.deepEqual(state.transitions, [true, false])
})

test('only a short left click toggles look, while dragging and touch retain their original direction', t => {
  const { c, state, doc, canvas, setLock, pointer } = setup(t)
  state.driving = false
  pointer('pointerdown', 10)
  pointer('pointerup', 10)
  state.driving = true
  pointer('pointerdown', 10, 2)
  pointer('pointerup', 10, 2)
  pointer('pointerdown', 10)
  pointer('pointercancel', 10)
  pointer('pointerdown', 10, 0, 'touch')
  pointer('pointermove', 12, 0, 'touch')
  pointer('pointerup', 12, 0, 'touch')
  assert.equal(c.orbit, -2 * 0.00591)
  pointer('pointerdown', 10)
  pointer('pointermove', 14)
  pointer('pointermove', 10)
  pointer('pointerup', 10)
  assert.equal(state.requests, 0)
  pointer('pointerdown', 10)
  pointer('pointerup', 13)
  assert.equal(state.requests, 1)
  setLock(canvas)
  pointer('pointerdown', 10)
  emit(doc, 'mousemove', { movementX: -45, movementY: 0 })
  pointer('pointerup', 10)
  assert.ok(c.freeLook)
  pointer('pointerdown', 10)
  pointer('pointerup', 10)
  assert.deepEqual(state.transitions, [true, false])
  assert.equal(state.exits, 1)
})

test('a browser-side unlock recentres immediately and its Escape does not also pause', t => {
  const { c, doc, canvas, state, key, setLock } = setup(t)
  c.toggleFreeLook()
  setLock(canvas)
  emit(doc, 'mousemove', { movementX: 200, movementY: 50 })
  setLock(null)
  assert.deepEqual([c.freeLook, c.orbit, c.elevation], [false, 0, 0])
  key('Escape')
  assert.deepEqual(state.actions, [])
  key('Escape')
  assert.deepEqual(state.actions, ['Escape'])
  assert.equal(state.exits, 0)
})

test('missing, throwing or denied lock requests fall back to mouse movement strictly inside the canvas', async t => {
  const { c, doc, canvas, state, key } = setup(t)
  const mouse = (clientX: number, clientY: number) => emit(canvas, 'mousemove', { clientX, clientY })
  for (const request of [
    undefined,
    () => {
      throw new Error('disabled')
    },
    () => Promise.reject(new Error('denied')),
  ]) {
    canvas.requestPointerLock = request
    mouse(5, 5)
    key('KeyL')
    await Promise.resolve()
    emit(doc, 'pointerlockerror')
    mouse(25, 15)
    assert.equal(c.orbit, 20 * 0.0038)
    assert.equal(c.elevation, 10 * 0.0038)
    emit(canvas, 'mouseleave')
    emit(doc, 'mousemove', { movementX: 1400, movementY: 240 })
    mouse(670, 10)
    assert.equal(c.orbit, 20 * 0.0038)
    mouse(650, 10)
    assert.equal(c.orbit, 0)
    emit(canvas, 'mousemove', { movementX: 4, movementY: 0 })
    assert.equal(c.orbit, 4 * 0.0038)
    key('KeyL')
    assert.ok(!c.freeLook)
  }
  assert.equal(state.exits, 0)
})

test('menus, blur, hidden pages and delayed grants cannot strand or renew a lock', t => {
  const { c, win, doc, canvas, state, setLock, key } = setup(t)
  key('KeyL')
  c.resetOrbit()
  setLock(canvas)
  assert.equal(doc.pointerLockElement, null)
  for (const stop of ['menu', 'blur', 'hidden']) {
    state.driving = true
    key('KeyL')
    setLock(canvas)
    if (stop === 'menu') {
      state.driving = false
      c.poll()
    } else if (stop === 'blur') emit(win, 'blur')
    else {
      doc.hidden = true
      emit(doc, 'visibilitychange')
    }
    assert.equal(doc.pointerLockElement, null)
    assert.ok(!c.freeLook)
    emit(win, 'focus')
    assert.ok(!c.freeLook)
  }
  assert.equal(state.requests, 4)
  assert.equal(state.exits, 4)
  doc.hidden = false
  setLock(doc)
  key('KeyL')
  assert.equal(state.requests, 4)
  assert.equal(doc.pointerLockElement, doc)
})

test('photo pinch zoom has no yaw impulse on either finger lift and is never enabled during driving', t => {
  const { c, canvas, win } = setup(t)
  const touch = (event: string, id: number, x: number) =>
    emit(event === 'pointerup' ? win : canvas, event, {
      pointerType: 'touch',
      pointerId: id,
      clientX: x,
      clientY: 35,
    })
  c.onZoom = () => true
  for (const release of [1, 2]) {
    c.resetOrbit()
    touch('pointerdown', 1, 100)
    touch('pointerdown', 2, 200)
    touch('pointermove', 2, 250)
    assert.equal(c.zoom, 2 / 3)
    assert.equal(c.orbit, 0)
    touch('pointerup', release, release === 1 ? 100 : 250)
    touch('pointermove', 3 - release, release === 1 ? 251 : 101)
    assert.equal(c.orbit, -0.00591)
    touch('pointerup', 3 - release, 101)
    assert.equal(c.drag, null)
  }
  c.resetOrbit()
  c.onZoom = () => false
  touch('pointerdown', 1, 50)
  touch('pointerdown', 2, 75)
  touch('pointermove', 2, 108)
  assert.equal(c.zoom, 1)
})
