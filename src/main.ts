import { View } from './view/renderer'
import { Session } from './session'
import './ui/style.css'
import './ui/panels.css'
import './ui/exploration.css'
import './ui/world.css'
import './ui/passport.css'

const splash = document.querySelector<HTMLElement>('#loading')!
const progress = splash.querySelector('progress')!
const frame = () =>
  new Promise<void>(resolve => {
    const fallback = window.setTimeout(resolve, 72)
    requestAnimationFrame(() => {
      clearTimeout(fallback)
      resolve()
    })
  })
async function boot() {
  progress.value = 19
  await frame()
  const v = new View(document.querySelector('#world')!)
  const label = splash.querySelector('small')!
  await v.init(async (value, text) => {
    label.textContent = text
    progress.value = value
    await frame()
  })
  progress.value = 83
  const session = new Session(v)
  label.textContent = '正在驶入风屿'
  progress.value = 90
  await frame()
  session.frame(performance.now())
  await frame()
  progress.value = 100
  splash.style.opacity = '0'
  setTimeout(() => splash.remove(), 390)
  console.info('ISLA RUSH · ' + v.backend)
}
boot().catch(e => {
  console.error(e)
  splash.innerHTML =
    '<strong>ISLA <span>RUSH</span></strong><div>场景加载失败，请检查浏览器的图形加速设置</div><small></small><button>重新载入</button>'
  splash.querySelector('small')!.textContent = String(e).slice(0, 198)
  splash.querySelector('button')!.onclick = () => location.reload()
})
