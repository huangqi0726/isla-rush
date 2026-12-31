import assert from 'node:assert/strict'
import test from 'node:test'
import { AudioEngine } from '../src/game/audio'
import { doorRate, doorSound, doorSounds, renderDoor, type DoorSound } from '../src/game/door-sound'

test('the open frame only has a footboard; hatch pressure and latch contacts are distinct', () => {
  const cues = ['release', 'plant', 'close'] as const
  assert.deepEqual(
    cues.map(c => doorSound('climb', c)),
    [undefined, 'tread', undefined]
  )
  assert.deepEqual(
    cues.map(c => doorSound('hinge', c)),
    ['latch', 'shoe', 'shut']
  )
  assert.deepEqual(
    cues.map(c => doorSound('canopy', c)),
    ['vent', 'shoe', 'seal']
  )
})

test('all boarding clips have silent boundaries, bounded peaks and soft high frequencies', () => {
  let bytes = 0
  const energyRatios = new Map<DoorSound, number>()
  for (const name of Object.keys(doorSounds) as DoorSound[]) {
    const { seconds, gain } = doorSounds[name]
    assert.ok(seconds >= 0.1 && seconds <= 0.25)
    const samples = new Float32Array(Math.round(seconds * doorRate))
    renderDoor(name, samples)
    bytes += samples.byteLength
    assert.equal(samples[0], 0)
    assert.equal(samples.at(-1), 0)
    let peak = 0,
      energy = 0,
      dc = 0,
      difference = 0
    for (const [i, v] of samples.entries()) {
      peak = Math.max(peak, Math.abs(v))
      energy += v * v
      dc += v
      difference += (v - (samples[i - 1] ?? 0)) ** 2
    }
    assert.ok(peak * gain < 0.12, name)
    assert.ok(Math.abs(dc / samples.length) < 0.002, name)
    const rms = Math.sqrt(energy / samples.length) * gain
    assert.ok(rms > 0.005 && rms < 0.022, name)
    assert.ok(difference / energy < 0.3, name)
    energyRatios.set(name, difference / energy)
  }
  assert.ok(energyRatios.get('shut')! < energyRatios.get('latch')! * 0.5)
  assert.ok(energyRatios.get('vent')! > energyRatios.get('seal')!)
  assert.ok(bytes < 108 * 1024)
})

// A device-free clock tracks which gain bus receives each one-shot source.
class Probe {
  gain = {
    value: 0,
    cancelScheduledValues() {},
    setValueAtTime(n: number) {
      this.value = n
    },
    setTargetAtTime(n: number) {
      this.value = n
    },
  }
  frequency = { value: 0 }
  Q = { value: 0 }
  threshold = { value: 0 }
  ratio = { value: 0 }
  release = { value: 0 }
  playbackRate = { value: 1 }
  pan = { value: 0 }
  buffer?: AudioBuffer
  output?: Probe
  ends = Infinity
  connect(destination: Probe) {
    return (this.output = destination)
  }
  disconnect() {
    this.output = undefined
  }
  start() {}
  stop(t = 0) {
    this.ends = t
  }
}
class Clock {
  state = 'running'
  currentTime = 0
  sampleRate = 24000
  destination = new Probe()
  gains: Probe[] = []
  sources: Probe[] = []
  createGain() {
    const g = new Probe()
    this.gains.push(g)
    return g
  }
  createBufferSource() {
    const s = new Probe()
    this.sources.push(s)
    return s
  }
  createBuffer(_channels: number, n: number) {
    const data = new Float32Array(n)
    return { getChannelData: () => data }
  }
  createBiquadFilter = () => new Probe()
  createDynamicsCompressor = () => new Probe()
  createStereoPanner = () => new Probe()
  createOscillator = () => new Probe()
  createPeriodicWave = () => ({})
  async suspend() {
    this.state = 'suspended'
  }
  async resume() {
    this.state = 'running'
  }
  async close() {
    this.state = 'closed'
  }
}

test('boarding honours unlock, page visibility and mute, throttles duplicate cues and reuses samples', t => {
  const page = { hidden: false }
  class Radio {
    paused = true
    pause() {}
  }
  for (const [key, value] of Object.entries({
    Audio: Radio,
    AudioContext: Clock,
    document: page,
    __ISLA_AUDIO__: '',
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => (old ? Object.defineProperty(globalThis, key, old) : Reflect.deleteProperty(globalThis, key)))
  }
  const engine = new AudioEngine()
  engine.door('hinge', 'release')
  assert.equal(engine.ctx, undefined)
  engine.unlock(true, false)
  const ctx = engine.ctx as unknown as Clock
  const count = ctx.sources.length
  ctx.state = 'suspended'
  engine.door('hinge', 'close')
  ctx.state = 'running'
  page.hidden = true
  engine.door('canopy', 'release')
  page.hidden = false
  engine.door('climb', 'release')
  engine.door('climb', 'close')
  assert.equal(ctx.sources.length, count)
  engine.door('hinge', 'release')
  engine.door('hinge', 'release')
  const latch = ctx.sources.at(-1)!
  assert.equal(ctx.sources.length, count + 1)
  assert.equal(latch.output?.output, ctx.gains[1])
  assert.equal(latch.output?.gain.value, doorSounds.latch.gain)
  assert.ok(latch.ends > doorSounds.latch.seconds && latch.ends < 0.15)
  ctx.currentTime = 0.062
  engine.door('hinge', 'release')
  engine.door('hinge', 'plant')
  assert.equal(ctx.sources.length, count + 2)
  ctx.currentTime = 0.3
  engine.door('hinge', 'release')
  assert.equal(ctx.sources.at(-1)?.buffer, latch.buffer)
  engine.unlock(false, false)
  assert.equal(ctx.sources.at(-1)!.output, undefined)
  engine.door('hinge', 'close')
  assert.equal(ctx.sources.length, count + 3)
  engine.dispose()
})
