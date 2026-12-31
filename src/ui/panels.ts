import { timingCard } from './trials'
import { surveyed, discoverNext } from '../game/discovery'
import { planStunt, stunts, rating, totalStuntStars } from '../game/stunts'
import { wildAt } from '../core/backcountry'
import { snapField } from '../core/approaches'
import { terrainY } from '../core/land'
import { landmarks } from '../core/places'
import { panoramas } from '../core/panorama'
import { citizens } from '../core/residents'
import { liveries, paintFor } from '../game/gallery'
import { stories } from '../game/errands'
import { livingThemes, waystops } from '../core/living-sites'
import { nextStop, stopByPoint, stopProgress } from '../game/stops'
import { passport, journeyReport, keepsakes, showCard, getCard } from './journal'
import { REGIONS, regionAt } from '../core/world'
import { gateways } from '../game/data'
import { nearestRoad, roads, roadById } from '../core/roads'
import { dist, km, timeText } from '../core/math'
import { type Simulation } from '../game/sim'
import { boards, carSpecs, paints, races, starCount } from '../game/data'
import { type Preferences, unlocked } from '../game/save'
import { type Hud } from './hud'
import { btn, ctl, icon, stars } from './icons'
import { vehicleIcon } from './vehicle-icons'
import { conversation } from './conversation'
import { diary, reply } from './diary'
import { hasReturnLetter } from '../game/letters'
import type { View } from '../view/renderer'
import { timeNames, weatherNames, paceNames } from '../game/climate'

const cards = import.meta.glob<string>('../art/cards/*.webp', { eager: true, query: '?url', import: 'default' })
const cover = (id: number) =>
  `--tone:${REGIONS[id].color};--vista:url('${cards['../art/cards/' + id + '.webp'] || ''}')`
const network = roads.reduce((sum, r) => sum + r.length, 0)
type MapPage = 'events' | 'scenes' | 'stunts' | 'wild' | 'stops'
export const cameraNames = ['追逐', '微缩', '低机位', '车头', '座舱']
const qualities = ['流畅', '均衡', '精致'],
  difficulty = ['休闲', '标准', '高手']
const hints = [
  ['W / ↑', '加速'],
  ['S / ↓', '刹车 · 倒车'],
  ['A D / ← →', '转向'],
  ['Space', '手刹漂移'],
  ['Shift', '氮气加速'],
  ['Z', '按住倒带'],
  ['R', '复位'],
  ['X', '重试刚才的特技'],
  ['Q', '向后看'],
  ['C', '切换视角'],
  ['L / 单击', '鼠标自由环视'],
  ['Y', '停车下车 · 靠近上车'],
  ['N', '季遥的手记'],
  ['M', '世界地图'],
  ['B', '公路护照'],
  ['T', '环岛观光'],
  ['J', '继续上次路线'],
  ['G', '车库'],
  ['E / Enter', '附近的赛事与挑战'],
  ['F', '拍照模式'],
  ['H', '鸣笛'],
  ['V', '声音开关'],
  ['Esc', '暂停 · 返回'],
]
const title = (name: string, sub: string) =>
  '<header><div><small>' +
  sub +
  '</small><h2>' +
  name +
  '</h2></div>' +
  ctl('back', 'close', '返回 Esc', 'dot close') +
  '</header>'
const row = (act: string, symbol: string, txt: string, info = '') =>
  '<button class="row" data-act="' +
  act +
  '">' +
  icon(symbol) +
  '<span>' +
  txt +
  '</span><small>' +
  info +
  '</small>' +
  icon('right') +
  '</button>'
const stats = (label: string, value: string) =>
  '<div class="stat"><small>' + label + '</small><b>' + value + '</b></div>'

