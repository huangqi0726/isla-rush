import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import * as T from 'three/webgpu'
import { citizens } from '../src/core/residents'
import { runSpeed, stepLength, walkSpeed } from '../src/core/gait'
import { spawn } from '../src/core/roads'
import {
  Footfalls,
  islandSounds,
  listenerRight,
  renderSpot,
  spotDurations,
  spotRate,
  streetTraffic,
  type SpotSound,
} from '../src/game/ambience'
import { AudioEngine } from '../src/game/audio'
import { Climate } from '../src/game/climate'
import { driver } from '../src/game/drive'
import { defaultSave } from '../src/game/save'
import type { Cue, Simulation } from '../src/game/sim'
import type { Walker } from '../src/game/walking'
import { Fishing } from '../src/view/fishing'

test('short spot samples are bounded, click-free at both ends and contain no excessive high-frequency energy', () => {
  let bytes = 0
  const signatures = new Set<number>()
  for (const name of Object.keys(spotDurations) as SpotSound[]) {
    const samples = new Float32Array(Math.round(spotDurations[name] * spotRate))
    renderSpot(name, samples)
    bytes += samples.byteLength
    let energy = 0,
      difference = 0,
      dc = 0
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i]
      assert.ok(Math.abs(s) < 0.841, name)
      dc += s
      energy += s * s
      difference += (s - (samples[i - 1] ?? 0)) ** 2
    }
    assert.equal(Math.abs(samples[0]) + Math.abs(samples.at(-1)!), 0)
    assert.ok(Math.abs(dc / samples.length) < 0.002, name)
    const rms = Math.sqrt(energy / samples.length)
    assert.ok(rms > 0.055 && rms < 0.33, name)
    // The first difference weights the power spectrum by 4 sin²(πf / fs).
    assert.ok(difference / energy < 0.34, name)
    signatures.add(Math.round((difference / energy) * 1000))
  }
  assert.equal(signatures.size, Object.keys(spotDurations).length)
  assert.ok(bytes < 336 * 1024)
})

test('regional encounters respect the shore, actual market and camera, and thin out at speed or after dark', () => {
  const weather = new Climate(),
    car = driver(spawn)
  const right = listenerRight(0),
    left = listenerRight(Math.PI)
  const surf = islandSounds(car, right, weather, [], 0)
  assert.equal(surf.call, 'gull')
  assert.ok(surf.level > 0 && surf.pan < 0)
  assert.ok(islandSounds(car, left, weather, [], 0).pan > 0)
  weather.region = 4
  weather.weight = 1
  const grove = islandSounds(car, right, weather, [], 0)
  assert.equal(grove.call, 'warbler')
  assert.ok(grove.wind > 0 && grove.wind < 0.08)
  weather.rain = 1
  assert.ok(islandSounds(car, right, weather, [], 0).level < grove.level * 0.2)
  weather.rain = 0
  weather.night = 1
  assert.equal(islandSounds(car, right, weather, [], 0).level, 0)
  weather.region = 3
  const counter = driver(citizens[3].stop)
  const stall = islandSounds(counter, right, weather, [], 0)
  assert.equal(stall.call, 'stall')
  assert.ok(stall.level > 0 && stall.level < 0.11)
  assert.equal(islandSounds({ ...counter, speed: 49 }, right, weather, [], 0).level, 0)
  const bus = { x: car.x + 7, z: car.z, h: 1.57, v: 17, wide: 1 }
  const passing = streetTraffic(car, right, [bus])
  assert.ok(passing.gain > 0 && passing.pan > 0.6)
  assert.ok(streetTraffic(car, left, [bus]).pan < -0.6)
  assert.ok(streetTraffic(car, right, [{ ...bus, h: -1.57 }]).hz > passing.hz)
  for (const vehicle of [
    { ...bus, speed: 0 },
    { ...bus, x: car.x + 41 },
  ]) {
    assert.equal(streetTraffic(car, right, [vehicle]).gain, 0)
  }
  assert.equal(streetTraffic({ ...car, speed: 61 }, right, [bus]).gain, 0)
})

