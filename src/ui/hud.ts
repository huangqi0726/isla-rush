import { availableTrip } from '../game/resume'
import { citizens } from '../core/residents'
import { finishedPages } from '../game/letters'
import { currentStage, errandGoal, stories } from '../game/errands'
import type { SaveStatus } from '../game/save'
import { difference } from './trials'
import { tidalBasin, tideLevel, saltFlat } from '../core/outer-islands'
import { blockType, districts } from '../core/city'
import { nearVista } from '../core/backcountry'
import { adventures, journeyGuide, remaining, targetOf } from '../game/journeys'
import { REGIONS } from '../core/world'
import { zones } from '../game/stunts'
import { icon, ctl, btn, stars } from './icons'
import { Atlas } from './atlas'
import { carSpecs, races } from '../game/data'
import { REGION, district } from '../core/land'
import { type Simulation } from '../game/sim'
import { drivingAction, drivingHint, type ControlMode } from '../game/input'
import { angle, bearing, clamp, dist, km, timeText } from '../core/math'
import { nextGate } from '../game/race'
import { raceLap } from '../game/data'
const key = (key: string, title = '') => '<span class="hint"><kbd>' + key + '</kbd>' + title + '</span>'
const homeTips = (pad: boolean) =>
  pad
    ? `${key('A')} 出发 <span>·</span> ${key('左摇杆')} 转向 <span>·</span> ${key('RT')} 加速 <span>·</span> ${key('RB')} 参赛`
    : `${key('W')} 出发 <span>·</span> ${key('A D')} 转向 <span>·</span> ${key('S')} 刹车 <span>·</span> ${key('E')} 参赛`
const driveTips = (pad: boolean) =>
  pad
    ? key('RT / LT', '加减速') + key('B', '漂移') + key('A', '氮气') + key('LB', '倒带') + key('X', '复位')
    : key('WASD', '驾驶') +
      key('Space', '漂移') +
      key('Shift', '氮气') +
      key('Z', '倒带') +
      key('R', '复位') +
      key('L', '环视')
const hold = (k: string, ic: string, title: string) =>
  '<button aria-label="' + title + '" type="button" data-hold="' + k + '">' + icon(ic) + '</button>'
const line = (len: number, offset: number) =>
  Array.from({ length: len }, (_, i) => '<i style="--i:' + (i + offset) + '"></i>').join('')
export const logo =
  '<div class="wordmark" aria-label="风屿飞驰 ISLA RUSH"><div class="brand-cn"><b></b>风 屿 飞 驰<b></b></div><div class="brand-en"><span>ISLA</span><em>RUSH</em></div><div class="brand-streaks"><s></s><s></s><s></s></div></div>'
