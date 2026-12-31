import { View } from '../src/view/renderer'
import { Session } from '../src/session'
import { races } from '../src/game/data'
import { defaultSave } from '../src/game/save'
import { roadById } from '../src/core/roads'
import { lap, pilot } from './pilot'
import '../src/ui/style.css'
import '../src/ui/panels.css'
import '../src/ui/exploration.css'
import '../src/ui/world.css'
import '../src/ui/passport.css'
import { rider, tryAdventure } from './tour-driver'
import { wildPlaces } from '../src/core/backcountry'
import { journeyNames } from '../src/game/journeys'

const get = (id: string) => document.getElementById(id)!
const view = new View(get('world') as HTMLCanvasElement)
await view.init()
const app = new Session(view),
  sim = app.sim
sim.persist = () => {}
sim.save = defaultSave()
sim.save.prefs.sound = false
sim.save.prefs.music = false
app.controls.onGesture = () => {}
const site = get('site') as HTMLSelectElement
const options: [string, string, number][] = [
  ['码头', 'home', 0],
  ['海湾起点', 'AB', 32],
  ['灯塔海岸', 'AB', 107],
  ['滨海公路', 'AB', 241],
  ['山路入口', 'BC', 103],
  ['高地', 'CD', 147],
  ['峡谷', 'DE', 217],
  ['仙人掌', 'EF', 275],
  ['港口', 'FG', 245],
  ['小镇', 'GH', 248],
  ['中央环道', 'IJ', 116],
  ['谷底', 'JK', 191],
  ['内陆村', 'LP', 41],
  ['泥路', 'CJ', 131],
  ['跳台', 'JL', 157],
  ['风车', 'JD', 238],
  ['北岸', 'CD', 359],
  ['转弯', 'KL', 286],
  ['海滨归途', 'HA', 275],
  ...races.map((r, i): [string, string, number] => [r.name, 'race', i]),
  ['雪乡', 'ai', 99],
  ['雪顶', 'jk', 450],
  ['流沙', 'nw', 136],
  ['绿洲', 'vy', 220],
  ['都市', '北丙', 162],
  ['中心', '丙秋', 138],
  ['杉林', 'αι', 156],
  ['湖畔', 'κλ', 249],
  ['雪桥', 'Da', 90],
  ['城市大桥', 'G北', 80],
  ['冻土', 'ij', 214],
  ['风沙', 'xy', 81],
  ['港湾城', '东湾', 195],
  ['营地', 'αβ', 285],
  ['飞瀑', 'κμ', 786],
  ['溪岸', 'κμ', 299],
  ['绿洲南', 'v泉', 166],
  ['绿洲北', '泉y', 57],
  ['林道', 'κι', 318],
  ['塔下', '秋枫', 162],
]
options.push(...journeyNames.map((name, i): [string, string, number] => [name, 'challenge', i]))
options.push(...wildPlaces.map((q, i): [string, string, number] => [q.name, 'field', i]))
options.push(
  ['栖町', '町夏', 67],
  ['港南', '神春', 42],
  ['中央站前', '丙秋', 213],
  ['电波塔', '柏枫', 124],
  ['台场海滨', '东湾', 174],
  ['中央交叉口', '秋枫', 199],
  ['横丁', '丙秋', 58],
  ['银座街', '夏秋', 132],
  ['樱坂', '春坂', 41],
  ['乱穿', '丙秋', 257],
  ['公园入口', '柏枫', 138],
  ['迎风磨坊', '麦风', 182],
  ['花谷晨光', '麦风', 87],
  ['牧场山路', '风丘', 574],
  ['风车坡', '麦风', 335],
  ['高原农舍', '桥岚', 209],
  ['苍穹铁桥', '林桥', 208],
  ['青溪长桥', '井涧', 173],
  ['谷底驿道', '井坪', 514],
  ['炽弧入口', '炽弧', 151],
  ['玄武岩林', '炽弧', 473],
  ['熔岩环道', '瞭熔', 98],
  ['黑沙海角', '炭滩', 347],
  ['火山山道', '泷烬', 431],
  ['白盐海岸', '盐屿', 437],
  ['风车村口', '丘牧', 272],
  ['沙洲西岸', '烬珠', 685],
  ['花海村', '涧虹', 124],
  ['山巅远眺', '渣焰', 177]
)
options.push(...sim.map.living.map((q, i): [string, string, number] => [q.name, 'stop', i]))
options.forEach(([name], i) => site.add(new Option(name, String(i))))
let auto = false
app.controls.poll = () =>
  auto && sim.journey && !sim.report
    ? rider(sim)
    : auto && sim.race && !sim.results
      ? pilot(sim)
      : {
          throttle: 0,
          steer: 0,
          brake: search.has('reverse') ? 1 : 0,
          boost: false,
          rewind: false,
          handbrake: false,
        }
