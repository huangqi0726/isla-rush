import { clamp, mix, smooth } from '../core/math'

// Fish records are saved by index. Keep this order when adding species.
export const fishSpecies = [
  { name: '珊瑚鲷', min: 24, max: 58, color: '#ff8060' },
  { name: '碧背鲈', min: 32, max: 83, color: '#5bdbbc' },
  { name: '金翅蝶鱼', min: 15, max: 34, color: '#ffd558' },
  { name: '星点河鲀', min: 18, max: 46, color: '#ffaf4b' },
  { name: '琉璃飞鱼', min: 26, max: 73, color: '#7ed6ff' },
  { name: '霞帆旗鱼', min: 87, max: 184, color: '#bd9bff' },
] as const
export type FishCatch = {
  index: number
  name: string
  cm: number
  best: number
  record: boolean
  first: boolean
}
export type FishingPhase = 'ready' | 'cast' | 'wait' | 'bite' | 'reel' | 'land' | 'caught' | 'missed'
export const castTime = 0.946,
  landingTime = 1.673

/** One button controls a cast. Nothing advances on a wall clock, so game
 * suspension and the time spent reading a catch never consume a bite. */
export class FishingGame {
  phase: FishingPhase = 'ready'
  time = 0
  age = 0
  records = fishSpecies.map(() => 0)
  index = 0
  cm = 0
  result?: FishCatch
  tension = 0
  progress = 0
  feedback: '' | 'early' | 'pull' | 'perfect' | 'slack' | 'lost' | 'snap' = ''
  flash = 0
  private wait = 0
  private lastPull = 0
  private strikes = 0
  private accuracy = 0
  private rank = 0
  private previous = -1
  constructor(private random: () => number = Math.random) {}
  get count() {
    return this.records.reduce((sum, n) => sum + Number(n > 0), 0)
  }
  get biteTime() {
    return this.count ? 2.43 - 0.079 * this.index : 3.82
  }
  get cursor() {
    const sweep = this.age / (this.count ? 1.37 - 0.046 * this.index : 1.61)
    return 1 - Math.abs((sweep % 2) - 1)
  }
  get centre() {
    return this.count ? 0.5 + 0.134 * Math.sin(this.age * 0.827 + this.index * 1.18) : 0.5
  }
  get radius() {
    return this.count ? 0.214 - 0.008 * this.index : 0.264
  }
  get inZone() {
    return Math.abs(this.cursor - this.centre) <= this.radius
  }
  get nibble() {
    if (this.phase !== 'wait') return 0
    const remaining = this.wait - this.age
    return smooth(0.66, 0.348, remaining) * smooth(0.104, 0.32, remaining)
  }
  get lengthMetres() {
    const fish = fishSpecies[this.index]
    return (this.cm || mix(fish.min, fish.max, 0.2 + 0.698 * this.rank)) * 0.01
  }
  reset(records: readonly number[] = []) {
    this.records = fishSpecies.map((_, i) => records[i] ?? 0)
    this.time = 0
    this.previous = -1
    this.result = undefined
    this.index = this.tension = this.progress = this.cm = this.flash = 0
    this.feedback = ''
    this.enter('ready')
  }
  private enter(next: FishingPhase) {
    this.phase = next
    this.age = 0
  }
  private signal(feedback: typeof this.feedback) {
    this.feedback = feedback
    this.flash = 0.496
  }
  private cast() {
    // Start with one of three forgiving reef fish. Give a new visitor a
    // chance to fill the book before asking for repeat, record-size catches.
    const choices = this.records.flatMap((cm, i) => (cm ? [] : [i]))
    if (!choices.length) for (let i = 0; i < fishSpecies.length; i++) if (i !== this.previous) choices.push(i)
    const pool = this.count ? choices.length : 3
    this.index = choices[Math.floor(clamp(this.random(), 0, 0.999999) * pool)]
    this.wait = 1.38 + this.random() * 1.686
    this.rank = this.random()
    this.result = undefined
    this.tension = this.progress = this.strikes = this.accuracy = this.flash = this.cm = 0
    this.feedback = ''
    this.enter('cast')
  }
  press() {
    switch (this.phase) {
      case 'ready':
      case 'caught':
      case 'missed':
        this.cast()
        break
      case 'wait':
        this.signal('early')
        break
      case 'bite':
        this.enter('reel')
        this.lastPull = -0.4
        this.tension = 0.153
        this.flash = 0
        break
      case 'reel': {
        if (this.age - this.lastPull < 0.265) return
        this.lastPull = this.age
        const score = 1 - Math.abs(this.cursor - this.centre) / this.radius
        if (score < 0) {
          // A loose pull gives line back. Beginners can recover the first
          // catch simply by waiting for the next pass over the gold zone.
          this.tension = Math.min(this.count ? 1 : 0.828, this.tension + (this.count ? 0.29 : 0.137))
          this.signal('slack')
          if (this.tension >= 1) this.lose('snap')
          break
        }
        this.accuracy += score
        this.strikes++
        this.tension = Math.max(0.063, this.tension - 0.21)
        this.progress = clamp(this.progress + 1 / (this.count ? 4 : 3))
        this.signal(score >= 0.674 ? 'perfect' : 'pull')
        if (this.progress >= 1) {
          const fish = fishSpecies[this.index]
          const size = clamp(0.094 + 0.698 * this.rank + (0.211 * this.accuracy) / this.strikes)
          this.cm = Math.round(mix(fish.min, fish.max, size))
          this.enter('land')
        }
        break
      }
    }
  }
  private lose(why: 'lost' | 'snap') {
    this.enter('missed')
    this.signal(why)
  }
  tick(dt: number): FishCatch | undefined {
    if (!Number.isFinite(dt) || dt <= 0) return
    this.time += dt
    this.age += dt
    this.flash = Math.max(0, this.flash - dt)
    switch (this.phase) {
      case 'cast':
        if (this.age >= castTime) this.enter('wait')
        break
      case 'wait':
        if (this.age >= this.wait) {
          this.enter('bite')
          this.flash = 0
        }
        break
      case 'bite':
        if (this.age >= this.biteTime) this.lose('lost')
        break
      case 'reel':
        this.tension = clamp(this.tension + dt * (this.age - this.lastPull > 4 ? 0.124 : -0.048), 0.063, 1)
        if (this.tension >= 1) this.lose('snap')
        break
      case 'land':
        if (this.age >= landingTime) {
          const { index, cm } = this
          const old = this.records[index],
            best = Math.max(old, cm)
          this.records[index] = best
          this.previous = index
          this.enter('caught')
          this.result = { index, cm, best, name: fishSpecies[index].name, first: old === 0, record: cm > old }
          return this.result
        }
        break
    }
  }
}
