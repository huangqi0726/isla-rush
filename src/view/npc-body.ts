import { type V3, clamp } from '../core/math'
import { Kit } from './kit'
import { type NpcModel } from './npc-models'

export interface Parts {
  paint: Kit
  trim: Kit
  glass: Kit
  model: NpcModel
  low: boolean
}
export const ink = '#201f2c',
  slate = '#39384a',
  silver = '#bac0c9',
  ivory = '#fff0cd'
export const shaft: V3 = [0, 0, Math.PI / 2],
  forward: V3 = [Math.PI / 2, 0, 0]
export const sides = [-1, 1]
const light = '#ffffff',
  mid = '#eeeef0',
  shade = '#cac9d1'

export const hoodY = (model: NpcModel, z: number) =>
  model.belt - model.drop * clamp((model.cabin[0] - z) / (model.length + model.cabin[0])) ** 1.52

export function stripe(k: Kit, model: NpcModel, x: number, width: number, color: string) {
  const p = (u: number, j: number): V3 => {
    const z = model.cabin[0] - ((model.cabin[0] + model.length - 0.04) * j) / 4
    return [u, hoodY(model, z) + 0.014, z]
  }
  for (let j = 0; j < 4; j++)
    k.quad(p(x - width / 2, j), p(x + width / 2, j), p(x + width / 2, j + 1), p(x - width / 2, j + 1), color)
}

// Cut each side panel around the axles. The dark inner tub sits behind
// the tyres, keeping both the wheel openings and the suspension gap real.
export function panelWork({ paint: k, trim: t, model: m, low }: Parts) {
  const { length: l, width: w, radius: r, wheelZ: axle, belt: y } = m
  const bus = m.kind === 'bus'
  const sport = m.rim === 'sport'
  const base = m.rim === 'trail' ? 0.343 : sport ? 0.184 : 0.246
  t.box(ink, [0, base + 0.071, 0], [1.66 * w, 0.185, l * 1.961])
  const rows: [number, number][] = [
    [-l, base + 0.082],
    [-l + 0.125, base],
  ]
  const arc = low ? 4 : 9
  for (const end of sides) {
    const z = end * axle,
      clearance = r + 0.047
    rows.push([z - clearance - 0.023, base])
    for (let i = 0; i <= arc; i++) {
      const a = (Math.PI * i) / arc
      rows.push([z - Math.cos(a) * clearance, r + Math.sin(a) * clearance])
    }
    rows.push([z + clearance + 0.023, base])
  }
  rows.push([l - 0.125, base], [l, base + 0.067])
  const waist = (z: number, side: number, h: number): V3 => {
    const u = Math.max(0, 1 - (l - Math.abs(z)) / (bus ? 0.16 : sport ? 0.694 : 0.45))
    return [side * w * (1 - u * u * (bus ? 0.035 : sport ? 0.148 : 0.103)), h, z]
  }
  for (let i = 1; i < rows.length; i++) {
    const [a, bottomA] = rows[i - 1],
      [b, bottomB] = rows[i]
    const topA = hoodY(m, a),
      topB = hoodY(m, b)
    k.quad(waist(a, -0.934, topA), waist(a, 0.934, topA), waist(b, 0.934, topB), waist(b, -0.934, topB), mid)
    for (const side of sides) {
      const edge = (z: number, bottom: number) => waist(z, side, bottom)
      k.quad(
        edge(a, bottomA),
        edge(b, bottomB),
        edge(b, topB - 0.071),
        edge(a, topA - 0.071),
        shade,
        shade,
        light,
        light
      )
      k.quad(
        edge(a, topA - 0.071),
        edge(b, topB - 0.071),
        waist(b, side * 0.934, topB),
        waist(a, side * 0.934, topA),
        light,
        light,
        mid,
        mid
      )
      if (low || Math.abs(Math.abs((a + b) * 0.5) - axle) > r + 0.067) continue
      const center = Math.sign(a + b) * axle
      const flange = (z: number, h: number, f: number): V3 => [
        waist(z, side * 1.014, h)[0],
        r + (h - r) * f,
        center + (z - center) * f,
      ]
      t.quad(
        flange(a, bottomA, 1),
        flange(b, bottomB, 1),
        flange(b, bottomB, 1.108),
        flange(a, bottomA, 1.108),
        m.rim === 'trail' ? slate : ink
      )
      t.tri(edge(a, bottomA), edge(b, bottomB), [side * (w - 0.225), r, center], ink)
    }
  }
  for (const end of sides) {
    const top = hoodY(m, l * end)
    const face = (x: number, h: number) => waist(l * end, x, h)
    k.quad(
      face(-1, base + 0.063),
      face(1, base + 0.063),
      face(1, top - 0.071),
      face(-1, top - 0.071),
      shade,
      shade,
      light,
      light
    )
    k.quad(face(-1, top - 0.071), face(1, top - 0.071), face(0.934, top), face(-0.934, top), mid)
    t.box(ink, [0, base + 0.114, l * end], [w * 1.869, 0.166, 0.126])
    if (!low) {
      t.box(sport ? slate : silver, [0, base + 0.174, (l + 0.061) * end], [w * 1.827, 0.047, 0.037])
      t.box(m.rim === 'trail' ? silver : ink, [0, base + 0.063, (l + 0.046) * end], [0.946, 0.11, 0.066])
    }
  }
  for (const side of sides) {
    t.box(ink, [side * w, base + 0.021, 0], [0.072, 0.078, (axle - r - 0.064) * 2])
    if (low) continue
    t.box(
      m.rim === 'trail' ? slate : silver,
      [side * (w + 0.018), base + 0.087, 0],
      [0.032, 0.036, (axle - r - 0.066) * 2]
    )
    const doors = bus ? [] : m.cabin[3] > 0.73 && !sport ? [-0.675, 0.18, 0.76] : [-0.677, 0.481]
    for (const z of doors)
      t.box('#433946', [side * (w + 0.003), 0.5 * (y + base), z], [0.016, y - base - 0.164, 0.012])
    for (const z of doors.slice(1)) t.box(silver, [side * (w + 0.022), y - 0.154, z - 0.128], [0.035, 0.036, 0.179])
  }
}