function locationChanged() {
  const [, road, s] = options[site.selectedIndex]
  auto = false
  if (road === 'stop') {
    const p = sim.map.living[s]
    const d = Number(search.get('back') ?? 21),
      side = Number(search.get('lane') ?? 0)
    sim.teleport({
      x: p.x - Math.sin(p.h) * d + Math.cos(p.h) * side,
      z: p.z + Math.cos(p.h) * d + Math.sin(p.h) * side,
      h: p.h,
    })
    if (search.has('impact')) {
      sim.locals = []
      sim.car.speed = Math.min(89, Math.max(0, Number(search.get('impact')) || 24))
    }
  } else if (road === 'field') {
    const f = wildPlaces[s],
      d = search.get('trail')
    sim.teleport(d === null ? f.pose : f.paths[Number(search.get('branch') || 0)].at(Number(d)))
    if (search.has('vista')) sim.open('photo')
  } else if (road === 'challenge') {
    sim.startJourney(s)
    if (search.has('auto')) auto = true
    else if (search.has('end')) tryAdventure(sim, s, sim.save.model)
  } else if (road === 'race') {
    sim.startRace(s, search.has('trial'))
    if (search.has('end')) {
      for (let tick = 0; !sim.results && tick < 140000; tick++) sim.tick(pilot(sim))
    } else if (search.has('auto')) auto = true
  } else if (road === 'home') sim.home()
  else {
    const pose = roadById[road].at(s + Number(search.get('ahead') ?? 0), Number(search.get('lane') ?? 1.5))
    sim.teleport({ ...pose, h: pose.h + Number(search.get('turn') ?? 0) })
    if (search.has('impact')) {
      // Reproducible rail contact in the same free-drive renderer at 100 Hz.
      sim.locals = []
      sim.car.speed = Math.min(89, Math.max(0, Number(search.get('impact')) || 42))
    }
  }
}
site.onchange = locationChanged
get('v').onclick = () => app.act('camera')
get('t').onclick = () => {
  sim.save.prefs.light = (sim.save.prefs.light + 1) % 5
  sim.refreshClimate()
}
get('ride').onclick = () => {
  const [, road, s] = options[site.selectedIndex]
  if (road === 'challenge') sim.startJourney(s)
  else sim.startRace(road === 'race' ? s : 0, search.has('trial'))
  auto = true
}
get('off').onclick = () => {
  get('ui').hidden = !get('ui').hidden
}
const search = new URLSearchParams(location.search)
site.selectedIndex = Math.max(
  0,
  search.has('place') ? options.findIndex(o => o[0] === search.get('place')) : Number(search.get('site')) || 0
)
sim.save.prefs.quality = Number(search.get('quality') ?? 1)
view.configure(sim.save.prefs.quality)
if (search.has('locker')) {
  sim.save.stamps.fill(3)
  sim.save.charm = Number(search.get('locker')) || 0
}
sim.save.prefs.camera = Number(search.get('view')) || 0
sim.save.model = search.has('car') ? Number(search.get('car')) : 2
sim.save.prefs.light = Number(search.get('light')) || 0
sim.save.prefs.weather = Number(search.get('weather') ?? 0)
sim.save.prefs.flow = Number(search.get('flow') ?? 0)
sim.refreshClimate()
sim.climate.sync(sim.car, sim.save.prefs, Number(search.get('elapsed') ?? 0), undefined, true, false)
get('ui').hidden = search.has('clean')
if (search.has('trial')) await sim.personal.load()
if (search.has('ghost')) lap(sim, 3, 0)
if (search.has('touch')) document.body.classList.add('touch')
locationChanged()
if (search.has('map') || search.has('stops')) app.act('map')
if (search.has('stops')) {
  if (sim.intro) app.act('area-0')
  app.act('stops')
}
if (search.has('passport')) app.act('post-' + Number(search.get('passport')))
if (search.has('garage')) app.act('garage')
let capture = false
get('still').onclick = () => {
  capture = true
}
let t0 = performance.now(),
  frames = 0
