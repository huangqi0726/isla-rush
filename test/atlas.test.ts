import test from 'node:test'
import assert from 'node:assert/strict'
import { dist } from '../src/core/math'
import { Path } from '../src/core/roads'
import { routeExit } from '../src/ui/atlas-guides'
import { AtlasWindow } from '../src/ui/atlas-window'

test('zoom preserves a cursor anchor, clips drags to the original sheet and resets exactly', () => {
  const v = new AtlasWindow()
  const sheet = { x: 2752, z: 2752, span: 3620 }
  const point = () => {
    const frame = v.frame(sheet)
    return { x: frame.x + frame.span * 0.246, z: frame.z - frame.span * 0.283 }
  }
  const before = point()
  v.scale(1.4, 0.746, 0.217)
  assert.ok(dist(before, point()) < 1e-8)
  v.scale(18)
  assert.equal(v.zoom, 3)
  v.pan(100, -100)
  const edge = v.frame(sheet)
  assert.ok(Math.abs(edge.x + edge.span / 2 - (sheet.x + sheet.span / 2)) < 1e-8)
  assert.ok(Math.abs(edge.z - edge.span / 2 - (sheet.z - sheet.span / 2)) < 1e-8)
  v.scale(0)
  assert.deepEqual(v.frame(sheet), sheet)
})

test('radar follows a bend and the first forward crossing, including on a return leg', () => {
  const path = new Path([
    { x: 0, z: 0 },
    { x: 0, z: -60 },
    { x: 200, z: -60 },
    { x: 200, z: 0 },
    { x: 0, z: 0 },
    { x: -240, z: 0 },
  ])
  const d = { x: 0, z: 0 }
  const turn = routeExit(path, d, 0, 100)!
  assert.ok(dist(turn, { x: 80, z: -60 }) < 1e-8)
  assert.equal(turn.h, Math.PI / 2)
  const next = routeExit(path, d, path.points[4].s, 100)!
  assert.equal(next.x, -100)
  assert.equal(next.h, -Math.PI / 2)
  assert.equal(routeExit(path, { x: -200, z: 0 }, path.length - 40, 100), undefined)
})

test('a driver outside the radar corridor is guided to the course, including a missed gate', () => {
  const path = new Path([
    { x: 0, z: 0 },
    { x: 0, z: -320 },
  ])
  const d = { x: 150, z: -70 }
  const aim = routeExit(path, d, 70, 100)!
  assert.ok(dist(aim, { x: 50, z: -70 }) < 1e-8)
  assert.equal(aim.h, -Math.PI / 2)
  assert.equal(aim.s, 70)
})

test('one canvas keeps its zoom across tabs, suppresses drag clicks and handles arrows without moving the selection', t => {
  const previous = globalThis.requestAnimationFrame
  t.after(() => {
    globalThis.requestAnimationFrame = previous
  })
  globalThis.requestAnimationFrame = cb => {
    cb(0)
    return 1
  }
  const canvas = Object.assign(new EventTarget(), {
    style: {},
    closest: () => null,
    clientWidth: 400,
    clientHeight: 400,
    isConnected: true,
    setPointerCapture() {},
  }) as unknown as HTMLCanvasElement
  const viewport = new AtlasWindow()
  const sheet = { x: 0, z: 0, span: 1000 }
  const target = { x: 425, z: 0 }
  let renders = 0
  const draw = () => {
    renders++
    viewport.prepare(canvas, sheet, true, target, draw)
  }
  const send = (type: string, data = {}) =>
    canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), data))
  draw()
  viewport.zoomBy(2)
  assert.ok(Math.abs(viewport.frame(sheet).x - target.x) < 250)
  draw()
  assert.equal(viewport.zoom, 2)
  const finger = { pointerId: 1, isPrimary: true, button: 0, clientX: 80, clientY: 250 }
  send('pointerdown', finger)
  send('pointermove', { ...finger, clientX: 160 })
  send('pointerup', { ...finger, clientX: 160 })
  assert.equal(send('click'), false)
  assert.equal(send('click'), true)
  assert.equal(send('keydown', { key: 'ArrowLeft' }), false)
  assert.equal(renders, 5, 'one repaint per event after reusing the same canvas')
  viewport.prepare(canvas, sheet, false, undefined, draw)
  assert.equal(viewport.zoom, 1)
  assert.equal(send('keydown', { key: 'ArrowLeft' }), true)
  viewport.zoomBy(2)
  assert.equal(viewport.zoom, 1)
})
