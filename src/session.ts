import { DoorApproach } from './game/approach-door'
import { Boarding } from './view/boarding'
import { Motion } from './view/motion'
import { captureTrip, availableTrip, resumeTrip } from './game/resume'
import type { View } from './view/renderer'
import { Simulation, STEP } from './game/sim'
import { REGIONS, regionAt } from './core/world'
import { adventures, outposts } from './game/journeys'
import { getCard, makePostcard } from './ui/journal'
import { canEquip, nextCarModel, openSave } from './game/save'
import { AudioEngine } from './game/audio'
import { Controls, drivingAction, padShortcut, resultAction } from './game/input'
import { Hud } from './ui/hud'
import { timeNames, paceNames, weatherNames } from './game/climate'
import { Panels, cameraNames } from './ui/panels'
import { RoadLights } from './view/lights'
import { Actors } from './view/actors'
import { CameraRig } from './view/camera'
import { cockpit } from './view/cockpit'
import { Fishing } from './view/fishing'
import { makeFishingUI } from './ui/fishing'
import { inFrame } from './view/picture'
import { applyWrap } from './game/gallery'
import { panoramas } from './core/panorama'
import { Course } from './view/course'
import { races } from './game/data'
import { angle, clamp } from './core/math'

export class Session {
  sim: Simulation
  hud = new Hud()
  audio = new AudioEngine()
  controls: Controls
  panels: Panels
  private stampPhoto = false
  actors: Actors
  camera: CameraRig
  private fishing: Fishing
  private angling?: ReturnType<typeof makeFishingUI>
  private cabin: ReturnType<typeof cockpit>
  course: Course
  lights: RoadLights
  elapsed = 0
  accumulator = 0
  private motion = new Motion()
  private boarding?: Boarding
  private approaching?: DoorApproach
  last = 0
  lastPaint = 0
  lastSave = 0
  capture = false
  private lastRefresh = 0
  constructor(public view: View) {
    const storage = openSave()
    this.fishing = new Fishing(view.scene, view.camera)
    const sim = (this.sim = new Simulation(storage.data, view.scenery.map))
    this.hud.saveStatus(storage.status)
    void sim.personal.load()
    const prefs = sim.save.prefs
    this.actors = new Actors(view.scene, sim, view.scenery, view.camera)
    this.cabin = cockpit(view.scene, view.camera)
    this.camera = new CameraRig(view.camera, (this.controls = new Controls(view.canvas)))
    this.course = new Course(view.scene)
    this.lights = new RoadLights(view.scene, view.scenery.lanterns)
    this.panels = new Panels(sim, this.hud, view)
    view.configure(prefs.quality)
    view.sky.climate = sim.climate
    const c = this.controls,
      a = this.audio
    sim.fx = (cue, p, strength) => {
      a.cue(cue, strength, sim.car)
      if (cue === 'cone' && p && 'looseId' in p && typeof p.looseId === 'number') {
        const knock = sim.knocked.get(p.looseId)
        if (knock) this.actors.fx.scatter(knock)
      }
      if (p && ['crash', 'board', 'win'].includes(cue)) this.actors.fx.fragment(p, cue, sim.save.model)
      if (cue === 'trap') this.hud.flash()
    }
    sim.persist = () => {
      if (!sim.intro && !sim.inEvent && !sim.tour && !sim.rewind && !sim.nav?.plan) sim.save.trip = captureTrip(sim)
      storage.persist(sim.save)
      this.hud.saveStatus(storage.status)
    }
    let onFoot = !!sim.walker
    sim.onChange = () => {
      this.approaching = undefined
      if (sim.panel || this.boarding?.cut !== sim.cameraCut) this.boarding = undefined
      if (onFoot !== !!sim.walker) {
        onFoot = !!sim.walker
        c.changeVehicleMode(onFoot)
      }
      if (sim.panel !== 'fishing' && this.angling) {
        this.fishing.hide()
        this.angling.hide()
        this.angling = undefined
      }
      this.hud.update(sim, performance.now(), c.mode, c.runLatched)
      this.panels.draw()
      if (sim.panel === 'fishing') this.angling ??= makeFishingUI(this.hud.overlay)
      c.resetOrbit()
      this.lastPaint = 0
      if (sim.panel) c.clear()
      if (
        (sim.panel === 'results' && (!sim.trial || sim.results?.best)) ||
        (sim.panel === 'report' && sim.report?.won)
      )
        this.actors.fx.fragment(sim.car, 'win')
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
    }
    c.onAction = key => this.key(key)
    c.canFreeLook = () => sim.driving
    c.onFoot = () => !!sim.walker && sim.driving
    c.onFreeLook = enabled => {
      if (!sim.driving) return
      if (enabled)
        sim.notify(
          '自由视角',
          sim.walker ? '移动鼠标环视  ·  C 回正  ·  L 释放鼠标' : '移动鼠标环视  ·  L 或 Esc 回正',
          2.2
        )
      else if (sim.toast.title === '自由视角') sim.toast.time = 0
    }
    c.onPadAction = key => {
      const confirm = key === 'ShiftLeft'
      if (sim.panel === 'fishing' && confirm) {
        this.act('fish')
        return true
      }
      if (sim.panel) {
        if (key === 'Space' || key === 'Escape') {
          this.act('back')
          return true
        }
        if (
          (sim.panel === 'diary' && key === 'KeyN') ||
          (sim.panel === 'photo' && (sim.walker || sim.together) && key === 'KeyC')
        ) {
          this.key(key)
          return true
        }
        if (sim.panel === 'garage' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
          this.key(key)
          return true
        }
        const buttons = Array.from(
          this.hud.overlay.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
        ).filter(b => b.getClientRects().length)
        const focus = buttons.findIndex(b => b === document.activeElement)
        if (key.startsWith('Arrow') && buttons.length) {
          const dir = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1
          const next =
            focus < 0 ? (dir > 0 ? 0 : buttons.length - 1) : (focus + dir + buttons.length) % buttons.length
          buttons[next].focus()
        } else if (confirm) {
          if (focus >= 0) buttons[focus].click()
          else this.key('Enter')
        }
        return true
      }
      if (key === 'KeyR' && sim.intro && sim.save.trip) {
        this.act('continueTrip')
        return true
      }
      if (key === 'KeyQ' && sim.intro) {
        this.act('sprint')
        return true
      }
      if (confirm && sim.intro) {
        this.act('drive')
        return true
      }
      const action = padShortcut(sim, key)
      if (action) {
        this.act(action)
        return true
      }
      this.key(key)
    }
    c.onGesture = () => a.unlock(prefs.sound, prefs.music)
    c.onZoom = () => sim.panel === 'photo' || sim.panel === 'garage'
    c.onBlur = () => {
      if (sim.driving && (sim.inEvent || sim.tour || Math.abs(sim.car.speed) > 2)) sim.open('pause')
      sim.persist()
    }
    document.addEventListener('visibilitychange', () => {
      a.muteOnHide()
      this.last = performance.now()
    })
    window.addEventListener('pagehide', () => {
      sim.persist()
    })
    this.hud.root.addEventListener('click', event => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-act]') : null
      const name = button?.dataset.act
      if (name) {
        event.preventDefault()
        this.act(name)
        if (event.detail > 0 || !button?.closest('.garage-card')) button?.blur()
      } else if (event.target === this.hud.overlay && sim.panel !== 'results') sim.back()
    })
    window.addEventListener('resize', () => {
      this.lastPaint = 0
    })
    // Some embedded windows stop scheduling regular animation callbacks even while focused.
    // Only supplement an active drive. Never continue a race in a hidden or unfocused tab.
    window.setInterval(() => {
      const now = performance.now()
      if (
        this.lastRefresh &&
        now - this.lastRefresh > 148 &&
        document.hasFocus() &&
        !document.hidden &&
        sim.driving
      ) {
        this.draw(now)
      }
    }, 1000 / 30)
  }
  key(code: string) {
    const s = this.sim,
      pan = s.panel
    if (code === 'Escape' || code === 'KeyP') {
      if (pan === 'diary' && this.hud.overlay.querySelector('.return-note')) this.act('pages')
      else s.back()
      return
    }
    if (pan === 'fishing') {
      if (code === 'Space' || code === 'Enter' || code === 'KeyE') this.act('fish')
      return
    }
    if (pan === 'chat' && code === 'KeyN') {
      this.act('page-' + s.speaker)
      return
    }
    if (pan === 'chat' && (code === 'KeyE' || code === 'Enter')) {
      this.hud.overlay.querySelector<HTMLButtonElement>('.chat-actions .primary')?.click()
      return
    }
    if (code === 'KeyV') {
      this.act('sound')
      return
    }
    if (code === 'KeyN' && !s.inEvent && (!pan || pan === 'diary')) {
      this.act(pan ? 'back' : 'diary')
      return
    }
    if (code === 'KeyY' && s.driving) {
      this.act('walk')
      return
    }
    if (code === 'KeyB' && !s.inEvent && (pan === null || pan === 'passport')) {
      this.act(pan ? 'back' : 'passport')
      return
    }
    if (code === 'KeyM' && !s.inEvent && (pan === null || pan === 'map')) {
      this.act(pan ? 'back' : 'map')
      return
    }
    if (code === 'KeyG' && !s.inEvent && (pan === null || pan === 'garage')) {
      this.act(pan ? 'back' : 'garage')
      return
    }
    if (code === 'KeyT' && !s.inEvent && !pan) {
      this.act('tour')
      return
    }
    if (code === 'KeyF' && (pan === null || pan === 'photo' || pan === 'chat')) {
      this.act(pan === 'photo' ? 'back' : 'photo')
      return
    }
    if (pan) {
      if (pan === 'photo' && code === 'KeyC' && (s.walker || s.together)) {
        this.act(s.together ? 'pose' : 'portrait')
        return
      }
      if (pan === 'photo' && code === 'KeyE' && s.photoPortrait) {
        this.act('pose')
        return
      }
      if (pan === 'diary' && (code === 'Enter' || code === 'KeyE')) {
        this.act(this.panels.followChapter())
        return
      }
      if (pan === 'diary' && code.startsWith('Arrow')) {
        const dir = code === 'ArrowRight' || code === 'ArrowDown' ? 1 : -1
        this.panels.diaryPage((this.panels.diaryIndex + dir + REGIONS.length) % REGIONS.length)
        return
      }
      if (pan === 'passport' && code.startsWith('Arrow')) {
        const delta = code === 'ArrowRight' || code === 'ArrowDown' ? 1 : -1
        this.panels.passport((this.panels.chapter + delta + REGIONS.length) % REGIONS.length)
        return
      }
      if (pan === 'map' && code.startsWith('Arrow')) {
        this.panels.stepMap(
          code === 'ArrowDown' || code === 'ArrowRight' ? 1 : -1,
          code === 'ArrowLeft' || code === 'ArrowRight'
        )
        return
      }
      if (pan === 'garage' && (code === 'ArrowLeft' || code === 'ArrowRight')) {
        this.act('car-' + nextCarModel(s.save, code === 'ArrowRight' ? 1 : -1))
        return
      }
      if (code === 'Enter' && pan === 'map' && s.prevPanel === 'diary' && !this.hud.atlas.overview) {
        const choice = this.hud.overlay.querySelector<HTMLButtonElement>('.map-actions .primary')
        if (choice) {
          choice.click()
          return
        }
      }
      if (code === 'Enter') {
        const action =
          pan === 'passport'
            ? 'journey-' + this.panels.chapter
            : pan === 'postcard'
              ? 'downloadcard-' + this.panels.cardRegion
              : pan === 'report'
                ? s.report?.won
                  ? 'retire'
                  : 'retry'
                : pan === 'results'
                  ? resultAction(s)
                  : pan === 'map'
                    ? this.hud.atlas.overview
                      ? 'area-' + this.hud.atlas.region
                      : this.hud.atlas.selection < 0
                        ? 'nav'
                        : 'start'
                    : pan === 'garage'
                      ? s.prevPanel === 'map'
                        ? 'back'
                        : 'drive'
                      : pan === 'photo'
                        ? 'save-photo'
                        : 'back'
        this.act(action)
      }
      return
    }
    if (s.intro) {
      if (['Enter', 'Space', 'KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(code)) this.act('drive')
      if (code === 'KeyE') this.act('sprint')
      if (code === 'KeyJ' && s.save.trip) this.act('continueTrip')
      return
    }
    if (code === 'KeyR') s.reset()
    if (code === 'KeyX') s.retryStunt()
    if (code === 'KeyH' && !s.walker) this.act('horn')
    if (code === 'KeyC') this.act('camera')
    if (code === 'KeyE' || code === 'Enter') {
      const action = drivingAction(s)
      if (action) this.act(action)
    }
  }
  private changeSeat() {
    const sim = this.sim
    const previous = sim.walker,
      active = this.boarding
    if (sim.toggleWalk()) {
      const outside = previous ?? sim.walker!
      this.boarding = new Boarding(sim, !previous, outside, this.view.camera, active)
    }
  }
  act(action: string) {
    const sim = this.sim,
      p = sim.save.prefs,
      pan = this.panels
    const [k, value] = action.split('-')
    const n = Number(value)
    const preview = sim.preview
    if (k !== 'horn' && k !== 'fish' && k !== 'walk') this.audio.cue('click')
    switch (k) {
      case 'walk': {
        if (this.approaching) {
          this.approaching = undefined
          break
        }
        this.approaching = this.boarding ? undefined : DoorApproach.plan(sim)
        if (this.approaching) this.controls.changeVehicleMode(false)
        else this.changeSeat()
        break
      }
      case 'diary':
        if (!sim.inEvent) pan.diaryPage()
        break
      case 'reply':
        pan.letter()
        break
      case 'pages':
        pan.diaryPage(pan.diaryIndex)
        break
      case 'page':
        pan.diaryPage(n)
        break
      case 'meetpage':
      case 'shotpage':
        pan.diaryMap(n, k === 'shotpage')
        break
      case 'chat':
        sim.talk()
        break
      case 'greeting':
      case 'story':
        sim.dialogue = k === 'greeting' ? 'hello' : 'story'
        pan.draw()
        break
      case 'accept':
        sim.acceptErrand()
        if (sim.panel === 'chat') pan.draw()
        break
      case 'resumeJob':
        sim.resumeErrand()
        break
      case 'horn':
        if (sim.walker) return
        this.audio.cue('horn')
        sim.errandSignal('horn')
        return
      case 'borrow':
        if (sim.panel === 'chat' && sim.speaker === 0) {
          sim.open('fishing', 'chat')
        }
        break
      case 'fish':
        if (sim.panel === 'fishing') this.fishing.press()
        return
      case 'passport':
      case 'post':
        if (!sim.inEvent) {
          pan.chapter = k === 'post' ? n : regionAt(sim.car.x, sim.car.z)
          sim.open('passport', sim.panel)
        }
        break
      case 'bookafter':
        sim.finishFree()
        pan.chapter = n
        sim.open('passport')
        break
      case 'chapter':
        pan.passport(n)
        break
      case 'journey':
        sim.startJourney(n)
        break
      case 'bank':
        if (drivingAction(sim) === 'bank') sim.bankTreasure()
        break
      case 'postroute':
        sim.setWaypoint(outposts[n], adventures[n].name)
        break
      case 'charm':
        if (!canEquip(sim.save, n) || n === sim.save.charm) return
        sim.save.charm = n
        pan.syncGarage()
        break
      case 'continueTrip': {
        if (sim.intro && !sim.panel) {
          const trip = availableTrip(sim)
          if (trip) resumeTrip(sim, trip)
        }
        break
      }
      case 'sprint':
        if (sim.intro && !sim.panel) sim.startRace(0)
        break
      case 'drive':
        if (sim.intro) sim.leaveCamp()
        else sim.open(null)
        break
      case 'garage':
        if (!sim.inEvent) {
          if (sim.tour) sim.endTour()
          const from = sim.panel
          if (sim.parked) sim.board()
          sim.open('garage', from)
        }
        break
      case 'tour':
        if (sim.tour && !value) {
          sim.endTour()
          sim.open(null)
        } else sim.startTour(value ? n : undefined)
        break
      case 'wild':
      case 'events':
      case 'stunts':
      case 'stops':
      case 'scenes':
        pan.switchMap(k)
        break
      case 'cruise':
        pan.travel(false, false, true)
        break
      case 'landmark':
        pan.mark(n)
        break
      case 'vista':
      case 'friend':
        pan.feature(k === 'vista', n)
        break
      case 'world':
        pan.world()
        break
      case 'discover':
        pan.newRoad(n)
        break
      case 'area':
        pan.area(n)
        break
      case 'jump':
      case 'route':
        pan.enter(n, k === 'route')
        break
      case 'map':
        if (!sim.inEvent) pan.startMap()
        break
      case 'pause':
        sim.open('pause')
        break
      case 'settings':
        sim.open('settings', sim.panel)
        break
      case 'back':
        sim.back()
        break
      case 'help':
        sim.open('help', sim.panel)
        break
      case 'home':
        sim.persist()
        sim.home()
        break
      case 'photo':
        sim.open('photo', sim.panel)
        break
      case 'pose':
        if (sim.panel === 'photo' && sim.photoPortrait) {
          sim.photoPose = (sim.photoPose + 1) % 3
          pan.photo()
        }
        break
      case 'portrait':
        if (sim.panel === 'photo' && sim.walker && !sim.together) {
          sim.photoPortrait = !sim.photoPortrait
          this.controls.resetOrbit()
          pan.photo()
        }
        break
      case 'compose':
        sim.photoPortrait = false
        this.controls.resetOrbit()
        if (sim.exposure) {
          sim.exposure.light = sim.exposure.view.camera.light
          sim.exposure.weather = 1
          sim.refreshClimate()
          pan.photo()
        }
        break
      case 'showcard':
        pan.cardRegion = n
        sim.open('postcard', 'passport')
        break
      case 'downloadcard': {
        const link = document.createElement('a')
        link.href = getCard(n)
        link.download = 'ISLA-' + REGIONS[n].en + '-' + Date.now() + '.jpg'
        link.click()
        break
      }
      case 'postcard':
      case 'save':
        this.stampPhoto = k === 'postcard'
        this.capture = true
        break
      case 'time':
        if (sim.together) sim.together.studioTime = true
        if (preview) preview.light = (preview.light + 1) % timeNames.length
        else if (sim.journey) sim.journey.light = (sim.journey.light + 1) % timeNames.length
        else p.light = (p.light + 1) % timeNames.length
        sim.refreshClimate()
        pan.photo()
        break
      case 'weather':
        if (preview) preview.weather = (preview.weather + 1) % weatherNames.length
        else p.weather = (p.weather + 1) % weatherNames.length
        sim.refreshClimate()
        pan.photo()
        break
      case 'sound':
        p.sound = !p.sound
        this.audio.unlock(p.sound, p.music)
        if (sim.panel === 'settings') pan.settings()
        break
      case 'near':
        if (drivingAction(sim) === 'chat') {
          sim.talk()
          break
        }
        if (drivingAction(sim) === 'horn') {
          this.act('horn')
          break
        }
        if (drivingAction(sim) === 'photo') {
          this.act('photo')
          break
        }
        if (drivingAction(sim) !== 'near') break
        if (sim.nearPost >= 0) {
          pan.chapter = sim.nearPost
          sim.open('passport')
        } else if (sim.near >= 0) sim.startRace(sim.near)
        break
      case 'trial':
        sim.startRace(this.hud.atlas.selection, true)
        break
      case 'start':
        sim.startRace(this.hud.atlas.selection)
        break
      case 'pick':
        pan.select(n)
        break
      case 'clear':
        sim.nav = null
        pan.draw()
        break
      case 'retryStunt':
        sim.retryStunt()
        break
      case 'trail':
      case 'reverse':
      case 'nav':
      case 'travel':
        pan.travel(k === 'nav', k === 'reverse' || (k === 'trail' && n === 1))
        break
      case 'retry':
        sim.retry()
        break
      case 'retire':
        sim.finishFree()
        break
      case 'nextRace':
        if (sim.race) sim.startRace((races.indexOf(sim.race) + 1) % races.length)
        break
      case 'car':
        if (!sim.swapCar(n)) return
        pan.syncGarage()
        this.lastPaint = 0
        return // swapCar already persisted the selection.
      case 'paint':
        if (sim.save.paints[sim.save.model] === n && !sim.save.wraps[sim.save.model]) return
        sim.save.paints[sim.save.model] = n
        sim.save.wraps[sim.save.model] = 0
        pan.syncGarage()
        break
      case 'wrap':
        if (n && !sim.save.photos[n - 1]) {
          const name = this.hud.overlay.querySelector('.paint-name')
          if (name && panoramas[n - 1]) name.textContent = '拍摄' + panoramas[n - 1].name
          return
        }
        if (!applyWrap(sim.save, n)) return
        pan.syncGarage()
        break
      case 'camera':
        if (sim.walker) {
          this.controls.resetOrbit()
          sim.walkYaw = sim.walker.h
          sim.walkTilt = 0.18
          break
        }
        p.camera = (p.camera + 1) % cameraNames.length
        this.controls.resetOrbit()
        sim.notify(cameraNames[p.camera] + '视角', '', 1.11)
        break
      case 'reset':
        sim.reset()
        break
      case 'full':
        void (
          document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
        ).catch(() => {
          const status = document.querySelector('.backend')
          if (status) status.textContent = '浏览器未允许全屏，可按 F11 切换'
        })
        break
      case 'toggle': {
        const key = value as 'sound' | 'music' | 'guide'
        p[key] = !p[key]
        this.audio.unlock(p.sound, p.music)
        pan.settings()
        break
      }
      case 'next':
      case 'prev': {
        const key = value as 'camera' | 'difficulty' | 'quality' | 'light' | 'flow' | 'weather'
        const count =
          key === 'weather'
            ? weatherNames.length
            : key === 'flow'
              ? paceNames.length
              : key === 'camera'
                ? cameraNames.length
                : key === 'light'
                  ? timeNames.length
                  : 3
        p[key] = (p[key] + (k === 'next' ? 1 : count - 1)) % count
        this.view.configure(p.quality)
        if (key === 'light' && sim.journey) sim.journey.light = p.light
        sim.refreshClimate()
        pan.settings()
        break
      }
    }
    this.lastPaint = 0
    sim.persist()
  }
  frame = (now: number) => {
    this.lastRefresh = performance.now()
    requestAnimationFrame(this.frame)
    // Keep the browser's presentation clock, even after an expensive frame.
    this.draw(now)
  }
  private draw(now: number) {
    if (document.hidden || now - this.lastPaint < 4) return
    const sim = this.sim,
      controls = this.controls,
      panel = sim.panel
    const interactive = panel === 'chat' || panel === 'fishing' || panel === 'diary'
    const throttle =
      interactive ||
      sim.intro ||
      panel === 'garage' ||
      panel === 'photo' ||
      panel === 'results' ||
      panel === 'report'
    if (
      !this.capture &&
      this.lastPaint &&
      now - this.lastPaint < (panel && !throttle ? 85 : throttle ? 1000 / 45 : 0)
    )
      return
    const dt = this.last ? clamp((now - this.last) * 0.001, 0, 0.091) : STEP
    this.last = now
    this.lastPaint = now
    const input = controls.poll(dt)
    if (sim.walker && sim.driving) {
      sim.walkYaw = angle(sim.walkYaw + controls.orbit)
      sim.walkTilt = clamp(sim.walkTilt + controls.elevation, -0.09, 1.016)
      controls.orbit = controls.elevation = 0
    }
    this.accumulator += dt
    while (this.accumulator >= STEP) {
      if (this.accumulator < STEP * 2) this.motion.capture(sim)
      let movement = input
      if (this.approaching) {
        const instruction = this.approaching.control(sim, input, STEP)
        if (typeof instruction === 'string') {
          this.approaching = undefined
          if (instruction === 'ready') this.changeSeat()
        } else movement = instruction
      }
      sim.tick(movement)
      this.accumulator -= STEP
    }
    this.elapsed += dt
    if (sim.elapsed - this.lastSave > 7.38) {
      this.lastSave = sim.elapsed
      sim.persist()
    }
    const motion = sim.panel && sim.panel !== 'results' && sim.panel !== 'report' && !interactive ? 0 : dt
    this.view.frameBudget(dt, sim.driving && !sim.rewind && !this.capture)
    const frame = this.motion.sample(sim, this.accumulator / STEP)
    this.camera.update(frame, dt)
    if (this.boarding) {
      if (this.boarding.advance(dt, input, sim, (kind, cue) => this.audio.door(kind, cue))) {
        this.camera.cockpitActive = this.boarding.camera(this.view.camera, frame, this.camera.cockpitActive)
      } else this.boarding = undefined
    }
    if (sim.panel === 'fishing') {
      const caught = this.fishing.update(dt, sim)
      if (caught) sim.landFish(caught)
      this.angling?.update(this.fishing.game, controls.mode)
    }
    this.actors.update(frame, motion, this.camera.cockpitActive, this.boarding)
    this.cabin.update(
      frame,
      motion,
      this.camera.cockpitActive,
      this.camera.cockpitYaw,
      this.camera.cockpitPitch,
      this.boarding?.cabinOffset
    )
    this.course.update(frame)
    this.lights.update(this.view.camera, frame, motion)
    this.hud.update(sim, now, controls.mode, controls.runLatched)
    this.audio.update(sim, this.view.scenery.metro.trains, this.view.camera.quaternion)
    this.view.portrait =
      sim.intro || panel === 'garage' || panel === 'photo' || panel === 'results' || panel === 'report'
    this.view.scenicPhoto = (!!sim.exposure && !sim.photoPortrait) || sim.panel === 'fishing'
    this.view.cockpit = this.camera.cockpitActive
    this.view.rush = this.view.portrait ? 0 : clamp((Math.abs(sim.car.speed) - 45) / 53 + this.camera.boost * 0.547)
    this.view.draw(frame.together?.center ?? frame.car, frame.together?.y ?? frame.car.y, motion)
    if (sim.panel === 'photo' && sim.exposure) this.panels.frameHint(inFrame(this.view.camera, sim.exposure.view))
    if (this.capture) {
      this.capture = false
      if (sim.panel !== 'photo') return
      if (sim.exposure && inFrame(this.view.camera, sim.exposure.view)) sim.recordView(sim.exposure.view)
      sim.errandSignal('photo')
      if (this.stampPhoto) {
        this.stampPhoto = false
        const id = regionAt(sim.car.x, sim.car.z)
        this.panels.cardRegion = id
        this.panels.stored = makePostcard(this.view.canvas, sim, id)
        sim.open('postcard', 'photo')
        return
      }
      this.view.canvas.toBlob(blob => {
        if (!blob) return
        const a = document.createElement('a')
        a.download = 'ISLA-RUSH-' + Date.now() + '.png'
        a.href = URL.createObjectURL(blob)
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1200)
      }, 'image/png')
      this.hud.flash()
    }
  }
}
