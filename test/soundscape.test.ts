import test from 'node:test'
import assert from 'node:assert/strict'
import { bridges, spawn } from '../src/core/roads'
import { falls } from '../src/core/features'
import { driver, type Driver } from '../src/game/drive'
import { carSpecs } from '../src/game/data'
import { Climate } from '../src/game/climate'
import { AudioEngine } from '../src/game/audio'
import type { Simulation } from '../src/game/sim'
import {
  bridgePanel,
  contactSound,
  geothermal,
  listenerRight,
  motors,
  passingTrain,
  powertrain,
  waterside,
} from '../src/game/ambience'

test('Every powertrain has a distinct tone; combustion engines unload on overrun or shifts', () => {
  const idle = driver(spawn)
  const run = { ...idle, gear: 3, rpm: 0.74, speed: 29, dive: 0.029 }
  assert.equal(motors.length, carSpecs.length)
  assert.equal(new Set(motors.map(v => v.harmonics.join())).size, carSpecs.length)
  const pitches = motors.map((_, i) => powertrain(run, i, 0).firing)
  assert.equal(new Set(pitches).size, carSpecs.length)
  assert.equal(pitches[2], Math.min(...pitches))
  assert.equal(pitches[3], Math.max(...pitches.filter((_, i) => !motors[i].electric)))
  for (const i of motors.keys()) {
    const open = powertrain(run, i, 1)
    const coast = powertrain({ ...run, dive: -0.008 }, i, 1)
    const shift = powertrain({ ...run, shift: 0.09 }, i, 1)
    assert.equal(!!motors[i].electric, !!carSpecs[i].directDrive)
    if (motors[i].electric) {
      assert.equal(powertrain(idle, i, 1).gain, 0)
      assert.equal(shift.gain, open.gain)
      assert.equal(open.intake, 0)
      assert.equal(coast.firing, open.firing)
      assert.ok(open.gain > coast.gain)
      assert.ok(powertrain({ ...run, speed: 40 }, i, 1).firing > open.firing)
      continue
    }
    assert.ok(coast.gain < open.gain && shift.gain < coast.gain)
    assert.ok(coast.cutoff < open.cutoff)
    assert.ok(powertrain(idle, i, 1).gain < coast.gain)
    assert.ok(powertrain({ ...run, rpm: 1 }, i, 2).firing > open.firing)
    assert.ok(powertrain({ ...run, gear: -1, speed: -16 }, i, 0).firing > 0)
  }
})

test('Rolling contact follows speed, surface, slip and spray, stopping on takeoff', () => {
  const car = driver(spawn)
  const slow = contactSound({ ...car, speed: 4 }, 0, false)
  car.speed = 44
  const road = contactSound(car, 0, false)
  assert.ok(slow.body > 0 && slow.body < road.body && slow.rate < road.rate)
  assert.ok(contactSound(car, 1, false).grain > road.grain)
  assert.ok(contactSound(car, 0, true).bodyHz < road.bodyHz)
  const surfaces: Driver['surface'][] = ['road', 'dirt', 'loam', 'grass', 'snow', 'sand', 'ice']
  const texture = surfaces.map(surface => contactSound({ ...car, surface }, 0, false).grainHz)
  assert.equal(new Set(texture).size, surfaces.length)
  car.slip = -0.49
  assert.ok(contactSound(car, 0, false).scrub > 0)
  assert.ok(contactSound({ ...car, shallow: true }, 1, false).grain > road.grain)
  for (const d of [
    { ...car, speed: 0 },
    { ...car, flight: 1 },
  ]) {
    const silent = contactSound(d, 1, false)
    assert.equal(silent.scrub + silent.grain + silent.body, 0)
  }
})

test('Road seams follow every bridge panel and exclude the approach and adjacent shore', () => {
  for (const bridge of bridges) {
    assert.equal(bridgePanel(bridge.at(7)), 0)
    assert.equal(bridgePanel(bridge.at(18)), 1)
    assert.ok(bridgePanel(bridge.pose(0.61)) > 1)
    assert.equal(bridgePanel(bridge.pose(0.61, bridge.width)), 0)
    assert.equal(bridgePanel(bridge.at(bridge.length - 7)), 0)
  }
})

test('Coast and waterfall track the view, weather and time and fall silent inland', () => {
  const c = new Climate()
  const car = driver(spawn)
  const right = listenerRight(0)
  const reverse = listenerRight(0, { x: 0, y: 1, z: 0, w: 0 })
  const surf = waterside(car, right, c, 1)
  assert.ok(surf.wash > 0 && surf.pan < 0)
  assert.ok(waterside(car, reverse, c, 1).pan > 0)
  assert.notEqual(waterside(car, right, c, 4).wash, surf.wash)
  c.night = 1
  assert.ok(waterside(car, right, c, 1).foam < surf.foam)
  c.wind = 1
  assert.ok(waterside(car, right, c, 1).wash > surf.wash)
  assert.equal(waterside({ ...car, x: 0, z: 0 }, right, c, 1).wash, 0)
  c.region = 4
  const spray = waterside({ ...car, ...falls, x: falls.x + 33 }, right, c, 1)
  assert.ok(spray.wash > surf.wash && spray.pan < -0.6)
})

