import { clamp, damp, randomSeed, type Point } from '../core/math'
import {
  collisionMaterial,
  impactLevel,
  impactPan,
  materials,
  renderImpact,
  scrapeLevel,
  type Material,
} from './contact-feedback'
import type { Driver } from './drive'
import {
  bridgePanel,
  contactSound,
  Footfalls,
  geothermal,
  islandSounds,
  listenerRight,
  motors,
  passingTrain,
  powertrain,
  renderSpot,
  spotDurations,
  spotRate,
  streetTraffic,
  waterside,
  type Train,
  type Orientation,
  type SpotSound,
} from './ambience'
import type { Cue, Simulation } from './sim'
import {
  doorRate,
  doorSound,
  doorSounds,
  renderDoor,
  type DoorCue,
  type DoorKind,
  type DoorSound,
} from './door-sound'

const hitLength = 0.296
/** A fixed set of audio-rate sources. Motion controls just smooth their parameters. */
function createMix(ac: AudioContext) {
  const gain = (v: number) => {
    const g = ac.createGain()
    g.gain.value = v
    return g
  }
  const master = gain(0.585)
  const comp = ac.createDynamicsCompressor()
  comp.threshold.value = -11
  comp.ratio.value = 5
  comp.release.value = 0.15
  master.connect(comp).connect(ac.destination)
  // Panels and rewind fade the entire outside world, leaving UI feedback and the radio independent.
  const world = gain(0)
  world.connect(master)
  // A parked conversation or a borrowed rod can keep the shore audible
  // without opening the engine, tyre and impact bus behind the panel.
  const outdoors = gain(0)
  outdoors.connect(master)
  // Vehicle-only sounds have an independent envelope. Stepping out cuts a
  // running engine or a fading tyre scrape without muting wind, trains or sea.
  const vehicle = gain(1)
  vehicle.connect(world)

  const motor = gain(0),
    body = gain(0),
    exhaust = ac.createBiquadFilter()
  exhaust.type = 'lowpass'
  exhaust.frequency.value = 418
  exhaust.Q.value = 0.621
  exhaust.connect(motor).connect(vehicle)
  const firing = ac.createOscillator(),
    crank = ac.createOscillator()
  firing.connect(exhaust)
  crank.connect(body).connect(exhaust)
  const wave = (partials: number[]) =>
    ac.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials))
  const timbres = motors.map(m => ({ firing: wave(m.harmonics), crank: wave(m.crank) }))

  // Different offsets and loop lengths keep wind, spray and rolling noise decorrelated.
  // Bake the short gravel impulses once instead of allocating a source for each grain.
  const rng = randomSeed(1711)
  const noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 3.73), ac.sampleRate)
  const gravel = ac.createBuffer(1, Math.floor(ac.sampleRate * 2.83), ac.sampleRate)
  const white = noise.getChannelData(0),
    grains = gravel.getChannelData(0)
  for (let i = 0; i < white.length; i++) white[i] = rng() * 2 - 1
  const decay = Math.exp(-1 / (ac.sampleRate * 0.0037))
  let burst = 0
  for (let i = 0; i < grains.length; i++) {
    burst = rng() < 68 / ac.sampleRate ? 0.3 + rng() * 0.7 : burst * decay
    grains[i] = (rng() * 2 - 1) * (0.19 + 0.81 * burst)
  }
  const loop = (buffer: AudioBuffer, offset: number, rate: number) => {
    const source = ac.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.playbackRate.value = rate
    source.start(0, offset)
    return source
  }
  const wind = loop(noise, 0, 1),
    terrain = loop(noise, 1.34, 0.84),
    grit = loop(gravel, 0, 1)
  const distant = loop(noise, 2.58, 0.72)
  const pan = (bus = world) => {
    const p = ac.createStereoPanner()
    p.connect(bus)
    return p
  }
  const water = pan(),
    train = pan(),
    vent = pan(),
    foliage = pan(outdoors),
    traffic = pan(outdoors),
    contact = pan(vehicle)
  const strikes = new Map<Material, AudioBuffer>()
  // All resonances are below 1.1 kHz. Five 24 kHz clips take less than
  // 140 KiB and never need synthesis during a collision.
  for (const kind of Object.keys(materials) as Material[]) {
    const sound = ac.createBuffer(1, 24000 * hitLength, 24000)
    renderImpact(sound.getChannelData(0), 24000, kind)
    strikes.set(kind, sound)
  }
  const band = (source: AudioNode, hz: number, q: number, out: AudioNode = world) => {
    const filter = ac.createBiquadFilter(),
      level = gain(0)
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = q
    source.connect(filter).connect(level).connect(out)
    return { hz: filter.frequency, gain: level.gain }
  }
  const intake = gain(0)
  terrain.connect(intake).connect(exhaust)
  firing.start()
  crank.start()
  return {
    master,
    world,
    outdoors,
    vehicle,
    spots: new Map<SpotSound, AudioBuffer>(),
    doors: new Map<DoorSound, AudioBuffer>(),
    leaves: band(distant, 741, 0.68, foliage),
    leafPan: foliage.pan,
    passing: band(terrain, 383, 0.78, traffic),
    passingPan: traffic.pan,
    noise,
    strikes,
    contact,
    friction: band(grit, 720, 1.07, contact),
    motor: motor.gain,
    cutoff: exhaust.frequency,
    intake: intake.gain,
    body: body.gain,
    firing,
    crank,
    timbres,
    gritRate: grit.playbackRate,
    air: band(wind, 328, 0.52),
    rain: band(wind, 1750, 0.7),
    roll: band(terrain, 418, 0.83, vehicle),
    grain: band(grit, 1400, 0.67, vehicle),
    skid: band(terrain, 1360, 3.2, vehicle),
    wash: band(distant, 391, 0.54, water),
    foam: band(wind, 1550, 0.57, water),
    waterPan: water.pan,
    rumble: band(distant, 238, 0.75, train),
    wheels: band(terrain, 1050, 3.4, train),
    trainPan: train.pan,
    fumarole: band(terrain, 129, 0.62, vent).gain,
    steam: band(distant, 1630, 0.62, vent).gain,
    ventPan: vent.pan,
    sources: [firing, crank, wind, terrain, grit, distant],
  }
}

