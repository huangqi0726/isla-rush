import { clamp, mod } from '../core/math'
import { REGIONS, regionAt } from '../core/world'
import { roadNear, following, Path, roadById, type Pose, subpath } from '../core/roads'

export const paints = ['#ffad09', '#ff4b27', '#42ebc6', '#2b85ff', '#ee53aa', '#ededae', '#f4f7ff', '#6636cc']
export const carSpecs = [
  {
    id: 'gt',
    bonnet: 1.571,
    mountY: 1.559,
    mountZ: 0.083,
    clearance: 0.075,
    name: '彗星 GT',
    title: 'COMET GT',
    tag: '公路跑车',
    speed: 64,
    power: 12.6,
    grip: 1,
    trail: 0.64,
    steer: 1,
    default: 0,
    number: 7,
  },
  {
    id: 'rally',
    bonnet: 1.78,
    mountY: 1.807,
    mountZ: 0.19,
    clearance: 0.075,
    name: '疾风 RS',
    title: 'ZEPHYR RS',
    tag: '拉力掀背',
    speed: 57,
    power: 13.2,
    grip: 1.12,
    trail: 0.87,
    steer: 1.1,
    default: 2,
    number: 26,
  },
  {
    id: 'trail',
    bonnet: 2.275,
    mountY: 2.353,
    mountZ: 0.071,
    clearance: 0.25,
    name: '赤狐 R4',
    title: 'FOX R4',
    tag: '越野皮卡',
    speed: 53,
    power: 11.9,
    grip: 0.97,
    trail: 0.98,
    steer: 0.96,
    default: 1,
    number: 84,
  },
  {
    id: 'x',
    bonnet: 1.571,
    mountY: 1.417,
    mountZ: 0.16,
    clearance: 0.075,
    name: '凌光 X',
    title: 'LUMEN X',
    tag: '超级跑车',
    speed: 73,
    power: 14.8,
    grip: 1.07,
    trail: 0.55,
    steer: 1.02,
    default: 7,
    number: 11,
  },
  {
    id: 'iron',
    bonnet: 1.665,
    mountY: 1.561,
    mountZ: 0.21,
    clearance: 0.075,
    name: '铁骑 V8',
    title: 'IRON V8',
    tag: '复古肌肉',
    speed: 67,
    power: 14.2,
    grip: 0.95,
    trail: 0.66,
    steer: 0.97,
    default: 3,
    number: 68,
  },
  {
    id: 'kestrel',
    bonnet: 2.23,
    mountY: 1.902,
    mountZ: 0.05,
    clearance: 0.25,
    name: '岩隼 RX',
    title: 'KESTREL RX',
    tag: '管架越野',
    speed: 55,
    power: 13.8,
    grip: 1.01,
    trail: 1.03,
    steer: 1.08,
    default: 5,
    number: 95,
  },
  {
    id: 'voyage',
    bonnet: 1.962,
    mountY: 1.893,
    mountZ: 0.22,
    clearance: 0.129,
    name: '星旅 S6',
    title: 'VOYAGE S6',
    tag: '四驱旅行',
    speed: 61,
    power: 12.8,
    grip: 1.09,
    trail: 0.84,
    steer: 1.01,
    default: 6,
    number: 36,
  },
  {
    id: 'pulse',
    bonnet: 1.49,
    mountY: 1.298,
    mountZ: 0.1,
    clearance: 0.075,
    directDrive: true,
    name: '脉冲 EP',
    title: 'PULSE EP',
    tag: '电动原型',
    speed: 69,
    power: 15.1,
    grip: 1.11,
    trail: 0.51,
    steer: 1.07,
    default: 4,
    number: 18,
  },
]
export type CarSpec = (typeof carSpecs)[number]

