import { Recorder } from './ivf'
import { View } from '../src/view/renderer'
import { Simulation, STEP } from '../src/game/sim'
import { Actors } from '../src/view/actors'
import { RoadLights } from '../src/view/lights'
import { Course } from '../src/view/course'
import { roadById, nearestRoad } from '../src/core/roads'
import { clamp, angle, bearing, offset } from '../src/core/math'
import { grade, neutral } from '../src/game/drive'
import { elevation } from '../src/core/land'
import { ramps } from '../src/game/data'
import { pilot } from './pilot'
import { wildPlaces } from '../src/core/backcountry'
import { rider } from './tour-driver'
import { traffic } from '../src/game/explore'

const $ = (id: string) => document.getElementById(id)!
const out = document.querySelector('output')!
const canvas = $('scene') as HTMLCanvasElement
const select = $('clip') as HTMLSelectElement
const wait = () => new Promise<void>(r => window.setTimeout(r, 0))
const view = new View(canvas)
await view.init()
window.removeEventListener('resize', view.resize)
const sim = new Simulation(undefined, view.scenery.map),
  actors = new Actors(view.scene, sim, view.scenery, view.camera)
const course = new Course(view.scene),
  light = new RoadLights(view.scene, view.scenery.lanterns)
const camera = view.camera
view.sky.climate = sim.climate
sim.save.prefs.flow = 0
const width = 1920,
  height = 1080
view.engine.setPixelRatio(1)
view.engine.setSize(width, height, false)
view.factor = 1.17
camera.aspect = width / height
const fps = 30,
  frames = 120
const clips = [
  ['码头营地', 'home', 2, 0, 0, 0],
  ['起跑', 'race', 2, 0, 0, 0],
  ['灯塔海岸', 'AB', 0, 1, 85, 32],
  ['紫花街市', 'LP', 1, 0, 39, 32],
  ['田野', 'JD', 2, 0, 179, 32],
  ['绯岩峡谷', 'DE', 3, 1, 197, 37],
  ['海风腾跃', 'jump', 2, 0, 0, 0],
  ['港湾', 'GH', 0, 2, 141, 38],
  ['夜街', 'AB', 3, 3, 194, 31],
  ['星夜营地', 'home', 2, 3, 0, 0],
  ['悬索大桥', 'Da', 0, 0, 64, 38],
  ['云谷雪乡', 'ai', 2, 0, 51, 24],
  ['霜冠之巅', 'field', 2, 1, 1, 0],
  ['赤金古道', 'nw', 1, 1, 62, 34],
  ['绿洲水湾', 'v泉', 2, 1, 93, 32],
  ['杉海公园', 'αι', 0, 4, 93, 32],
  ['镜湖营地', 'field', 2, 2, 6, 0],
  ['站前雨街', '丙秋', 3, 2, 12, 37],
  ['末班轻轨', 'train', 1, 2, 0, 0],
  ['镜湖飞瀑', 'κμ', 2, 1, 676, 31],
  ['台场海滨', '东湾', 0, 0, 292, 32],
  ['港南小巷', '神春', 1, 0, 9, 17],
  ['冰镜湖', 'field', 2, 1, 2, 0],
  ['灯火山', 'field', 2, 3, 5, 0],
  ['栖町十字街', '丙秋', 2, 2, 142, 32],
  ['黄昏转夜', 'AB', 2, 0, 41, 19],
] as const
clips.forEach(([name], i) => select.add(new Option(name, String(i))))
let current = -1,
  last = -1,
  clock = 0
