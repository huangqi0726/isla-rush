import { explore } from './discovery'
import { tideHere, crater, tidalBasin } from '../core/outer-islands'
import { Climate } from './climate'
import { dist, bearing, km, type Point } from '../core/math'
import { displace, type Knock } from './knock'
import { nearPanorama, awardPhoto, liveries } from './gallery'
import { citizens, groupPortrait } from '../core/residents'
import { activeStage, currentStage, errandGoal, hostAt, workProgress } from './errands'
import type { FishCatch } from './fishing'
import type { Panorama } from '../core/panorama'
import { nextStop, stopAt, stopByPoint, stopProgress, type Stop } from './stops'
import { wildPlaces, nearVista } from '../core/backcountry'
import { routeToPoint } from '../core/approaches'
import { nearestRoad, spawn, type Pose } from '../core/roads'
import { EDGE, regionAt, REGIONS } from '../core/world'
import { buildLand, ground } from '../core/land'
import { landmarks } from '../core/places'
import {
  adventures,
  beginJourney,
  journeyReset,
  updateJourney,
  completeJourney,
  outposts,
  type Journey,
  type Report,
} from './journeys'
import {
  traffic,
  clearTraffic,
  liveTraffic,
  tours,
  tourInput,
  trafficProgress,
  invalidateTraffic,
  type Tour,
} from './explore'
import { enterDrift, slideScore, stunts, planStunt, type Stunt, type StuntPlan, type DriftRun } from './stunts'
import { facingStart, guideStep, runUp, type Guidance, type Attempt, type SectionGoal } from './guidance'
import { recordGhost, GHOST_LIMIT, type Ghost } from './ghost'
import { PersonalBests, sectorGates, type PersonalRecord } from './personal'
import { ObjectMap } from '../core/objects'
import { boards, carSpecs, eventRating, races, gateways, segmentPose, traps, type Race } from './data'
import { driver, drive, resolveObstacles, toLocal, type Driver, type Input } from './drive'
import { createRace, raceStep, resetPose, type RaceStatus } from './race'
import { defaultSave, unlocked, type SaveData } from './save'
import { pageReward } from './letters'
import { canBoard, stepOut, walk, type Walker } from './walking'

export const STEP = 1 / 100
export type Panel =
  | 'map'
  | 'pause'
  | 'garage'
  | 'settings'
  | 'photo'
  | 'results'
  | 'help'
  | 'passport'
  | 'report'
  | 'postcard'
  | 'chat'
  | 'fishing'
  | 'diary'
export type Cue =
  | 'floatSplash'
  | 'fishBite'
  | 'reel'
  | 'fishLeap'
  | 'click'
  | 'start'
  | 'tick'
  | 'go'
  | 'pass'
  | 'win'
  | 'boost'
  | 'crash'
  | 'xp'
  | 'board'
  | 'reset'
  | 'cone'
  | 'rewind'
  | 'land'
  | 'trap'
  | 'horn'
