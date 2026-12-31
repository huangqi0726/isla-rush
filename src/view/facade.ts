import type { V3 } from '../core/math'
import { Kit, shade, blend, type Paint } from './kit'

/** Coordinates on a wall. Thin inlays use the two exposed triangles only,
 * so a window can carry glass, mullions and lintels without hidden boxes. */
export class Facade {
  constructor(
    readonly kit: Kit,
    readonly edge: number,
    readonly side: 'front' | 'rear' | 'left' | 'right' = 'front'
  ) {}
  at(x: number, y: number, d: number): V3 {
    const z = this.edge + d
    switch (this.side) {
      case 'front':
        return [x, y, z]
      case 'rear':
        return [-x, y, -z]
      case 'left':
        return [-z, y, x]
      case 'right':
        return [z, y, -x]
    }
  }
  panel(c: Paint, x: number, y: number, d: number, w: number, h: number, top: Paint = c) {
    const u = w * 0.5,
      v = h * 0.5
    this.kit.quad(
      this.at(x - u, y - v, d),
      this.at(x + u, y - v, d),
      this.at(x + u, y + v, d),
      this.at(x - u, y + v, d),
      c,
      c,
      top,
      top
    )
  }
  glass(c: Paint, x: number, y: number, d: number, w: number, h: number, lit = false) {
    this.panel(shade(c, lit ? 0.62 : 0.52), x, y, d, w, h, lit ? c : blend(c, '#aeebf7', 0.28))
    const p = (u: number, v: number): V3 => this.at(x + w * u, y + h * v, d + 0.012)
    if (lit) {
      // A deep lintel and curtains on one side keep a warm interior from
      // reading as an illuminated panel all the way to the edges.
      this.panel(shade(c, 0.56), x - w * 0.421, y, d + 0.016, w * 0.153, h, shade(c, 0.87))
      this.panel(shade(c, 0.416), x, y + h * 0.439, d + 0.016, w, h * 0.122, shade(c, 0.239))
    } else {
      const sky = blend(c, '#cdf8ff', 0.402),
        street = blend(c, '#384462', 0.205)
      this.kit.quad(p(-0.48, -0.485), p(-0.24, -0.485), p(0.201, 0.484), p(-0.044, 0.484), street, street, sky, sky)
      this.panel(shade(c, 0.38), x, y - h * 0.389, d + 0.013, w, h * 0.201, shade(c, 0.54))
    }
  }
}

// Continuous cloth with seams and a profiled hem. All panels share the
// same coordinate function to avoid pinholes at night and at grazing angles.
export function awning(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  reach: number,
  fall: number,
  count: number,
  colour: Paint,
  trim: Paint,
  scallop = false
) {
  const seam = (i: number, u: number, drop = 0): V3 => [
    x + w * (i / count - 0.5),
    y - u * fall - drop,
    z + u * reach,
  ]
  for (let i = 0; i < count; i++) {
    const c = i % 2 ? trim : colour,
      crest = shade(c, 0.87)
    k.quad(seam(i, 0), seam(i + 1, 0), seam(i + 1, 1), seam(i, 1), crest, crest, c, c)
    const hem = shade(c, 0.63)
    k.quad(seam(i, 1), seam(i + 1, 1), seam(i + 1, 1, 0.213), seam(i, 1, 0.213), c, c, hem, hem)
    if (scallop) {
      k.quad(seam(i, 1, 0.213), seam(i + 1, 1, 0.213), seam(i + 0.731, 1, 0.328), seam(i + 0.269, 1, 0.328), hem)
    }
  }
  for (const i of [0, count]) {
    k.tri(seam(i, 0), seam(i, 1), seam(i, 1, 0.213), trim)
    k.beam('#653e3b', seam(i, 0, fall + 0.213), seam(i, 1, 0.187), 0.066)
  }
}
