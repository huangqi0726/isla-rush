import * as T from 'three/webgpu'
import { liveries } from '../game/gallery'
import { canvasMap } from './kit'
import { randomSeed } from '../core/math'

const finishes: T.Texture[] = []
/** Artwork is projected in the car's local space so a hood shut line or a
 * wheel arch does not restart the motif on each piece of bodywork. */
export function liveryMap(wrap: number) {
  const { primary: a, secondary: b, flash: c, accent: d } = liveries[wrap - 1]
  if (finishes[wrap]) return finishes[wrap]
  return (finishes[wrap] = canvasMap(1024, 512, g => {
    const rand = randomSeed(817 + wrap)
    const grad = g.createLinearGradient(0, 420, 810, 44)
    grad.addColorStop(0, a)
    grad.addColorStop(0.62, b)
    grad.addColorStop(1, a)
    g.fillStyle = grad
    g.fillRect(0, 0, 1024, 512)
    const stroke = (color: string, weight: number) => {
      g.strokeStyle = color
      g.lineWidth = weight
      g.stroke()
    }
    const fill = (color: string) => {
      g.fillStyle = color
      g.fill()
    }
    const panel = (color: string, ...pts: number[]) => {
      g.beginPath()
      g.moveTo(pts[0], pts[1])
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
      g.closePath()
      fill(color)
    }
    const disc = (x: number, y: number, r: number, tone: string) => {
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      fill(tone)
    }
    if (wrap === 1) {
      // Two lines of surf separated by gold and vermilion pinstripes.
      for (const [i, tone] of [c, b, c, a, d, c].entries()) {
        const y = [232, 242, 294, 305, 388, 410][i]
        g.beginPath()
        g.moveTo(-10, y + 20)
        g.bezierCurveTo(283, y - 182, 408, y + 237, 736, y - 28)
        g.quadraticCurveTo(862, y - 140, 1044, y - 91)
        g.lineTo(1044, 540)
        g.lineTo(-10, 540)
        g.closePath()
        fill(tone)
      }
      for (let i = 0; i < 65; i++) disc(755 + rand() * 167, 102 + rand() * 66, rand() * 5, c)
    } else if (wrap === 2) {
      for (let i = 0; i < 17; i++) {
        const x = 86 * i - 225
        panel(i % 3 === 0 ? d : i % 3 === 1 ? b : a, x, 520, x + 244, 42 + rand() * 259, x + 117, 520)
        panel(c, x + 30, 475, x + 244, 92 + rand() * 215, x + 77, 422)
      }
      panel(a, 0, 341, 213, 451, 738, 332, 1024, 402, 1024, 512, 0, 512)
      panel(d, 0, 335, 213, 445, 738, 326, 1024, 396, 1024, 402, 738, 332, 213, 451, 0, 341)
    } else if (wrap === 3) {
      disc(718, 218, 133, c)
      for (let i = 0; i < 9; i++) {
        const y = 211 + i * 17
        panel(b, 559, y, 889, y, 889, y + 3 + i, 559, y + 3 + i)
      }
      for (let i = 0; i < 5; i++) {
        g.beginPath()
        g.moveTo(0, 249 + i * 44)
        g.bezierCurveTo(255, 142 + i * 78, 411, 444 + i * 26, 709, 289 + i * 41)
        g.quadraticCurveTo(892, 186 + i * 49, 1024, 215 + i * 47)
        g.lineTo(1024, 512)
        g.lineTo(0, 512)
        g.closePath()
        fill([d, c, a, b, d][i])
      }
    } else if (wrap === 4) {
      for (let i = 0; i < 42; i++) {
        const x = rand() * 1180 - 168,
          y = rand() * 468,
          w = rand() * 308 + 19,
          h = rand() * 13 + 1
        panel(i % 3 === 0 ? c : i % 3 === 1 ? d : b, x, y, x + w, y - w * 0.17, x + w, y - w * 0.17 + h, x, y + h)
      }
      for (const [i, col] of [d, c, d, b].entries()) {
        const y = [211, 258, 266, 329][i]
        panel(
          col,
          -6,
          y + 90,
          378,
          y + 47,
          502,
          y - 55,
          1026,
          y - 178,
          1026,
          y - 104,
          538,
          y + 12,
          402,
          y + 106,
          -6,
          y + 161
        )
      }
    } else if (wrap === 5) {
      for (let i = 0; i < 29; i++) {
        const x = i * 39 - 37,
          h = 68 + rand() * 167
        for (const j of [0, 1, 2]) {
          const y = 342 - h + j * 54,
            w = 26 + j * 15
          panel(i % 3 === 0 ? a : d, x, y, x + w, y + 112, x - w, y + 112)
        }
      }
      for (let i = 0; i < 3; i++) {
        g.beginPath()
        g.moveTo(0, 330 + i * 19)
        g.bezierCurveTo(386, 457, 529, 174 + i * 58, 1050, 302 + i * 43)
        stroke([c, a, b][i], i === 0 ? 11 : 18)
      }
    } else if (wrap === 6) {
      for (const [i, col] of [d, c, d, c].entries()) {
        const y = [0, 26, 42, 90][i]
        panel(
          col,
          0,
          234 + y,
          277,
          289 + y,
          672,
          132 + y,
          1024,
          91 + y,
          1024,
          143 + y,
          672,
          189 + y,
          277,
          339 + y,
          0,
          284 + y
        )
      }
      for (let i = 0; i < 13; i++) {
        const x = 49 + 73 * i,
          y = 340 + rand() * 77
        g.beginPath()
        g.moveTo(x - 30, 560)
        g.lineTo(x, y - 32)
        stroke(d, 5)
        for (let j = 0; j < 4; j++) {
          g.beginPath()
          g.ellipse(x + (j % 2 ? 8 : -13), y + j * 15, 8, 19, j % 2 ? 0.78 : -0.64, 0, Math.PI * 2)
          fill(c)
        }
      }
    } else {
      for (let i = 0; i < 17; i++) {
        const x = i * 90 - 279
        panel(d, x, 514, x + 301, 123 + rand() * 180, x + 148, 512)
        panel(c, x + 11, 474, x + 216, 228 + rand() * 104, x + 54, 442)
        panel(a, x, 0, x + 108, 205 + rand() * 86, x + 187, 0)
      }
      for (let i = 0; i < 65; i++) disc(rand() * 1024, 196 + rand() * 129, rand() * 6, c)
    }
  }))
}
