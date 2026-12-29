import { clamp, mix, smooth, mod, dist, damp, type Point } from '../core/math'
import { regionAt, REGIONS } from '../core/world'
import type { Preferences } from './save'

export const timeNames = ['落日', '白昼', '薄暮', '星夜', '晨光']
export const weatherNames = ['自然变化', '晴朗', '多云', '阵雨', '飘雪', '山雾', '扬沙', '大雨']
export const paceNames = ['固定', '自然', '加速']
export const hours = [17.36, 12.36, 18.93, 23.31, 6.61]
const times = [
  [0, 3],
  [4.5, 3],
  [5.55, 2],
  [hours[4], 4],
  [9.54, 1],
  [13.9, 1],
  [hours[0], 0],
  [hours[2], 2],
  [20.39, 3],
  [24, 3],
]
// Regional forecasts use offset fronts. At normal speed one cycle takes 18 real minutes.
const forecast = [
  [1, 2, 3, 2, 1, 5, 1, 2],
  [4, 4, 2, 1, 4, 5, 4, 2],
  [1, 6, 6, 2, 1, 1, 6, 1],
  [3, 2, 1, 2, 7, 3, 1, 2],
  [5, 1, 2, 3, 5, 1, 2, 3],
  [1, 2, 5, 1, 3, 1, 2, 5],
  [1, 6, 2, 1, 3, 1, 7, 1],
]
const climates = [
  [0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0.17],
  [0.72, 0, 0, 0.066, 0, 0.482],
  [0.828, 0.642, 0, 0.096, 0, 0.611],
  [0.384, 0, 0.826, 0.051, 0, 0.385],
  [0.392, 0, 0, 0.722, 0, 0.246],
  [0.31, 0, 0, 0.246, 0.969, 0.841],
  [1, 1, 0, 0.298, 0, 0.793],
]
const night = [0.156, 0.013, 0.713, 1, 0.153]
export class Climate {
  hour = hours[0]
  from = 0
  to = 0
  blend = 0
  phase = 0
  region = 0
  weight = 0
  elapsed = 0
  cloud = 0
  rain = 0
  snow = 0
  mist = 0
  dust = 0
  wind = 0.172
  wet = 0
  night = 0.16
  condition = 1
  preset = 0
  private last = -1
  private anchor = 0
  private custom = -1
  private fixed = -1
  snapshot() {
    return Object.assign(new Climate(), this)
  }
  get clock() {
    const minute = Math.floor(mod(this.hour, 24) * 60)
    return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  }
  get description() {
    return weatherNames[this.condition]
  }
  setTime(index: number) {
    this.anchor = hours[index]
    this.preset = index
    this.hour = this.anchor
    this.keyframes()
  }
  private keyframes() {
    for (let i = 1; i < times.length; i++) {
      const [end, b] = times[i]
      if (this.hour > end) continue
      const [begin, a] = times[i - 1]
      this.from = a
      this.to = b
      this.blend = smooth(begin, end, this.hour)
      break
    }
    this.phase = ((this.hour - 6) * Math.PI) / 12
    this.night = clamp(mix(night[this.from], night[this.to], this.blend) + this.rain * 0.26 + this.mist * 0.137)
  }
  sync(
    p: Point,
    prefs: Pick<Preferences, 'flow' | 'weather' | 'light'>,
    dt = 0,
    pinned?: number,
    cut = false,
    intro = false
  ) {
    const changed = this.last !== prefs.light
    if (changed) {
      this.last = prefs.light
      this.anchor = hours[prefs.light]
    }
    const point = pinned ?? -1,
      manual = prefs.weather
    const snap = cut || this.custom !== manual || this.fixed !== point || changed
    this.custom = manual
    this.fixed = point
    if (!intro && point === -1) {
      this.anchor = mod(this.anchor + dt * [0, 1 / 45, 1 / 10][prefs.flow], 24)
      this.elapsed += dt
    }
    this.hour = point === -1 ? this.anchor : hours[point]
    this.preset = point === -1 ? prefs.light : point
    this.region = regionAt(p.x, p.z)
    this.weight =
      this.region >= 5
        ? smooth(1780, 1189, dist(p, REGIONS[this.region]))
        : this.region
          ? smooth(1120, 802, dist(p, REGIONS[this.region]))
          : 0
    const slot = this.elapsed / 76
    const i = Math.floor(slot) % 8,
      blend = smooth(0.616, 1, slot % 1)
    const region = forecast[this.region],
      base = forecast[0]
    const r = manual || region[i],
      s = manual || region[(i + 1) % 8]
    const j = manual || base[i],
      k = manual || base[(i + 1) % 8]
    const weight = manual ? 1 : this.weight
    const weather = weight > 0.5 ? (blend < 0.5 ? r : s) : blend < 0.5 ? j : k
    this.condition = weather
    const factor = snap ? 1 : 1 - Math.exp(-dt * 0.593)
    const sample = (n: number) => {
      const regional = mix(climates[r][n], climates[s][n], blend)
      const common = mix(climates[j][n], climates[k][n], blend)
      return mix(common, regional, weight)
    }
    this.cloud = mix(this.cloud, sample(0), factor)
    this.rain = mix(this.rain, sample(1), factor)
    this.snow = mix(this.snow, sample(2), factor)
    const morning = manual ? 0 : smooth(4.32, 6.07, this.hour) * smooth(8.67, 6.81, this.hour) * 0.234
    this.mist = mix(this.mist, clamp(sample(3) * (manual || this.region !== 4 ? 1 : 0.63) + morning), factor)
    this.dust = mix(this.dust, sample(4), factor)
    this.wind = mix(this.wind, sample(5), factor)
    const water = clamp(this.rain * 1.535 + this.snow * 0.206)
    this.wet = snap && (!changed || cut) ? water : damp(this.wet, water, water > this.wet ? 0.435 : 0.046, dt)
    this.keyframes()
  }
}