// A slot identifies the driver (name, colour and starting lane). Each event
// chooses that driver's car before the countdown, so retries keep the grid.
type Grid = readonly [number, number, number, number, number]
const grids = {
  coast: [1, 0, 4, 3, 7],
  street: [1, 0, 6, 3, 7],
  endurance: [6, 0, 4, 3, 7],
  alpine: [1, 6, 2, 3, 7],
  rally: [1, 5, 2, 6, 0],
  dunes: [1, 5, 2, 6, 4],
  mixed: [1, 0, 2, 6, 5],
} as const satisfies Record<string, Grid>
export const rivalModel = grids.coast
function event(
  id: string,
  name: string,
  type: string,
  color: string,
  route: string,
  start: number,
  end: number,
  laps = 1,
  solo = 0,
  description = '',
  grid: Grid = rivalModel
) {
  let path = following(route)
  const circuit = route[0] === route[route.length - 1]
  if (circuit) {
    const loop = [...subpath(path, start, path.length).points, ...subpath(path, 0, start).points.slice(1)]
    const pts = loop.slice()
    for (let i = 1; i < laps; i++) pts.push(...loop.slice(1))
    path = new Path(pts)
  } else path = subpath(path, start, path.length - end)
  const gates: number[] = []
  for (let lap = 0; lap < laps; lap++) {
    const length = path.length / laps
    let s = lap * length
    while (s < (lap + 1) * length - 120) {
      // Space checkpoints more closely on sharp bends.
      const a = path.at(s + 25),
        b = path.at(s + 93)
      s += Math.cos(a.h - b.h) < 0.81 ? 79 : 106
      if ((lap + 1) * length - s > 45) gates.push(s)
    }
    gates.push(length * (lap + 1))
  }
  const spawn = path.at(0)
  return {
    id,
    name,
    type,
    color,
    description,
    grid,
    path,
    laps,
    solo,
    circuit,
    gates,
    spawn,
    region: regionAt(spawn.x, spawn.z),
  }
}
export const races = [
  event(
    'sunset',
    '落日海岸',
    '公路冲刺',
    '#ffe143',
    'ABCD',
    65,
    31,
    1,
    0,
    '沿西岸一路向北，在灯塔后的连续弯抢占内线。'
  ),
  event(
    'village',
    '椰林环道',
    '双圈竞速',
    '#56efc8',
    'IJKLPI',
    82,
    0,
    2,
    0,
    '穿过小镇和山谷，连续跑完两圈。',
    grids.street
  ),
  event(
    'dust',
    '红峡飞尘',
    '越野拉力',
    '#ff9855',
    'CJLF',
    48,
    36,
    1,
    0,
    '从高地穿越红土山路，拉力车和皮卡更擅长这里。',
    grids.rally
  ),
  event(
    'high',
    '云上追光',
    '限时挑战',
    '#bcb0ff',
    'GLKJD',
    63,
    45,
    1,
    67,
    '限时攻克山路。再次挑战时可与个人最佳影子车竞速。'
  ),
  event(
    'port',
    '灯火港湾',
    '公路冲刺',
    '#ff79aa',
    'EFGHA',
    74,
    55,
    1,
    0,
    '从峡谷直道出发，在港湾的高速弯保持速度。'
  ),
  event(
    'grand',
    '环岛大满贯',
    '环岛耐力',
    '#7ee9ff',
    'HABCDEFGH',
    85,
    0,
    1,
    0,
    '绕行整座岛屿，在长直道积攒氮气，争夺冠军。',
    grids.endurance
  ),
  event(
    'summit',
    '冰川发卡弯',
    '雪山爬坡',
    '#88d6ff',
    'aijke',
    326,
    58,
    1,
    0,
    '穿过山脚木屋，在缆车下连续攻弯。留出足够的雪地制动距离。',
    grids.alpine
  ),
  event(
    'ice-run',
    '雪线远征',
    '高山巡回',
    '#c8cbff',
    'efghabc',
    84,
    44,
    1,
    0,
    '从雪峰眺望群岛，沿东侧山脊下行，提防山口的横向弯道。',
    grids.alpine
  ),
  event(
    'sands',
    '流沙狂奔',
    '沙地拉力',
    '#ff9c40',
    'nv泉yxp',
    112,
    81,
    1,
    0,
    '穿越沙丘、绿洲和飞沙区，越野车可以更快地出弯。',
    grids.dunes
  ),
  event(
    'mirage',
    '烈日公路',
    '大漠极速',
    '#ffc875',
    'pqrstun',
    97,
    66,
    1,
    0,
    '顺着红色台地的边缘高速冲刺，过长弯前适当收油。'
  ),
  event(
    'downtown',
    '霓虹街头',
    '街区环赛',
    '#fc8bcc',
    '甲乙丙丁冬秋枫日星辰松春甲',
    90,
    0,
    1,
    0,
    '在高楼和轨道之间穿行，跟着路面箭头转过直角路口。',
    grids.street
  ),
  event(
    'harbour',
    '环湾快线',
    '城市外环',
    '#5df0eb',
    '西岸北樱东湾南港西',
    122,
    0,
    1,
    0,
    '环绕霓湾市跑一圈。从城市边缘远眺夜景。'
  ),
  event(
    'redwood',
    '杉林穿越',
    '林道冲刺',
    '#86e68a',
    'βξιθ',
    91,
    53,
    1,
    0,
    '穿过高大的红杉与伐木营地，树荫下的土路更容易甩尾。',
    grids.mixed
  ),
  event(
    'lake',
    '碧湖回旋',
    '森林环赛',
    '#38d7ac',
    'κμνικ',
    117,
    0,
    1,
    0,
    '沿着山中湖泊跑完一圈，注意林间木栏后的急弯。',
    grids.mixed
  ),
  event(
    'cross',
    '山海接力',
    '跨区冲刺',
    '#93d9ff',
    'cbθαβ岸北樱东',
    105,
    78,
    1,
    0,
    '从雪山的西坡出发，跨过两座长桥，经森林驶入城市。',
    grids.endurance
  ),
  event(
    'expedition',
    '五岛远征',
    '全域耐力',
    '#ffd355',
    'GHABαθbcdefghopqrstu樱北G',
    251,
    0,
    1,
    0,
    '一场串联五地的长距离赛事。经过四个海峡、雪岭、沙漠和都市后返回主岛。',
    grids.endurance
  ),
  event(
    'orchard',
    '麦浪追风',
    '丘陵冲刺',
    '#c7e469',
    '麦风丘林桥岚雾',
    73,
    86,
    1,
    0,
    '从田间风车起跑，在高处转进草甸，越过横跨深谷的北桥。',
    grids.mixed
  ),
  event(
    'ravine',
    '三桥游龙',
    '河谷巡回',
    '#6fe7d9',
    '风坪溪涧井林桥岚榛',
    99,
    61,
    1,
    0,
    '从谷底一口气翻过三座峡谷桥，提早刹车切入桥畔的发卡弯。',
    grids.mixed
  ),
  event(
    'wool',
    '云岭牧歌',
    '高原拉力',
    '#d0a4ff',
    '牧丘井风坪花谷虹岬',
    122,
    98,
    1,
    0,
    '从牧场离开公路，穿过羊群和沿坡花田，在海角迎接终点。',
    grids.rally
  ),
  event(
    'ascent',
    '登火者',
    '火山爬坡',
    '#ff835a',
    '汀帆弧焰瞭熔渣',
    146,
    66,
    1,
    0,
    '从海岸一路上山，沿火口外侧奔向烟柱。进连续弯前给刹车留出余地。',
    grids.alpine
  ),
  event(
    'rim',
    '赤环落日',
    '山巅双圈',
    '#ff5d58',
    '渣焰瞭熔渣',
    75,
    0,
    2,
    0,
    '在火山口绕行两圈，利用第二圈熟悉的弯心位置提前给油。'
  ),
  event(
    'brine',
    '盐白浪线',
    '环礁疾驰',
    '#74ddf8',
    '洞屿盐滩沼烬泷洞',
    111,
    0,
    1,
    0,
    '从盐湖西缘出发，掠过潮汐岛和黑沙滩，经地热谷归来。',
    grids.mixed
  ),
  event(
    'bridge',
    '霞光与霓虹',
    '跨海夜航',
    '#ff9ae1',
    '炀炉弧帆汀东湾南港西',
    91,
    112,
    1,
    0,
    '顺山势从火山北坡飞驰而下，在跨海桥的另一头迎接霓湾市的灯火。'
  ),
  event(
    'odyssey',
    '七岛大环线',
    '群岛耐力',
    '#ffdf64',
    'GHABαθη谷岬cdefghopqrst砾汀东樱北G',
    181,
    0,
    1,
    0,
    '从港湾出发，跨越森林、高原、雪山、沙漠和火山，在都市转向最后的归途。',
    grids.endurance
  ),
]
export const gateways = REGIONS.map((r, i) => roadById[r.entry].at(r.s, i === 3 ? -3.282 : 1.74))
export type Race = (typeof races)[number]
export const trapSide = (p: Pose) => (roadNear(p.x, p.z)?.road.width ?? 14) * 0.5 + 1.393
export const traps = [
  { name: '风帆直道', pose: roadById.AB.pose(0.32), targets: [90, 135, 175] },
  { name: '红峡隘口', pose: roadById.EF.pose(0.44), targets: [90, 145, 187] },
  { name: '南港大道', pose: roadById.GH.pose(0.67), targets: [80, 130, 165] },
  { name: '冰原长坡', pose: roadById.fg.pose(0.62), targets: [100, 148, 183] },
  { name: '沙海直道', pose: roadById.wx.pose(0.51), targets: [113, 165, 207] },
  { name: '中央大道', pose: roadById.秋枫.pose(0.73), targets: [130, 180, 221] },
  { name: '翠松谷', pose: roadById.αβ.pose(0.41), targets: [84, 133, 173] },
  { name: '风中长桥', pose: roadById.林桥.pose(0.55), targets: [119, 166, 211] },
  { name: '白盐海岸', pose: roadById.盐屿.pose(0.64), targets: [114, 159, 197] },
]
const boardsAt: [string, number, number][] = [
  ['AB', 0.48, -8.8],
  ['BC', 0.67, 9.6],
  ['CD', 0.53, -9.4],
  ['DE', 0.38, 10],
  ['EF', 0.79, -9.5],
  ['FG', 0.37, 10],
  ['GH', 0.28, 9.5],
  ['HA', 0.48, 9.3],
  ['IJ', 0.53, -8.8],
  ['JK', 0.42, 8.7],
  ['KL', 0.36, -9],
  ['LP', 0.784, -8.7],
  ['PI', 0.692, 8.9],
  ['PH', 0.58, -9],
  ['BJ', 0.62, 9.5],
  ['JD', 0.62, 8.5],
  ['KE', 0.42, -9.4],
  ['AI', 0.63, -8.4],
  ['IB', 0.42, 8.1],
  ['CJ', 0.41, 8.1],
  ['JL', 0.32, 8.5],
  ['LF', 0.65, -8.5],
  ['ab', 0.48, -9.1],
  ['bc', 0.49, 9.2],
  ['cd', 0.73, 9.4],
  ['ef', 0.67, 9.1],
  ['gh', 0.34, -9.4],
  ['ij', 0.51, 9.1],
  ['kl', 0.65, 9.2],
  ['mk', 0.64, -8.6],
  ['op', 0.31, 9.2],
  ['qr', 0.71, -9.3],
  ['st', 0.58, 9.4],
  ['uv', 0.65, 9],
  ['vy', 0.25, -8.3],
  ['xy', 0.61, 9],
  ['zy', 0.56, 9.2],
  ['un', 0.33, 9.3],
  ['北樱', 0.64, 11],
  ['东湾', 0.58, -11],
  ['南港', 0.23, 11],
  ['西岸', 0.47, 11],
  ['甲乙', 0.47, -10.1],
  ['冬杉', 0.35, 11],
  ['松柏', 0.63, 13],
  ['丙秋', 0.43, -13.2],
  ['αβ', 0.27, 9.2],
  ['δε', 0.53, 9.2],
  ['ζη', 0.52, -9.4],
  ['ιθ', 0.58, 9.6],
  ['κλ', 0.73, -9.8],
  ['λμ', 0.54, 9.1],
  ['μν', 0.31, 9.4],
  ['ιξ', 0.56, 8.24],
  ['麦坡', 0.42, 10.5],
  ['牧麦', 0.7, -9.4],
  ['丘牧', 0.6, 8.6],
  ['坊鹿', 0.56, 9.1],
  ['桥霞', 0.26, -9.8],
  ['岚榛', 0.32, 9.2],
  ['井风', 0.65, -8.7],
  ['虹谷', 0.49, 8.5],
  ['坡花', 0.62, -9.25],
  ['帆炽', 0.53, -9.58],
  ['砾炀', 0.72, 11],
  ['烟灼', 0.39, -9.77],
  ['炀炉', 0.37, 9.48],
  ['瞭熔', 0.56, -8.63],
  ['渣焰', 0.61, 8.9],
  ['烬炭', 0.62, 9.9],
  ['屿礁', 0.32, -10],
  ['珠滩', 0.61, 9.77],
]
export const boards = boardsAt.map(([id, d, x]) => roadById[id].pose(d, x))
export const RAMP = { halfWidth: 2.13, halfLength: 5.5, rise: 2.4 }
export const ramps: [Pose, string][] = [
  [roadById.AI.pose(0.39, 3.45), '飞越椰林'],
  [roadById.JL.pose(0.64, -3), '峡谷腾跃'],
  [roadById.FG.pose(0.65, 4), '海风跳台'],
  [roadById.BJ.pose(0.49, 3.4), '高地飞跃'],
  [roadById.mh.pose(0.71, 3.9), '云顶飞台'],
  [roadById.wx.pose(0.71, -3.9), '沙丘弹射'],
  [roadById.秋枫.pose(0.47, -5.12), '天街起飞'],
  [roadById.νη.pose(0.58, 3.16), '松林远跳'],
]
export const rivalNames = ['阿岚', '马可', '小野', '瑞娜', '阿洛']
export const rivalPaint = [2, 1, 6, 7, 4]

export const starCount = (stars: number[]) => stars.reduce((a, b) => a + b, 0)
export function eventRating(race: Race, place: number, time: number) {
  return race.solo
    ? time <= race.solo
      ? 3
      : time <= race.solo * 1.2
        ? 2
        : 1
    : place === 1
      ? 3
      : place <= 3
        ? 2
        : 1
}
export function segmentPose(path: Path, distance: number, lateral: number): Pose {
  const s = clamp(distance, 0, path.length),
    q = path.at(s, lateral)
  return { x: q.x + Math.sin(q.h) * (distance - s), z: q.z - Math.cos(q.h) * (distance - s), h: q.h }
}
export function raceLap(r: Race, n: number) {
  return Math.min(r.laps, Math.floor(Math.max(n, 0) / (r.path.length / r.laps)) + 1)
}
export function currentLapProgress(r: Race, n: number) {
  return mod(n, r.path.length / r.laps)
}
