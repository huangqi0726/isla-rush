import { REGIONS } from '../core/world'
import { landmarks } from '../core/places'
import { carSpecs } from '../game/data'
import { dist, km } from '../core/math'
import type { Simulation } from '../game/sim'
import {
  adventures,
  journeyNames,
  missionText,
  targetLabel,
  rankString,
  charms,
  crownCharm,
  stampCharm,
  challengeGoals,
} from '../game/journeys'
import { canEquip } from '../game/save'
import { btn, ctl, icon, stars } from './icons'

// A set of original linocut-style emblems, shared by the passport, garage and reward reveal.
const drawings = [
  '<path d="M20 59q9 6 19 0t19 0t19 0M25 69q8 4 15 0t16 0t16 0"/><path d="M43 55L33 29l19 16 14-4 9 6-19 6zM33 29l7 19-17 2z" fill="#fff3cf"/><circle cx="64" cy="28" r="7" fill="#ff8057"/>',
  '<path d="M14 67l22-33 9 13 13-22 29 42z" fill="#fff6df"/><path d="M40 54l8-1 9-10 9 8 7-2m-44-2 7 4 7-5M19 74h61"/><path d="M23 21v12m-6-6h12m47 2v10m-5-5h10"/>',
  '<path d="M44 77V58H34a12 12 0 0 1-12-12V35a5 5 0 0 1 10 0v8a5 5 0 0 0 5 5h7V24a7 7 0 1 1 14 0v19h7q4 0 4-6v-9a5 5 0 1 1 10 0v13a12 12 0 0 1-12 12h-9v24z" fill="#8ed0a1"/><path d="M25 76h49M50 26v38"/>',
  '<rect x="24" y="19" width="52" height="52" rx="12" fill="#ffefd7"/><path d="M31 30h38v19H31z" fill="#76e6eb"/><path d="M50 31v17M35 72l-5 7m35-7 5 7M43 58h14"/><circle cx="33" cy="59" r="3"/><circle cx="67" cy="59" r="3"/>',
  '<path d="M46 47v30m-10 0h34M20 58l15-23h-8l13-17 14 17h-7l15 23z" fill="#257659"/><path d="M58 75V59h-9l13-19h-6l10-13 9 13h-5l11 19H69v16z" fill="#fff5d5"/><path d="M15 74h64"/>',
  '<path d="M22 69l-5-36 20 15 13-26 13 26 20-15-5 36z" fill="#ffb835"/><path d="M27 76h46M39 59h22"/>',
  '<path d="M37 76l6-34h14l6 34z" fill="#fff3cf"/><path d="M45 76V65h10v11M24 77h53"/><path d="M50 43L29 30l8-10 13 23 14-21 9 9-23 12 21 12-8 9-13-21-14 21-9-9z" fill="#ff8256"/><circle cx="50" cy="43" r="6" fill="#ffdf79"/>',
  '<path d="M15 70l18-18 9-16h17l9 16 17 18z" fill="#615074"/><path d="M32 53l10-17h17l11 19-13-6-4 8-7-10-3 7z" fill="#ffb528"/><path d="M50 29l-4-8m11 7 6-8M39 32l-7-5M22 76h55"/>',
]
function charmBadge(item: number) {
  const area = REGIONS.find((_, id) => stampCharm(id) === item)
  return `<svg viewBox="0 0 100 100" class="insignia" aria-hidden="true" fill="none" stroke="#392642" stroke-width="3.55" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="50" r="47" fill="#fff5dd"/><circle cx="50" cy="50" r="40" fill="${area?.color ?? '#ffe386'}" stroke-width="2.2"/>${drawings[item - 1]}</svg>`
}
export function insignia(id: number) {
  return charmBadge(stampCharm(id))
}
const storageKey = (id: number) => 'isla.postcard.' + id
const recent: string[] = []
export function getCard(id: number) {
  if (recent[id]) return recent[id]
  try {
    const url = localStorage.getItem(storageKey(id))
    if (url && /^data:image\/jpeg;base64,[0-9a-zA-Z+/=]+$/.test(url)) recent[id] = url
  } catch {
    /* Storage is optional for local files. */
  }
  return recent[id] || ''
}
export function makePostcard(source: HTMLCanvasElement, sim: Simulation, id: number) {
  const canvas = document.createElement('canvas'),
    region = REGIONS[id]
  const ratio = source.width / source.height
  const w = ratio >= 1 ? 1440 : 918,
    h = ratio >= 1 ? Math.round(1440 / Math.min(2.15, ratio)) : Math.round(918 / Math.max(0.575, ratio))
  const margin = 26,
    foot = ratio >= 1 ? 122 : 141
  canvas.width = w + margin * 2
  canvas.height = h + foot + margin
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fff3d7'
  c.fillRect(0, 0, canvas.width, canvas.height)
  // A tall phone or an ultrawide monitor may not have the card's aspect
  // ratio. Trim the excess evenly instead of stretching faces and wheels.
  const scale = Math.max(w / source.width, h / source.height)
  const sw = w / scale,
    sh = h / scale
  c.drawImage(source, (source.width - sw) / 2, (source.height - sh) / 2, sw, sh, margin, margin, w, h)
  const y = h + margin + foot * 0.54
  c.fillStyle = '#2e203a'
  c.font = '900 49px "Noto SC", sans-serif'
  c.textBaseline = 'middle'
  const site = landmarks.find(q => dist(q.pose, sim.car) < 82)
  const name = sim.together
    ? '季遥与' + sim.together.host.name
    : (sim.exposure?.view.name ?? site?.name ?? region.name)
  c.fillText(name, margin + 8, y - 14)
  c.fillStyle = '#7b5151'
  c.font = 'bold 23px "Noto SC", sans-serif'
  c.fillText(
    region.en +
      '   /   ' +
      (sim.together ? region.name : carSpecs[sim.save.model].name) +
      '   ·   ' +
      new Date().toLocaleDateString('zh-CN'),
    margin + 9,
    y + 32
  )
  c.save()
  c.translate(w - 26, y - 2)
  c.rotate(-0.082)
  c.fillStyle = '#382542'
  c.textAlign = 'right'
  c.font = '54px "Racing Sans One",sans-serif'
  c.fillText('ISLA RUSH', 0, 0)
  c.fillStyle = '#f86343'
  c.fillRect(-275, 26, 266, 6)
  c.restore()
  const url = canvas.toDataURL('image/jpeg', 0.893)
  recent[id] = url
  try {
    localStorage.setItem(storageKey(id), url)
    return true
  } catch {
    return false
  }
}
export function showCard(id: number, saved: boolean) {
  return `<section class="postcard-detail"><img alt="${REGIONS[id].name}的明信片" src="${getCard(id)}"><div>${btn('back', 'left', '返回', 'action night')}${btn('downloadcard-' + id, 'save', '下载明信片', 'action primary')}</div>${saved ? '' : '<small>此浏览器无法保存相册，请先下载明信片。</small>'}</section>`
}
export function passport(sim: Simulation, id: number, cover: (id: number) => string) {
  const save = sim.save,
    a = adventures[id],
    area = REGIONS[id],
    count = save.stamps.filter(Boolean).length
  const progress = save.stamps.reduce((sum, v) => sum + v, 0)
  const total = REGIONS.length
  const crown = canEquip(save, crownCharm)
  const row = REGIONS.map(
    (
      r,
      i
    ) => `<button class="chapter ${id === i ? 'chosen' : ''} ${save.stamps[i] ? 'inked' : ''}" style="--tone:${r.color}" data-act="chapter-${i}" aria-label="${r.name}，${journeyNames[i]}，${save.stamps[i] ? save.stamps[i] + ' 星' : '未盖章'}" aria-pressed="${i === id}">
    ${insignia(i)}<span><small>0${i + 1}　${r.name}</small><b>${journeyNames[i]}</b></span>${stars(save.stamps[i])}</button>`
  ).join('')
  const photo = getCard(id)
  const status = save.stamps[id] ? '个人最佳 · ' + rankString(id, save.journeyBest[id]) : '完成挑战，领取邮戳'
  const text = (save.stamps[id] ? '已获得 · ' : '纪念品 · ') + charms[stampCharm(id) - 1]
  return `<section class="logbook" style="${cover(id)}">
    <div class="passport-index">
      <div class="passport-heading"><div><small>ISLA　/　DRIVE CLUB</small><h2>公路护照</h2></div><div class="tally">${icon('book')} ${count} / ${total}</div></div>
      <div class="chapters">${row}</div>
      <footer>${charmBadge(crownCharm)}<div><b>${crown ? '已获群岛金冠' : '集齐前 5 章邮戳，获得群岛金冠'}</b><small>挑战星级　${progress} / ${total * 3}</small></div></footer>
    </div>
    <div class="passport-leaf">
      <div class="postcard-cover">${photo ? '<button data-act="showcard-' + id + '" aria-label="查看我的明信片"><img src="' + photo + '" alt=""></button>' : ''}
        <span>${area.name}　/　${id === 2 ? '自由寻宝' : km(a.path.length)}</span>
        <div class="frank ${save.stamps[id] ? 'received' : ''}">${insignia(id)}</div>
      </div>
      <div class="passport-copy">
        <div class="chapter-kicker">0${id + 1}　/　${area.en}<span>${status}</span></div>
        <h2>${a.name}</h2>
        <p>${missionText[id]}</p>
        <div class="thresholds">${icon('star')}<span>${targetLabel(id)}</span></div>
        <div class="reward-note">${icon('charm')}${text}</div>
      </div>
      <div class="duo">${btn('postroute-' + id, 'route', '导航', 'action quiet')}${btn('journey-' + id, 'play', save.stamps[id] ? '再次挑战' : '开始挑战', 'action primary')}</div>
      <div class="passport-foot">${photo ? '<button data-act="showcard-' + id + '">' + icon('camera') + ' 我的明信片</button>' : '<span>按 F 拍照，制作这座岛的明信片</span>'}<span>${REGIONS.filter((_, k) => getCard(k)).length} / ${total}</span></div>
    </div>${ctl('back', 'close', '返回 Esc', 'dot close passport-close')}</section>`
}
export function keepsakes(sim: Simulation) {
  const save = sim.save
  return `<div class="locker"><div><b>车顶纪念品</b><span>${charms[save.charm - 1] || '无装饰'}</span></div>
  <div class="rack">${['无装饰', ...charms]
    .map((name, i) => {
      const has = canEquip(save, i)
      return `<button data-act="charm-${i}" title="${name}" aria-label="${name}" aria-pressed="${i === save.charm}" ${has ? '' : 'disabled'}>${i ? charmBadge(i) : icon('close')}${has ? '' : icon('lock')}</button>`
    })
    .join('')}</div></div>`
}
export function journeyReport(sim: Simulation) {
  const result = sim.report!,
    id = result.id,
    r = REGIONS[id]
  const next = sim.save.stamps.findIndex((s, i) => !s && i !== id)
  let outcome = '时间到'
  if (result.first && next < 0) outcome = '集齐七岛邮戳！'
  else if (result.crown) outcome = '获得群岛金冠！'
  else if (result.first) outcome = '邮戳到手！'
  else if (result.won) outcome = '挑战完成'
  else if (id === 6 && sim.journey?.heat === 100) outcome = '过热熄火了'
  else if (id === 5 && result.value < 4) outcome = '未能连续穿过 4 环'
  else if (id === 4 && sim.journey?.fuel === 0) outcome = '萤火熄灭了'
  else if (id === 3) outcome = '轻轨先到了'
  else if (id === 1 && result.found < 8) outcome = '还差 ' + (8 - result.found) + ' 道旗门'
  const record = result.best ? '个人新纪录' : result.won ? '已盖章' : '再试一次'
  const tip = result.won
    ? result.first
      ? '已装上' + charms[(result.crown ? crownCharm : stampCharm(id)) - 1] + '，可在车库更换。'
      : '已获得 ' + r.name + ' 邮戳。'
    : missionText[id]
  return `<section class="card results adventure-results" style="--tone:${r.color}">
    <small>${r.name}　/　${adventures[id].name}</small>
    <div class="collect-stamp ${result.won ? 'earned' : ''}">${insignia(id)}</div>
    <h2>${outcome}</h2>
    ${stars(result.stars)}
    <div class="record">${challengeGoals[id]}　${rankString(id, result.value)}　${result.won ? record + '　+' + result.xp + ' XP' : ''}</div>
    <p>${tip}${result.unlocked ? ' 已解锁凌光 X。' : ''}</p>
    <div class="duo">${btn('retry', 'reset', '再来一次', 'action quiet')}${btn('retire', 'play', '继续探索', 'action primary')}</div>
    ${btn('bookafter-' + (next < 0 ? (id + 1) % REGIONS.length : next), 'book', '打开公路护照', 'action quiet wide')}
    </section>`
}