// Device-free scheduling probe. Advance the audio clock separately from the
// fishing rules so a suspended tail cannot pass by merely waiting in a test.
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
class Voice {
  gain = new Param()
  frequency = new Param()
  playbackRate = new Param()
  Q = new Param()
  pan = new Param()
  threshold = new Param()
  ratio = new Param()
  release = new Param()
  buffer?: AudioBuffer
  connected?: Voice
  disconnected = false
  ends = Infinity
  onended?: () => void
  setPeriodicWave() {}
  connect(target: Voice) {
    this.connected = target
    return target
  }
  disconnect() {
    this.disconnected = true
  }
  start() {}
  stop(time = 0) {
    this.ends = time
  }
}
class Context {
  currentTime = 0
  sampleRate = 44100
  state = 'running'
  destination = new Voice()
  gains: Voice[] = []
  sources: Voice[] = []
  createGain() {
    const n = new Voice()
    this.gains.push(n)
    return n
  }
  createBufferSource() {
    const n = new Voice()
    this.sources.push(n)
    return n
  }
  createOscillator = this.createBufferSource
  createDynamicsCompressor() {
    return new Voice()
  }
  createBiquadFilter() {
    return new Voice()
  }
  createStereoPanner() {
    return new Voice()
  }
  createPeriodicWave() {
    return {}
  }
  createBuffer(_channels: number, n: number) {
    const data = new Float32Array(n)
    return { getChannelData: () => data }
  }
  async suspend() {
    this.state = 'suspended'
  }
  async resume() {
    this.state = 'running'
  }
  async close() {
    this.state = 'closed'
  }
  tick(dt: number) {
    this.currentTime += dt
    for (const node of this.sources) if (node.ends < this.currentTime) node.onended?.()
  }
}
function probe(t: TestContext) {
  const page = { hidden: false }
  class SilentRadio {
    paused = true
    pause() {}
  }
  for (const [key, value] of Object.entries({
    Audio: SilentRadio,
    AudioContext: Context,
    document: page,
    __ISLA_AUDIO__: '',
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const engine = new AudioEngine()
  engine.unlock(true, false)
  const ctx = engine.ctx as unknown as Context
  const sim = {
    save: defaultSave(),
    climate: new Climate(),
    car: driver(spawn),
    cameraCut: 0,
    panel: null,
    get driving() {
      return !this.panel
    },
    persist() {},
    fx(c: Cue, _position?: unknown, power?: number) {
      engine.cue(c, power)
    },
  } as Simulation
  sim.save.prefs.sound = true
  sim.save.prefs.music = false
  t.after(() => engine.dispose())
  return { engine, ctx, sim, page }
}
test('actual hook and reel transitions schedule spatial transients once and reuse their buffers', t => {
  const { engine, ctx, sim } = probe(t)
  const pier = new Fishing(new T.Scene(), new T.PerspectiveCamera())
  sim.panel = 'fishing'
  engine.update(sim)
  const [, motor, field] = ctx.gains
  assert.equal(motor.gain.value, 0)
  assert.equal(field.gain.value, 1)
  const start = ctx.sources.length
  pier.press()
  for (let i = 0; i < 600; i++) {
    ctx.tick(0.025)
    const g = pier.game
    if (g.phase === 'bite' || (g.phase === 'reel' && g.inZone && i % 15 === 0)) pier.press()
    const result = pier.update(0.025, sim)
    engine.update(sim)
    if (result) break
  }
  const effects = ctx.sources.slice(start)
  const sound = (name: SpotSound) =>
    effects.filter(s => s.buffer?.getChannelData(0).length === Math.round(spotDurations[name] * spotRate))
  for (const kind of ['floatSplash', 'fishBite', 'fishLeap'] as const) assert.equal(sound(kind).length, 1, kind)
  const reels = sound('reel')
  assert.equal(reels.length, 4)
  assert.ok(reels.every(r => r.buffer === reels[0].buffer))
  assert.ok(reels[0].connected!.connected!.pan.value > 0)
  assert.ok(sound('fishLeap')[0].connected!.connected!.pan.value < 0)
  pier.dispose()
})
test('wildlife is sparse and no active spot survives a pause, disabled sound or a hidden tab', t => {
  const { engine, ctx, sim, page } = probe(t)
  const base = ctx.sources.length
  for (let i = 0; i < 600; i++) {
    ctx.tick(0.05)
    engine.update(sim)
  }
  assert.ok(ctx.sources.length - base >= 2 && ctx.sources.length - base <= 4)
  sim.panel = 'fishing'
  engine.update(sim)
  const baseline = ctx.sources.length
  for (let i = 0; i < 45; i++) engine.cue('reel')
  assert.equal(ctx.sources.length, baseline + 1)
  sim.panel = 'pause'
  engine.update(sim)
  assert.equal(ctx.gains[2].gain.value, 0)
  assert.ok(ctx.sources.at(-1)!.disconnected)
  engine.cue('fishBite')
  assert.equal(ctx.sources.length, baseline + 1)
  sim.panel = 'fishing'
  engine.update(sim)
  engine.cue('fishBite')
  page.hidden = true
  engine.muteOnHide()
  assert.ok(ctx.sources.at(-1)!.disconnected)
  assert.equal(ctx.state, 'suspended')
  page.hidden = false
  engine.muteOnHide()
  engine.update(sim)
  engine.cue('floatSplash')
  sim.save.prefs.sound = false
  engine.update(sim)
  assert.ok(ctx.sources.at(-1)!.disconnected)
  assert.equal(ctx.gains[0].gain.value, 0)
  assert.equal(ctx.state, 'suspended')
})

function pedestrian(speed = walkSpeed): Walker {
  return {
    ...driver(spawn),
    speed,
    h: 0,
    boosting: speed > 3,
    stride: 0,
    grounded: true,
    jumpHeld: false,
    vx: 0,
    vz: -speed,
  }
}

test('steps follow travelled metres and the animated gait at walking and running speeds', () => {
  const forward = listenerRight(0),
    back = listenerRight(Math.PI)
  for (const speed of [walkSpeed, 2.52, runSpeed]) {
    const actor = pedestrian(speed),
      feet = new Footfalls()
    const step = stepLength(speed)
    assert.equal(feet.update(actor, forward, true), undefined)
    actor.stride = 0.9 * step
    assert.equal(feet.update(actor, forward), undefined)
    actor.stride = step * 1.002
    const left = feet.update(actor, forward)!
    assert.equal(left.kind, 'stepRoad')
    actor.stride += step
    const right = feet.update(actor, forward)!
    assert.equal(left.pan, -right.pan)
    actor.stride += step
    assert.equal(feet.update(actor, back)!.pan, right.pan)
    actor.grounded = false
    assert.equal(feet.update(actor, forward), undefined)
    actor.grounded = true
    const landing = feet.update(actor, forward)!
    assert.ok(landing.gain > left.gain && landing.pan === 0)
    assert.equal(feet.update(actor, forward), undefined)
    actor.stride += 74
    assert.equal(feet.update(actor, forward), undefined)
  }
})

test('foot sounds stay on the simulated step and its correct side across speed changes and a cut', () => {
  const feet = new Footfalls(),
    actor = pedestrian(),
    right = listenerRight(0)
  actor.steps = 0.94
  assert.equal(feet.update(actor, right, true), undefined)
  actor.steps = 1.06
  actor.speed = runSpeed
  actor.stride = 0.117
  const first = feet.update(actor, right)!
  assert.ok(first.pan > 0)
  actor.speed = 0.81
  actor.steps = 1.93
  actor.stride += 1.06
  assert.equal(feet.update(actor, right), undefined)
  actor.steps = 2.015
  actor.stride += 0.046
  const second = feet.update(actor, right)!
  assert.equal(second.pan, -first.pan)
  assert.ok(first.gain > second.gain)
  actor.steps = 15.864
  assert.equal(feet.update(actor, right, true), undefined)
  actor.steps = 16.002
  actor.stride += 0.099
  assert.equal(feet.update(actor, right)!.pan, second.pan)
  actor.grounded = false
  assert.equal(feet.update(actor, right), undefined)
  actor.grounded = true
  const landing = feet.update(actor, right)!
  assert.equal(landing.pan, 0)
  assert.ok(landing.gain > first.gain)
  assert.equal(feet.update(actor, right), undefined)
})

test('grass, loose soils, snow, tarmac and shallow water choose different contact sounds', () => {
  const actor = pedestrian(),
    feet = new Footfalls(),
    right = listenerRight(0)
  for (const [ground, clip] of [
    ['road', 'stepRoad'],
    ['dirt', 'stepDirt'],
    ['grass', 'stepGrass'],
    ['snow', 'stepSnow'],
    ['ice', 'stepSnow'],
    ['sand', 'stepDirt'],
    ['loam', 'stepDirt'],
  ] as const) {
    actor.surface = ground
    actor.stride += stepLength(actor.speed) * 1.001
    assert.equal(feet.update(actor, right)!.kind, clip)
  }
  actor.shallow = true
  actor.stride += stepLength(actor.speed) * 1.001
  assert.equal(feet.update(actor, right)!.kind, 'stepWater')
})

test('parking silences vehicle-only sounds, preserves scenery and never replays steps from a menu', t => {
  const { sim, ctx, engine } = probe(t)
  const [, world, ambient, vehicle] = ctx.gains
  const walker = pedestrian()
  sim.car.speed = 14
  sim.car.slide = 0.91
  engine.update(sim)
  assert.equal(vehicle.gain.value, 1)
  const initial = ctx.sources.length
  const car = sim.car
  Object.assign(sim, { parked: car, car: walker, walker })
  engine.update(sim)
  assert.deepEqual(
    [world, ambient, vehicle].map(bus => bus.gain.value),
    [1, 1, 0]
  )
  for (let i = 0; i < 100; i++) {
    walker.stride += walker.speed * 0.02
    ctx.tick(0.02)
    engine.update(sim)
  }
  const steps = Math.floor(walker.stride / stepLength(walker.speed))
  assert.equal(ctx.sources.length, initial + steps)
  for (const panel of ['chat', 'pause'] as const) {
    sim.panel = panel
    for (let i = 0; i < 8; i++) {
      walker.stride += 0.85
      ctx.tick(0.11)
      engine.update(sim)
    }
    assert.equal(ambient.gain.value, panel === 'chat' ? 1 : 0)
    assert.equal(world.gain.value, 0)
    assert.equal(ctx.sources.length, initial + steps)
  }
  sim.panel = null
  engine.update(sim)
  assert.equal(ctx.sources.length, initial + steps)
  Object.assign(sim, { walker: undefined, parked: null, car })
  engine.update(sim)
  assert.deepEqual(
    [world, ambient, vehicle].map(bus => bus.gain.value),
    [1, 1, 1]
  )
})
