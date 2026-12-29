import * as T from 'three/webgpu'
import { bridges, type Road } from '../core/roads'
import { REGIONS, regionAt } from '../core/world'
import { pavementY } from '../core/land'
import { type V3, mix } from '../core/math'
import { Kit, canvasMap, sign, unlit, shade } from './kit'

const ivory = '#f8ebcf',
  ink = '#35324b',
  gold = '#ffb53c'
const deckPaint = ['#d44738', '#d88338', '#4aaac3', '#3e917e', '#ff8657', '#c88ead', '#75b6af', '#96a2b4']
const banners = new Map<string, T.CanvasTexture>()
function destination(road: Road, forward: boolean) {
  const target = road.at(forward ? road.length : 0)
  const district = REGIONS[regionAt(target.x, target.z)]
  const name = district.name
  if (!banners.has(name))
    banners.set(
      name,
      canvasMap(1024, 208, ctx => {
        ctx.fillStyle = '#203551'
        ctx.fillRect(0, 0, 1024, 208)
        ctx.strokeStyle = '#fef9d9'
        ctx.lineWidth = 7
        ctx.beginPath()
        ctx.roundRect(9, 9, 1006, 190, 22)
        ctx.stroke()
        ctx.fillStyle = district.color
        ctx.beginPath()
        ctx.roundRect(33, 33, 145, 143, 17)
        ctx.fill()
        ctx.fillStyle = '#243049'
        ctx.font = '900 82px Arial'
        ctx.textAlign = 'center'
        ctx.fillText('0' + (regionAt(target.x, target.z) + 1), 106, 137)
        ctx.fillStyle = ivory
        ctx.font = '900 124px "Microsoft YaHei", "Noto SC",sans-serif'
        ctx.fillText(name, 504, 149)
        ctx.strokeStyle = district.color
        ctx.lineWidth = 23
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(875, 160)
        ctx.lineTo(875, 56)
        ctx.moveTo(821, 106)
        ctx.lineTo(875, 52)
        ctx.lineTo(929, 106)
        ctx.stroke()
      })
    )
  return banners.get(name)!
}