export class AudioEngine {
  ctx?: AudioContext
  private mix?: ReturnType<typeof createMix>
  private voices = new Map<AudioScheduledSourceNode, () => void>()
  private details = new Set<AudioScheduledSourceNode>()
  private field?: 'drive' | 'walk' | 'fishing' | 'chat'
  private feet = new Footfalls()
  private onFoot = false
  private fieldTime = -1
  private fieldCut = -1
  private nextCall = 0
  private lastReel = -1
  private lastDoor: Record<DoorCue, number> = { release: -1, plant: -1, close: -1 }
  private random = randomSeed(32488)
  private halted = false
  private live = false
  private model = -1
  private cut = -1
  private lastUpdate = -1
  private lastHorn = -1
  private lastKnock = -1
  private lastShift = -1
  private lastSeam = -1
  private lastHit = -1
  private previousHit = 0
  private rubbing = false
  private right?: Point
  private targets = new WeakMap<AudioParam, number>()
  private gear = 0
  private deck = 0
  private trainRange = 152
  private approach = 0
  radio = new Audio(__ISLA_AUDIO__)
  radioReady = false
  enabled = true
  music = true
  constructor() {
    this.radio.loop = true
    this.radio.preload = 'none'
    this.radio.volume = 0.125
  }
  unlock(enabled: boolean, music: boolean) {
    this.enabled = enabled
    this.music = music
    if (!enabled || document.hidden) {
      this.halt()
      return
    }
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: 'interactive' })
        this.mix = createMix(this.ctx)
      } catch {
        this.dispose()
        return
      }
    }
    if (this.halted || this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {})
      this.mix?.master.gain.setTargetAtTime(0.585, this.ctx.currentTime, 0.014)
    }
    this.halted = false
    if (music && this.radio.paused)
      void this.radio
        .play()
        .then(() => {
          this.radioReady = true
        })
        .catch(() => {})
    if (!music) this.radio.pause()
  }
  private halt() {
    if (this.halted) return
    this.radio.pause()
    this.halted = true
    this.live = false
    this.field = undefined
    this.lastReel = -1
    this.lastDoor.release = this.lastDoor.plant = this.lastDoor.close = -1
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (const node of [this.mix?.master, this.mix?.world, this.mix?.outdoors]) {
      node?.gain.cancelScheduledValues(t)
      node?.gain.setValueAtTime(0, t)
    }
    // A suspended audio clock freezes tails. Remove them before the next resume.
    for (const [source, release] of this.voices) {
      source.stop()
      release()
    }
    void this.ctx.suspend().catch(() => {})
  }
  dispose() {
    this.halt()
    for (const source of this.mix?.sources ?? []) {
      source.stop()
      source.disconnect()
    }
    void this.ctx?.close().catch(() => {})
    this.ctx = this.mix = undefined
    this.model = -1
    this.lastHorn = this.lastShift = this.lastSeam = this.lastHit = this.lastKnock = -1
  }
  private play(
    source: AudioScheduledSourceNode,
    t: number,
    length: number,
    peak: number,
    filter?: BiquadFilterNode,
    moving: boolean | 'impact' | 'door' | StereoPannerNode = false
  ) {
    if (!this.ctx || !this.mix || this.voices.size >= 24) return
    const level = this.ctx.createGain()
    const spot = typeof moving === 'object' ? moving : undefined
    if (spot || moving === 'impact' || moving === 'door') level.gain.setValueAtTime(peak, t)
    else {
      level.gain.setValueAtTime(0.0001, t)
      level.gain.exponentialRampToValueAtTime(peak, t + (filter ? 0.016 : 0.008))
      level.gain.exponentialRampToValueAtTime(0.0001, t + length)
    }
    const out = filter ? source.connect(filter) : source
    const bus =
      moving === 'impact'
        ? this.mix.contact
        : moving === 'door'
          ? this.mix.world
          : moving
            ? this.mix.vehicle
            : this.mix.master
    out.connect(level).connect(spot ?? bus)
    if (spot) this.details.add(source)
    const release = () => {
      source.onended = null
      source.disconnect()
      filter?.disconnect()
      if (spot) {
        spot.disconnect()
        this.details.delete(source)
      }
      level.disconnect()
      this.voices.delete(source)
    }
    this.voices.set(source, release)
    source.onended = release
    source.start(t)
    source.stop(t + length + 0.011)
  }
  // Boarding changes the vehicle and walking buses. Let a real door tail
  // finish across that change while still respecting the world mute.
  door(kind: DoorKind, cue: DoorCue) {
    const ac = this.ctx,
      m = this.mix
    if (
      !this.enabled ||
      this.halted ||
      !m ||
      !ac ||
      ac.state !== 'running' ||
      document.hidden ||
      this.voices.size >= 24
    )
      return
    const sound = doorSound(kind, cue)
    const t = ac.currentTime
    if (!sound || t - this.lastDoor[cue] < 0.165) return
    const { seconds, gain } = doorSounds[sound]
    let buffer = m.doors.get(sound)
    if (!buffer) {
      buffer = ac.createBuffer(1, Math.round(seconds * doorRate), doorRate)
      renderDoor(sound, buffer.getChannelData(0))
      m.doors.set(sound, buffer)
    }
    this.lastDoor[cue] = t
    const source = ac.createBufferSource()
    source.buffer = buffer
    this.play(source, t, seconds, gain, undefined, 'door')
  }
  private spot(kind: SpotSound, pan: number, volume: number) {
    const ac = this.ctx,
      m = this.mix
    if (!ac || !m || !this.field || volume < 0.003 || this.voices.size >= 24 || this.details.size >= 4) return
    let buffer = m.spots.get(kind)
    if (!buffer) {
      buffer = ac.createBuffer(1, Math.round(spotDurations[kind] * spotRate), spotRate)
      renderSpot(kind, buffer.getChannelData(0))
      m.spots.set(kind, buffer)
    }
    const source = ac.createBufferSource(),
      placement = ac.createStereoPanner()
    source.buffer = buffer
    const rate = 0.916 + this.random() * 0.157
    source.playbackRate.value = rate
    placement.pan.value = clamp(pan, -0.85, 0.85)
    placement.connect(m.outdoors)
    this.play(source, ac.currentTime, spotDurations[kind] / rate, volume, undefined, placement)
  }
  private soundscape(sim: Simulation, t: number, right: Point) {
    const m = this.mix!
    const mode =
      sim.rewind || sim.intro || sim.inEvent
        ? undefined
        : sim.panel === 'fishing' || sim.panel === 'chat'
          ? sim.panel
          : !sim.panel && sim.driving
            ? sim.walker
              ? 'walk'
              : 'drive'
            : undefined
    if (!mode && !this.field) return
    const reset = mode !== this.field || this.fieldCut !== sim.cameraCut || t - this.fieldTime > 0.48
    if (reset) {
      for (const source of this.details) {
        source.stop()
        this.voices.get(source)?.()
      }
      this.field = mode
      this.fieldCut = sim.cameraCut
      this.nextCall = t + 3.7 + this.random() * 4.15
      m.outdoors.gain.setTargetAtTime(mode ? 1 : 0, t, mode ? 0.041 : 0.012)
    }
    if (!mode || (!reset && t - this.fieldTime < 0.082)) return
    this.fieldTime = t
    const parked = mode === 'chat' || mode === 'fishing'
    const d = sim.car,
      c = sim.climate
    const place = islandSounds(d, right, c, sim.map?.living ?? [], t)
    const passing = streetTraffic(d, right, parked || sim.tour ? [] : (sim.locals ?? []))
    const hush = parked ? 0.103 * place.sea * (0.826 + 0.174 * Math.sin(t * 0.934)) : 0
    const target = (p: AudioParam, x: number, tau = 0.116) => {
      if (reset) p.setValueAtTime(x, t)
      else if (this.targets.get(p) !== x) p.setTargetAtTime(x, t, tau)
      this.targets.set(p, x)
    }
    target(m.leaves.gain, place.wind + hush)
    target(m.leaves.hz, place.wind ? 661 + 483 * c.wind : 426)
    target(m.leafPan, hush ? -0.18 : 0.42 * Math.sin(t * 0.471) * right.x)
    target(m.passing.gain, passing.gain, 0.074)
    target(m.passing.hz, passing.hz, 0.082)
    target(m.passingPan, passing.pan, 0.059)
    if (t >= this.nextCall) {
      this.nextCall = t + 8.6 + this.random() * 11.37
      this.spot(place.call, place.pan, place.level * (parked ? 0.69 : 1))
    }
  }
  private beep(f: number, to: number, l: number, v: number, type: OscillatorType = 'sine', moving = false) {
    if (!this.ctx) return
    const t = this.ctx.currentTime,
      o = this.ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(to, t + l)
    this.play(o, t, l, v, undefined, moving)
  }
  private hiss(f: number, to: number, l: number, v: number, moving = false, delay = 0) {
    if (!this.ctx || !this.mix) return
    const t = this.ctx.currentTime + delay,
      o = this.ctx.createBufferSource(),
      b = this.ctx.createBiquadFilter()
    o.buffer = this.mix.noise
    b.type = 'lowpass'
    b.frequency.setValueAtTime(f, t)
    b.frequency.exponentialRampToValueAtTime(to, t + l)
    this.play(o, t, l, v, b, moving)
  }
  private impact(power: number, car?: Driver) {
    const ac = this.ctx,
      mix = this.mix
    if (!ac || !mix || this.voices.size >= 24) return
    const t = ac.currentTime,
      elapsed = t - this.lastHit
    if (elapsed < 0.055 || (elapsed < 0.17 && power < this.previousHit * 1.65)) return
    this.lastHit = t
    this.previousHit = power
    const kind = collisionMaterial(car?.hitKind ?? '')
    const hit = impactLevel(power, kind)
    const source = ac.createBufferSource(),
      filter = ac.createBiquadFilter()
    source.buffer = mix.strikes.get(kind)!
    source.playbackRate.value = hit.rate
    filter.type = 'lowpass'
    filter.frequency.value = hit.cutoff
    this.targets.delete(mix.contact.pan)
    mix.contact.pan.setTargetAtTime(car ? impactPan(car, this.right) : 0, t, 0.006)
    this.play(source, t, hitLength / hit.rate, hit.gain, filter, 'impact')
  }
  cue(c: Cue, power = 1, car?: Driver) {
    if (!this.enabled || !this.ctx || this.halted || document.hidden) return
    switch (c) {
      case 'floatSplash':
      case 'fishBite':
      case 'fishLeap':
      case 'reel': {
        if (this.field !== 'fishing') return
        if (c === 'reel') {
          if (this.ctx.currentTime - this.lastReel < 0.115) return
          this.lastReel = this.ctx.currentTime
          this.spot(c, 0.28, 0.154 * clamp(power))
        } else if (c === 'fishLeap') this.spot(c, -0.123, 0.286 * clamp(power))
        else this.spot(c, -0.042, c === 'fishBite' ? 0.224 : 0.214)
        return
      }
      case 'horn':
        if (this.ctx.currentTime - this.lastHorn < 0.3) return
        this.lastHorn = this.ctx.currentTime
        this.beep(384, 367, 0.49, 0.213, 'square', true)
        this.beep(308, 299, 0.475, 0.21, 'triangle', true)
        break
      case 'start':
        this.beep(51, 124, 0.41, 0.34, 'triangle', true)
        this.hiss(713, 157, 0.57, 0.337, true)
        break
      case 'click':
        this.beep(731, 498, 0.084, 0.121)
        break
      case 'tick':
        this.beep(593, 592, 0.257, 0.279, 'sine')
        break
      case 'go':
        this.beep(1157, 1180, 0.618, 0.399)
        this.hiss(1249, 613, 0.34, 0.271)
        break
      case 'pass':
        this.beep(669, 964, 0.187, 0.19)
        break
      case 'trap':
      case 'board':
        this.hiss(4020, 321, 0.309, 0.363)
        this.beep(450, 1581, 0.265, 0.24, 'triangle')
        break
      case 'xp':
        this.beep(1081, 1398, 0.231, 0.14)
        break
      case 'win':
        this.hiss(4591, 845, 1.617, 0.39)
        this.beep(347, 1364, 0.963, 0.29, 'triangle')
        break
      case 'cone':
        if (this.ctx.currentTime - this.lastKnock < 0.076) return
        this.lastKnock = this.ctx.currentTime
        this.hiss(1280 + power * 540, 516, 0.15 + power * 0.073, 0.073 + power * 0.19, true)
        this.beep(246 - power * 76, 57, 0.193, 0.081 + power * 0.16, 'triangle', true)
        break
      case 'boost':
        this.hiss(3424, 521, 0.796, 0.46, true)
        this.beep(109, 42, 0.48, 0.256, 'sine', true)
        break
      case 'crash':
        this.impact(Math.max(power, car?.impact ?? 0), car)
        break
      case 'land':
        this.hiss(1041, 189, 0.558, 0.46, true)
        this.beep(92, 33, 0.443, 0.39, 'sine', true)
        break
      case 'reset':
      case 'rewind':
        this.hiss(372, 1918, 0.353, 0.22)
        this.beep(845, 194, 0.326, 0.153)
        break
    }
  }
  update(sim: Simulation, trains: readonly Train[] = [], orientation?: Orientation) {
    this.enabled = sim.save.prefs.sound
    this.music = sim.save.prefs.music
    if (!this.enabled || document.hidden) {
      if (!this.halted) this.halt()
      return
    }
    const a = this.ctx,
      g = this.mix
    if (!a || !g || this.halted) return
    const volume = !this.music ? 0 : sim.panel ? 0.054 : sim.intro ? 0.102 : 0.162
    if (this.radio.volume !== volume) this.radio.volume += clamp(volume - this.radio.volume, -0.008, 0.008)
    if (!this.music && !this.radio.paused) this.radio.pause()

    const t = a.currentTime,
      d = sim.car
    const right = listenerRight(d.h, orientation)
    this.soundscape(sim, t, right)
    if (!sim.driving || sim.rewind) {
      if (this.live) g.world.gain.setTargetAtTime(0, t, 0.011)
      this.live = false
      return
    }
    const dt = t - this.lastUpdate
    const walker = sim.walker
    const reset = !this.live || this.onFoot !== !!walker || sim.cameraCut !== this.cut || dt > 0.2
    // The audio graph interpolates between targets, even on high-refresh displays.
    if (!reset && dt < 1 / 64 && d.gear === this.gear) return
    this.lastUpdate = t
    this.cut = sim.cameraCut
    const param = (p: AudioParam, value: number, tau = 0.062) => {
      // Web Audio keeps converging on a target without another automation event.
      if (this.live && this.targets.get(p) === value) return
      this.targets.set(p, value)
      if (!this.live) p.setValueAtTime(value, t)
      else p.setTargetAtTime(value, t, tau)
    }
    this.onFoot = !!walker
    param(g.vehicle.gain, walker ? 0 : 1, 0.012)
    const c = sim.climate
    const speed = walker ? 0 : Math.abs(d.speed),
      fast = clamp(speed / 68)
    const panel = !walker && d.surface === 'road' && !d.flight ? bridgePanel(d) : 0
    if (walker) {
      this.gear = this.deck = 0
      const foot = this.feet.update(walker, right, reset)
      if (foot) this.spot(foot.kind, foot.pan, foot.gain)
    } else {
      const model = sim.save.model
      if (model !== this.model) {
        this.model = model
        g.firing.setPeriodicWave(g.timbres[model].firing)
        g.crank.setPeriodicWave(g.timbres[model].crank)
        param(g.body, motors[model].body)
      }
      const engine = powertrain(d, model, t)
      param(g.firing.frequency, engine.firing, 0.026)
      param(g.crank.frequency, engine.crank, 0.026)
      param(g.cutoff, engine.cutoff, 0.043)
      param(g.motor, engine.gain, d.shift ? 0.014 : 0.052)
      param(g.intake, engine.intake)

      if (!reset && !d.flight && speed > 7) {
        if (
          !motors[model].electric &&
          this.gear > 0 &&
          Math.abs(d.gear - this.gear) === 1 &&
          t - this.lastShift > 0.32
        ) {
          const up = d.gear > this.gear
          this.hiss(up && model === 1 ? 1830 : 790, 150, up ? 0.149 : 0.091, up ? 0.29 : 0.21, true)
          this.beep(up ? 101 : 71, up ? 56 : 119, 0.111, 0.072, 'triangle', true)
          this.lastShift = t
        }
        if (panel !== this.deck && t - this.lastSeam > 0.32) {
          // The second axle follows the first at the actual speed over a joint.
          this.hiss(530, 92, 0.13, 0.25 + 0.22 * fast, true)
          this.hiss(417, 85, 0.112, 0.17 + 0.17 * fast, true, 2.65 / speed)
          this.lastSeam = t
        }
      }
      this.gear = d.gear
      this.deck = panel

      const surface = contactSound(d, c.wet, !!panel)
      param(g.roll.gain, surface.body, 0.041)
      param(g.roll.hz, surface.bodyHz)
      param(g.grain.gain, surface.grain, 0.044)
      param(g.grain.hz, surface.grainHz)
      param(g.gritRate, surface.rate)
      if (surface.scrub > 0) param(g.skid.hz, surface.scrubHz + 86 * Math.sin(t * 22), 0.035)
      param(g.skid.gain, surface.scrub, 0.038)
    }
    const gust = c.wind * (0.79 + 0.21 * Math.sin(t * 0.83 + Math.sin(t * 0.53)))
    param(
      g.air.gain,
      fast * (0.285 + (panel ? 0.108 : 0)) + gust * (0.05 + 0.073 * c.dust) + (!walker && d.boosting ? 0.201 : 0)
    )
    param(g.air.hz, 188 + 217 * fast + gust * 106)
    param(g.rain.gain, c.rain * (0.119 + 0.041 * fast), 0.18)
    if (c.rain > 0.001) param(g.rain.hz, 1518 + fast * 762 + Math.sin(t * 1.373) * 133, 0.12)

    this.right = right
    const rubbing = walker ? 0 : scrapeLevel(d)
    if (rubbing > 0) {
      const m = materials[collisionMaterial(d.hitKind)]
      const roughness = 0.88 + 0.17 * Math.sin(d.wheel * 1.053) + 0.073 * Math.sin(d.wheel * 3.107)
      param(g.friction.hz, m.scrapeHz * (0.73 + 0.572 * fast) * roughness, 0.039)
      param(g.friction.gain, m.rub * rubbing * roughness * (1 - c.wet * 0.21), 0.037)
      param(g.contact.pan, impactPan(d, right), 0.036)
    } else if (this.rubbing || !this.live) param(g.friction.gain, 0, 0.029)
    this.rubbing = rubbing > 0
    const water = waterside(d, right, c, t)
    param(g.wash.gain, water.wash, 0.183)
    param(g.foam.gain, water.foam, 0.141)
    param(g.waterPan, water.pan, 0.107)
    const vent = geothermal(d, right, t)
    param(g.fumarole, vent.rumble, 0.128)
    param(g.steam, vent.steam, 0.094)
    param(g.ventPan, vent.pan, 0.132)

    const rail = passingTrain(d, right, trains)
    const closing = reset || dt <= 0 ? 0 : clamp((this.trainRange - rail.range) / dt, -76, 76)
    this.approach = reset ? 0 : damp(this.approach, closing, 15, dt)
    this.trainRange = rail.range
    const doppler = 343 / (343 - this.approach)
    const moving = sim.journey?.id === 3 && sim.journey.count > 0 ? 0 : 1
    param(g.rumble.hz, 238 * doppler)
    param(g.wheels.hz, 1050 * doppler)
    param(g.rumble.gain, rail.rumble * moving, 0.059)
    param(g.wheels.gain, rail.wheels * moving, 0.028)
    param(g.trainPan, rail.pan, 0.053)
    if (!this.live) g.world.gain.setTargetAtTime(1, t, 0.033)
    this.live = true
  }
  muteOnHide() {
    if (document.hidden) this.halt()
    else if (this.ctx) this.unlock(this.enabled, this.music)
  }
}