const home = `
  <button class="letter-link" data-act="diary" aria-label="季遥的手记 N">${icon('pelican')}<span>季遥的手记</span><small id="post-count"></small><kbd>N</kbd></button>
  <div class="home-art">${logo}
    <div class="home-actions">
      ${btn('drive', 'play', '自由驾驶', 'action primary go')}${btn('sprint', 'flag', '快速比赛', 'action sprint')}${btn('map', 'map', '世界地图', 'action night')}
    </div>
    <div class="home-tip" id="home-tip">${homeTips(false)}</div>
  </div>
  <button type="button" data-act="continueTrip" id="continue-trip" hidden>
    ${icon('route')}<span><b>继续上次路线</b><small id="trip-label"></small></span><kbd id="trip-key">J</kbd>
  </button>
  <div class="tools home-tools">
    <button class="passport-tool" data-act="passport">${icon('book')} 公路护照 <span id="collected">0/${REGIONS.length}</span></button>
    ${ctl('tour', 'route', '环岛观光 T')}${ctl('garage', 'garage', '车库 G')}${ctl('sound', 'sound', '声音 V')}${ctl('settings', 'settings', '设置')}
  </div>
`
const dashboard = `
  <div class="top-veil"></div>
  <button type="button" class="idtag" id="idtag" data-act="diary" aria-label="季遥的手记 N">
    <div class="level"><small>LV</small><b id="lvl">01</b></div>
    <div class="who"><b id="vehicle"></b><small id="run-hint" hidden></small><div class="xp-meter"><i id="xp"></i></div></div>
  </button>
  <button id="forecast" class="forecast" data-act="settings" aria-label="时间与天气设置"></button>
  <div class="tools" id="drive-tools">
    ${ctl('passport', 'book', '公路护照 B')}${ctl('map', 'map', '世界地图 M')}${ctl('garage', 'garage', '车库 G')}${ctl('camera', 'camera', '切换视角 C')}${ctl('pause', 'pause', '暂停 Esc')}
  </div>
  <section class="race-meter" id="race-meter">
    <div id="placement"></div>
    <div class="race-stats"><div id="race-title"></div><div id="race-delta"></div><div class="progress"><i id="progress"></i></div></div>
    <span id="timer"></span>
  </section>
  <div class="banner" id="guide"><div id="guide-icon">${icon('arrow')}</div><div id="guide-content"></div></div>
  <div class="journey-guide" id="journey-guide"></div>
  <button class="bank-now" id="bank-now" data-act="bank">收下金币 <kbd>Enter</kbd></button>
  <div class="countdown" id="countdown"></div>
  <div class="toast" id="toast"></div>
  <div class="drift" id="drift"></div>
  <div class="combo" id="combo"></div>
  <div class="rewinding" id="rewinding"></div>
  <button class="event" id="event" data-act="near"></button>
  <button class="job-line" id="job-line" data-act="resumeJob" hidden><b id="job-title"></b><small id="job-tip"></small><i id="job-fill"></i></button>
  <button class="event stunt-retry" id="stunt-retry" data-act="retryStunt" aria-label="重试特技 X" hidden></button>
  <button type="button" class="radar" data-act="map" aria-label="地图 M">
    <canvas id="minimap" width="420" height="420"></canvas>
    <span class="region">${icon('pin')}<b id="location"></b></span>
  </button>
  <button type="button" class="altitude" id="altitude" data-act="photo" disabled style="opacity:1;pointer-events:none"></button>
  <button class="mode-walk" type="button" id="ride-trigger" data-act="walk" hidden>${icon('walk')}<span id="walk-label"></span><kbd id="walk-key">Y</kbd></button>
  <div class="dial">
    <div class="tach" id="tach">${line(22, 0)}</div>
    <div class="readings"><span class="gear" id="gear">N</span><b id="speed">000</b><span class="kph">KM/H</span></div>
    <div class="nitro">${icon('boost')}<span><i id="nitro"></i></span></div>
  </div>
  <div class="keys" id="keys">${driveTips(false)}</div>
  <div class="tour-hud" id="tour-hud"><span>${icon('route')} 环岛观光 <b id="tour-remaining"></b></span><button data-act="tour">接管车辆</button></div>
  <div class="touchpad">
    <div>${hold('KeyA', 'left', '左转')}${hold('KeyD', 'right', '右转')}</div>
    <div class="pedals">${hold('Space', 'brake', '漂移')}<button type="button" id="run-trigger" data-hold="ShiftLeft" aria-label="氮气">${icon('boost')}</button>${hold('KeyS', 'down', '刹车与倒车')}${hold('KeyW', 'up', '加速')}</div>
    <div class="utility">${ctl('reset', 'reset', '复位')}${hold('KeyZ', 'rewind', '倒带')}</div>
  </div>
`
const show = (el: HTMLElement, on: boolean) => el.hidden === on && (el.hidden = !on)
const put = (el: HTMLElement, s: string) => {
  if (el.textContent !== s) el.textContent = s
}
const html = (el: HTMLElement, s: string) => {
  if (el.innerHTML !== s) el.innerHTML = s
}
export class Hud {
  root: HTMLElement
  elements: Record<string, HTMLElement>
  atlas: Atlas
  overlay: HTMLElement
  nearIndex = -1
  private lastSound: boolean | null = null
  private oldCue = ''
  private speed = -1
  private mode?: ControlMode
  private shownTrip?: string | null
  private walking = false
  constructor() {
    this.root = document.querySelector('#ui')!
    this.root.innerHTML =
      '<div class="home" id="home">' +
      home +
      '</div><div id="game" hidden>' +
      dashboard +
      '</div><div id="overlay" hidden></div><div id="pulse"></div><div id="save-status" role="status" hidden></div>'
    this.elements = Object.fromEntries([...this.root.querySelectorAll<HTMLElement>('[id]')].map(e => [e.id, e]))
    this.overlay = this.elements.overlay
    this.atlas = new Atlas(this.elements.minimap as HTMLCanvasElement)
    if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch')
  }
  saveStatus(status: SaveStatus) {
    const alert = this.elements['save-status']
    show(alert, status !== 'ok')
    if (status !== 'ok')
      put(
        alert,
        status === 'unreadable' ? '无法读取旧存档 · 本次进度未保存' : '进度尚未保存 · 请检查浏览器存储空间'
      )
  }
  flash() {
    this.elements.pulse.animate([{ opacity: 0.754 }, { opacity: 0 }], { duration: 311, easing: 'ease-out' })
  }
  update(sim: Simulation, now: number, mode: ControlMode = this.mode ?? 'keyboard', runLatched = false) {
    const e = this.elements,
      d = sim.car,
      save = sim.save,
      run = sim.run,
      race = sim.race
    const ui = !sim.panel
    const pad = mode === 'gamepad',
      touch = mode === 'touch'
    const foot = !!sim.walker
    if (this.mode !== mode || this.walking !== foot) {
      this.walking = foot
      this.root.classList.toggle('on-foot', foot)
      this.mode = mode
      put(e['trip-key'], pad ? 'X' : 'J')
      show(e['trip-key'], !touch)
      this.nearIndex = -1
      document.body.classList.toggle('touch', touch)
      show(e['run-hint'], foot)
      if (foot) {
        e['run-trigger'].setAttribute('aria-label', '切换奔跑')
        e.idtag.setAttribute('aria-describedby', 'run-hint')
      } else {
        e['run-trigger'].removeAttribute('aria-pressed')
        e['run-trigger'].setAttribute('aria-label', '氮气')
        e['run-trigger'].innerHTML = icon('boost')
        e.idtag.removeAttribute('aria-describedby')
      }
      html(e['home-tip'], homeTips(pad))
      html(
        e.keys,
        foot
          ? key(pad ? '左摇杆' : 'WASD', '移动') +
              (pad ? key('A', '按住奔跑') : key('W / ↑', '双击并按住跑')) +
              key(pad ? 'B' : '空格', '跳跃') +
              key(pad ? '右摇杆' : 'L', '环视')
          : driveTips(pad)
      )
      for (const [code, drive, walk] of [
        ['Space', 'brake', 'jump'],
        ['KeyW', 'up', 'up'],
        ['KeyS', 'down', 'down'],
      ]) {
        const button = this.root.querySelector<HTMLButtonElement>(`[data-hold="${code}"]`)!
        button.innerHTML = icon(foot ? walk : drive)
        const names: Record<string, string[]> = {
          Space: ['漂移', '跳跃'],
          KeyW: ['加速', '向前'],
          KeyS: ['刹车与倒车', '向后'],
        }
        button.setAttribute('aria-label', names[code][+foot])
      }
      html(e['bank-now'], '收下金币' + (touch ? '' : ' <kbd>' + (pad ? 'RB' : 'Enter') + '</kbd>'))
      e['stunt-retry'].setAttribute('aria-label', touch ? '重试特技' : '重试特技 X')
    }
    show(e.home, ui && sim.intro)
    show(e.game, ui && !sim.intro)
    if (this.lastSound !== save.prefs.sound) {
      this.lastSound = save.prefs.sound
      for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-act=sound]'))
        btn.innerHTML = icon(this.lastSound ? 'sound' : 'mute')
    }
    if (sim.intro) {
      put(e['post-count'], finishedPages(save) + ' / 7')
      put(e.collected, save.stamps.filter(Boolean).length + '/' + REGIONS.length)
      if (this.shownTrip !== save.trip) {
        this.shownTrip = save.trip
        const trip = availableTrip(sim)
        show(e['continue-trip'], !!trip)
        if (trip) put(e['trip-label'], REGIONS[trip.region].name + ' → ' + trip.label)
      }
    } else this.shownTrip = undefined
    if (!sim.driving) return
    if (foot) {
      const button = e['run-trigger']
      if (button.getAttribute('aria-pressed') !== String(runLatched)) {
        button.setAttribute('aria-pressed', String(runLatched))
        button.innerHTML = runLatched ? icon('walk') + '<span>步行</span>' : icon('run') + '<span>奔跑</span>'
      }
      // The controls strip is hidden near NPCs, jobs and waypoints. Keep
      // the current gait and its shortcut in the driver's existing tag.
      const touchHint = runLatched ? (sim.walker?.boosting ? '点按步行' : '移动即跑') : '点按奔跑'
      put(e['run-hint'], touch ? touchHint : pad ? '按住 A 奔跑' : '按住 Shift 奔跑')
    }
    const action = drivingAction(sim)
    const board = sim.atCar
    show(
      e['ride-trigger'],
      !sim.inEvent && !sim.tour && !sim.rewind && (foot || (!sim.car.flight && Math.abs(sim.car.speed) <= 1.25))
    )
    if (!e['ride-trigger'].hidden) {
      const away = foot && !board
      e['ride-trigger'].dataset.act = away ? 'reset' : 'walk'
      put(e['walk-key'], pad ? (away ? 'X' : 'LS') : away ? 'R' : 'Y')
      put(e['walk-label'], away ? '回到车上 · ' + km(dist(d, sim.parked!)) : board ? '上车' : '下车步行')
    }
    this.root.classList.toggle('touring', !!sim.tour)
    show(e['tour-hud'], !!sim.tour)
    if (sim.tour) put(e['tour-remaining'], km(sim.tour.path.length - sim.tour.distance))
    this.atlas.radar(sim, now)
    const wild = sim.inEvent ? undefined : nearVista(d, 32)
    const picture = sim.scenicSpot
    const outside = !sim.inEvent && !sim.tour && (d.surface !== 'road' || !!wild || !!picture)
    put(
      e.location,
      picture?.name ??
        wild?.name ??
        (sim.climate.region === 3 ? districts[blockType(d)] : REGION[district(d.x, d.z)])
    )
    show(e.altitude, outside)
    if (outside) {
      const photo = action === 'photo'
      const altitude = e.altitude as HTMLButtonElement
      if (altitude.disabled === photo) {
        altitude.disabled = !photo
        altitude.style.pointerEvents = photo ? 'auto' : 'none'
        altitude.style.minHeight = photo ? '2.65rem' : ''
      }
      const tide = tidalBasin(d.x, d.z) > 0.09
      const surface = d.shallow
        ? '浅水'
        : d.flight
          ? '腾空'
          : d.surface === 'ice'
            ? '冰面'
            : d.surface === 'snow'
              ? '积雪'
              : d.surface === 'sand'
                ? '沙地'
                : d.surface === 'grass'
                  ? '草地'
                  : d.surface === 'dirt'
                    ? dist(d, saltFlat) < 268
                      ? '盐壳'
                      : '土路'
                    : '林土'
      put(
        e.altitude,
        (picture
          ? photo
            ? '已到取景位'
            : '取景点 · 减速停车'
          : photo
            ? touch
              ? '点按拍照'
              : pad
                ? 'RB 观景'
                : 'F 观景'
            : surface) +
          '   ·   ' +
          (tide
            ? d.shallow || tideLevel(sim.climate.hour) > 0.37
              ? '涨潮 · 浅水减速'
              : tideLevel(sim.climate.hour) < 0.11
                ? '退潮 · 沙脊露出'
                : '潮道'
            : '海拔 ' + Math.max(0, Math.round(d.y)) + ' m')
      )
    }
    let speed = sim.speed
    if (speed !== this.speed) {
      this.speed = speed
      e.speed.innerHTML = '<em>' + (speed < 10 ? '00' : speed < 100 ? '0' : '') + '</em>' + speed
    }
    put(e.gear, d.gear < 0 ? 'R' : !d.gear ? 'N' : carSpecs[save.model].directDrive ? 'D' : String(d.gear))
    e.gear.classList.toggle('redline', d.rpm > 0.931)
    e.nitro.style.transform = 'scaleX(' + d.nitro + ')'
    const active = Math.ceil(d.rpm * 22)
    if (e.tach.dataset.active !== String(active)) {
      e.tach.dataset.active = String(active)
      Array.from(e.tach.children).forEach((c, i) => c.classList.toggle('on', i < active))
    }
    const j = sim.journey
    show(e.idtag, !sim.inEvent)
    show(e.forecast, !sim.inEvent)
    if (!sim.inEvent) {
      const climate = sim.climate,
        sign = ['cloud', climate.night > 0.5 ? 'moon' : 'sun', 'cloud', 'rain', 'snow', 'haze', 'haze', 'rain'][
          climate.condition
        ]
      const tag = climate.description + climate.clock + sign
      if (e.forecast.dataset.weather !== tag) {
        e.forecast.dataset.weather = tag
        html(e.forecast, icon(sign) + '<span>' + climate.clock + '</span>' + climate.description)
      }
    }
    ;(e.minimap.parentElement as HTMLButtonElement).disabled = sim.inEvent
    show(e['race-meter'], sim.inEvent)
    this.root.classList.toggle('inrace', sim.inEvent)
    this.root.classList.toggle('injourney', !!j)
    this.root.classList.toggle('boosting', d.boosting)
    show(e['journey-guide'], !!j && !sim.rewind)
    show(e['bank-now'], action === 'bank')
    if (j) {
      const a = adventures[j.id],
        qty = ['邮戳', '穿旗', '金币', '充能', '萤火', '风环', '冷却'][j.id]
      html(e.placement, icon('book'))
      put(e['race-title'], a.name)
      e['race-delta'].style.color = ''
      const left = j.id === 4 ? j.fuel : remaining(j)
      const amount =
        j.id === 4 ? '余光 ' + left.toFixed(1) + ' s' : j.id === 2 ? '自由寻宝' : km(a.path.length - j.progress)
      put(
        e['race-delta'],
        j.id === 5
          ? '当前 ' + j.streak + ' 连  ·  最长 ' + j.bestStreak + ' / 11'
          : j.id === 6
            ? '热量 ' + Math.round(j.heat) + '%  ·  冷却 ' + j.found + ' / ' + a.marks.length
            : qty + ' ' + j.found + ' / ' + a.marks.length + '　' + amount
      )
      e.progress.style.transform =
        'scaleX(' +
        clamp(
          j.id === 6
            ? j.heat / 100
            : j.id === 4
              ? j.fuel / 18
              : j.id === 2
                ? j.progress
                : j.progress / a.path.length
        ) +
        ')'
      put(e.timer, left.toFixed(1) + ' s')
      e.timer.classList.toggle('urgent', left < 6 || (j.id === 6 && j.heat >= 80))
      e.progress.style.background =
        j.id === 6 ? (j.heat >= 80 ? '#ff664f' : j.heat >= 50 ? '#ffc843' : '#6de5ff') : ''
      const tip = drivingHint(journeyGuide(j, d), mode)
      put(e['journey-guide'], tip)
      e['journey-guide'].classList.toggle('success', j.hintTime > 0)
    } else {
      e.timer.classList.remove('urgent')
      e.progress.style.background = ''
    }
    if (!race) {
      put(e.lvl, String(Math.floor(save.xp / 1500) + 1).padStart(2, '0'))
      const running = !!sim.walker?.boosting
      put(e.vehicle, foot ? (running ? '季遥 · 奔跑' : '季遥 · 步行') : carSpecs[save.model].name)
      e.idtag.classList.toggle('running', running)
      e.xp.style.transform = 'scaleX(' + (save.xp % 1500) / 1500 + ')'
    }
    const contact = action === 'chat' ? sim.nearbyHost : undefined
    const horn = action === 'horn'
    const scenic = action === 'photo' && (!!picture || sim.nearbyTask?.action === 'photo')
    const event = action === 'near' || !!contact || horn || scenic
    const post = action === 'near' ? sim.nearPost : -1
    const near = contact
      ? 200 + contact.region
      : horn
        ? 300
        : scenic
          ? 400 + (picture?.region ?? 10)
          : post >= 0
            ? post + 100
            : event
              ? sim.near
              : -1
    const interact = pad ? 'RB' : 'E'
    const attempt = sim.attempt
    const retry = e['stunt-retry']
    show(retry, !!attempt && !sim.rewind && !sim.zone && !sim.inEvent && !sim.tour)
    if (attempt && !retry.hidden) {
      const { stunt, value, previous, interrupted, stars: rank } = attempt
      const progress = interrupted ? '偏离助跑路线' : stunt.name + ' · ' + value + ' ' + stunt.unit
      const hint = interrupted
        ? '按路线重新助跑'
        : value > previous
          ? '新纪录'
          : '最佳 ' + previous + ' ' + stunt.unit
      const next = rank === 3 ? '三星达成' : '距下一星还差 ' + (stunt.targets[rank] - value) + ' ' + stunt.unit
      retry.style.setProperty('--accent', stunt.color)
      html(
        retry,
        '<span><b>' +
          progress +
          '</b><small>' +
          hint +
          (interrupted ? '' : '　' + next) +
          '</small></span>' +
          (interrupted ? '' : stars(rank)) +
          '<kbd>X</kbd><strong>重试</strong>'
      )
    }
    show(e.event, event)
    if ((contact || horn || scenic) && near !== this.nearIndex) {
      this.nearIndex = near
      const title = contact?.name ?? (horn ? '鸣笛联络' : (picture?.name ?? '巡林照片'))
      const detail = contact?.job ?? (horn ? (sim.nearbyTask?.tip ?? '发出信号') : '停车取景 · 记录这一刻')
      const symbol = contact ? (contact.region ? 'talk' : 'fish') : horn ? 'sound' : 'camera'
      e.event.style.setProperty('--accent', contact ? REGIONS[contact.region].color : '#8de9d2')
      e.event.innerHTML =
        icon(symbol) +
        '<span><b>' +
        title +
        '</b><small>' +
        detail +
        '</small></span><kbd>' +
        (pad ? 'RB' : horn ? 'H' : scenic ? 'F' : 'E') +
        '</kbd><strong>' +
        (contact ? '交谈' : horn ? '鸣笛' : '取景') +
        '</strong>'
    } else if (event && post >= 0 && near !== this.nearIndex) {
      const a = adventures[post]
      this.nearIndex = near
      e.event.style.setProperty('--accent', REGIONS[post].color)
      e.event.innerHTML =
        icon('book') +
        '<span><b>' +
        a.name +
        '</b><small>公路护照 · ' +
        REGIONS[post].name +
        '</small></span><kbd>' +
        interact +
        '</kbd><strong>查看</strong>'
    } else if (event && near !== this.nearIndex) {
      this.nearIndex = near
      const r = races[near]
      e.event.style.setProperty('--accent', r.color)
      e.event.innerHTML =
        icon('flag') +
        '<span><b>' +
        r.name +
        '</b><small>' +
        r.type +
        ' · ' +
        km(r.path.length) +
        '</small></span><kbd>' +
        interact +
        '</kbd><strong>参赛</strong>'
    }
    const errand = save.errand
    const goal = errandGoal(save)
    const jobOn =
      !!errand &&
      !!goal &&
      !sim.inEvent &&
      !sim.rewind &&
      !sim.tour &&
      !sim.zone &&
      !event &&
      !attempt &&
      (!sim.nav || sim.nav.point === goal.point)
    show(e['job-line'], jobOn)
    if (jobOn && errand && goal) {
      const host = citizens[errand.region]
      put(e['job-title'], host.name + ' · ' + stories[errand.region].title)
      const near = !!sim.nearbyTask || (!!sim.nearbyHost && sim.nearbyHost.region === errand.region)
      const next = currentStage(save)
      const tip =
        foot && next && next.action !== 'photo' ? '请驾车前往' : (next?.tip ?? (foot ? '与委托人交谈' : '停车交谈'))
      put(e['job-tip'], near ? tip : goal.name + ' · ' + (sim.nav ? tip : '继续导航 ↗'))
      e['job-fill'].style.transform = 'scaleX(' + Math.min(1, sim.taskProgress) + ')'
    }
    show(
      e.keys,
      !jobOn &&
        !sim.tour &&
        !event &&
        !attempt &&
        !sim.nav &&
        (foot || sim.elapsed < 13) &&
        speed < 104 &&
        !sim.inEvent &&
        !sim.rewind
    )
    const entry = run || j
    const banner = entry && (entry.count > 0 || entry.time < 0.662)
    show(e.countdown, !!banner)
    if (run && race) {
      const trial = sim.trial,
        solo = !!race.solo || !!trial
      html(e.placement, solo ? icon('clock') : '<b>' + run.place + '</b><small>/6</small>')
      put(e['race-title'], trial ? (trial.assisted ? '练习' : '计时') + ' · ' + race.name : race.name)
      const lap = race.laps > 1 ? '第 ' + raceLap(race, run.progress) + ' / ' + race.laps + ' 圈   ' : ''
      put(
        e['race-delta'],
        lap + (solo ? '目标 ' + race.solo + ' 秒  ·  ' : '') + '检查点 ' + run.gate + ' / ' + race.gates.length
      )
      if (trial) {
        const section =
          Math.max(
            0,
            trial.gates.findIndex(g => g >= run.gate)
          ) + 1
        const split = trial.previous?.splits[run.gate - 1]
        const tag = trial.assisted
          ? '辅助 · 不存纪录'
          : split !== undefined
            ? difference(run.lastSplit - split) + ' s'
            : trial.previous
              ? '影子 ' + timeText(trial.previous.time)
              : '首跑'
        put(e['race-delta'], '第 ' + section + ' 段 / 3　' + tag)
        e['race-delta'].style.color = trial.assisted
          ? '#ffda91'
          : split !== undefined
            ? run.lastSplit <= split
              ? '#81f4cc'
              : '#ffb28a'
            : '#a3f5fc'
      } else e['race-delta'].style.color = ''
      e.progress.style.transform = 'scaleX(' + clamp(run.progress / race.path.length) + ')'
      put(e.timer, timeText(run.time))
    }
    if (entry) {
      if (banner) {
        const txt = entry.count > 0 ? String(Math.ceil(Math.min(entry.count, 3))) : 'GO!'
        if (e.countdown.textContent !== txt) {
          e.countdown.textContent = txt
          e.countdown.animate(
            [
              { transform: 'translate(-50%,-50%) scale(1.32)', opacity: 0.47 },
              { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
            ],
            { duration: 289, easing: 'ease-out' }
          )
        }
      }
    }
    const nav = sim.nav
    show(e.guide, !!(race || nav || j) && !banner && !sim.rewind)
    if (!e.guide.hidden) {
      const q = j ? targetOf(j, d) : race && run ? nextGate(race, run) : nav!.route.at(nav!.route.closest(d).s + 41)
      const h = angle(bearing(d, q) - d.h)
      const wrong = run && (run.wrong > 1 || run.outside > 1.01 || run.missed)
      const n = j
        ? j.id === 2
          ? '金币'
          : j.next >= adventures[j.id].marks.length
            ? '终点'
            : ['邮戳', '旗门', '金币', '充能带', '萤火', '风环', '冷却带'][j.id]
        : run && race
          ? run.gate === race.gates.length - 1
            ? '终点'
            : '检查点'
          : (nav!.cruise ? '巡游 · ' : '') + nav!.label
      e['guide-icon'].style.transform = 'rotate(' + (h - Math.PI * 0.5) + 'rad)'
      put(
        e['guide-content'],
        wrong ? drivingHint('偏离赛道 · R 复位', mode) : n + '  ' + km(run || j ? dist(d, q) : nav!.distance)
      )
      e.guide.classList.toggle('warning', !!wrong)
    }
    show(e.toast, sim.toast.time > 0 && !sim.rewind && !banner && !sim.zone)
    if (!e.toast.hidden) {
      const content =
        '<b>' +
        sim.toast.title +
        '</b><small>' +
        (foot ? drivingHint(sim.toast.detail, mode) : sim.toast.detail) +
        '</small>'
      if (content !== this.oldCue) {
        this.oldCue = content
        e.toast.innerHTML = content
      }
    }
    show(e.drift, !!sim.zone && !sim.rewind && !!e.toast.hidden)
    if (sim.zone && !e.drift.hidden) {
      const z = zones[sim.zone.zone]
      const label = sim.zone.points > 0 ? Math.round(sim.zone.points) + ' 分' : '转弯时按手刹'
      const remaining = Math.ceil(z.path.length - sim.zone.high)
      html(
        e.drift,
        '<b>' + z.name + ' · 漂移区</b><span>' + label + '</span><small>剩余 ' + remaining + ' m</small>'
      )
    }
    show(e.combo, !sim.zone && sim.combo > 0 && e.toast.hidden && !sim.rewind)
    if (!e.combo.hidden) html(e.combo, '<b>+' + Math.ceil(sim.combo) + '</b> ' + sim.skill)
    show(e.rewinding, sim.rewind)
    if (sim.rewind) e.rewinding.innerHTML = icon('rewind') + ' 倒带  ' + sim.remaining.toFixed(1) + ' s'
  }
}
