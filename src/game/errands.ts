import { citizens } from '../core/residents'
import { waystops } from '../core/living-sites'
import { dist, type Point } from '../core/math'
import type { Driver } from './drive'
import type { SaveData } from './save'

export type Objective = 'horn' | 'measure' | 'rest' | 'collect' | 'quiet' | 'photo' | 'sample' | 'deliver'
function stage(key: string, action: Objective, tip: string, done: string) {
  const stop = waystops.find(a => a.key === key)!
  return { point: stop.pose, name: stop.name, action, tip, done }
}
export type Stage = ReturnType<typeof stage>
type Story = { title: string; first: string; again: string; story: string; thanks: string; stages: Stage[] }
// The work is tied to real places. Routes may be left at any time and
// resumed later without losing a sample or a completed stop.
export const stories: Story[] = [
  {
    title: '一尾海风',
    first: '季遥？你妈说休赛期你要回来，我还没信呢。瞧那圈涟漪，鱼在试饵。竿给你，试试手气。',
    again: '赶巧，刚换了新线。今天是想刷新纪录，还是来填满鱼图鉴？',
    story: '我第一回钓鱼，在这儿坐了整整一天，只钓上来一只左脚的拖鞋。现在它还在我门口，种着薄荷。',
    thanks: '手很稳！把这条放回水里，明年兴许还能在这儿见到它。',
    stages: [],
  },
  {
    title: '雪线回音',
    first: '山谷里无线电断了。到雪线集结点鸣一声笛，听到回应后，去北极星雪橇场等队员上车。我在这儿守着。',
    again: '季遥，雪又把脚印吹没了。还愿意替我们跑一趟联络线吗？',
    story: '你还记得那辆陷在雪里的邮车吗？当时是我爸牵的雪橇。你妈怕信纸打湿，把邮袋紧紧抱在怀里。',
    thanks: '人都回来了，茶还热着。下次听见山谷里两声短笛，就是我们在跟你打招呼。',
    stages: [
      stage('1.0', 'horn', '到集结点鸣笛', '救援队已回应'),
      stage('1.1', 'rest', '停稳等候 2 秒', '队员已上车'),
    ],
  },
  {
    title: '流动的坐标',
    first: '昨晚沙丘往东移了。我得拿白沙驿站和绿洲前哨的两组读数校图。车轮停稳，仪器才会准。',
    again: '沙丘从不停下来。能再帮我核准两处坐标吗？',
    story: '你这张旧图上也有三颗星？是你妈妈教我的。井口会被风沙埋住，有了这几颗星，就能找到水。',
    thanks: '两条测线交在了一处老井边。原来风只是把路藏了起来。',
    stages: [
      stage('2.1', 'measure', '停车测量 2 秒', '第一组读数已记录'),
      stage('2.7', 'measure', '停车复测 2 秒', '第二组读数已记录'),
    ],
  },
  {
    title: '晚风点歌台',
    first: '节目片头还缺两段街声。去南风祭按一声喇叭，再到里町夜集停下来，录几秒摊贩收摊的声音。',
    again: '电台还在播。想换一条街的声音做今晚的片头吗？',
    story: '你妈每周五都给副驾的小听众点歌。有次收音机坏了，她还打电话来，让我把那首留到下周。',
    thanks: '这段喇叭声配上夜市的人声，正好四拍。今晚的片头，有你一份。',
    stages: [
      stage('3.1', 'horn', '在南风祭鸣笛', '录下了你的车声'),
      stage('3.0', 'rest', '停稳收音 2 秒', '夜市录音完成'),
    ],
  },
  {
    title: '静静经过',
    first: '鸟群在松涛露营地附近筑巢。低速开过营地，别惊动它们。再去镜湖船坞拍张水岸照片，给巡林日志留个底。',
    again: '想再去看看镜湖吗？过营地时，车速尽量放慢。',
    story: '有时湖面静得能映出两片树林。你把发动机停一会儿，先听见的通常是头顶的鸟。',
    thanks: '船坞那片浅水还在，鸟群今年应该能留下了。这张照片得夹在日志第一页。',
    stages: [
      stage('4.2', 'quiet', '时速 3–30 公里行驶 8 米', '安静通过营地'),
      stage('4.5', 'photo', '在船坞拍照', '巡林照片已记录'),
    ],
  },
  {
    title: '玻璃瓶里的春天',
    first: '河畔蜂园有一箱刚封好的蜜，雾山果铺等着摆摊呢。取货后开稳一点，玻璃罐可不喜欢颠簸。',
    again: '今天的蜂蜜又装满一箱了。你要去雾山果铺那边吗？',
    story: '早些年往岛外寄蜜，盖子总是漏。后来邮车司机教我垫一层蜡纸，这才把春天稳稳当当地送出去。',
    thanks: '果铺刚打来电话，说第一瓶已经配着新烤的面包卖出去了。多谢啦。',
    stages: [
      stage('5.0', 'collect', '停稳装货 1 秒', '蜂蜜已装车'),
      stage('5.9', 'deliver', '稳稳送到，避免重撞', '蜂蜜已签收'),
    ],
  },
  {
    title: '岩脉的温度',
    first: '车上这台采样器，要在移动中扫过石英观测点。时速保持 25 到 75 公里就好，再把数据送去南焰测量站。',
    again: '上一组温度线很漂亮。再跑一趟，我想看看潮水带走了多少热量。',
    story: '退潮时，从断桅往回看，黑沙里的橄榄石就像一地绿灯。你妈说这里是邮路的终点。你倒是把它开成了起点。',
    thanks: '曲线对上了。多亏你匀速经过，最短的那道地热脉冲也被记录下来了。',
    stages: [
      stage('6.6', 'sample', '时速 25–75 公里通过', '岩脉扫描完成'),
      stage('6.0', 'collect', '停稳上传数据 1 秒', '测量站已接收'),
    ],
  },
]
export function currentStage(s: SaveData) {
  const task = s.errand
  if (!task || task.leg === 2) return undefined
  return stories[task.region].stages[task.leg]
}
export function errandGoal(s: SaveData) {
  const task = s.errand
  if (!task) return
  const host = citizens[task.region]
  if (task.leg === 2) return { point: host.stop, name: '回访' + host.name }
  return currentStage(s)
}
export function hostAt(d: Point) {
  return citizens.find(h => Math.abs(h.stop.x - d.x) < 18 && Math.abs(h.stop.z - d.z) < 18 && dist(h.stop, d) < 18)
}
export function activeStage(s: SaveData, d: Driver) {
  const stage = currentStage(s)
  return stage && !d.flight && dist(stage.point, d) < 22 ? stage : undefined
}
export function workProgress(a: Objective, progress: number, d: Driver, dt: number) {
  const speed = Math.abs(d.speed)
  switch (a) {
    case 'sample':
      return d.speed >= 25 / 3.6 && d.speed <= 75 / 3.6 ? 1 : 0
    case 'measure':
    case 'collect':
    case 'rest':
    case 'deliver':
      return speed < 1.1 ? progress + dt * (a === 'rest' || a === 'measure' ? 0.5 : 1) : 0
    case 'quiet':
      return d.speed >= 3 / 3.6 && d.speed <= 30 / 3.6 ? progress + (d.speed * dt) / 8 : 0
    default:
      return 0
  }
}