// Each suspended deck, curb and rail uses the road's longitudinal height profile.
export function crossings() {
  const objects: T.Object3D[] = []
  bridges.forEach((road, id) => {
    const c = deckPaint[id],
      len = road.length,
      w = road.width / 2
    const pos = (d: number, u: number, h: number): V3 => {
      const q = road.at(d, u)
      return [q.x, pavementY(q.x, q.z) + h, q.z]
    }
    const yaw = -road.at(0).h
    const spans = len > 800 ? 5 : 3
    const length = (len - 64) / spans
    const cable = (side: number, f: number, span: number): V3 => {
      const sag = 1 - 4 * f * (1 - f)
      const start = span === 0,
        end = span === spans - 1
      const height = (start ? f * f : end ? (1 - f) ** 2 : sag) * 28 + 4.51
      return pos(32 + (span + f) * length, side * (w + 0.813), height)
    }
    for (let j = 0; j < spans; j++) {
      const from = 32 + j * length
      const base = road.at(from + length / 2)
      const k = new Kit(),
        lit = new Kit()
      const total = 30
      for (let i = 0; i < total; i++) {
        const s = from + (length * i) / total,
          t = from + (length * (i + 1)) / total
        for (const v of [-1, 1]) {
          const x = (w + 0.38) * v
          const a = cable(v, i / total, j),
            b = cable(v, (i + 1) / total, j)
          k.beam(c, a, b, 0.311)
          k.beam(ivory, a, pos(s, x, 1.23), 0.069)
          if (i % 3 === 0) lit.ball('#ffe98c', a, [0.235, 0.24, 0.24])
        }
        if (j > 0 && i === 0) {
          for (const v of [-1, 1]) {
            const x = (w + 1.46) * v
            const y = pavementY(road.at(s, x).x, road.at(s, x).z)
            const p = pos(s, x, 0)
            k.box(ink, [p[0], y / 2 - 1, p[2]], [3.27, y + 5, 5.046], [0, yaw, 0])
            k.box(c, pos(s, x, 16.41), [2.516, 35.44, 3.112], [0, yaw, 0], 0.18)
            k.box(shade(c, 1.314), pos(s, x, 34.259), [2.92, 0.715, 3.67], [0, yaw, 0])
            lit.box('#ff5842', pos(s, x, 34.844), [0.515, 0.67, 0.516])
            for (const dir of [-1, 1]) {
              lit.box(ivory, pos(s + 1.59 * dir, x, 18.78), [0.106, 28.841, 0.11], [0, yaw, 0])
              k.box(shade(c, 0.58), pos(s + 1.574 * dir, x + 0.541 * v, 18.78), [0.293, 28.841, 0.057], [0, yaw, 0])
            }
            for (const h of [2.21, 12.845, 25.519]) k.box(ink, pos(s, x, h), [2.686, 0.341, 3.361], [0, yaw, 0])
            k.beam(c, pos(s, x, 6.51), pos(s, x * 0.526, 12.412), 0.853, 1.439)
            k.beam(c, pos(s, x, 17.211), pos(s, -x, 24.851), 0.637, 1.18)
          }
          for (const h of [12.561, 25.741, 31.851]) {
            k.box(c, pos(s, 0, h), [2 * w + 2, 1.387, 2.535], [0, yaw, 0])
            k.box(ink, pos(s, 0, h - 0.744), [2 * w + 2, 0.18, 2.54], [0, yaw, 0])
          }
        }
        if (i % 10 === 3)
          for (const v of [-1, 1]) {
            const x = (w + 1) * v
            const p = pos((s + t) / 2, x, 0)
            k.box(ink, [p[0], p[1] * 0.5 - 1, p[2]], [1.381, p[1] + 3, 2.047], [0, yaw, 0])
            k.beam(shade(c, 0.72), pos(s, x, -2), pos(t, x, -5), 0.389)
          }
      }
      const group = new T.Group()
      for (const m of [k.mesh(), lit.mesh(unlit, false)]) {
        m.geometry.translate(-base.x, 0, -base.z)
        group.add(m)
      }
      group.position.set(base.x, 0, base.z)
      objects.push(group)
    }
    const parts = Math.ceil((len - 32) / 96)
    for (let j = 0; j < parts; j++) {
      const k = new Kit(),
        lit = new Kit()
      const a = mix(16, len - 16, j / parts),
        b = mix(16, len - 16, (j + 1) / parts)
      const p = road.at((a + b) / 2)
      for (let i = 0; i < 24; i++) {
        const s = mix(a, b, i / 24),
          t = mix(a, b, (i + 1) / 24)
        k.quad(pos(s, -w - 1, -0.084), pos(s, w + 1, -0.084), pos(t, w + 1, -0.084), pos(t, -w - 1, -0.084), ink)
        k.quad(pos(s, -w - 1, -1.954), pos(s, w + 1, -1.954), pos(t, w + 1, -1.954), pos(t, -w - 1, -1.954), ink)
        for (const side of [-1, 1]) {
          const x = side * (w + 0.376)
          k.quad(pos(s, x, -0.04), pos(t, x, -0.04), pos(t, x, 0.588), pos(s, x, 0.588), i % 4 ? ivory : c)
          k.beam(c, pos(s, x, 0.621), pos(t, x, 0.621), 0.483, 0.129)
          k.beam(c, pos(s, x, 1.29), pos(t, x, 1.29), 0.17, 0.132)
          k.beam(ink, pos(s, x, 0.905), pos(t, x, 0.905), 0.074)
          k.box(ink, pos(s, x, 0.775), [0.218, 1.329, 0.238], [0, yaw, 0])
          k.beam(ink, pos(s, side * (w + 0.963), -1.013), pos(t, side * (w + 0.963), -1.013), 0.385, 2.137)
          k.beam(c, pos(s, side * (w + 1.155), -1.582), pos(t, side * (w + 1.155), -1.582), 0.227, 0.52)
          lit.box(gold, pos(s, x - 0.138 * side, 0.94), [0.052, 0.232, 0.093], [0, yaw, 0])
          if (i % 8 === 4) {
            const top = pos(s, x, 6.149)
            k.beam(ink, pos(s, x, 0.193), top, 0.133)
            k.beam(ink, top, pos(s, x * 0.768, 6.67), 0.137)
            k.box(ink, pos(s, x * 0.72, 6.68), [1.029, 0.19, 0.444], [0, yaw, 0])
            lit.box('#fff2bf', pos(s, x * 0.72, 6.546), [0.89, 0.089, 0.41], [0, yaw, 0])
          }
        }
      }
      const g = new T.Group()
      for (const m of [k.mesh(), lit.mesh(unlit, false)]) {
        m.geometry.translate(-p.x, 0, -p.z)
        g.add(m)
      }
      g.position.set(p.x, 0, p.z)
      objects.push(g)
    }
    for (const dir of [-1, 1]) {
      const s = dir > 0 ? 42 : len - 42
      const k = new Kit()
      for (const side of [-1, 1])
        k.beam(ink, pos(s, side * (w + 0.366), 0), pos(s, side * (w + 0.366), 8.034), 0.24)
      k.beam(ink, pos(s, -w - 0.388, 7.451), pos(s, w + 0.388, 7.451), 0.463, 0.61)
      k.box('#292b40', pos(s, 0, 7.433), [10.16, 2.244, 0.676], [0, yaw, 0])
      const mesh = k.mesh(),
        origin = road.at(s)
      mesh.geometry.translate(-origin.x, 0, -origin.z)
      mesh.position.set(origin.x, 0, origin.z)
      objects.push(mesh)
      const label = sign(
        destination(road, dir > 0),
        pos(s - dir * 0.355, 0, 7.433),
        9.995,
        2.104,
        yaw + (dir < 0 ? Math.PI : 0)
      )
      objects.push(label)
    }
  })
  return objects
}
