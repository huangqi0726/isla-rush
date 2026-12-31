import { REGIONS } from '../core/world'
import { panoramas } from '../core/panorama'
import { citizens } from '../core/residents'
import { stories } from '../game/errands'
import { liveries } from '../game/gallery'
import type { SaveData } from '../game/save'
import { ctl, icon } from './icons'
import { finishedPages, hasReturnLetter, messages } from '../game/letters'
import './diary.css'

export function reply() {
  return `<article class="diary-sheet return-note">
  <header class="driver-name">${icon('pelican')}<div><small>WIND ISLE　/　07</small><h2>妈妈的回信</h2></div>${ctl('pages', 'close', '收起回信', 'dot close')}</header>
  <div class="writing"><p>儿子，</p>
  <p>七张都收到了。我照着从前送信的顺序，把它们贴在了冰箱上。</p>
  <p>你小时候一上车就睡。每次到了海边，我得把车开得慢一点，再慢一点，等你醒来。</p>
  <p>这次换我坐副驾。周五傍晚，老码头见。记得多借一支鱼竿。</p>
  <p class="signature">妈妈</p></div>
  <button class="action primary wide" data-act="pages">${icon('book')}翻回手记</button>
 </article>`
}

export function diary(s: SaveData, id: number) {
  const person = citizens[id],
    region = REGIONS[id],
    scene = panoramas[id]
  const done = s.photos[id] && s.favors[id],
    count = finishedPages(s)
  const chapter = messages[id]
  const tab = REGIONS.map(
    (r, i) =>
      `<button type="button" data-act="page-${i}" aria-label="${r.name}手记" aria-pressed="${id === i}" class="${s.photos[i] && s.favors[i] ? 'written' : ''}">${s.photos[i] && s.favors[i] ? icon('check') : '0' + (i + 1)}</button>`
  ).join('')
  const progress = s.errand?.region === id
  const share = (text: string, caption: string, complete: boolean, act: string, symbol: string) =>
    `<button type="button" class="diary-choice" data-act="${act}">${icon(symbol)}<span><small>${caption}</small><b>${text}</b></span>${icon(complete ? 'check' : 'right')}</button>`
  return `<section class="diary-sheet" style="--tone:${region.color}">
   <div class="driver-name">${icon('pelican')}<span><small>ISLA RUSH　/　DRIVER 01</small><h2>季遥</h2></span>${ctl('back', 'close', '返回 Esc', 'dot close')}</div>
   <p class="biography">28 岁 · 拉力车手　休赛期，他带着母亲手绘的旧邮路图回到风屿。小时候坐在邮车副驾上看过的风景，他想亲自拍给母亲。</p>
   <div class="diary-label"><b>写给妈妈的七张明信片</b><span>${count} / 7</span></div>
   <nav class="diary-tabs" aria-label="七岛故事">${tab}</nav>
   <div class="diary-body">
    <small>${region.name}　/　${done ? '已写好' : '途中'}</small>
    <h3>${chapter[0]}</h3><p>${chapter[done ? 2 : 1]}</p>
    ${count === 7 ? '<p class="valediction">妈，这回换我开车。副驾给你留着。　—— 季遥</p>' : ''}
    <div class="diary-choices">
      ${share(person.name + ' · ' + person.job, progress ? '继续委托' : stories[id].title, s.favors[id], progress ? 'resumeJob' : 'meetpage-' + id, id === 0 ? 'fish' : 'talk')}
      ${share(scene.name, (s.photos[id] ? '已获得' : '取景涂装') + ' · ' + liveries[id].name, s.photos[id], 'shotpage-' + id, 'camera')}
    </div>
   </div>
   <footer>${hasReturnLetter(s) ? '<button class="read-letter" data-act="reply">' + icon('letter') + '读妈妈的回信' + icon('right') + '</button>' : done ? '再翻一页，看看下一座岛。' : '帮岛民完成一件事，拍下当地风景，写完这一页。'}</footer>
 </section>`
}
