import { citizens } from '../core/residents'
import { REGIONS } from '../core/world'
import { stories, errandGoal, currentStage } from '../game/errands'
import { fishSpecies } from '../game/fishing'
import type { Simulation } from '../game/sim'
import { btn, icon } from './icons'
import './conversation.css'

export function conversation(sim: Simulation) {
  const host = citizens[sim.speaker],
    s = sim.save
  const id = host.region,
    story = stories[id],
    area = REGIONS[id],
    task = s.errand,
    active = task?.region === id
  let words = s.favors[id] ? story.again : story.first
  let label = s.favors[id] ? '老朋友' : '初次委托 · 600 XP'
  let primary =
    id === 0
      ? btn('borrow', 'fish', '借竿钓鱼', 'action primary')
      : btn('accept', 'route', s.favors[id] ? '再帮一次' : '接下委托', 'action primary')
  let secondary = btn('story', 'talk', '聊聊这里', 'action')
  let detail = ''
  if (active) {
    const target = errandGoal(s)!
    words = '等你从' + target.name + '回来。' + (currentStage(s)?.tip ?? '')
    label = '委托进行中'
    primary = btn('resumeJob', 'route', '继续导航', 'action primary')
  }
  if (sim.dialogue === 'completed') {
    words = story.thanks
    label = '委托完成'
    primary = btn('back', 'check', '下次见', 'action primary')
  } else if (sim.dialogue === 'story') {
    words = story.story
    label = area.name + '手记'
    secondary = btn('greeting', 'left', '聊回正事', 'action')
  } else if (sim.dialogue === 'switch' && task) {
    words = '你还在帮' + citizens[task.region].name + '忙。接下这份委托，会放弃之前的进度。'
    label = '更换委托'
    primary = btn('resumeJob', 'route', '继续原委托', 'action primary')
    secondary = btn('accept', 'check', '改接这份', 'action')
  } else if (sim.dialogue === 'caught' && sim.fishCatch) {
    const f = sim.fishCatch
    label = f.name + ' · ' + f.cm + ' cm'
    words = f.record
      ? '漂亮！这条' + f.name + '是你的新纪录。下次把饵再往外送一送，试试深水里的大家伙。'
      : story.thanks
  }
  if (id === 0) {
    detail = `<div class="catchbook"><b>码头鱼图鉴　${s.fish.filter(Boolean).length} / ${fishSpecies.length}</b><span>${
      fishSpecies
        .map((f, i) => (s.fish[i] ? f.name + ' ' + s.fish[i] + ' cm' : ''))
        .filter(Boolean)
        .join('　') || '看准浮漂下沉的时机提竿'
    }</span></div>`
  }
  if (sim.dialogue === 'completed' || sim.dialogue === 'caught') {
    detail += `<button type="button" class="chat-bookmark" data-act="page-${id}">${icon('letter')}${s.photos[id] ? '明信片已写好 · 读手记' : '下一步 · 去取景'}${icon('right')}</button>`
  }
  return `<section class="chat-scene" style="--island:${area.color}" aria-label="与${host.name}交谈">
 <div class="chat-script">
  <div class="chat-meta">${icon('pin')}${area.name} <i></i> ${host.job}<button type="button" class="chat-photo" data-act="photo" aria-label="与${host.name}合影 F">${icon('camera')} 合影 <kbd>F</kbd></button></div>
  <header><h2>${host.name}</h2><small>${label}</small></header>
  <p aria-live="polite">${words}</p>
  ${detail}
  <div class="chat-actions">${primary}${secondary}${sim.dialogue === 'completed' ? '' : btn('back', 'close', '告辞', 'action goodbye')}</div>
 </div>
 </section>`
}