const info = (view.engine.backend as unknown as { device?: GPUDevice }).device?.adapterInfo
const adapter = info ? [info.vendor, info.architecture, info.isFallbackAdapter ? 'fallback' : ''].join(' ') : ''
view.engine.info.autoReset = false
let spent = 0
const draw = view.draw.bind(view)
view.draw = (p, y, dt) => {
  const t = performance.now()
  draw(p, y, dt)
  if (capture) {
    capture = false
    view.canvas.toBlob(
      blob => {
        if (!blob) return
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download =
          'ISLA-' +
          (search.has('before') ? 'before' : 'after') +
          '-' +
          site.selectedIndex +
          '-' +
          sim.daylight +
          '.jpg'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 10000)
      },
      'image/jpeg',
      0.962
    )
  }
  spent += performance.now() - t
}
const output = document.querySelector('output')!
const check = (t: number) => {
  frames++
  if (t - t0 > 1000) {
    const r = view.engine.info.render
    output.textContent = [
      view.backend,
      ((frames * 1000) / (t - t0)).toFixed(1) + ' fps',
      Math.round(r.drawCalls / frames) + ' calls',
      Math.round(r.triangles / frames / 1000) + 'k',
      adapter,
      (spent / frames).toFixed(1) + 'ms CPU',
      ...(search.has('impact')
        ? [sim.car.hitKind || 'approach', sim.speed + ' km/h', sim.car.scrape.toFixed(2) + ' scrape']
        : []),
    ].join(' · ')
    view.engine.info.reset()
    t0 = t
    frames = 0
    spent = 0
  }
  requestAnimationFrame(check)
}
async function benchmark() {
  const device = (view.engine.backend as unknown as { device?: GPUDevice }).device
  if (!device) {
    output.textContent = 'WebGPU timing unavailable'
    return
  }
  const timer = performance.now()
  const results = []
  const stages = search.has('single') ? [1] : [1, 0, 2]
  for (const quality of stages) {
    view.configure(quality)
    const begin = performance.now()
    sim.startRace(Number(search.get('circuit')) || 0)
    sim.run!.count = 0
    view.engine.info.reset()
    let t = 0
    const latencies: number[] = []
    for (let i = -12; i < 90; i++) {
      const t1 = performance.now()
      for (let j = 0; j < 7; j++) sim.tick(pilot(sim))
      const dt = 1 / 60
      app.camera.update(sim, dt)
      app.actors.update(sim, dt)
      app.course.update(sim)
      app.lights.update(view.camera, sim, dt)
      app.hud.update(sim, t1)
      view.draw(sim.car, sim.car.y, dt)
      await device.queue.onSubmittedWorkDone()
      if (i === -1) {
        t = performance.now()
        view.engine.info.reset()
      }
      if (i >= 0) latencies.push(performance.now() - t1)
    }
    latencies.sort((a, b) => a - b)
    results.push([
      view.canvas.width,
      view.canvas.height,
      quality,
      Math.round((performance.now() - t) / 9) / 10,
      latencies[45]?.toFixed(1),
      latencies[85]?.toFixed(1),
      Math.round(view.engine.info.render.triangles / 90 / 1000),
      Math.round(performance.now() - begin),
    ])
    output.textContent = 'Measuring ' + stages.indexOf(quality)
  }
  output.textContent =
    'Complete ' +
    adapter +
    ' ' +
    Math.round(performance.now() - timer) +
    ' ms · ' +
    view.canvas.width +
    'x' +
    view.canvas.height +
    ' · width/height/q/avg/median/p95/kTris/elapsed ' +
    JSON.stringify(results)
}
if (search.has('benchmark')) void benchmark()
else {
  app.frame(performance.now())
  requestAnimationFrame(check)
}
