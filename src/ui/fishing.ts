import { fishSpecies, type FishingGame, type FishingPhase } from '../game/fishing'
import type { ControlMode } from '../game/input'
import { icon } from './icons'
import './fishing.css'

const outlines = [
  'M8 11Q13 1 21 5T32 12Q22 25 8 14L1 18 4 12 1 5Z',
  'M8 11Q12 6 19 7L16 4 24 7 33 12Q23 18 8 14L1 18 4 12 1 5Z',
  'M9 12Q15 3 12 1Q24 3 31 12L25 19Q16 24 9 14L3 17V7Z',
  'M8 12Q13 2 23 5Q32 6 31 14Q23 24 10 16L3 18Q1 12 3 7Z',
  'M7 12 18 9 8 1Q18 2 24 9L33 12 21 15 13 20 16 15 6 14 1 20 3 12 1 7Z',
  'M7 11 12 9Q9 3 14 1Q23 1 24 9L28 11 35 10 26 14 17 15 8 13 1 20 4 12 2 4Z',
]
const mark = (i: number) =>
  `<svg viewBox="0 0 36 24" aria-hidden="true"><path fill="currentColor" d="${outlines[i]}"/><circle cx="25" cy="11" r="1.3" fill="#1b243b"/></svg>`
const instructions: Record<FishingPhase, [string, string, string]> = {
  ready: ['向阿岚借竿', '浮漂下沉时提竿，别急着收线。', '抛竿'],
  cast: ['鱼线飞出', '等浮漂落水。', '抛竿中'],
  wait: ['等待咬钩', '看着浮漂，等它沉下去。', '等一等'],
  bite: ['咬钩了！', '趁浮漂还没浮起，马上提竿。', '提竿'],
  reel: ['收线', '游标进入金色区时点按。', '收线'],
  land: ['钓到了！', '慢慢把它拉出水面。', '起鱼中'],
  caught: ['收获', '已记入图鉴', '再抛一次'],
  missed: ['鱼游走了', '下次看到浮漂下沉就提竿。', '再抛一次'],
}
const put = (node: HTMLElement, value: string) => {
  if (node.textContent !== value) node.textContent = value
}

/** Input is delegated to Session, just like all other panels. Build once
 * per visit, retaining the actual buttons and focus across every phase. */
export function makeFishingUI(root: HTMLElement) {
  const panel = document.createElement('section')
  panel.className = 'pier-game'
  panel.setAttribute('aria-label', '风屿码头海钓')
  panel.innerHTML = `
    <div class="pier-ledger">
      <div class="pier-heading"><span>风屿码头</span><small>鱼种 <b></b></small></div>
      <div class="pier-fishes">${fishSpecies.map((f, i) => `<span role="img" style="--species:${f.color}">${mark(i)}</span>`).join('')}</div>
    </div>
    <button type="button" class="pier-exit" data-act="back" aria-label="收竿并返回对话">${icon('close')} 返回 <small></small></button>
    <div class="pier-instrument">
      <div class="pier-info">
        <div class="pier-copy" aria-live="polite"><strong></strong><span></span></div>
        <div class="pier-bite"><i></i></div>
        <div class="pier-reel">
          <div class="pier-track"><i></i><b></b></div>
          <div class="pier-meters"><span>收线 <b></b></span><label>张力 <i></i></label></div>
        </div>
      </div>
      <button type="button" data-act="fish" class="pier-action"><span></span><small></small></button>
    </div>`
  root.replaceChildren(panel)
  const find = (selector: string) => panel.querySelector<HTMLElement>(selector)!
  const count = find('.pier-heading b'),
    icons = Array.from(panel.querySelectorAll<HTMLElement>('.pier-fishes span'))
  const title = find('.pier-copy strong'),
    detail = find('.pier-copy span')
  const go = panel.querySelector<HTMLButtonElement>('.pier-action')!
  const action = find('.pier-action span'),
    key = find('.pier-action small'),
    back = find('.pier-exit small')
  const zone = find('.pier-track i'),
    cursor = find('.pier-track b'),
    bite = find('.pier-bite i')
  const percent = find('.pier-meters b'),
    tension = find('.pier-meters i')
  let priorMode: ControlMode | undefined,
    records = ''
  return {
    update(game: FishingGame, mode: ControlMode = 'keyboard') {
      const { phase, result } = game
      if (panel.dataset.phase !== phase) panel.dataset.phase = phase
      if (mode !== priorMode) {
        put(key, mode === 'gamepad' ? 'A' : mode === 'keyboard' ? '空格' : '')
        put(back, mode === 'gamepad' ? 'B' : mode === 'keyboard' ? 'Esc' : '')
        priorMode = mode
      }
      if (records !== game.records.join(',')) {
        records = game.records.join(',')
        put(count, game.count + ' / ' + fishSpecies.length)
        icons.forEach((item, i) => {
          const cm = game.records[i]
          item.classList.toggle('caught', cm > 0)
          item.title = cm ? `${fishSpecies[i].name} · ${cm} cm` : '尚未钓到'
          item.setAttribute('aria-label', item.title)
        })
      }
      let [head, hint, label] = instructions[phase]
      if (phase === 'wait' && game.flash > 0) hint = '只是试饵，等浮漂下沉。'
      if (phase === 'bite') bite.style.transform = `scaleX(${1 - game.age / game.biteTime})`
      if (phase === 'reel') {
        zone.style.left = (game.centre - game.radius) * 100 + '%'
        zone.style.width = game.radius * 200 + '%'
        cursor.style.left = game.cursor * 100 + '%'
        tension.style.setProperty('--pull', String(game.tension))
        tension.classList.toggle('strained', game.tension > 0.679)
        put(percent, Math.round(game.progress * 100) + '%')
        head =
          game.flash > 0
            ? game.feedback === 'slack'
              ? '慢一点'
              : game.feedback === 'perfect'
                ? '正中！'
                : '稳住了'
            : game.inZone
              ? '现在收线！'
              : '看准时机'
        hint = '白线进入金色区时点按收线。'
      }
      if (phase === 'missed' && game.feedback === 'snap') {
        head = '鱼线绷断了'
        hint = '等白线进入金色区再收线。'
      }
      if (phase === 'caught' && result) {
        head = `${result.name}　${result.cm} cm`
        hint =
          (result.first ? '新鱼种' : result.record ? '刷新纪录' : '本次收获') + '　·　最长 ' + result.best + ' cm'
      }
      put(title, head)
      put(detail, hint)
      put(action, label)
      go.disabled = phase === 'cast' || phase === 'land'
      go.classList.toggle('strike', phase === 'bite' || (phase === 'reel' && game.inZone))
    },
    hide() {
      panel.remove()
    },
  }
}