test('Lava rumbles at the rim, geysers vent in pulses, and both fade across the island', () => {
  const right = listenerRight(0)
  const rim = geothermal({ x: 2892, z: 2422 }, right, 0.6)
  const spring = { x: 2112, z: 2842 }
  const vent = geothermal(spring, right, 0.6)
  assert.ok(rim.pan > 0 && vent.pan < 0)
  assert.ok(rim.rumble > vent.rumble && vent.steam > rim.steam)
  assert.ok(geothermal(spring, right, 2).steam < vent.steam)
  assert.deepEqual(geothermal({ x: 2752, z: 2752 }, right, 1), { rumble: 0, steam: 0, pan: 0 })
})

test('Train proximity and stereo position use the rendered cars, including hidden and trailing cars', () => {
  const car = { ...driver(spawn), x: 140, z: 1800, y: 7.3 }
  const right = listenerRight(0)
  const train = { visible: true, position: { x: 157, y: 19.57, z: 1818.54 } }
  const close = passingTrain(car, right, [train])
  const distant = passingTrain({ ...car, z: 1700 }, right, [train])
  assert.ok(close.pan > 0.5 && close.rumble > distant.rumble && distant.wheels > 0)
  assert.ok(passingTrain(car, listenerRight(Math.PI), [train]).pan < 0)
  assert.equal(passingTrain(car, right, [{ ...train, visible: false }]).rumble, 0)
  assert.equal(passingTrain({ ...car, x: -40 }, right, [train]).wheels, 0)
})

// Exercise lifecycle and scheduling without an audio device or a browser.
class Param {
  value = 0
  setValueAtTime(v: number) {
    assert.ok(Number.isFinite(v))
    this.value = v
  }
  setTargetAtTime = this.setValueAtTime
  exponentialRampToValueAtTime = this.setValueAtTime
  cancelScheduledValues() {}
}
class NodeStub {
  gain = new Param()
  frequency = new Param()
  playbackRate = new Param()
  pan = new Param()
  Q = new Param()
  started = false
  disconnected = false
  onended: (() => void) | null = null
  connect(out: NodeStub) {
    return out
  }
  disconnect() {
    this.disconnected = true
  }
  setPeriodicWave() {}
  start() {
    this.started = true
  }
  stop() {}
}
class ContextStub {
  state = 'running'
  sampleRate = 44100
  currentTime = 0
  sources: NodeStub[] = []
  gains: NodeStub[] = []
  createGain() {
    const g = new NodeStub()
    this.gains.push(g)
    return g
  }
  createOscillator() {
    const o = new NodeStub()
    this.sources.push(o)
    return o
  }
  createBufferSource = this.createOscillator
  createBuffer(_: number, length: number) {
    return { getChannelData: () => new Float32Array(length) }
  }
  createBiquadFilter() {
    return new NodeStub()
  }
  createStereoPanner() {
    return new NodeStub()
  }
  createPeriodicWave() {
    return {}
  }
  createDynamicsCompressor() {
    return Object.assign(new NodeStub(), { threshold: new Param(), ratio: new Param(), release: new Param() })
  }
  async resume() {
    this.state = 'running'
  }
  async suspend() {
    this.state = 'suspended'
  }
  async close() {
    this.state = 'closed'
  }
}
class RadioStub {
  paused = true
  async play() {
    this.paused = false
  }
  pause() {
    this.paused = true
  }
}

test('A single audio graph survives model swaps, menus, rewind and muting without stale voices', t => {
  const page = { hidden: false }
  const globals = { Audio: RadioStub, AudioContext: ContextStub, __ISLA_AUDIO__: '', document: page }
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const audio = new AudioEngine()
  audio.unlock(false, true)
  assert.equal(audio.ctx, undefined)
  audio.unlock(true, true)
  const ctx = audio.ctx as unknown as ContextStub
  const [master, world] = ctx.gains
  const initial = ctx.sources.length
  const sim = {
    driving: true,
    rewind: false,
    cameraCut: 0,
    car: driver(spawn),
    climate: new Climate(),
    save: { model: 0, prefs: { sound: true, music: true } },
  } as Simulation
  for (let i = 0; i < 120; i++) {
    sim.save.model = i % motors.length
    ctx.currentTime += 1 / 60
    audio.update(sim)
  }
  assert.equal(ctx.sources.length, initial)
  assert.equal(world.gain.value, 1)
  assert.equal(audio.radio.volume, 0.162)
  sim.rewind = true
  audio.update(sim)
  assert.equal(world.gain.value, 0)
  sim.rewind = false
  audio.update(sim)
  sim.panel = 'pause'
  Object.assign(sim, { driving: false })
  for (let i = 0; i < 20; i++) audio.update(sim)
  assert.equal(world.gain.value, 0)
  assert.equal(audio.radio.volume, 0.054)
  audio.cue('win')
  const oneShot = ctx.sources.slice(initial)
  assert.equal(oneShot.length, 2)
  for (const o of oneShot) o.onended?.()
  assert.ok(oneShot.every(o => o.disconnected && !o.onended))
  audio.cue('click')
  page.hidden = true
  audio.muteOnHide()
  assert.ok(audio.radio.paused && ctx.sources.at(-1)?.disconnected)
  assert.equal(master.gain.value, 0)
  assert.equal(ctx.state, 'suspended')
  page.hidden = false
  audio.muteOnHide()
  assert.ok(!audio.radio.paused && master.gain.value > 0)
  assert.equal(world.gain.value, 0)
  audio.unlock(true, false)
  assert.ok(audio.radio.paused)
  assert.equal(ctx.state, 'running')
  audio.unlock(false, false)
  assert.equal(ctx.state, 'suspended')
  audio.dispose()
  assert.equal(ctx.state, 'closed')
  assert.ok(ctx.sources.every(source => source.started && source.disconnected))
})
