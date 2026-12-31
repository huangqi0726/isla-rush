import * as T from 'three/webgpu'
import { Kit, color, type Paint } from './kit'
import { panelWork, canopy, fittings } from './npc-body'
import { bodyDetails } from './npc-details'
import { npcFleet, type NpcModel } from './npc-models'
import { distantWheels } from './npc-wheels'

// Both levels of detail use the same profile. Only the nearby car has
// independent wheel instances and the small brightwork on the panels.
export function trafficBody(model: NpcModel, low: boolean) {
  const paint = new Kit(),
    trim = new Kit()
  const glass = new Kit()
  const parts = { paint, trim, glass, model, low }
  panelWork(parts)
  canopy(parts)
  fittings(parts)
  bodyDetails(parts)
  if (low) distantWheels(trim, model)
  const split = paint.p.length / 3
  paint.p.push(...trim.p)
  paint.n.push(...trim.n)
  paint.c.push(...trim.c)
  const panes = paint.p.length / 3
  paint.p.push(...glass.p)
  paint.n.push(...glass.n)
  paint.c.push(...glass.c)
  const g = paint.geometry()
  g.setAttribute(
    'coat',
    new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1, 0, split).fill(-1, panes), 1)
  )
  return g
}

// Parked taxis use the ordinary shared scenery material. Bake the colour
// here so the static prop doesn't need a second paint instancing system.
export function van(style: number, paint: Paint) {
  const g = trafficBody(npcFleet[style], true)
  const tint = color(paint),
    c = g.attributes.color
  for (let i = 0; i < c.count && g.attributes.coat.getX(i); i++)
    c.setXYZ(i, c.getX(i) * tint.r, c.getY(i) * tint.g, c.getZ(i) * tint.b)
  g.deleteAttribute('coat')
  return g
}