export function canopy({ paint: k, trim: t, glass, model: m, low }: Parts) {
  const [a, b, c, d] = m.cabin
  const y = m.belt,
    h = m.roof
  const bus = m.kind === 'bus',
    open = m.kind === 'roadster'
  const top = m.width * (bus ? 0.98 : m.rim === 'sport' ? 0.736 : m.rim === 'trail' ? 0.863 : 0.824)
  const foot = m.width * (bus ? 0.988 : 0.934)
  const bottom = (s: number, z: number): V3 => [s * foot, y, z]
  const crown = (s: number, z: number): V3 => [s * top, h - 0.043, z]
  const dark = '#182637',
    glare = '#50738b'
  for (const end of sides) {
    if (open && end === 1) continue
    const z = end < 0 ? a : d,
      roof = end < 0 ? b : c
    if (low || bus)
      glass.quad(bottom(-1, z), bottom(1, z), crown(1, roof), crown(-1, roof), dark, dark, glare, glare)
    else {
      // Bow the large panes outwards, so the pillar facets reflect a
      // different part of the horizon as the car passes the camera.
      const pane = (s: number, upper: boolean): V3 => {
        const v = upper ? crown(s, roof) : bottom(s, z)
        v[2] += end * (upper ? 0.015 : 0.036) * (1 - s * s)
        return v
      }
      for (const [u, v] of [
        [-1, -0.722],
        [-0.722, 0.722],
        [0.722, 1],
      ])
        glass.quad(pane(u, false), pane(v, false), pane(v, true), pane(u, true), dark, dark, glare, glare)
    }
    for (const s of sides) k.beam(mid, bottom(s, z), crown(s, roof), bus ? 0.109 : 0.079)
    if (!low) {
      t.beam(ink, bottom(-1, z), bottom(1, z), 0.042)
      const wiper = (x: number, r: number): V3 => [x * foot, y + r * (h - y), z * (1 - r) + roof * r + end * 0.052]
      t.beam(ink, wiper(-0.71, 0.084), wiper(0.31, 0.139), 0.022)
      if (end === -1) t.beam(ink, wiper(0.15, 0.086), wiper(0.75, 0.136), 0.022)
    }
  }
  if (open) {
    t.beam(ink, crown(-1, b), crown(1, b), 0.062)
    t.box(ink, [0, y + 0.006, 0.184], [1.501, 0.034, 1.463])
    for (const side of sides) {
      t.box('#823f31', [side * 0.379, y + 0.139, 0.504], [0.556, 0.285, 0.196])
      t.box('#a8573e', [side * 0.379, y + 0.323, 0.538], [0.349, 0.135, 0.133])
      if (!low) t.box(silver, [side * 0.379, y + 0.294, 0.681], [0.321, 0.259, 0.067])
    }
  } else {
    const white = m.kind === 'hatch' || m.kind === 'surf'
    const roof = m.kind === 'electric' || m.kind === 'survey' || white ? t : k
    const tone = white ? ivory : roof === t ? ink : light
    if (low || bus) roof.box(tone, [0, h - 0.04, (b + c) * 0.5], [2 * top + 0.079, 0.085, c - b + 0.098])
    else {
      const rim = (s: number, z: number): V3 => [s * (top + 0.032), h - 0.048, z]
      const arc = (s: number, z: number): V3 => [s * (top - 0.084), h + 0.018, z]
      const u = b + 0.072,
        v = c - 0.072
      roof.quad(arc(-1, u), arc(1, u), arc(1, v), arc(-1, v), tone)
      for (const side of sides) {
        const z = side < 0 ? b - 0.03 : c + 0.03,
          cap = side < 0 ? u : v
        roof.quad(rim(-1, z), rim(1, z), arc(1, cap), arc(-1, cap), tone)
        roof.quad(rim(side, b - 0.03), rim(side, c + 0.03), arc(side, v), arc(side, u), tone)
      }
    }
    for (const side of sides) {
      glass.quad(bottom(side, a), bottom(side, d), crown(side, c), crown(side, b), dark, dark, glare, glare)
      const divisions = bus
        ? [-3.098, -2.067, -1.034, 0, 1.034, 2.067, 3.098]
        : c - b > 1.938
          ? [b + (c - b) * 0.36, b + (c - b) * 0.73]
          : c - b > 1.24 || m.kind === 'taxi' || m.kind === 'saloon'
            ? [0.18]
            : []
      for (const z of divisions) t.beam(ink, bottom(side, z), crown(side, z), bus ? 0.089 : 0.069)
      t.beam(ink, bottom(side, a), bottom(side, d), 0.038)
      if (!low) {
        t.beam(silver, bottom(side * 1.019, a), bottom(side * 1.019, d), 0.025)
        t.beam(slate, crown(side, b), crown(side, c), 0.032)
      }
    }
  }
  if (low) return
  for (const s of sides) {
    const x = bus ? 1.252 : 1.067,
      z = a + (b - a) * 0.281
    t.beam(slate, [s * (foot - 0.014), y + 0.101, z], [s * x, y + 0.157, z], 0.046)
    t.box(ink, [s * x, y + 0.191, z], [bus ? 0.112 : 0.174, bus ? 0.395 : 0.105, 0.113])
    t.box('#92b6c7', [s * x, y + 0.195, z + 0.055], [bus ? 0.093 : 0.152, bus ? 0.34 : 0.074, 0.015])
  }
}