export class Panels {
  diaryIndex = 0
  letter() {
    if (this.sim.panel === 'diary' && hasReturnLetter(this.sim.save)) this.el.innerHTML = reply()
  }
  followChapter() {
    if (this.el.querySelector('.return-note')) return 'pages'
    const s = this.sim.save,
      id = this.diaryIndex
    if (hasReturnLetter(s)) return 'reply'
    if (s.errand?.region === id) return 'resumeJob'
    if (!s.favors[id]) return 'meetpage-' + id
    if (!s.photos[id]) return 'shotpage-' + id
    for (let next = 1; next < REGIONS.length; next++) {
      const i = (id + next) % REGIONS.length
      if (!s.favors[i] || !s.photos[i]) return 'page-' + i
    }
    return 'back'
  }
  diaryPage(i = regionAt(this.sim.car.x, this.sim.car.z)) {
    this.diaryIndex = i
    if (this.sim.panel !== 'diary') this.sim.open('diary', this.sim.panel)
    else {
      const focus = document.activeElement?.closest('.diary-tabs')
      const scroll = this.el.querySelector('.diary-sheet')?.scrollTop ?? 0
      this.el.innerHTML = diary(this.sim.save, i)
      if (focus)
        this.el.querySelector<HTMLButtonElement>('.diary-tabs [aria-pressed=true]')?.focus({ preventScroll: true })
      this.el.querySelector('.diary-sheet')!.scrollTop = scroll
    }
  }
  diaryMap(id: number, scene: boolean) {
    const a = this.hud.atlas
    a.region = id
    a.overview = false
    this.initializePage(scene ? 'scenes' : 'stops')
    a.pin = scene ? panoramas[id].pose : citizens[id].stop
    this.sim.open('map', 'diary')
  }
  chapter = 0
  cardRegion = 0
  stored = true
  passport(id: number) {
    this.chapter = id
    this.el.innerHTML = passport(this.sim, id, cover)
  }
  constructor(
    public sim: Simulation,
    public hud: Hud,
    public view: View
  ) {
    hud.atlas.photoSpots = panoramas.map(v => v.pose)
  }
  get el() {
    return this.hud.overlay
  }
  draw() {
    const sim = this.sim,
      p = sim.panel
    this.el.hidden = !p
    if (!p) {
      this.el.innerHTML = ''
      return
    }
    this.el.className = 'mode-' + p
    if (p === 'chat') this.el.innerHTML = conversation(sim)
    if (p === 'diary') this.el.innerHTML = diary(sim.save, this.diaryIndex)
    if (p === 'passport') this.passport(this.chapter)
    if (p === 'report') this.el.innerHTML = journeyReport(sim)
    if (p === 'postcard') this.el.innerHTML = showCard(this.cardRegion, this.stored)
    if (p === 'map') this.map()
    if (p === 'garage') this.garage()
    if (p === 'settings') this.settings()
    if (p === 'pause') this.pause()
    if (p === 'results') this.results()
    if (p === 'help') this.help()
    if (p === 'photo') this.photo()
  }
  startMap() {
    const a = this.hud.atlas,
      d = this.sim.car
    a.region = regionAt(d.x, d.z)
    a.overview = this.sim.intro
    this.initializePage('events')
    this.sim.open('map', this.sim.panel)
  }
  enter(id: number, nav = false) {
    if (nav) this.sim.setWaypoint(gateways[id], REGIONS[id].name)
    else {
      this.sim.teleport(gateways[id])
      this.sim.notify(REGIONS[id].name, REGIONS[id].subtitle)
    }
  }
  world() {
    const a = this.hud.atlas,
      sim = this.sim
    a.overview = true
    const current = regionAt(sim.car.x, sim.car.z)
    const coverage = surveyed(sim.save.explored)
    const list = REGIONS.map(
      (r, i) => `<div class="place${i === a.region ? ' chosen' : ''}" style="${cover(i)}">
      <button data-act="area-${i}" class="place-name"><b>${r.name}${current === i ? icon('pin') : ''}</b><small>${r.subtitle}</small></button>
      <button class="jump" data-act="jump-${i}" aria-label="前往${r.name}">前往 ${icon('right')}</button></div>`
    ).join('')
    this.el.innerHTML = `<section class="book world">
      <div class="chart"><canvas id="chart" width="1600" height="1600" aria-label="群岛全图，选择地区查看详细地图"></canvas>
      <div class="chart-name"><b>ISLA</b> 群岛</div><span class="compass">N</span>
      <div class="legend"><span>道路 ${km(network)} · 已探索 ${coverage.percent}%</span><span>${races.length} 场赛事</span><span>${stunts.length} 项特技</span></div></div>
      <div class="routes">${title('世界地图', 'ISLA  /  TRAVEL GUIDE')}
        <div class="destinations">${list}</div>
        <div class="map-help"><button data-act="passport">${icon('book')} 公路护照 ${sim.save.stamps.filter(Boolean).length}/${REGIONS.length}</button><button data-act="area-${current}">${icon('pin')} 当前位置</button></div>
      </div></section>`
    const canvas = this.el.querySelector<HTMLCanvasElement>('#chart')!
    canvas.onclick = e => {
      const rect = canvas.getBoundingClientRect(),
        p = a.point((e.clientX - rect.x) / rect.width, (e.clientY - rect.y) / rect.height)
      const id = regionAt(p.x, p.z)
      if (dist(p, REGIONS[id]) < REGIONS[id].span * 0.52) this.area(id)
    }
    a.paint(sim, canvas)
  }
  newRoad(region: number) {
    const { sim } = this
    const next = discoverNext(sim.save.explored, sim.car, region)
    if (!next) return
    const hint = next.road.bridge ? '桥梁' : next.road.dirt ? '越野路' : '公路'
    sim.setWaypoint(next.point, '未探索' + hint, { id: next.road.id, index: next.index })
    sim.notify('发现新路线', REGIONS[region].name + ' · ' + km(next.length) + ' 未探索' + hint)
  }
  area(id: number) {
    const a = this.hud.atlas
    a.region = id
    a.overview = false
    this.switchMap('events')
  }
  stepMap(axis: number, shift: boolean) {
    const a = this.hud.atlas
    if (a.overview || shift) {
      const i = (a.region + axis + REGIONS.length) % REGIONS.length
      if (!a.overview) {
        this.area(i)
        return
      }
      a.region = i
      this.el.querySelectorAll('.place').forEach((el, k) => el.classList.toggle('chosen', k === i))
      a.paint(this.sim, this.el.querySelector<HTMLCanvasElement>('#chart')!)
      this.el.querySelector('.place.chosen')?.scrollIntoView({ block: 'nearest' })
      return
    }
    const items = Array.from(this.el.querySelectorAll<HTMLButtonElement>('.track'))
    const at = items.findIndex(el => el.classList.contains('selected'))
    const el = items[(at + axis + items.length) % items.length]
    el?.click()
    el?.scrollIntoView({ block: 'nearest' })
  }
  map() {
    if (this.hud.atlas.overview) {
      this.world()
      return
    }
    const a = this.hud.atlas,
      s = this.sim.save
    const coverage = surveyed(s.explored, a.region)
    const locations = a.stops ? waystops : a.challenges ? stunts : landmarks,
      region = REGIONS[a.region]
    const progress = stopProgress(a.region, s.stops)
    const shots = a.exhibit && !a.stops && !a.wild
    const host = citizens[a.region]
    const shot = panoramas[a.region]
    const feature = a.stops
      ? `<button class="track spot special-stop" data-act="friend-${a.region}" style="--track:#ff9867"><i>${icon(a.region === 0 ? 'fish' : 'talk')}</i><span><b>${host.name} · ${host.job}</b><small>${a.region === 0 ? '码头海钓' : stories[a.region].title}</small></span><em>${s.errand?.region === a.region ? '进行中' : s.favors[a.region] ? '老朋友' : '岛民'}</em></button>`
      : shots
        ? `<button class="track spot special-stop" data-act="vista-${a.region}" style="--track:#75e6cc"><i>${icon('camera')}</i><span><b>${shot.name}</b><small>${liveries[a.region].name} · ${timeNames[shot.camera.light]}</small></span><em>${s.photos[a.region] ? '已取景' : '七岛取景'}</em></button>`
        : ''
    const items =
      a.exhibit || a.challenges
        ? locations
            .map((r, i) => {
              if (!a.contains(r.pose) || (a.exhibit && !a.stops && !!wildAt(r.pose) !== a.wild)) return ''
              if (a.stops) {
                const stop = waystops[i],
                  known = s.stops.includes(stop.key)
                return `<button data-act="landmark-${i}" class="track spot stop" style="--track:${known ? '#82ebc1' : '#ff996e'}"><i>${stop.variant + 1}</i><b>${stop.name}</b><small>${known ? '已探访' : stop.road ? '路旁' : '野外'}</small></button>`
              }
              const t = stunts[i],
                known = s.visited[i]
              const color = a.challenges ? t.color : known ? '#82ebc1' : '#ffda59'
              const status = a.challenges
                ? stars(rating(t, s))
                : '<small>' + (known ? '已发现' : '未发现') + '</small>'
              return `<button data-act="landmark-${i}" class="track spot" style="--track:${color}"><i>${i + 1}</i><b>${r.name}</b>${status}</button>`
            })
            .join('')
        : races
            .map((r, i) =>
              r.region !== a.region
                ? ''
                : `<button data-act="pick-${i}" class="track" style="--track:${r.color}"><i>${icon('flag')}</i><span><b>${r.name}</b><small>${r.type} · ${km(r.path.length)}</small></span>${stars(s.medals[i])}</button>`
            )
            .join('')
    const previous = this.el.querySelector<HTMLCanvasElement>(`.book[data-region="${a.region}"] #chart`)
    this.el.innerHTML = `<section class="book" data-region="${a.region}">
    <div class="chart"><canvas id="chart" width="1450" height="1450" aria-label="${region.name}地图，可点击放置路标，滚轮缩放，拖动平移，按 0 还原"></canvas>
      <div class="map-zoom" data-map-control role="group" aria-label="地图缩放" hidden>
        <button type="button" data-map-zoom="in" title="放大地图 +" aria-label="放大地图">+</button>
        <button type="button" data-map-zoom="reset" title="还原地图 0" aria-label="还原地图">1×</button>
        <button type="button" data-map-zoom="out" title="缩小地图 −" aria-label="缩小地图">−</button>
      </div>
      <button class="to-world" data-act="world">${icon('left')} 世界地图</button><span class="compass">N</span>
      <button class="find-road" data-act="discover-${a.region}" title="绿色为已经开过的路 · ${km(coverage.driven)} / ${km(coverage.total)}" ${coverage.percent === 100 ? 'disabled' : ''}><i></i>已探索 ${coverage.percent}% ${coverage.percent < 100 ? '<strong>找条新路 ↗</strong>' : '· 全路网'} </button>
      <div class="legend">${a.stops ? `<span>${livingThemes[a.region]}</span><span>本岛 ${progress.count}/${progress.total}</span><span>全岛探访 ${s.stops.length}/${waystops.length}</span>` : `<span><b></b>奖励牌 ${s.boards.filter(Boolean).length}/${boards.length}</span><span><b></b>赛事 ${starCount(s.medals)}/${races.length * 3} ★</span><span><b></b>特技 ${totalStuntStars(s)}/${stunts.length * 3} ★</span>`}</div>
    </div>
    <div class="routes ${a.exhibit ? 'tour-list' : ''}"><div class="place region-cover" style="${cover(a.region)}"><button class="place-name" data-act="world"><b>${region.name}</b><small>${region.subtitle}</small></button><button class="jump" data-act="jump-${a.region}">进入地区 ${icon('right')}</button></div>
    <header><div class="tabs"><button data-act="events" class="${!a.exhibit && !a.challenges ? 'here' : ''}">赛事</button><button data-act="stunts" class="${a.challenges ? 'here' : ''}">特技</button><button data-act="wild" class="${a.wild ? 'here' : ''}">越野</button><button data-act="scenes" class="${a.exhibit && !a.wild && !a.stops ? 'here' : ''}">打卡</button><button data-act="stops" class="${a.stops ? 'here' : ''}">探访</button></div>${ctl('back', 'close', '返回 Esc', 'dot close')}</header>
      <div class="eventlist ${a.stops ? 'stop-list' : a.challenges ? 'challenges' : shots ? 'shot-list' : ''}">${feature}${items}</div>
      <button data-act="post-${a.region}" class="journal-cta">${icon('book')} 公路护照 <span>${s.stamps[a.region] ? '已盖章' : '本地挑战'}</span>${icon('right')}</button>
      <div class="selection"></div>
      <div class="map-help"><button data-act="route-${a.region}">导航至${region.name}</button> ${this.sim.nav ? '<button data-act="clear">取消导航</button>' : '<button data-act="tour-' + a.region + '">环岛观光 ' + icon('arrow') + '</button>'}</div>
    </div></section>`
    const placeholder = this.el.querySelector<HTMLCanvasElement>('#chart')!
    if (previous) placeholder.replaceWith(previous)
    const canvas = previous ?? placeholder
    for (const btn of this.el.querySelectorAll<HTMLButtonElement>('[data-map-zoom]')) {
      btn.onclick = () => a.zoomBy(btn.dataset.mapZoom === 'in' ? 1.4 : btn.dataset.mapZoom === 'out' ? 1 / 1.4 : 0)
    }
    canvas.onclick = e => {
      const rect = canvas.getBoundingClientRect()
      const p = a.point((e.clientX - rect.x) / rect.width, (e.clientY - rect.y) / rect.height)
      if (a.displayAll) {
        const id = regionAt(p.x, p.z)
        if (dist(p, REGIONS[id]) < REGIONS[id].span * 0.52) this.area(id)
        return
      }
      const entrance = a.entranceAt(p)
      if (entrance !== -1) {
        this.travel(false, entrance === 1)
        return
      }
      const hit = a.pick(p)
      if (hit?.kind === 'photo' || hit?.kind === 'person') {
        this.feature(hit.kind === 'photo', hit.index)
        return
      }
      if (hit?.kind === 'event') {
        this.select(hit.index)
        this.el.querySelector<HTMLElement>('.track.selected')?.scrollIntoView({ block: 'nearest' })
        return
      }
      if (hit?.kind === 'place') {
        this.mark(hit.index)
        return
      }
      const road = nearestRoad(p)
      const feature = snapField(p)
      a.pin = hit?.point ?? feature?.pose ?? (road.error > 18 && terrainY(p.x, p.z) > 0.12 ? p : road)
      this.select(-1)
    }
    this.select(a.selection)
    if (a.selection >= 0 || a.pin) {
      const item = this.el.querySelector<HTMLElement>('.track.selected'),
        list = this.el.querySelector<HTMLElement>('.eventlist')!
      if (item && list.scrollHeight > list.clientHeight)
        list.scrollTop = Math.max(0, item.offsetTop - list.offsetTop - list.clientHeight + item.clientHeight)
    }
  }
  private initializePage(page: MapPage) {
    const a = this.hud.atlas
    a.stops = page === 'stops'
    a.exhibit = page === 'scenes' || page === 'wild' || a.stops
    a.wild = page === 'wild'
    a.challenges = page === 'stunts'
    a.pin =
      page === 'scenes' && !this.sim.save.photos[a.region]
        ? panoramas[a.region].pose
        : a.stops && (!this.sim.save.favors[a.region] || this.sim.save.errand?.region === a.region)
          ? citizens[a.region].stop
          : a.stops
            ? ((nextStop(a.region, this.sim.car, this.sim.save.stops) ?? waystops.find(s => s.region === a.region))
                ?.pose ?? null)
            : a.challenges
              ? (stunts.find(t => a.contains(t.pose))?.pose ?? null)
              : a.exhibit
                ? ((
                    landmarks.find(
                      (t, i) => a.contains(t.pose) && !!wildAt(t.pose) === a.wild && !this.sim.save.visited[i]
                    ) ?? landmarks.find(t => a.contains(t.pose) && !!wildAt(t.pose) === a.wild)
                  )?.pose ?? null)
                : null
    const near = this.sim.near
    a.selection =
      page === 'events'
        ? races[near]?.region === a.region
          ? near
          : races.findIndex(r => r.region === a.region)
        : -1
  }
  switchMap(page: MapPage) {
    this.initializePage(page)
    this.map()
  }
  mark(i: number) {
    const a = this.hud.atlas
    a.pin = (a.stops ? waystops : a.challenges ? stunts : landmarks)[i].pose
    this.select(-1)
    this.el.querySelector<HTMLElement>('.track.selected')?.scrollIntoView({ block: 'nearest' })
  }
  feature(camera: boolean, i: number) {
    const a = this.hud.atlas
    a.pin = camera ? panoramas[i].pose : citizens[i].stop
    this.select(-1)
    this.el.querySelector<HTMLElement>('.track.selected')?.scrollIntoView({ block: 'nearest' })
  }
  select(i: number) {
    const a = this.hud.atlas,
      sim = this.sim,
      s = sim.save
    const places = a.stops ? waystops : a.challenges ? stunts : landmarks
    const r = a.exhibit || a.challenges ? undefined : races[i]
    a.selection = r ? i : -1
    if (r) a.pin = null
    this.el.querySelectorAll('.track').forEach(el => {
      const [action, number] = el.getAttribute('data-act')!.split('-')
      const k = Number(number)
      el.classList.toggle(
        'selected',
        action === 'vista'
          ? a.pin === panoramas[k].pose
          : action === 'friend'
            ? a.pin === citizens[k].stop
            : a.exhibit || a.challenges
              ? a.pin === places[k].pose
              : k === i
      )
    })
    a.paint(this.sim, this.el.querySelector<HTMLCanvasElement>('#chart')!)
    const selected = this.el.querySelector<HTMLElement>('.selection')!
    let text = '自定义路标',
      label = '沿路导航到标记的位置。'
    if (a.pin) {
      const p = a.pin
      const spot = landmarks.findIndex(t => t.pose === p)
      if (spot !== -1) {
        text = landmarks[spot].name
        label = s.visited[spot]
          ? '已收录。用拍照模式留一张纪念照。'
          : '自由驾驶靠近地标可得 250 XP，集齐全部地标另有奖励。'
      }
      const stunt = stunts.find(t => t.pose === p)
      if (stunt) {
        const best = s[stunt.group][stunt.i]
        text = stunt.name + ' · ' + stunt.kind
        label = '星级目标  ' + stunt.targets.join(' / ') + ' ' + stunt.unit
        if (best) label += '　最佳 ' + best + ' ' + stunt.unit
      }
      if (boards.some(b => b === p)) {
        text = '奖励牌'
        label = '撞碎奖励牌可获得 500 XP。'
      }
    }
    const stunt = stunts.find(t => t.pose === a.pin)
    const stop = a.pin ? stopByPoint.get(a.pin) : undefined
    const progress = stop && stopProgress(stop.region, s.stops)
    const wild = a.pin && wildAt(a.pin)
    const shot = panoramas.find(v => v.pose === a.pin)
    const host = citizens.find(v => v.stop === a.pin)
    if (shot) {
      text = shot.name
      label =
        timeNames[shot.camera.light] +
        '取景 · ' +
        (s.photos[shot.region]
          ? '已解锁「' + liveries[shot.region].name + '」涂装。'
          : '到达后按 F 拍下地标，解锁「' + liveries[shot.region].name + '」涂装。')
    } else if (host) {
      text = host.name + ' · ' + host.job
      label =
        host.region === 0
          ? '在码头借竿，钓起六种海鱼。'
          : stories[host.region].title + ' · ' + stories[host.region].first
    } else if (stop) {
      text = stop.name
      label = s.stops.includes(stop.key)
        ? livingThemes[stop.region] + ' · 已收录，可随时再访。'
        : '首访补满氮气，+100 XP。本岛最后一站 +500 XP。'
    } else if (wild) label = wild.description
    else if (a.pin && !landmarks.some(t => t.pose === a.pin) && nearestRoad(a.pin).error > 18)
      label = '路线末段为越野方向提示，留意坡度和水域。'
    const pb = r
      ? s.times[i]
        ? '最佳 ' + timeText(s.times[i])
        : r.solo
          ? '目标 ' + r.solo + ' 秒'
          : '尚无成绩'
      : host
        ? '岛民 ' + s.favors.filter(Boolean).length + ' / ' + citizens.length
        : shot
          ? '取景 ' + s.photos.filter(Boolean).length + ' / ' + panoramas.length
          : progress
            ? '本岛 ' + progress.count + ' / ' + progress.total
            : wild
              ? '海拔 ' + Math.round(terrainY(wild.pose.x, wild.pose.z)) + ' m · ' + wild.paths.length + ' 条路线'
              : a.exhibit
                ? '打卡 ' + s.visited.filter(Boolean).length + ' / ' + landmarks.length
                : ''
    const record = r ? sim.personal.get(r, s.model) : null
    const trialButton = r
      ? '<button type="button" class="action quiet go-trial" title="晴天单车 · 与同车型最佳影子竞速" data-act="trial">' +
        icon('clock') +
        '<span>个人计时' +
        (record ? '<small>' + timeText(record.time) + '</small>' : '') +
        '</span></button>'
      : ''
    const navButton = btn('nav', 'route', '导航', 'action quiet')
    const shortcut = (act: string, caption: string, detail: string, primary = false) =>
      '<button type="button" data-act="' +
      act +
      '" class="action go-trial ' +
      (primary ? 'primary' : 'quiet') +
      '"><span>' +
      caption +
      '<small>' +
      detail +
      '</small></span></button>'
    const actions = r
      ? trialButton + btn('start', 'flag', '开始比赛', 'action primary')
      : host
        ? btn('travel', 'talk', '去见' + host.name, 'action primary')
        : shot
          ? btn('travel', 'camera', s.photos[shot.region] ? '再次取景' : '附近出发', 'action primary')
          : progress && stop
            ? shortcut('travel', '附近出发', stop.road ? '公路旁' : '越野入口', progress.count === progress.total) +
              (progress.count < progress.total ? shortcut('cruise', '本岛巡游', '连续导航', true) : '')
            : wild
              ? wild.paths
                  .map((path, i) => shortcut('trail-' + i, '入口 ' + (i ? 'B' : 'A'), km(path.length), i === 0))
                  .join('')
              : stunt
                ? stunt.group === 'ramps'
                  ? btn('travel', 'boost', '跳台助跑', 'action primary')
                  : shortcut('travel', '正向助跑', km(planStunt(stunt).approachPath.length), true) +
                    shortcut('reverse', '反向助跑', km(planStunt(stunt, -1).approachPath.length))
                : btn('travel', 'boost', '快速前往', 'action primary')
    const changeCar = r
      ? `<button type="button" class="race-car" data-act="garage" title="赛前换车" aria-label="赛前换车，当前${sim.spec.name}">${icon('garage')}${sim.spec.name}${icon('right')}</button>`
      : ''
    selected.innerHTML = `<div class="info"><div><b>${r?.name ?? text}</b><small>${pb}</small>${changeCar}</div><p>${r?.solo && s.ghost ? '青色影子会重现你的最快一趟，过检查点可见时间差。' : (r?.description ?? label)}</p></div>
    <div class="duo map-actions">${navButton}${actions}</div>`
  }
  travel(nav: boolean, alternative = false, cruise = false) {
    const a = this.hud.atlas,
      r = races[a.selection],
      sim = this.sim
    const stop = a.pin && stopByPoint.get(a.pin)
    const shot = panoramas.find(v => v.pose === a.pin)
    const host = citizens.find(v => v.stop === a.pin)
    if (host) {
      if (nav) sim.setWaypoint(host.stop, host.name + ' · ' + host.job)
      else {
        sim.teleport(host.stop)
        sim.talk()
      }
      return
    }
    if (shot) {
      if (!nav && sim.save.photos[shot.region]) {
        sim.teleport(shot.pose)
        sim.open('photo')
        return
      }
      if (!nav) {
        const road = roadById[shot.road]
        const forward = Math.cos(shot.pose.h - road.at(shot.s).h) > 0 ? 1 : -1
        const p = road.at(
          Math.max(4, Math.min(road.length - 4, shot.s - 240 * forward)),
          forward * (shot.region === 3 ? -1.59 : 1.59)
        )
        if (forward < 0) p.h += Math.PI
        sim.teleport(p)
      }
      sim.setWaypoint(shot.pose, shot.name)
      sim.notify(shot.name, '沿路线抵达取景点 · 停车拍照解锁涂装')
      return
    }
    if (stop) {
      sim.visitStop(stop, !nav && !cruise, cruise)
      return
    }
    const goal = stunts.find(t => t.pose === a.pin)
    if (!r && goal) {
      const reverse =
        alternative ||
        (nav &&
          goal.group !== 'ramps' &&
          dist(sim.car, planStunt(goal, -1).spawn) < dist(sim.car, planStunt(goal).spawn))
      sim.stuntRoute(goal, reverse ? -1 : 1, !nav)
      return
    }
    if (nav) {
      if (r) sim.setWaypoint(r.spawn, r.name)
      else if (a.pin)
        sim.setWaypoint(
          a.pin,
          landmarks.find(l => l.pose === a.pin)?.name || stunts.find(t => t.pose === a.pin)?.name || '地图路标'
        )
    } else if (a.pin) {
      const wild = wildAt(a.pin)
      if (wild) {
        const path = wild.paths[alternative ? 1 : 0]
        sim.teleport(path.at(0))
        sim.nav = { point: wild.pose, label: wild.name, route: path, distance: path.length }
        sim.navCooldown = 0
        sim.notify(wild.name, '入口 ' + (alternative ? 'B' : 'A') + ' · ' + km(path.length) + ' 自由越野')
        return
      }
      const p = nearestRoad(a.pin)
      sim.teleport(p.road.at(Math.max(0, p.s - 13), 1.394))
      if (p.error > 18) sim.setWaypoint(a.pin, '越野路标')
    }
  }
  private garage() {
    const s = this.sim.save
    const available = carSpecs.filter((_, i) => unlocked(s, i)).length
    const stat = (txt: string) => `<div class="car-rating"><span>${txt}</span><i><b></b></i></div>`
    const models = carSpecs.map((c, i) => {
      const open = unlocked(s, i)
      const preview = vehicleIcon(c.id, paintFor(s, i))
      return `<button type="button" data-act="car-${i}" aria-pressed="false"
        title="${c.name} · ${c.tag}" ${open ? '' : 'disabled aria-describedby="car-unlock"'}>${preview}${c.name}${open ? '' : icon('lock')}</button>`
    })
    this.el.innerHTML = `<div class="card garage-card" data-tab="models">
      <header><div><small>GARAGE　/　可驾驶 ${available} / ${carSpecs.length}</small><h2>我的车库</h2></div>
        <div class="garage-tabs" role="group" aria-label="我的车库">
          <button type="button" data-page="models" aria-pressed="true">车型 ${available}/${carSpecs.length}</button>
          <button type="button" data-page="finish" aria-pressed="false">漆色与装饰</button>
        </div>${ctl('back', 'close', '返回 Esc', 'dot close')}</header>
      <div class="car-current" aria-live="polite">
        <div><h3></h3><small></small></div>
        <span title="无氮气时的公路极速"><b></b> km/h</span>
      </div>
      <div class="car-stats">${['极速', '加速', '操控', '越野'].map(stat).join('')}</div>
      <div class="garage-models">
        <div class="cars" role="group" aria-label="选择车型">${models.join('')}</div>
        ${unlocked(s, 3) ? '' : `<div id="car-unlock" class="unlock">${icon('lock')} 凌光 X　${starCount(s.medals)}/6 ★ 或 ${s.xp.toLocaleString()}/8,000 XP 解锁</div>`}
      </div>
      <div class="garage-finish">
        <div class="paint-tabs">
          <button type="button" data-finish="solid" aria-pressed="true">车漆</button>
          <button type="button" data-finish="edition" aria-pressed="false">七岛涂装　${s.photos.filter(Boolean).length}/7</button>
          <small class="paint-name" aria-live="polite"></small>
        </div>
        <div class="colors" role="group" aria-label="选择车漆">${paints.map((c, i) => `<button type="button" data-act="paint-${i}" aria-label="漆色 ${i + 1}" aria-pressed="false" style="--color:${c}">${icon('check')}</button>`).join('')}</div>
        <div class="wraps" role="group" aria-label="选择七岛涂装">
          <button type="button" data-act="wrap-0" aria-label="原漆" title="恢复原漆" aria-pressed="false">${icon('reset')}</button>
          ${liveries.map((l, i) => `<button type="button" data-act="wrap-${i + 1}" title="${l.name} · ${s.photos[i] ? '已解锁' : '拍摄' + panoramas[i].name + '解锁'}" aria-label="${l.name}" aria-pressed="false" class="${s.photos[i] ? '' : 'waiting'}" style="--ink1:${l.primary};--ink2:${l.secondary};--glint:${l.flash};--band:${l.accent}">${icon(s.photos[i] ? 'check' : 'lock')}</button>`).join('')}
        </div>
        ${keepsakes(this.sim)}
      </div>
      ${this.sim.prevPanel === 'map' ? btn('back', 'check', '确认并返回赛事', 'action primary wide') : btn('drive', 'play', '驾驶这辆车', 'action primary wide')}
    </div><div class="orbit-hint"><span class="hint-desktop">← → 换车　·　拖动旋转　·　滚轮缩放</span><span class="hint-touch">点选车型 · 单指旋转 · 双指缩放</span></div>`
    const card = this.el.querySelector<HTMLElement>('.garage-card')!
    const tabs = card.querySelectorAll<HTMLButtonElement>('[data-page]')
    for (const button of tabs)
      button.onclick = () => {
        card.dataset.tab = button.dataset.page!
        for (const item of tabs) item.setAttribute('aria-pressed', String(item === button))
      }
    for (const entry of card.querySelectorAll<HTMLButtonElement>('[data-finish]')) {
      entry.onclick = () => {
        card.dataset.coating = entry.dataset.finish!
        this.syncGarage()
      }
    }
    this.syncGarage()
  }
  // Keep the mounted card, toolbar and buttons. Replacing the overlay here
  // would restart its entrance animation and discard focus and scroll state.
  syncGarage() {
    const card = this.el.querySelector<HTMLElement>('.garage-card')
    if (!card) return
    const { model, paints: colors, charm, wraps } = this.sim.save
    const select = (group: 'car' | 'paint' | 'charm' | 'wrap', i: number) => {
      const next = card.querySelector<HTMLButtonElement>(`[data-act="${group}-${i}"]`)!
      if (next.getAttribute('aria-pressed') === 'true') return
      const previous = card.querySelector(`[data-act^="${group}-"][aria-pressed="true"]`)
      previous?.setAttribute('aria-pressed', 'false')
      next.setAttribute('aria-pressed', 'true')
      if (group !== 'charm') {
        previous?.classList.remove('selected')
        next.classList.add('selected')
      }
      return next
    }
    const carButton = select('car', model)
    if (carButton) {
      const car = carSpecs[model]
      card.querySelector('.car-current h3')!.textContent = car.name
      card.querySelector('.car-current small')!.textContent = car.tag + ' · ' + car.title
      card.querySelector('.car-current b')!.textContent = String(Math.round(car.speed * 3.6))
      const ratings = [car.speed / 74, car.power / 15.2, car.grip * 0.84, car.trail / 1.04]
      card
        .querySelectorAll<HTMLElement>('.car-rating b')
        .forEach((bar, i) => (bar.style.width = Math.min(100, ratings[i] * 100) + '%'))
      if (card.querySelector('.cars button:focus')) carButton.focus({ preventScroll: true })
    }
    const changed = select('wrap', wraps[model])
    if (select('paint', colors[model]) || changed || carButton) {
      const icon = card.querySelector<SVGElement>(`[data-act="car-${model}"] .vehicle-icon`)!
      icon.style.color = paintFor(this.sim.save, model)
    }
    if (carButton || changed) card.dataset.coating = wraps[model] ? 'edition' : 'solid'
    for (const t of card.querySelectorAll<HTMLButtonElement>('[data-finish]'))
      t.setAttribute('aria-pressed', String(t.dataset.finish === card.dataset.coating))
    card.querySelector('.paint-name')!.textContent = wraps[model]
      ? liveries[wraps[model] - 1].name
      : card.dataset.coating === 'edition'
        ? '拍摄地标解锁'
        : ''
    const keepsake = select('charm', charm)
    if (keepsake) card.querySelector('.locker span')!.textContent = keepsake.title
  }
  pause() {
    const r = this.sim.inEvent,
      s = this.sim.save
    this.el.innerHTML = `<div class="card pause">${title('已暂停', 'PIT STOP')}
      <div class="trip">${stats('累计里程', km(s.metres))}${stats('最高时速', s.speed + ' km/h')}${stats('赛事星数', starCount(s.medals) + ' / ' + races.length * 3)}</div>
      ${btn('back', 'play', this.sim.walker ? '继续步行' : '继续驾驶', 'action primary wide')}
      <div class="rows">
      ${r ? row('retry', 'reset', '重新比赛') + row('retire', 'flag', this.sim.journey ? '退出挑战' : '退出赛事') : row('map', 'map', '世界地图', 'M') + row('garage', 'garage', '车库', 'G')}
      ${!r && s.errand ? row('resumeJob', 'talk', '继续委托', citizens[s.errand.region].name) : ''}
      ${r ? '' : row('diary', 'pelican', '季遥的手记', 'N')}
      ${r ? '' : row('passport', 'book', '公路护照', 'B')}
      ${r ? '' : row('tour', 'route', this.sim.tour ? '接管车辆' : '环岛观光', 'T')}
      ${row('photo', 'camera', '拍照模式', 'F')}${row('help', 'keys', '驾驶指南')}${row('settings', 'settings', '设置')}${r ? '' : row('home', 'home', '返回营地')}
      </div></div>`
  }
  settings() {
    const prefs = this.sim.save.prefs
    const cycle = (key: keyof Preferences, label: string, values: string[]) => {
      const v = Number(prefs[key])
      return `<div class="setting"><span>${label}</span><div>${ctl('prev-' + key, 'left', '上一个' + label, 'cycle')}<b>${values[v]}</b>${ctl('next-' + key, 'right', '下一个' + label, 'cycle')}</div></div>`
    }
    const toggle = (key: keyof Preferences, label: string) =>
      '<button data-act="toggle-' +
      key +
      '" class="setting" role="switch" aria-checked="' +
      prefs[key] +
      '"><span>' +
      label +
      '</span><i class="switch"></i></button>'
    this.el.innerHTML = `<div class="card settings">${title('游戏设置', 'OPTIONS')}
      ${cycle('quality', '画面质量', qualities)}${this.sim.trial ? '<small class="backend">个人计时期间固定白昼、晴天</small>' : cycle('light', '时段', timeNames) + cycle('flow', '时间流速', paceNames) + cycle('weather', '天气', weatherNames)}${cycle('camera', '驾驶视角', cameraNames)}
      ${cycle('difficulty', '对手难度', difficulty)}${toggle('guide', '地面引导线')}${toggle('sound', '游戏声音')}${toggle('music', '电台 · Tangerine FM')}
      <div class="duo">${btn('help', 'keys', '驾驶指南', 'action quiet')}${btn('full', 'full', '切换全屏', 'action quiet')}</div>
      <small class="backend">v${__ISLA_VERSION__}　·　Three.js　·　${this.view.backend}</small></div>`
  }
  help() {
    this.el.innerHTML = `<div class="card manual">${title('驾驶指南', 'FIELD GUIDE')}
    <div class="manual-keys">${hints.map(([key, label]) => '<div><kbd>' + key + '</kbd><span>' + label + '</span></div>').join('')}</div>
    <div class="instructions">
      <p>停车按 Y 下车，WASD 或方向键移动，空格跳跃。移动时按住任一侧 Shift 奔跑，也可快速连按两次 W 或 ↑，第二次按住不放。手柄用左摇杆移动，按住 A 奔跑。触屏点「奔跑」后移动，再点「步行」恢复走路。</p>
      <p>按 L 后移动鼠标转动视线。靠近自己的车按 Y 上车，按 R 直接回到车里。按 N 翻阅季遥的手记，到码头找阿岚，或在地图的“探访”中选择当地居民，按 E 交谈。交谈时按 F 合影。</p>
      <p>驾驶时单击画面或按 L，移动鼠标就能环视。转弯、倒车时视线会保持原方向。再按 L 或 Esc 回到跟车视角。车库和拍照时用鼠标拖动，滚轮缩放。</p>
      <p>按 M 选择“探访”，橙色菱形是附近尚未到过的地点。开启“本岛巡游”后，自己驾驶到站就会自动指引下一站。首次到访可补满氮气，撞开小路桩、花箱和草捆也能补充少量氮气。顶住硬物时，给油或倒车并打方向就能转出。</p>
    <p>主菜单点“快速比赛”或按 E 直接参加落日海岸，手柄按 RB。按 B 翻开公路护照。完成七座岛的挑战，收集车顶纪念品。集齐最初五岛的印章可获得金冠。按 F 可以拍一张明信片，放进对应地区的相册。下车拍照时按 C 切换人物照与环境照，按 E 换姿势。触屏可单指环视，双指缩放。</p>
    <p>地图上的绿色线条标出开过的路，点“找条新路”可导航到未探索的地方。按 M 打开地图，选择“越野”可选入口 A 或 B 自由登顶。林中可开到镜湖岸边，靠近观景点按 F 拍照。选择地区可在地图底部开启跨岛导航。选一场比赛，或开到彩旗拱门附近按 E。依次穿过亮色检查旗，错过时按 R 返回赛道。</p>
    <p>选择“个人计时”可在固定白昼晴天单车练习。每辆车分别保存影子和三个分段。使用倒带或复位后仍可完赛，本次成绩不计入纪录。</p>
    <p>转弯时短按空格让车尾滑出，回正后加速出弯。漂移更快补充氮气，松开 Shift 后也会缓慢恢复。</p>
    <p>自由驾驶时可撞碎奖励牌、挑战测速和跳台。特技成绩出现时按 X 或点成绩条可直接重试。紫色路段为漂移区，滑行时按前进距离和侧滑角度计分。集齐 6 颗赛事星或 8,000 XP 解锁凌光 X。</p>
    <p>倒车保持当前镜头，按住 Q 回看。手柄 RT 加速、LT 制动或倒车、左摇杆转向或步行、A 氮气或跑步、B 漂移或跳跃、X 复位或重试特技、Y 视角、LB 倒带、RB 按提示交互或回看、Start 暂停。按下左摇杆上下车，按下右摇杆看手记。菜单内用方向键选择，A 确定，B 返回。</p></div></div>`
  }
  results() {
    if (this.sim.trial) {
      this.el.innerHTML = timingCard(this.sim)
      return
    }
    const sim = this.sim,
      x = sim.results!,
      r = sim.race!,
      solo = r.solo > 0
    const headline = solo
      ? x.time <= r.solo
        ? '挑战达成'
        : '完赛'
      : x.place === 1
        ? '冠军！'
        : '第 ' + x.place + ' 名'
    this.el.innerHTML = `<section class="card results"><small>${r.name}　/　${r.type}</small>
      <h2>${headline}</h2>${stars(x.stars)}
      <div class="time">${timeText(x.time)}</div>
      <div class="record">${x.best ? '个人新纪录' : '个人最佳 ' + timeText(sim.save.times[races.indexOf(r)])}　 +${x.xp} XP</div>
      ${x.unlocked ? '<p>新车已解锁 · 凌光 X</p>' : ''}
      <div class="duo">${btn('retry', 'reset', '再来一次', 'action quiet')}${btn('retire', 'play', '继续探索', 'action primary')}</div>
      ${btn('nextRace', 'flag', '下一场比赛', 'action quiet wide')}</section>`
  }
  photo() {
    const s = this.sim,
      v = s.exposure?.view
    const info = v
      ? `<div class="lens-guide"><div><b>${v.name}</b><small class="lens-state"></small></div>${ctl('compose', 'reset', '恢复推荐取景')}</div>`
      : ''
    const switchLens = s.together
      ? `<div class="portrait-trigger">${btn('pose', 'portrait', '换姿势 ' + (s.photoPose + 1) + '/3', 'action night')}</div>`
      : s.walker
        ? `<div class="portrait-trigger">${btn('portrait', s.photoPortrait ? 'camera' : 'portrait', s.photoPortrait ? '环境照' : '人物照', 'action night')}${s.photoPortrait ? btn('pose', 'walk', '换姿势 ' + (s.photoPose + 1) + '/3', 'action night') : ''}</div>`
        : ''
    this.el.innerHTML = `${switchLens}<div class="photo-tools">${ctl('back', 'close', '退出拍照模式')}${s.trial ? '' : btn('time', 'clock', s.climate.clock, 'action night') + btn('weather', 'cloud', weatherNames[s.preview?.weather ?? s.save.prefs.weather], 'action night')}${btn('postcard', 'book', getCard(regionAt(s.car.x, s.car.z)) ? '更新明信片' : '存入护照', 'action night')}${btn('save-photo', 'save', '保存照片', 'action primary')}</div>${info}<div class="orbit-hint"><span class="hint-desktop">拖动环视 · 滚轮缩放 · ${s.photoPortrait ? 'E 换姿势' : '护照每岛保留一张明信片'}</span><span class="hint-touch">单指环视 · 双指缩放</span></div>`
  }
  frameHint(framed: boolean) {
    const v = this.sim.exposure?.view
    if (!v) return
    const label = this.el.querySelector<HTMLElement>('.lens-state')
    if (!label) return
    const text = this.sim.save.photos[v.region]
      ? '已解锁 · ' + liveries[v.region].name
      : framed
        ? '拍下地标，解锁「' + liveries[v.region].name + '」'
        : '地标已出画 · 点右侧复位'
    if (label.textContent !== text) label.textContent = text
  }
}