export type Score = { time: number; best: boolean; stars: number; place: number; xp: number; unlocked: boolean }
interface Snapshot {
  propTime: number
  knocked?: [number, Knock][]
  climate: Climate
  metres: number
  safer: Pose | null
  airToken: number
  stuntNav?: Guidance
  journey: Journey | null
  zone: DriftRun | null
  car: Driver
  run: RaceStatus | null
  locals?: Float32Array
}
type Trial = {
  previous: PersonalRecord | null
  climate: Climate
  assisted: boolean
  gates: [number, number, number]
}
const clearDay = { flow: 0, light: 1, weather: 1 }
export class Simulation {
  personal = new PersonalBests()
  trial: Trial | null = null
  get referenceGhost() {
    return this.trial ? (this.trial.previous?.ghost ?? null) : this.race?.solo ? this.save.ghost : null
  }
  get sectorTimes() {
    if (!this.trial || !this.recording) return []
    const splits = this.recording.splits,
      gates = this.trial.gates
    return gates.map((index, i) =>
      index < (this.run?.gate ?? 0) && index < splits.length ? splits[index] - (i ? splits[gates[i - 1]] : 0) : 0
    )
  }
  private exitTrial() {
    if (this.trial) Object.assign(this.climate, this.trial.climate)
    this.trial = null
  }
  map: ObjectMap
  car: Driver
  parked: Driver | null = null
  photoPortrait = false
  photoPose = 0
  walkYaw = 0
  walkTilt = 0.18
  // The camera, weather, navigation and map read the active pose. While
  // walking the original vehicle stays in the world at its own fixed pose.
  get walker() {
    return this.parked ? (this.car as Walker) : undefined
  }
  get atCar() {
    return !!this.parked && canBoard(this.walker!, this.parked, this.save.model)
  }
  get walkOptions() {
    return { traffic: this.locals, knocked: this.knocked, hour: this.climate.hour }
  }
  toggleWalk() {
    if (!this.driving || this.inEvent || this.rewind || this.tour) return false
    if (this.parked) {
      if (!this.atCar) {
        this.notify('走到车旁再上车', '距车 ' + km(dist(this.parked, this.car)) + ' · 按复位键直接返回')
        return false
      }
      this.board()
      return true
    }
    const player = stepOut(this.car, this.save.model, this.map, this.walkOptions)
    if (!player) {
      this.notify(Math.abs(this.car.speed) > 1.25 ? '停车后才能下车' : '车门旁没有落脚处', '停在平缓的路肩再试')
      return false
    }
    const car = (this.parked = this.car)
    car.speed = car.steer = car.yaw = car.lean = car.dive = car.slip = car.gear = 0
    car.braking = car.boosting = car.drift = false
    car.vel = car.h
    this.walkYaw = car.h
    this.walkTilt = 0.18
    this.car = player
    if (this.nav?.plan) this.nav = null
    this.clearMoment(true)
    this.navCooldown = 0
    this.notify('步行 · 季遥', '移动探索  ·  靠近车辆可上车', 2.16)
    this.open(null)
    return true
  }
  board() {
    if (!this.parked) return
    // Keep nearby queues in place. Only cars outside the active district
    // need to be cleared for a long-distance return.
    const distant = dist(this.parked, this.car) > 240
    this.car = this.parked
    this.parked = null
    this.clearMoment(true)
    if (distant) clearTraffic(this.locals, this.car)
    this.navCooldown = 0
    this.open(null)
    this.notify('已回到车上', this.spec.name, 1.36)
  }
  locals = traffic()
  zone: DriftRun | null = null
  tour: Tour | null = null
  journey: Journey | null = null
  report: Report | null = null
  intro = true
  race: Race | null = null
  run: RaceStatus | null = null
  results: Score | null = null
  recording: Ghost | null = null
  panel: Panel | null = null
  speaker = -1
  dialogue: 'hello' | 'story' | 'switch' | 'completed' | 'caught' = 'hello'
  fishCatch: FishCatch | undefined
  taskProgress = 0
  get nearbyHost() {
    if (this.inEvent || this.tour || this.intro || this.rewind || this.car.flight) return
    return hostAt(this.car)
  }
  get nearbyTask() {
    if (!this.save.errand || this.inEvent || this.tour || this.intro || this.rewind) return
    const stage = activeStage(this.save, this.car)
    return this.parked && stage?.action !== 'photo' ? undefined : stage
  }
  talk() {
    const host = this.nearbyHost
    if (!host || !this.driving || Math.abs(this.car.speed) > 3.34) return
    this.speaker = host.region
    this.dialogue = 'hello'
    this.car.speed = 0
    if (this.walker) this.walker.vx = this.walker.vz = 0
    this.car.yaw = this.car.steer = this.car.slip = 0
    this.car.vel = this.car.h
    this.car.boosting = false
    this.car.gear = 0
    if (this.nav?.point === host.stop) this.nav = null
    const task = this.save.errand
    if (task?.region === host.region && task.leg === 2) {
      this.dialogue = 'completed'
      this.save.errand = null
      if (!this.save.favors[host.region]) {
        this.rewardNeighbor(host.region)
      }
      this.fx('win', host.pose)
    }
    this.open('chat')
  }
  landFish(caught: FishCatch) {
    if (this.panel !== 'fishing' || this.speaker !== 0) return
    this.fishCatch = caught
    this.dialogue = 'caught'
    if (!this.save.favors[0]) this.rewardNeighbor(0)
  }
  private rewardNeighbor(id: number) {
    this.save.favors[id] = true
    const unlocked = this.addXP(600)
    const progress = pageReward(this.save, id)
    if (progress && !unlocked) this.notify(progress, '季遥的手记  ·  +600 XP', 4)
  }
  acceptErrand() {
    if (this.panel !== 'chat' || this.speaker <= 0 || !citizens[this.speaker]) return
    if (this.save.errand && this.save.errand.region !== this.speaker && this.dialogue !== 'switch') {
      this.dialogue = 'switch'
      return
    }
    if (this.save.errand?.region !== this.speaker) {
      this.save.errand = { region: this.speaker, leg: 0 }
      this.taskProgress = 0
    }
    this.resumeErrand()
  }
  resumeErrand() {
    const target = errandGoal(this.save)
    if (!target || this.inEvent) return
    this.setWaypoint(target.point, target.name)
    const stage = currentStage(this.save)
    this.notify(
      target.name,
      this.parked && stage && stage.action !== 'photo'
        ? '按复位键回到车上，再驾车前往'
        : (stage?.tip ?? '与委托人交谈')
    )
    this.persist()
  }
  errandSignal(kind: 'horn' | 'photo') {
    if (!this.together && this.nearbyTask?.action === kind) this.advanceErrand()
  }
  private advanceErrand() {
    const task = this.save.errand,
      stage = currentStage(this.save)
    if (!task || task.leg === 2 || !stage) return
    task.leg = task.leg === 0 ? 1 : 2
    this.taskProgress = 0
    const next = errandGoal(this.save)!
    if (!this.nav || this.nav.point === stage.point) {
      const route = this.routeTo(next.point)
      this.nav = { point: next.point, label: next.name, route, distance: route.length }
      this.navCooldown = 0.2
    }
    this.notify(stage.done, '下一站 · ' + next.name, 3.25)
    this.fx('pass')
    this.persist()
  }
  private followErrand(dt: number) {
    const stage = this.nearbyTask
    if (!stage) this.taskProgress = 0
    if (!this.parked && this.save.errand?.region === 5 && this.save.errand.leg === 1 && this.car.impact > 11) {
      this.taskProgress = 0
      this.save.errand.leg = 0
      const goal = errandGoal(this.save)!
      const route = this.routeTo(goal.point)
      this.nav = { point: goal.point, label: goal.name, route, distance: route.length }
      this.notify('蜂蜜罐碎了', '回河畔蜂园换一箱 · 轻碰路边物件不会损坏货物', 3.95)
      this.persist()
      return
    }
    if (stage) {
      this.taskProgress = workProgress(stage.action, this.taskProgress, this.car, dt)
      if (this.taskProgress >= 0.99999) this.advanceErrand()
    }
  }
  prevPanel: Panel | null = null
  elapsed = 0
  private guidance: Guidance | null = null
  private rewindPlan?: StuntPlan
  get nav() {
    return this.guidance
  }
  set nav(goal: Guidance | null) {
    // A manual pin, a cancelled route or a new attempt replaces the previous
    // plan permanently, even if the player rewinds past that decision.
    this.guidance = goal
    this.rewindPlan = goal?.plan
  }
  attempt: Attempt | null = null
  navCooldown = 0
  toast = { title: '', detail: '', time: 0 }
  combo = 0
  comboTime = 0
  skill = ''
  rewind = false
  history: Snapshot[] = []
  recordStep = 0
  private rewindClock = 0
  private traps = traps.map(() => 0)
  propTime = 0
  knocked = new Map<number, Knock>()
  private knockEffect = (event: Knock) => this.fx('cone', event.item.prop, event.strength)
  fx: (cue: Cue, p?: Point, strength?: number) => void = () => {}
  persist: () => void = () => {}
  onChange: () => void = () => {}
  cameraCut = 0
  private safer: Pose | null = null
  private recovered = -20
  private arrived: Point | null = null
  private airToken = 0
  private serial = 0
  private credited = 0
  private pendingAir = 0
  private replayLaunch?: { ramp: number; token: number; metres: number }
  climate = new Climate()
  // The light in a scenic photo is a preview. It must not advance the clock,
  // change the tide, or leave a storm in the player's normal driving preset.
  exposure?: { light: number; weather: number; before: Climate; view: Panorama }
  together?: ReturnType<typeof groupPortrait> & {
    light: number
    weather: number
    before: Climate
    y: number
    studioTime: boolean
  }
  get preview() {
    return this.exposure ?? this.together
  }
  get scenicSpot() {
    return this.inEvent || this.intro || this.tour || this.car.air > 1.4 ? undefined : nearPanorama(this.car)
  }
  recordView(view: Panorama) {
    if (this.panel !== 'photo' || this.together || this.scenicSpot !== view || !awardPhoto(this.save, view))
      return false
    this.notify(
      '解锁涂装 · ' + liveries[view.region].name,
      pageReward(this.save, view.region) ||
        'G 车库  ·  七岛取景 ' + this.save.photos.filter(Boolean).length + ' / ' + this.save.photos.length,
      4
    )
    this.persist()
    return true
  }
  private climateCut = -1
  refreshClimate(dt = 0) {
    const preview = this.preview
    if (preview) {
      this.climate.sync(
        this.car,
        { flow: 0, light: preview.light, weather: preview.weather },
        0,
        this.together && !this.together.studioTime ? undefined : preview.light
      )
      return
    }
    this.climate.sync(
      this.car,
      this.trial ? clearDay : this.save.prefs,
      dt,
      this.trial ? 1 : this.journey?.light,
      this.climateCut !== this.cameraCut,
      this.intro
    )
    this.climateCut = this.cameraCut
  }
  constructor(
    public save: SaveData = defaultSave(),
    map?: ObjectMap
  ) {
    buildLand()
    this.map = map ?? new ObjectMap()
    this.car = driver(spawn)
    clearTraffic(this.locals, this.car)
    this.refreshClimate()
  }
  get spec() {
    return carSpecs[this.save.model]
  }
  get inEvent() {
    return !!(this.journey || this.race)
  }
  get daylight() {
    return this.trial ? 1 : (this.journey?.light ?? this.save.prefs.light)
  }
  get nearPost() {
    if (this.inEvent || this.intro || this.tour) return -1
    const post = outposts.findIndex(p => dist(this.car, p) < 30.4)
    if (post < 0) return -1
    const race = this.near
    if (race < 0) return post
    const choice = this.nav?.point ?? this.arrived
    if (choice === races[race].spawn) return -1
    if (choice === outposts[post]) return post
    return dist(this.car, outposts[post]) < dist(this.car, races[race].spawn) ? post : -1
  }
  get near() {
    if (this.inEvent || this.intro || this.tour) return -1
    const preferred = this.nav?.point ?? this.arrived
    if (preferred) {
      const goal = races.findIndex(r => r.spawn === preferred)
      if (goal >= 0 && dist(preferred, this.car) < 54) return goal
    }
    let index = -1,
      best = 54
    races.forEach((r, i) => {
      const d = dist(r.spawn, this.car)
      if (d < best) {
        index = i
        best = d
      }
    })
    return index
  }
  get driving() {
    return !this.panel && !this.intro
  }
  get nitro() {
    return this.car.nitro
  }
  get speed() {
    return Math.round(Math.abs(this.car.speed) * 3.6)
  }
  get remaining() {
    return this.history.length / 20
  }
  notify(title: string, detail = '', time = 2.814) {
    this.toast = { title, detail, time }
  }
  open(panel: Panel | null, from: Panel | null = null) {
    if (this.preview && panel !== 'photo' && !(panel === 'postcard' && from === 'photo')) {
      Object.assign(this.climate, this.preview.before)
      this.exposure = this.together = undefined
    }
    if (panel === 'photo' && this.panel === 'chat' && from === 'chat' && citizens[this.speaker]) {
      const group = groupPortrait(citizens[this.speaker])
      this.together = {
        ...group,
        studioTime: false,
        light: this.daylight,
        weather: this.save.prefs.weather,
        before: this.climate.snapshot(),
        y: ground(group.position.x, group.position.z),
      }
    }
    if (panel === 'photo' && !this.preview) {
      const view = this.scenicSpot
      if (view) this.exposure = { view, before: this.climate.snapshot(), light: view.camera.light, weather: 1 }
    }
    if (panel === 'photo') {
      if (this.together) {
        this.photoPortrait = true
        from = 'chat'
      } else if (this.panel !== 'postcard') this.photoPortrait = !!this.walker && !this.exposure
    } else if (panel !== 'postcard') this.photoPortrait = false
    this.prevPanel = from
    this.panel = panel
    this.refreshClimate()
    this.onChange()
  }
  back() {
    if (this.panel === 'results' || this.panel === 'report') this.finishFree()
    else if (this.prevPanel) this.open(this.prevPanel)
    else if (this.panel) this.open(null)
    else if (!this.intro) this.open('pause')
    else this.open('settings')
  }
  private clearMoment(keepScene = false) {
    this.taskProgress = 0
    if (!keepScene) {
      this.knocked.clear()
      this.propTime = 0
    }
    this.attempt = null
    this.arrived = null
    this.safer = null
    this.airToken = 0
    this.pendingAir = 0
    this.replayLaunch = undefined
    this.rewindPlan = this.nav?.plan
    this.zone = null
    this.rewind = false
    this.recordStep = 0
    this.history.length = 0
    this.combo = 0
    this.skill = ''
    this.comboTime = 0
    this.toast.time = 0
    this.cameraCut++
  }
  leaveCamp() {
    this.intro = false
    this.open(null)
    this.fx('start')
  }
  startTour(region = regionAt(this.car.x, this.car.z)) {
    this.finishFree()
    const path = tours[region]
    this.tour = { start: 31, distance: 0, done: false, path, region }
    this.nav = null
    this.car = driver(path.at(31, region === 3 ? -1.571 : 1.571))
    this.cameraCut++
    this.open(null)
    this.fx('start')
  }
  endTour() {
    this.tour = null
    clearTraffic(this.locals, this.car)
    this.notify('已接管车辆', '自由驾驶', 1.35)
  }
  startJourney(id: number) {
    const spec = adventures[id]
    if (!spec) return
    this.parked = null
    this.exitTrial()
    this.clearMoment()
    this.journey = beginJourney(id)
    this.tour = this.race = this.run = this.recording = this.report = this.results = this.nav = null
    this.car = driver(spec.start)
    this.intro = false
    this.open(null)
    this.fx('tick')
  }
  bankTreasure() {
    const j = this.journey
    if (j?.id === 2 && j.found >= 6 && !this.panel) this.endJourney(true)
  }
  private endJourney(won: boolean) {
    const j = this.journey!
    this.report = completeJourney(j, this.save, won)
    if (won) {
      this.report.unlocked = this.addXP(this.report.xp)
      this.fx('win')
    } else this.fx('reset')
    this.history.length = 0
    this.open('report')
  }
  startRace(i: number, timeTrial = false) {
    if (!races[i]) return
    this.parked = null
    this.exitTrial()
    this.clearMoment()
    this.tour = null
    this.journey = this.report = null
    this.race = races[i]
    if (timeTrial)
      this.trial = {
        previous: this.personal.get(this.race, this.save.model),
        climate: this.climate.snapshot(),
        assisted: false,
        gates: sectorGates(this.race),
      }
    const solo = timeTrial || !!this.race.solo
    this.run = createRace(this.race, solo)
    this.results = null
    this.nav = null
    this.car = driver(segmentPose(this.race.path, this.run.progress, solo ? 0 : 2.58))
    this.recording = solo ? { model: this.save.model, points: [], splits: [] } : null
    if (this.recording) recordGhost(this.recording, this.car, 0)
    this.intro = false
    this.open(null)
    this.fx('tick')
  }
  finishFree() {
    if (this.parked) {
      this.car = this.parked
      this.parked = null
    }
    const resumeWeather = this.trial?.climate.region === regionAt(this.car.x, this.car.z)
    this.exitTrial()
    this.journey = this.report = null
    this.race = null
    this.run = null
    this.results = null
    this.tour = null
    this.recording = null
    this.clearMoment()
    this.intro = false
    this.car = driver(this.car)
    resolveObstacles(this.car, this.map, this.save.model)
    clearTraffic(this.locals, this.car)
    if (resumeWeather) this.climateCut = this.cameraCut
    this.open(null)
  }
  home() {
    this.finishFree()
    this.car = driver(spawn)
    this.cameraCut++
    this.intro = true
    clearTraffic(this.locals, this.car)
    this.nav = null
    this.open(null)
  }
  retry() {
    if (this.journey) this.startJourney(this.journey.id)
    else if (this.race) this.startRace(races.indexOf(this.race), !!this.trial)
  }
  teleport(p: Pose, home = false) {
    this.finishFree()
    this.nav = null
    this.intro = home
    this.car = driver(p)
    this.cameraCut++
    clearTraffic(this.locals, p)
    this.fx('reset')
    this.open(null)
  }
  private routeTo(point: Point) {
    return routeToPoint(this.car, point, this.map)
  }
  visitStop(stop: Stop, nearby = false, cruise = false) {
    if (this.inEvent) return
    if (nearby) {
      const q = nearestRoad(stop.pose)
      this.teleport(q.road.at(Math.max(1, q.s - 35)))
    }
    this.setWaypoint(stop.pose, stop.name)
    if (cruise && this.nav?.point === stop.pose) {
      this.nav.cruise = true
      this.notify('本岛巡游', stop.name + ' · 抵达后自动导航至下一站')
    }
    this.persist()
  }
  private discoverStop() {
    const d = this.car
    if (d.air > 2.2) return
    const stop = stopAt(d)
    if (!stop) return
    const seen = this.save.stops
    const first = !seen.includes(stop.key)
    if (first) seen.push(stop.key)
    const guided = this.nav?.point === stop.pose
    if (guided) {
      const next = this.nav?.cruise ? nextStop(stop.region, d, seen) : undefined
      if (next) {
        // Continue a free drive without reopening the panel, cutting the camera
        // or resetting the player's input. Only the route and the pin change.
        const route = this.routeTo(next.pose)
        this.nav = { point: next.pose, label: next.name, route, distance: route.length, cruise: true }
        this.navCooldown = 0.26
      } else this.nav = null
      this.arrived = stop.pose
      if (!first) {
        this.notify('已抵达', stop.name, 1.3)
        this.fx('pass')
        this.persist()
      }
    }
    if (!first) return
    const { count, total } = stopProgress(stop.region, seen)
    const complete = count === total
    const xp = complete ? 500 : 100
    const car = this.parked ?? d
    car.nitro = 1
    this.notify(
      complete ? REGIONS[stop.region].name + ' · 全部探访' : '探访 ' + stop.name,
      (complete ? stop.name : '本岛 ' + count + ' / ' + total) + '  ·  氮气补满  ·  +' + xp + ' XP',
      3.1
    )
    this.addXP(xp)
    this.fx(complete ? 'win' : 'xp', d)
  }
  setWaypoint(point: Point, label: string, section?: SectionGoal) {
    const stunt = stunts.find(t => t.pose === point)
    if (stunt) {
      this.stuntRoute(stunt)
      return
    }
    this.arrived = null
    this.attempt = null
    this.tour = null
    const route = this.routeTo(point)
    const end = route.points.at(-1)!
    this.nav = { point: dist(end, point) > 3.5 ? end : point, label, route, distance: route.length, section }
    this.navCooldown = 0
    if (this.intro) this.leaveCamp()
    this.open(null)
    this.notify(dist(end, point) > 3.5 ? '已选附近可达位置' : '已规划路线', label + ' · ' + km(route.length))
  }
  stuntRoute(stunt: Stunt, direction: 1 | -1 = 1, quick = false) {
    if (this.parked) this.board()
    const plan = planStunt(stunt, direction)
    this.arrived = null
    this.attempt = null
    this.tour = null
    if (quick) {
      this.teleport(plan.spawn)
      clearTraffic(this.locals, plan.spawn, plan.approachPath)
      if (stunt.group === 'traps') this.traps[stunt.i] = 0
    }
    if (quick || (dist(this.car, plan.spawn) < 13 && facingStart(this.car, plan))) {
      this.nav = runUp(plan)
      this.notify(stunt.name + ' · ' + stunt.kind, stunt.targets.join(' / ') + ' ' + stunt.unit, 1.76)
    } else {
      const route = this.routeTo(plan.spawn)
      this.nav = { point: plan.spawn, label: '助跑起点', route, distance: route.length, plan }
      this.notify('导航至助跑起点', stunt.name + ' · ' + km(route.length))
    }
    this.navCooldown = 0
    if (this.intro) this.leaveCamp()
    this.open(null)
  }
  retryStunt() {
    if (this.inEvent || this.tour || this.panel || this.rewind) return
    const goal = this.attempt ?? this.nav?.plan
    if (goal) this.stuntRoute(goal.stunt, goal.direction, true)
  }
  private finishStunt(stunt: Stunt, direction: 1 | -1, value: number, interrupted = false) {
    const old = this.save[stunt.group][stunt.i]
    const stars = stunt.targets.filter(target => value >= target).length
    const best = !interrupted && value > old
    if (best) this.save[stunt.group][stunt.i] = value
    const plan = this.nav?.plan
    const active = plan?.stunt === stunt && this.nav?.route === plan.approachPath
    // Automatic completion hides the line, but the same plan can still be
    // restored if the driver rewinds to its approach.
    if (active) this.guidance = null
    if (active || (!plan && !interrupted && value > 0)) {
      this.attempt = { stunt, direction, previous: old, value, stars, until: this.elapsed + 7.5, interrupted }
    }
    return { best, stars }
  }
  reset(flood = false) {
    if (this.parked) {
      this.board()
      return
    }
    this.tour = null
    const d = this.car
    let p: Pose,
      offroad = false,
      sandbar = false
    if (this.journey) {
      if (this.journey.count > 0) return
      p = journeyReset(this.journey)
    } else if (this.race && this.run) {
      if (this.run.count > 0) return
      if (this.trial) this.trial.assisted = true
      p = resetPose(this.race, this.run)
      this.run.outside = 0
      this.run.wrong = 0
      this.run.missed = false
    } else {
      const q = nearestRoad(d)
      const field = wildPlaces.find(f => dist(f.pose, d) < 46)
      let anchor = this.safer && dist(this.safer, d) < 58 ? this.safer : field?.pose
      if (tidalBasin(d.x, d.z) > 0.04 && d.y < 0.83) {
        const site = wildPlaces.find(f => f.kind === 'tide')!
        const strip = site.paths.map(path => path.closest(d)).sort((a, b) => a.error - b.error)[0]
        const y = ground(strip.x, strip.z)
        if (strip.error < 49 && y > 0.16 && y < 1.65) {
          const turn = Math.cos(d.h - strip.h) < 0 ? Math.PI : 0
          anchor = { x: strip.x, z: strip.z, h: strip.h + turn }
          sandbar = true
        }
      }
      if (anchor && (flood || this.elapsed - this.recovered > 3.4) && q.error > q.road.width * 0.5 + 3.71) {
        p = {
          x: anchor.x,
          z: anchor.z,
          h: !sandbar && flood && dist(anchor, d) > 0.58 ? bearing(d, anchor) : anchor.h,
        }
        offroad = true
        this.recovered = this.elapsed
      } else {
        if (Math.cos(d.h - q.h) < 0) q.h += Math.PI
        p = q
      }
    }
    this.clearMoment()
    this.car = driver(p)
    if (!this.run) clearTraffic(this.locals, p)
    this.car.nitro = d.nitro
    this.open(null)
    this.fx('reset')
    if (offroad) {
      this.safer = p
      this.notify(sandbar ? '已回到潮道' : flood ? '已回到岸边' : '已回到安全位置', '再按 R 返回公路', 2.361)
    } else this.notify('已回到赛道', '', 1.1)
  }
  swapCar(model: number) {
    if (this.parked) this.board()
    if (model === this.save.model || !unlocked(this.save, model)) return false
    this.save.model = model
    this.car = driver(this.car)
    resolveObstacles(this.car, this.map, model)
    this.car = driver(this.car)
    this.clearMoment()
    this.persist()
    return true
  }
  private addXP(n: number) {
    const locked = !unlocked(this.save, 3)
    this.save.xp += Math.round(n)
    this.persist()
    const fresh = locked && unlocked(this.save, 3)
    if (fresh) this.notify('已解锁凌光 X', '打开车库试驾新车', 4)
    return fresh
  }
  private endRace() {
    const r = this.race!,
      run = this.run!,
      i = races.indexOf(r)
    if (this.trial && this.recording) {
      const clean = !this.trial.assisted && run.time <= GHOST_LIMIT
      const best = clean && run.time < (this.trial.previous?.time ?? Infinity)
      if (best)
        void this.personal.save(r, this.save.model, run.time, this.recording).then(changed => {
          if (this.results && this.run === run && (!changed || this.personal.memoryOnly)) {
            this.results.best = changed
            this.onChange()
          }
        })
      this.results = { time: run.time, best, stars: 0, place: 1, xp: 0, unlocked: false }
      this.history.length = 0
      this.open('results')
      this.fx(best ? 'win' : 'pass')
      return
    }
    const stars = eventRating(r, run.place, run.time)
    const best = this.save.times[i] === 0 || this.save.times[i] > run.time
    if (best) {
      this.save.times[i] = run.time
      if (r.solo) this.save.ghost = run.time <= 600 ? this.recording : null
    }
    const old = this.save.medals[i]
    const xp = 350 + stars * 175 + (best ? 150 : 0) + Math.max(0, stars - old) * 90 + Math.floor(this.combo)
    const isNew = !unlocked(this.save, 3)
    this.save.medals[i] = Math.max(stars, old)
    this.addXP(xp)
    this.results = { time: run.time, best, stars, place: run.place, xp, unlocked: isNew && unlocked(this.save, 3) }
    this.combo = 0
    this.history.length = 0
    this.open('results')
    this.fx('win')
  }
  private skillPoints(value: number, name: string) {
    this.combo += value
    this.comboTime = 2.3
    this.skill = name
  }
  private checkDiscoveries(prev: Point, dt: number) {
    const d = this.car
    if (d.drift) this.skillPoints(dt * (32 + Math.abs(d.slip) * 85), '漂移')
    if (this.speed > 172) this.skillPoints(dt * 42, '极速')
    if (d.landing > 3 && d.lastRamp >= 0 && !this.race) {
      const i = d.lastRamp,
        n = Math.round(d.landing)
      const result = stunts.find(s => s.group === 'ramps' && s.i === i)!
      const { best, stars } = this.finishStunt(result, 1, n)
      if (best) this.addXP(85 + stars * 85)
      if (this.airToken > this.credited) {
        this.pendingAir = this.airToken
        this.skillPoints(n * 3, '腾空')
      }
      this.fx('land', d)
    }
    if (d.impact > 10) {
      this.pendingAir = 0
      this.combo = 0
      this.comboTime = 0
    }
    if (this.combo > 0 && (this.comboTime -= dt) <= 0) {
      const score = Math.max(1, Math.round(this.combo))
      // The combo can be cancelled or rewound before it actually pays out.
      this.credited = Math.max(this.credited, this.pendingAir)
      this.pendingAir = 0
      this.combo = 0
      this.notify('技巧得分  +' + score + ' XP', this.skill, 1.819)
      this.addXP(score)
      this.fx('xp')
    }
    if (this.race) return
    this.discoverStop()
    if (!this.zone && !this.walker) {
      this.zone = enterDrift(d, prev)
      if (this.zone) this.toast.time = 0
    }
    if (this.zone) {
      const result = slideScore(this.zone, d, dt)
      if (result !== 'active') {
        const z = this.zone
        const stunt = stunts.find(s => s.group === 'drifts' && s.i === z.zone)!
        const n = Math.round(z.points)
        const { best, stars } = this.finishStunt(stunt, z.direction, n, result === 'abort')
        if (best) this.addXP(100 + stars * 110)
        if (n > 0 && result === 'done') this.fx('pass')
        this.zone = null
      }
    }
    const vista = nearVista(d, 13.3)
    for (let i = 0; i < landmarks.length; i++) {
      const a = landmarks[i]
      if (!this.save.visited[i] && (a.icon === 'offroad' ? a.pose === vista?.pose : dist(d, a.pose) < 27)) {
        this.save.visited[i] = true
        const count = this.save.visited.filter(Boolean).length
        const bonus = count === landmarks.length ? 1000 : 250
        this.notify(
          '发现 ' + a.name,
          '风景打卡 ' + count + ' / ' + landmarks.length + '  ·  +' + bonus + ' XP',
          3.5
        )
        this.addXP(bonus)
        this.fx('xp')
      }
    }
    for (let i = 0; !this.walker && i < boards.length; i++) {
      if (this.save.boards[i] || dist(d, boards[i]) > 2.72 || d.air > 2.5) continue
      this.save.boards[i] = true
      this.fx('board', boards[i])
      this.notify('奖励牌  +500 XP', this.save.boards.filter(Boolean).length + ' / ' + boards.length + ' 块')
      this.addXP(500)
    }
    for (let i = 0; !this.walker && i < traps.length; i++) {
      const t = traps[i]
      const distance = dist(d, t.pose)
      if (distance > 30) this.traps[i] = 0
      if (this.elapsed < this.traps[i] || distance > 13) continue
      const before = toLocal(t.pose, prev),
        q = toLocal(t.pose, d)
      if (before.along * q.along > 0 || Math.abs(q.side) > 9.79 || this.speed < 10) continue
      const stunt = stunts.find(s => s.group === 'traps' && s.i === i)!
      const { best, stars } = this.finishStunt(stunt, q.along >= before.along ? 1 : -1, this.speed)
      this.traps[i] = this.elapsed + 4
      if (best) this.addXP(80 + stars * 100)
      this.fx('trap', t.pose)
    }
    if (this.nav && (this.navCooldown -= dt) < 0) {
      const nav = this.nav
      const state =
        d.air > 2.2 && stopByPoint.has(nav.point)
          ? 'active'
          : guideStep(nav, d, this.save.explored, p => this.routeTo(p))
      if (state === 'arrived' || state === 'discovered') {
        this.arrived = nav.point
        if (!this.zone && this.toast.time < 0.216)
          this.notify(state === 'discovered' ? '已探索新路段' : '已抵达', nav.label, 1.16)
        this.fx('pass')
        this.nav = null
      } else if (state === 'missed' && nav.plan) {
        this.finishStunt(nav.plan.stunt, nav.plan.direction, 0, true)
      } else if (state === 'lined-up') this.fx('pass')
      this.navCooldown = nav.plan?.approachPath === nav.route ? 0.09 : 0.26
    }
  }
  private saveSnapshot() {
    if (this.recordStep++ % 5 !== 0) return
    const run = this.run
    const locals = this.inEvent ? undefined : new Float32Array(this.locals.length * 6)
    if (locals)
      for (let j = 0; j < this.locals.length; j++) {
        const a = this.locals[j],
          i = 6 * j
        locals[i] = trafficProgress(a)
        locals[i + 1] = a.lane
        locals[i + 2] = a.h
        locals[i + 3] = a.avoid
        locals[i + 4] = a.impulse ?? 0
        locals[i + 5] = a.speed ?? a.v
      }
    this.history.push({
      propTime: this.propTime,
      knocked: this.knocked.size ? Array.from(this.knocked) : undefined,
      climate: this.climate.snapshot(),
      metres: this.save.metres,
      safer: this.safer,
      airToken: this.airToken,
      stuntNav: this.nav?.plan ? { ...this.nav } : undefined,
      zone: this.zone ? { ...this.zone } : null,
      car: { ...this.car },
      journey: this.journey ? { ...this.journey } : null,
      run: run ? { ...run, rivals: run.rivals.map(a => ({ ...a })) } : null,
      locals,
    })
    if (this.history.length > 180) this.history.shift()
  }
  private restoreMoment(dt: number) {
    this.taskProgress = 0
    if (!this.rewind) {
      if (this.trial) this.trial.assisted = true
      this.rewind = true
      this.attempt = null
      this.fx('rewind')
      this.rewindClock = 0.05
      this.toast.time = 0
    }
    this.rewindClock += dt * 2.31
    while (this.rewindClock > 0.049999 && this.history.length) {
      const last = this.history.pop()!
      this.propTime = last.propTime
      this.knocked.clear()
      if (last.knocked) for (const [id, event] of last.knocked) this.knocked.set(id, event)
      this.zone = last.zone
      this.safer = last.safer
      if (this.airToken !== last.airToken && this.airToken <= this.credited && this.car.lastRamp >= 0) {
        // Crossing back over takeoff also rewinds the launch token. Keep the
        // paid token for this pass, without blocking a fresh lap or X retry.
        this.replayLaunch = { ramp: this.car.lastRamp, token: this.airToken, metres: this.save.metres }
      }
      this.airToken = last.airToken
      if (this.rewindPlan && last.stuntNav?.plan === this.rewindPlan) {
        this.guidance = last.stuntNav
        const { stunt, approachPath } = this.rewindPlan
        if (stunt.group === 'traps' && last.stuntNav.route === approachPath) this.traps[stunt.i] = 0
      }
      this.save.metres = last.metres
      Object.assign(this.climate, last.climate)
      this.car = last.car
      this.run = last.run
      if (this.run && this.recording) {
        this.recording.splits.length = Math.min(this.recording.splits.length, this.run.gate)
        this.recording.points.length = Math.min(
          this.recording.points.length,
          (1 + Math.floor(this.run.time * 10 + 0.000001)) * 6
        )
      }
      this.journey = last.journey
      if (last.locals) {
        for (let j = 0; j < this.locals.length; j++) {
          const a = this.locals[j],
            i = 6 * j
          a.s = last.locals[i]
          a.lane = last.locals[i + 1]
          a.h = last.locals[i + 2]
          a.avoid = last.locals[i + 3]
          a.impulse = last.locals[i + 4]
          a.speed = last.locals[i + 5]
          a.braking = a.speed < 0.2
          a.indicator = 0
          const q = a.path.at(a.s, a.lane)
          a.turn = a.h - q.h - (a.direction < 0 ? Math.PI : 0)
          a.x = q.x
          a.z = q.z
        }
        invalidateTraffic(this.locals)
      }
      this.rewindClock -= 0.05
    }
    this.pendingAir = 0
    this.combo = 0
    this.comboTime = 0
    this.navCooldown = 0
  }
  tick(input: Input, dt = STEP) {
    if (this.panel) return
    if (this.intro) {
      if (input.throttle > 0 || input.brake > 0) this.leaveCamp()
      else return
    }
    this.elapsed += dt
    if (this.attempt && this.elapsed > this.attempt.until) this.attempt = null
    this.toast.time = Math.max(0, this.toast.time - dt)
    if (this.parked) {
      const d = this.walker!,
        prev = { x: d.x, z: d.z }
      this.refreshClimate(dt)
      liveTraffic(this.locals, this.parked, this.elapsed, dt, this.save.model, this.propTime, d)
      walk(d, input, this.walkYaw, this.parked, this.save.model, this.map, dt, this.walkOptions)
      this.propTime += dt
      this.checkDiscoveries(prev, dt)
      if (this.save.errand) this.followErrand(dt)
      return
    }
    const race = this.race,
      run = this.run
    const journey = this.journey
    if (journey && journey.count > 0) {
      this.refreshClimate(dt)
      const count = Math.ceil(journey.count)
      journey.count = Math.max(0, journey.count - dt)
      if (!journey.count) this.fx('go')
      else if (count !== Math.ceil(journey.count)) this.fx('tick')
      return
    }
    if (run && run.count > 0) {
      this.refreshClimate(dt)
      const count = Math.ceil(run.count)
      run.count = Math.max(0, run.count - dt)
      this.car.rpm = input.throttle ? 0.664 + Math.sin(this.elapsed * 27) * 0.058 : 0.135
      if (run.count <= 0) {
        this.fx('go')
        run.notice = 0.88
      } else if (count !== Math.ceil(run.count) && count !== 4) this.fx('tick')
      return
    }
    if (this.tour) {
      if (input.throttle || input.brake || input.handbrake || input.steer || input.boost || input.rewind)
        this.endTour()
      else {
        input = tourInput(this.tour, this.car)
        if (this.tour.done) {
          const region = this.tour.region
          if (!region) this.home()
          else {
            this.teleport(gateways[region])
            this.notify('观光结束', REGIONS[region].name + ' · 自由驾驶')
          }
          return
        }
      }
    }
    if (input.rewind && (this.history.length || this.rewind)) {
      this.restoreMoment(dt)
      return
    }
    if (this.rewind) {
      this.rewind = false
      this.rewindClock = 0
      this.fx('click')
    }
    if (!this.tour && (Math.abs(this.car.speed) > 0.4 || this.inEvent)) this.saveSnapshot()
    this.refreshClimate(dt)
    const d = this.car,
      prev = { x: d.x, z: d.z },
      boost = d.boosting,
      wasFlying = d.flight,
      lastGate = run?.gate ?? 0
    d.cargo =
      journey?.id === 0 ? 0.841 : [0, 0.431, 1.13, 1.09, 0.581, 0.858, 0.967, 1.2, 1.04][this.save.charm] || 0
    drive(
      d,
      input,
      this.spec,
      this.map,
      dt,
      !this.inEvent && !this.tour,
      this.climate.wet,
      tideHere(d, this.climate.hour)
    )
    if ((d.x - crater.x) ** 2 + (d.z - crater.z) ** 2 < 185 ** 2) {
      if (this.inEvent) this.reset()
      else {
        const rim = wildPlaces.find(f => f.kind === 'crater')!
        this.teleport({ ...rim.pose, h: rim.pose.h + Math.PI })
        this.notify('已返回火山口观景台', '热区禁止通行 · 沿两侧石标可回到环道')
      }
      return
    }
    if (!wasFlying && d.flight && d.lastRamp >= 0) {
      const prior = this.replayLaunch
      this.airToken =
        prior?.ramp === d.lastRamp && this.save.metres <= prior.metres + 35 ? prior.token : ++this.serial
      this.replayLaunch = undefined
    }
    if (!this.inEvent && !this.tour) {
      const near = liveTraffic(this.locals, d, this.elapsed, dt, this.save.model, this.propTime)
      if (near) this.skillPoints(near * 110, '贴身超车')
    }
    if (run && race) raceStep(race, run, d, prev, dt, this.save.prefs.difficulty, this.save.model)
    if (dist(d, prev) > 0.001) resolveObstacles(d, this.map, this.save.model)
    if (!boost && d.boosting) this.fx('boost')
    if (d.impact > 2.46) this.fx('crash', d, d.impact)
    if (!this.trial) {
      if (!this.tour && !d.flight && dist(d, prev) > 0.009) explore(this.save.explored, d)
      this.save.metres += dist(d, prev)
      this.save.speed = Math.max(this.speed, this.save.speed)
    }
    if (this.arrived && dist(this.arrived, d) > 72) this.arrived = null
    if (
      !this.inEvent &&
      !d.flight &&
      d.y > 0.795 &&
      Math.abs(d.pitch) < 0.512 &&
      Math.abs(d.roll) < 0.421 &&
      d.surface !== 'road' &&
      (!this.safer || dist(this.safer, d) > 5.71) &&
      ground(d.x, d.z) > 0.78
    )
      this.safer = { x: d.x, z: d.z, h: d.h }
    if (d.y < -0.37 || Math.abs(d.x) > EDGE - 10 || Math.abs(d.z) > EDGE - 10) {
      this.reset(true)
      return
    }
    this.propTime += dt
    const moved = displace(this.map.loose, this.knocked, this.propTime, d, this.save.model, this.knockEffect)
    if (moved && !this.inEvent && !this.tour && Math.abs(d.speed) > 8)
      d.nitro = Math.min(1, d.nitro + Math.min(0.045, 0.015 * moved))
    if (journey) {
      const before = journey.found,
        miss = journey.misses
      const status = updateJourney(journey, d, prev, dt)
      if (journey.found > before) this.fx('board', adventures[journey.id].marks[journey.lastMark])
      else if (journey.misses > miss && journey.id === 3) this.fx('cone', d)
      if (status === 'won' || status === 'lost') this.endJourney(status === 'won')
      else if (status === 'reset') this.reset()
      return
    }
    if (!this.tour && !this.trial) this.checkDiscoveries(prev, dt)
    if (!this.inEvent && !this.tour && this.save.errand) this.followErrand(dt)
    if (run && race) {
      if (this.recording) {
        recordGhost(this.recording, d, run.time, run.gate === race.gates.length)
        if (run.gate > lastGate) {
          this.recording.splits[lastGate] = Number(run.time.toFixed(2))
          const pb = this.referenceGhost?.splits[lastGate]
          if (pb && !this.trial) {
            const delta = run.time - pb
            this.notify(
              (delta > 0 ? '落后 ' : '领先 ') + Math.abs(delta).toFixed(2) + ' 秒',
              '与个人纪录对比',
              1.37
            )
          }
        }
      }
      if (run.gate === race.gates.length) this.endRace()
      else if (run.gate > lastGate) this.fx('pass', d)
      else if (run.outside > 7) this.reset()
    }
  }
}
