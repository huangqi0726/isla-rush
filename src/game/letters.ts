import type { SaveData } from './save'

export const messages = [
  [
    '旧码头的灯',
    '妈，你总说送信要趁早。可港口的灯一亮，我就想再多坐一会儿。',
    '阿岚借我一支竿。海蚀门把太阳框住的那一刻，第一尾鱼正好咬钩。',
  ],
  [
    '雪地里的回声',
    '当年邮车陷进雪里，有人带着雪橇来接我们。我想再去一趟。',
    '我在山谷里按喇叭，林岳那边很久才响起回声。冰峡还是你记得的那种蓝。',
  ],
  [
    '风改过的路',
    '你在地图上画了三颗星，说是水井的位置。现在找得到吗？',
    '沙丘又挪了，苏雅找到了井。清早的旧渡渠，把影子一直铺到水里。',
  ],
  [
    '电台里的街声',
    '小时候坐在副驾，每次过高架你都会把收音机拧大一点。',
    '千夏收了一段我的喇叭声。你下次听见片头响，就知道我开过霓湾了。',
  ],
  [
    '静水与吊桥',
    '你从来不在林子里鸣笛。我以前只知道这里的弯多。',
    '柏川教我关掉引擎，听鸟在头顶换树。吊桥的绳结慢慢响，水面上一点波纹也没有。',
  ],
  [
    '一罐花期',
    '车厢里装过那么多包裹，我最惦记的还是那只粘手的玻璃瓶。',
    '陶穗说今年的蜜带一点草香。古堡塔尖亮起时，我终于平稳地跑过了最后一道弯。',
  ],
  [
    '最后一班邮车',
    '邮路的最后一站是黑沙滩。你曾答应我，等潮退了就带我看那条船。',
    '周岩给我看了石头里的绿光。退潮时，我终于见到了你说的那根断桅。',
  ],
] as const
export const finishedPages = (s: SaveData) => s.photos.filter((p, i) => p && s.favors[i]).length

export const hasReturnLetter = (s: SaveData) => finishedPages(s) === messages.length
export function pageReward(s: SaveData, id: number) {
  if (!s.favors[id] || !s.photos[id]) return ''
  return hasReturnLetter(s)
    ? '七张明信片已写好 · 手记里有回信'
    : '写完《' + messages[id][0] + '》 · 手记 ' + finishedPages(s) + ' / ' + messages.length
}
