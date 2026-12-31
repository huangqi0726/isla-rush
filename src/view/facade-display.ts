import { TAU } from '../core/math'

const paper = '#fff3d1',
  ink = '#192139'
type Context = CanvasRenderingContext2D

function dot(c: Context, x: number, y: number, r: number, colour: string) {
  c.fillStyle = colour
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}

export function marquee(c: Context, title: string, i: number, colour: string) {
  const theatre = i === 2 || i === 10,
    hotel = i === 3,
    station = i === 9
  const ground = c.createLinearGradient(0, 0, 0, 164)
  ground.addColorStop(0, hotel ? '#186662' : '#363555')
  ground.addColorStop(0.56, hotel ? '#0f4243' : '#1f1e37')
  ground.addColorStop(1, '#171829')
  c.fillStyle = ground
  c.fillRect(0, 0, 768, 164)
  c.strokeStyle = colour
  c.lineWidth = 6
  c.beginPath()
  c.roundRect(8, 8, 752, 148, theatre ? 30 : 8)
  c.stroke()
  if (theatre) for (let j = 0; j < 22; j++) for (const y of [23, 141]) dot(c, 37 + j * 33, y, 4.11, paper)
  for (const x of [78, 690]) {
    c.save()
    c.translate(x, 82)
    if (station) {
      dot(c, 0, 0, 44, colour)
      dot(c, 0, 0, 37, paper)
      c.fillStyle = ink
      c.fillRect(-3, -28, 6, 31)
      c.rotate(-0.49)
      c.fillRect(0, -2, 23, 5)
    } else if (theatre) {
      dot(c, 0, 0, 39, colour)
      for (let j = 0; j < 5; j++) {
        c.rotate(TAU / 5)
        dot(c, 0, -22, 9, ink)
      }
    } else if (i === 6) {
      c.fillStyle = paper
      for (let y = -2; y < 2; y++)
        for (let u = -2; u < 2; u++) if ((u + y) % 2 === 0) c.fillRect(u * 20, y * 20, 20, 20)
    } else if (i === 0 || i === 4 || i === 5) {
      c.fillStyle = colour
      c.beginPath()
      c.arc(0, 2, 37, 0, Math.PI)
      c.fill()
      c.fillRect(-35, 41, 70, 5)
      for (let j = -1; j <= 1; j++) {
        c.beginPath()
        c.moveTo(j * 17, -6)
        c.bezierCurveTo(j * 17 + 17, -23, j * 17 - 18, -32, j * 17, -46)
        c.stroke()
      }
    } else {
      c.rotate(Math.PI * 0.25)
      c.strokeRect(-28, -28, 56, 56)
      c.fillStyle = paper
      c.fillRect(-12, -12, 24, 24)
    }
    c.restore()
  }
  c.font = '900 87px "Noto SC", "Microsoft YaHei",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.shadowColor = colour
  c.shadowBlur = 12
  c.fillStyle = paper
  c.fillText(title, 384, 84, 482)
  c.shadowBlur = 0
  c.fillStyle = colour
  c.fillText(title, 384, 84, 482)
}

// A shallow perspective alcove on the existing shop-window atlas. The
// theatre, garage and station get recognisable silhouettes at car height.
export function displayInterior(c: Context, i: number, x: number, bay: number, colour: string) {
  if (i !== 2 && i !== 6 && i !== 9 && i !== 10) return false
  c.save()
  c.translate(x, 0)
  c.fillStyle = ink
  c.fillRect(17, 46, 159, 106)
  if (i === 6) {
    c.strokeStyle = paper
    c.lineWidth = 2
    for (const px of [57, 136]) {
      dot(c, px, 97, 35, '#0a0c20')
      dot(c, px, 97, 25, colour)
      dot(c, px, 97, 20, ink)
      c.save()
      c.translate(px, 97)
      for (let j = 0; j < 6; j++) {
        c.rotate(TAU / 6)
        c.fillStyle = paper
        c.fillRect(-2, -20, 4, 18)
      }
      c.restore()
    }
  } else if (i === 9) {
    for (let j = 0; j < 3; j++) {
      const xx = 24 + j * 50
      c.fillStyle = j === bay % 3 ? colour : '#417889'
      c.fillRect(xx, 56, 45, 89)
      c.fillStyle = ink
      c.fillRect(xx + 4, 64, 37, 31)
      c.fillRect(xx + 8, 112, 29, 6)
      c.fillStyle = '#90efdc'
      c.fillRect(xx + 7, 69, 29, 9)
      c.fillRect(xx + 7, 82, 18, 3)
    }
  } else
    for (const xx of [24, 102]) {
      c.fillStyle = bay % 2 ? '#6e3444' : '#345269'
      c.fillRect(xx, 51, 67, 94)
      dot(c, xx + 33, 86, 23, colour)
      c.fillStyle = ink
      c.beginPath()
      c.moveTo(xx, 118)
      c.lineTo(xx + 38, 76)
      c.lineTo(xx + 67, 117)
      c.fill()
      c.fillStyle = paper
      c.fillRect(xx + 8, 121, 50, 5)
      c.fillRect(xx + 16, 131, 34, 2)
    }
  c.restore()
  return true
}

export function glazing(c: Context, x: number) {
  c.save()
  c.translate(x, 0)
  const edge = c.createLinearGradient(0, 0, 193, 0)
  edge.addColorStop(0, '#16132cc2')
  edge.addColorStop(0.091, '#16132c00')
  edge.addColorStop(0.885, '#16132c00')
  edge.addColorStop(1, '#16132cbb')
  c.fillStyle = edge
  c.fillRect(0, 0, 193, 176)
  for (const f of [-1, 1]) {
    c.fillStyle = '#100d23a3'
    c.beginPath()
    c.moveTo(96 + f * 96, 0)
    c.lineTo(96 + f * 74, 35)
    c.lineTo(96 + f * 74, 141)
    c.lineTo(96 + f * 96, 176)
    c.fill()
  }
  const glass = c.createLinearGradient(0, 0, 0, 176)
  glass.addColorStop(0, '#87daf055')
  glass.addColorStop(0.629, '#b5f6f714')
  glass.addColorStop(1, '#87dae400')
  c.fillStyle = glass
  c.fillRect(0, 0, 193, 176)
  c.fillStyle = '#d3fbff61'
  c.fillRect(2, 2, 189, 2)
  c.fillRect(2, 2, 2, 170)
  c.fillStyle = '#171629'
  c.fillRect(0, 167, 193, 9)
  c.restore()
}
