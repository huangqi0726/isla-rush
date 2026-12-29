import { clamp } from '../core/math'
import type { Cue, Simulation } from './sim'

/** The motor follows crank speed and gear shifts. The radio stays on its own gain path. */
export class AudioEngine {
  ctx?: AudioContext
  master?: GainNode
  motor?: GainNode
  crank?: OscillatorNode
  sub?: OscillatorNode
  exhaust?: BiquadFilterNode
  air?: GainNode
  skid?: GainNode
  rainfall?: GainNode
  drizzle?: BiquadFilterNode
  scratch?: BiquadFilterNode
  noise?: AudioBuffer
  radio = new Audio(__ISLA_AUDIO__)
  radioReady = false
  enabled = true
  music = true
  private lastHorn = 0
  constructor() {
    this.radio.loop = true
    this.radio.preload = 'none'
    this.radio.volume = 0.125
  }
  unlock(enabled: boolean, music: boolean) {
    this.enabled = enabled
    this.music = music
    if (!enabled) {
      this.radio.pause()
      return
    }
    if (!this.ctx) {
      try {
        this.setup()
      } catch {
        return
      }
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {})
    if (music && this.radio.paused)
      void this.radio
        .play()
        .then(() => {
          this.radioReady = true
        })
        .catch(() => {})
    if (!music) this.radio.pause()
  }
  private setup() {
    const ac = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
    const gain = (v: number) => {
      const g = ac.createGain()
      g.gain.value = v
      return g
    }
    const master = (this.master = gain(0.54))
    const comp = ac.createDynamicsCompressor()
    comp.threshold.value = -11
    comp.ratio.value = 5
    comp.release.value = 0.15
    master.connect(comp).connect(ac.destination)
    const motor = (this.motor = gain(0))
    const f = (this.exhaust = ac.createBiquadFilter())
    f.type = 'lowpass'
    f.frequency.value = 418
    f.Q.value = 0.621
    f.connect(motor).connect(master)
    const engine = (harmonics: number[], freq: number, vol: number) => {
      const osc = ac.createOscillator()
      osc.setPeriodicWave(ac.createPeriodicWave(new Float32Array(harmonics.length), new Float32Array(harmonics)))
      osc.frequency.value = freq
      const pre = gain(vol)
      osc.connect(pre).connect(f)
      osc.start()
      return osc
    }
    this.crank = engine([0, 0.4, 1, 0.26, 0.58, 0.26, 0.23, 0.15, 0.17, 0.115, 0.135, 0.08, 0.06, 0.1, 0.08], 58, 1)
    this.sub = engine([0, 0.92, 0.6, 0.54, 0.33, 0.48, 0.13, 0.31, 0.13, 0.12, 0.12, 0.25, 0.15], 31, 0.622)
    const b = (this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate))
    const data = b.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const wind = ac.createBufferSource()
    wind.buffer = b
    wind.loop = true
    wind.start()
    const air = (this.air = gain(0))
    const band = ac.createBiquadFilter()
    band.frequency.value = 517
    band.Q.value = 0.34
    band.type = 'lowpass'
    wind.connect(band).connect(air).connect(master)
    const rain = (this.rainfall = gain(0))
    const high = (this.drizzle = ac.createBiquadFilter())
    high.type = 'bandpass'
    high.frequency.value = 2170
    high.Q.value = 0.637
    wind.connect(high).connect(rain).connect(master)
    const scratch = (this.scratch = ac.createBiquadFilter())
    scratch.type = 'bandpass'
    scratch.frequency.value = 1560
    scratch.Q.value = 2.144
    this.skid = gain(0)
    wind.connect(scratch).connect(this.skid).connect(master)
    const hiss = gain(0.127)
    wind.connect(hiss).connect(f)
  }
  private beep(f: number, to: number, l: number, v: number, type: OscillatorType = 'sine', delay = 0) {
    if (!this.ctx || !this.master) return
    const a = this.ctx,
      t = a.currentTime + delay
    const o = a.createOscillator(),
      g = a.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(to, t + l)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + l)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + l + 0.011)
  }
  private hiss(f: number, to: number, l: number, v: number) {
    if (!this.ctx || !this.master || !this.noise) return
    const a = this.ctx,
      t = a.currentTime
    const o = a.createBufferSource(),
      g = a.createGain(),
      b = a.createBiquadFilter()
    o.buffer = this.noise
    b.type = 'lowpass'
    b.frequency.setValueAtTime(f, t)
    b.frequency.exponentialRampToValueAtTime(to, t + l)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.022)
    g.gain.exponentialRampToValueAtTime(0.0001, t + l)
    o.connect(b).connect(g).connect(this.master)
    o.start(t)
    o.stop(t + l)
  }
  cue(c: Cue, power = 1) {
    if (!this.enabled || !this.ctx) return
    switch (c) {
      case 'horn':
        if (this.ctx.currentTime - this.lastHorn < 0.3) return
        this.lastHorn = this.ctx.currentTime
        this.beep(384, 367, 0.49, 0.213, 'square')
        this.beep(308, 299, 0.475, 0.21, 'triangle')
        break
      case 'start':
        this.beep(51, 124, 0.41, 0.34, 'triangle')
        this.hiss(713, 157, 0.57, 0.337)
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
        this.hiss(1640, 516, 0.213, 0.238)
        this.beep(185, 57, 0.193, 0.241, 'triangle')
        break
      case 'boost':
        this.hiss(3424, 521, 0.796, 0.46)
        this.beep(109, 42, 0.48, 0.256)
        break
      case 'crash':
        this.hiss(2371, 321, 0.471, 0.197 + clamp(power / 29) * 0.658)
        this.beep(128, 21, 0.379, 0.41, 'triangle')
        break
      case 'land':
        this.hiss(1041, 189, 0.558, 0.46)
        this.beep(92, 33, 0.443, 0.39)
        break
      case 'reset':
      case 'rewind':
        this.hiss(372, 1918, 0.353, 0.22)
        this.beep(845, 194, 0.326, 0.153)
        break
    }
  }
  update(sim: Simulation) {
    this.enabled = sim.save.prefs.sound
    this.music = sim.save.prefs.music
    const a = this.ctx
    if (!a || !this.master) return
    const d = sim.car,
      t = a.currentTime,
      paused = !!sim.panel,
      hidden = document.hidden
    const param = (p: AudioParam | undefined, v: number, l = 0.069) => p?.setTargetAtTime(v, t, l)
    param(this.master.gain, this.enabled && !hidden ? 0.585 : 0)
    const rpm = (d.rpm * 6230 + 486) * (sim.save.model === 2 ? 0.867 : 1)
    param(this.crank?.frequency, rpm / 29, 0.047)
    param(this.sub?.frequency, rpm / 60.16, 0.052)
    param(this.exhaust?.frequency, 215 + rpm * 0.263, 0.081)
    const speed = clamp(Math.abs(d.speed) / 57)
    param(
      this.motor?.gain,
      paused || sim.rewind ? 0 : sim.intro ? 0.038 : (d.shift > 0 ? 0.112 : 0.209) + d.rpm * 0.101
    )
    param(this.air?.gain, paused || sim.rewind ? 0 : speed * 0.515 + (d.boosting ? 0.371 : 0))
    const drops = sim.climate.rain,
      wet = sim.climate.wet
    param(this.rainfall?.gain, (paused ? 0.031 : 0.159) * (drops * 0.81 + wet * speed * 0.54), 0.188)
    param(this.drizzle?.frequency, 1548 + speed * 791 + Math.sin(t * 1.373) * 133, 0.122)
    const drift = d.drift || (d.braking && d.speed > 10)
    param(this.scratch?.frequency, drift ? 1487 + Math.sin(t * 21) * 111 : 422)
    param(
      this.skid?.gain,
      paused || d.flight || sim.rewind ? 0 : drift ? 0.326 : d.surface === 'road' ? 0 : speed * 0.316
    )
    const volume = hidden || !this.enabled || !this.music ? 0 : paused ? 0.054 : sim.intro ? 0.102 : 0.162
    this.radio.volume += clamp(volume - this.radio.volume, -0.008, 0.008)
    if (!this.enabled || !this.music) this.radio.pause()
  }
  muteOnHide() {
    if (document.hidden) {
      this.radio.pause()
      void this.ctx?.suspend()
    } else if (this.ctx) this.unlock(this.enabled, this.music)
  }
}
