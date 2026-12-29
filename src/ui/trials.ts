import { timeText } from '../core/math'
import type { Simulation } from '../game/sim'
import { GHOST_LIMIT } from '../game/ghost'
import { btn, icon } from './icons'

export function difference(delta: number) {
  return (delta > 0.004 ? '+' : delta < -0.004 ? '−' : '') + Math.abs(delta).toFixed(2)
}
export function timingCard(sim: Simulation) {
  const trial = sim.trial!,
    result = sim.results!,
    race = sim.race!,
    previous = trial.previous
  const sectors = sim.sectorTimes
  const gaps = sectors.map((time, i) => time - (previous?.sectors[i] ?? time))
  const title = trial.assisted
    ? '练习完赛'
    : result.time > GHOST_LIMIT
      ? '超时完赛'
      : result.best
        ? previous
          ? '刷新个人纪录'
          : '首次计时'
        : '计时完赛'
  const changed = previous ? result.time - previous.time : 0
  const slowest = gaps.indexOf(Math.max(...gaps)),
    fastest = gaps.indexOf(Math.min(...gaps))
  const review = trial.assisted
    ? '本次使用了复位或倒带，保留原纪录。'
    : result.time > GHOST_LIMIT
      ? '本次用时超过 25 分钟，未录制影子。'
      : !previous
        ? '下次使用同一车型时，青色影子将重现这次路线。'
        : gaps[slowest] > 0.004
          ? '第 ' + (slowest + 1) + ' 段比原纪录慢 ' + gaps[slowest].toFixed(2) + ' 秒，下次重点练这一段。'
          : gaps[fastest] < -0.004
            ? '第 ' + (fastest + 1) + ' 段进步最大，快了 ' + Math.abs(gaps[fastest]).toFixed(2) + ' 秒。'
            : '三个分段都追平了原纪录。'
  const block = sectors
    .map((s, i) => {
      const delta = gaps[i]
      return `<div class="sector"><small>第 ${i + 1} 段</small><strong>${timeText(s)}</strong>
       <span class="${delta < -0.004 ? 'ahead' : delta > 0.004 ? 'behind' : ''}">${previous ? difference(delta) + ' s' : '首跑'}</span></div>`
    })
    .join('')
  return `<section class="card results trial-results">
    <small>${race.name}　/　${sim.spec.name}　·　个人计时</small>
    <h2>${title}</h2>
    <div class="time">${timeText(result.time)}</div>
    <div class="record">${previous ? '上次最佳 ' + timeText(previous.time) + '　' + difference(changed) + ' s' : '晴天 · 独立计时'}</div>
    <div class="split-board">${block}</div><p>${review}</p>
    ${sim.personal.memoryOnly ? '<div class="trial-storage">' + icon('clock') + ' 当前环境仅能在本次游玩中保留影子</div>' : ''}
    <div class="duo">${btn('retry', 'reset', '再次计时', 'action primary')}${btn('retire', 'play', '继续探索', 'action quiet')}</div>
  </section>`
}