export function fittings({ paint: k, trim: t, model: m, low }: Parts) {
  const { front, rear, lamps, length: l, width: w, belt: y } = m
  const wide = lamps === 'band',
    round = lamps === 'round',
    pickup = m.rim === 'trail',
    sport = m.rim === 'sport'
  const lampH = round ? 0.206 : lamps === 'square' ? 0.152 : 0.101
  // Daytime inserts remain in the body. The few actively lit lenses are
  // drawn in one fleet-wide batch at the same centres.
  for (const side of sides) {
    const x = side * front[0],
      tail = side * rear[0]
    const stack = pickup || m.kind === 'post' || m.kind === 'freight'
    if (!round || low) t.box(ink, [x, front[1], -l], [0.426, lampH + 0.072, 0.061])
    t.box(slate, [tail, rear[1] - (stack ? 0.086 : 0), l], [0.422, stack ? 0.406 : lampH + 0.051, 0.062])
    if (round && !low) {
      t.tube(silver, [x, front[1], -l - 0.034], 0.143, 0.143, 0.057, 12, forward)
      t.tube(ivory, [x, front[1], -l - 0.062], 0.114, 0.114, 0.021, 12, forward)
      t.box('#fffde4', [x, front[1] + 0.031, -l - 0.074], [0.192, 0.025, 0.01])
      t.tube('#ce2937', [tail, rear[1], l + 0.038], 0.116, 0.116, 0.035, 10, forward)
    } else {
      t.box('#c6e4ef', [x, front[1], front[2] + 0.014], [0.367, lampH, 0.041])
      t.box('#d81c38', [tail, rear[1], rear[2] - 0.013], [0.364, lampH, 0.044])
    }
    if (low) continue
    if (stack) {
      t.box('#ff791f', [tail, rear[1] - 0.179, l + 0.047], [0.334, 0.084, 0.043])
      t.box(ivory, [tail, rear[1] - 0.246, l + 0.043], [0.334, 0.031, 0.036])
    }
    if (m.kind === 'hatch' || m.kind === 'touring' || m.kind === 'camper') {
      const z = m.cabin[3],
        u = m.cabin[2],
        h = m.roof
      t.beam('#aa2234', [side * w * 0.94, y, z + 0.038], [side * w * 0.878, h - 0.193, u + 0.147], 0.108)
      t.beam('#ff4c3b', [side * w * 0.94, y + 0.078, z + 0.053], [side * w * 0.879, h - 0.242, u + 0.223], 0.054)
    }
    for (const end of sides) {
      const lamp = end === -1 ? front : rear
      t.box('#db7135', [side * (lamp[0] + 0.135), lamp[1] - 0.079, lamp[2]], [0.064, 0.05, 0.026])
      if (!round)
        t.box(
          end < 0 ? '#f4f7f6' : '#ff693e',
          [side * lamp[0], lamp[1] + lampH * 0.23, lamp[2]],
          [0.311, 0.019, 0.024]
        )
    }
    if (sport || wide) {
      t.box(ink, [side * 0.758, 0.415, -l - 0.031], [0.334, 0.152, 0.079])
      t.box(slate, [side * 0.75, 0.409, -l - 0.077], [0.241, 0.033, 0.027])
    } else if (!round) {
      t.box(slate, [side * 0.722, 0.552, -l - 0.032], [0.298, 0.098, 0.073])
      t.box('#ffcc77', [side * 0.748, 0.565, -l - 0.064], [0.134, 0.048, 0.027])
    }
    if (!wide && m.kind !== 'bus') {
      t.tube(silver, [side * 0.728, pickup ? 0.368 : 0.256, l + 0.012], 0.067, 0.067, 0.134, 8, forward)
      t.tube(ink, [side * 0.728, pickup ? 0.368 : 0.256, l + 0.077], 0.049, 0.049, 0.018, 8, forward)
    }
  }
  if (wide) {
    t.box(silver, [0, front[1], -l - 0.039], [1.254, 0.054, 0.032])
    t.box('#ea2a42', [0, rear[1], l + 0.043], [1.268, 0.045, 0.028])
  } else if (m.kind === 'coupe' || m.kind === 'saloon') {
    t.box(ink, [0, front[1] - 0.115, -l - 0.012], [1.067, 0.294, 0.09])
    t.box(ink, [0, rear[1], l + 0.004], [1.742, 0.24, 0.047])
    t.box('#bb1229', [0, rear[1], l + 0.048], [1.296, 0.041, 0.028])
    if (!low) {
      for (let i = -2; i <= 2; i++) {
        t.box(slate, [0, front[1] - 0.12 + i * 0.052, -l - 0.065], [0.994 - Math.abs(i) * 0.079, 0.018, 0.026])
        t.box(ink, [i * 0.191, 0.268, l + 0.036], [0.049, 0.158, 0.092])
      }
    }
  } else if (round && !pickup) {
    t.box(ink, [0, front[1] - 0.11, -l - 0.02], [0.813, 0.124, 0.078])
    if (!low) {
      t.box(silver, [0, front[1] - 0.156, -l - 0.06], [0.806, 0.022, 0.027])
      t.box(silver, [0, front[1] + 0.042, -l - 0.021], [0.299, 0.036, 0.061])
      k.box(light, [0, front[1] + 0.04, -l - 0.062], [0.105, 0.085, 0.037], [0, 0, 0.767])
    }
  } else {
    t.box(ink, [0, front[1] - 0.053, -l - 0.025], [0.975, pickup ? 0.387 : 0.235, 0.066])
    if (!low) {
      if (pickup)
        for (let i = -3; i <= 3; i++)
          t.box(silver, [i * 0.135, front[1] - 0.053, -l - 0.061], [0.042, 0.331, 0.021])
      else
        for (let i = -1; i <= 1; i++)
          t.box(silver, [0, front[1] - 0.052 + i * 0.071, -l - 0.061], [0.847, 0.017, 0.021])
      k.box(light, [0, front[1] - 0.02, -l - 0.077], [0.122, 0.089, 0.02], [0, 0, 0.7])
    }
  }
  if (!low) {
    // Recessed licence plate, hinges and a high brake repeater.
    const plateY = Math.max(0.45, y - 0.416)
    t.box(ink, [0, plateY, l + 0.025], [0.562, 0.197, 0.067])
    t.box(ivory, [0, plateY, l + 0.061], [0.496, 0.135, 0.025])
    for (let i = -2; i <= 2; i++) t.box(ink, [i * 0.079, plateY, l + 0.077], [0.034, 0.063, 0.012])
    t.box('#99202e', [0, y - 0.086, l + 0.009], [0.374, 0.042, 0.052])
    t.box(silver, [0, y - 0.203, l + 0.017], [0.146, 0.058, 0.024])
  }
  if (m.kind === 'bus') {
    t.box('#27695f', [0, 0.93, 0], [w * 2 + 0.043, 0.381, l * 2 + 0.001])
    t.box('#a8c957', [0, 0.821, 0], [w * 2 + 0.048, 0.162, l * 2 + 0.011])
    t.box('#efc53b', [0, 1.225, 0], [w * 2 + 0.032, 0.102, l * 2 + 0.047])
    t.box(silver, [0, 2.948, 0], [1.65, 0.162, 4.984])
    for (const end of sides) {
      t.box(ink, [0, 2.568, end * (l - 0.07)], [2.157, 0.344, 0.178])
      if (!low)
        for (let i = -4; i <= 4; i++) t.box('#ffca58', [i * 0.178, 2.568, end * (l + 0.027)], [0.123, 0.119, 0.033])
      for (const z of [-3.498, 0.671]) {
        t.box(ink, [end * 1.226, 1.362, z], [0.079, 2.118, 1.02])
        for (const v of sides) t.box('#45647b', [end * 1.274, 1.549, z + v * 0.238], [0.041, 1.493, 0.363])
      }
      if (!low) {
        t.box(silver, [end * 1.216, 2.279, 0], [0.05, 0.034, 7.92])
        for (let i = 0; i < 5; i++) t.box(slate, [end * 1.243, 0.521 + i * 0.093, 3.55], [0.017, 0.052, 0.806])
      }
    }
  }
}