function init(n: number) {
  const [, road, model, sky, start, speed] = clips[n]
  sim.home()
  sim.locals = traffic().filter(a => a.direction < 0)
  sim.save.model = model
  sim.save.prefs.light = sky
  sim.save.prefs.guide = true
  sim.save.prefs.sound = false
  sim.save.prefs.music = false
  sim.save.prefs.weather = [12, 15, 19, 20, 21, 22, 23].includes(n) ? 1 : n === 17 ? 7 : n === 16 ? 2 : 0
  view.portrait = road === 'home'
  sim.refreshClimate()
  actors.fx.last = []
  actors.fx.rubber.count = 0
  actors.fx.particles.length = 0
  if (road === 'field') {
    sim.teleport(wildPlaces[start].pose)
  } else if (road === 'train') {
    sim.startJourney(3)
    sim.journey!.count = 0
  } else if (road === 'race') {
    sim.startRace(0)
    sim.run!.count = 0
  } else if (road === 'jump') {
    const p = ramps[2][0]
    sim.teleport({ ...offset(p, p.h + 0.095, 0, -46.6), h: p.h + 0.095 })
    sim.car.speed = 28.7
  } else if (road !== 'home') {
    sim.teleport(roadById[road].at(start, roadById[road].region === 3 ? -2.952 : 1.486))
    sim.car.speed = speed
  }
  current = n
  last = -1
  clock = 0
}
function render(n: number, frame: number) {
  const dt = 1 / fps,
    t = frame * dt,
    u = frame / frames
  if (n !== current || frame <= last) init(n)
  const [, road, , sky, start, speed] = clips[n]
  if (road === 'train') {
    const count = Math.round((t + 3.63) / STEP)
    while (clock < count) {
      sim.tick(rider(sim))
      clock++
    }
  } else if (road === 'race' || road === 'jump') {
    const count = Math.round(t / STEP)
    while (clock < count) {
      const q = nearestRoad(sim.car)
      const turn = bearing(sim.car, q.road.at(q.s + 19, 1.099))
      const input =
        road === 'race'
          ? pilot(sim)
          : {
              ...neutral(),
              throttle: clock < 154 || clock > 310 ? 1 : 0,
              steer: clock > 275 ? clamp(angle(turn - sim.car.h) * 2.5, -1, 1) : 0,
            }
      sim.tick(input)
      clock++
    }
  } else if (road !== 'home' && road !== 'field') {
    const r = roadById[road],
      s = start + t * speed,
      q = r.at(s, r.region === 3 ? -2.953 : 1.486)
    const car = sim.car
    Object.assign(car, { x: q.x, z: q.z, h: q.h, vel: q.h, y: elevation(q), ...grade(q), speed, wheel: t * speed })
    car.lean = clamp(angle(r.at(s + 6).h - r.at(s - 6).h) * 0.257, -0.06, 0.06)
    car.steer = car.lean * 5
    car.boosting = n === 5 && u > 0.55
    for (const a of sim.locals) {
      const at = a.path.at((((a.s - a.v * t) % a.path.length) + a.path.length) % a.path.length, a.lane)
      a.x = at.x
      a.z = at.z
      a.h = at.h + Math.PI
    }
    sim.elapsed = t
  }
  const d = sim.car
  sim.refreshClimate()
  if (n === 25) {
    sim.climate.setTime(0)
    sim.climate.sync(d, { light: 0, weather: 1, flow: 2 }, u * 40, undefined, true)
  }
  let h = d.h,
    back = 10.63,
    up = 4.891,
    focus = 1.145,
    fov = 52,
    ahead = 3.51
  let side = 0
  if (road === 'home') {
    h = sky === 3 ? -1.809 - 0.703 * u : -2.437 + u * 0.523
    back = 15.167 - u * 0.976
    up = 9.688 - u * 0.971
    focus = 1.218
    fov = 27.231
    ahead = 0.288
    side = 0.174
  } else if (road === 'race') {
    h = d.h - 0.099 * (1 - u)
    up = 5.981 - u * 1.497
    back = 10.775 - u * 1.471
    fov = 53.811 + u * 4
  } else if (n === 2) {
    h -= 0.268 - 0.2 * u
    up = 3.41
    back = 9.6
    ahead = 2.8
    fov = 57
  } else if (n === 3) {
    up = 9.581 - u * 4.872
    back = 14.358 - u * 5.135
    fov = 44 + u * 6
    h += 0.09 * Math.sin(t * 1.2)
    ahead = 3.21
  } else if (n === 4) {
    h += 0.178 * (1 - u)
    up = 4.073
    fov = 57
    focus = 1.77
  } else if (n === 5) {
    up = 3.151
    back = 9.179
    fov = 57 + u * 6
    focus = 1.082
    h += 0.032
  } else if (n === 6) {
    h -= 0.061
    back = 10.329
    up = 4.938
    fov = 57
  } else if (n === 7) {
    h -= 0.32 - 0.237 * u
    up = 3.743
    back = 10.851
    focus = 1.534
    fov = 61
  } else if (n === 8) {
    up = 4.695
    back = 8.761
    focus = 1.145
    fov = 51.412
    h += 0.013
  }
  if (road === 'field') {
    const lake = n === 16,
      high = n === 12 || n === 23
    h += (0.51 - u) * 0.452
    up = high ? 12.661 + 6.923 * u : lake ? 4.937 + 2.415 * u : 6.892
    back = high ? 15.47 : lake ? 13.252 : 11.21
    focus = lake ? 1.37 : 1.144
    ahead = high ? up * 0.76 : 4.81
    side = lake ? -1.43 : -0.743
    fov = high ? 51.18 : 49.74
  } else if (n === 10) {
    h += 0.123 - 0.156 * u
    up = 3.434 + 1.547 * u
    back = 9.153
    focus = 1.377
    fov = 61
  } else if (n === 11) {
    up = 4.187
    back = 9.139
    ahead = 3.448
    h += 0.073 - 0.14 * u
    fov = 58
  } else if (n === 13) {
    up = 3.614
    back = 9.683
    h += 0.123 - 0.151 * u
    fov = 61
    focus = 1.556
  } else if (n === 14) {
    h += 0.38 - 0.17 * u
    up = 7.18
    back = 12.61
    fov = 54
    side = 1.51
  } else if (n === 15) {
    up = 4.263
    back = 9.83
    focus = 1.451
  } else if (n === 17 || n === 24) {
    up = n === 24 ? 3.112 : 3.681
    back = n === 24 ? 8.51 : 9.889
    ahead = 4.847
    side = 0.718
    fov = 60
  } else if (n === 18) {
    h -= 0.311
    back = 11.641
    up = 3.91
    focus = 2.632
    ahead = 4.31
    side = -1.733
    fov = 64
  } else if (n === 19) {
    h += 0.159 + 0.279 * u
    up = 6.817 - u * 1.998
    back = 11.48
    side = 1.419
    fov = 58
  } else if (n === 20) {
    h -= 0.184
    up = 5.74
    back = 11.783
    fov = 58
  } else if (n === 21) {
    up = 3.671
    back = 8.271
    fov = 55
  } else if (n === 25) {
    h -= 0.443
    up = 3.169
    back = 9.751
    fov = 58
  }
  const eye = offset(d, h, 0, -back),
    aim = offset(d, h, side, ahead)
  camera.position.set(eye.x, d.y + up - d.pitch * back * (road === 'jump' ? 0.134 : 0.621), eye.z)
  camera.lookAt(aim.x, d.y + focus + d.pitch * ahead * 0.591, aim.z)
  camera.near = road === 'home' ? 0.214 : Math.min(back - 3.735, up * 0.943)
  camera.fov = fov
  camera.updateProjectionMatrix()
  actors.update(sim, dt)
  course.update(sim)
  course.encounters.tag.visible = false
  for (const icon of course.encounters.trail) icon.visible = false
  light.update(camera, sim, dt)
  view.draw(d, d.y, dt)
  last = frame
}
function save(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.download = filename
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 12_000)
}
const preview = (frame: number) => {
  render(select.selectedIndex, frame)
  out.value = '镜头 ' + (select.selectedIndex + 1) + ' / ' + frame
}
for (const [i, k] of ['a', 'b', 'c'].entries()) $(k).onclick = () => preview([0, 59, 119][i])
select.onchange = () => preview(59)
$('jpg').onclick = () => {
  render(select.selectedIndex, last)
  canvas.toBlob(
    blob => {
      if (blob) save(blob, 'ISLA-view-' + select.selectedIndex + '.jpg')
    },
    'image/jpeg',
    0.964
  )
}
async function record(short: boolean) {
  try {
    for (const b of document.querySelectorAll('button, select')) b.setAttribute('disabled', '')
    const recorder = new Recorder(width, height, fps)
    const story = [0, 1, 2, 10, 11, 12, 13, 14, 15, 19, 16, 21, 17, 18, 24, 23, 6, 9]
    const count = short ? 90 : frames * story.length
    for (let j = 0; j < count; j++) {
      const n = short ? select.selectedIndex : story[Math.floor(j / frames)]
      const frame = j % frames
      render(n, frame)
      if (canvas.width !== width || canvas.height !== height) throw new Error('Recording dimensions changed')
      await recorder.capture(canvas, j)
      if (j % 4 === 0) await wait()
      if (j % 7 === 0) out.value = '录制 ' + (j + 1) + ' / ' + count
    }
    const blob = await recorder.finish()
    save(blob, short ? 'ISLA-preview.ivf' : 'ISLA-showreel.ivf')
    out.value = '完成 · ' + count + ' 帧 · ' + (blob.size / 1e6).toFixed(2) + ' MB'
  } catch (error) {
    out.value = String(error)
  } finally {
    for (const b of document.querySelectorAll('button, select')) b.removeAttribute('disabled')
  }
}
$('pilot').onclick = () => record(true)
$('film').onclick = () => record(false)
await wait()
preview(59)
await Promise.all([view.sky.skyTex.image?.decode?.(), view.sky.dayTex.image?.decode?.()])
preview(59)
out.value =
  '就绪 · ' + view.backend + ' · ' + (typeof VideoEncoder === 'undefined' ? '浏览器没有编码器' : '支持录像')
