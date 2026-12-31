import type { BodySpec } from './fleet-kit'
import * as T from 'three/webgpu'
import { panelCut, type PanelRange } from './vehicle-cut'
import { interior, doorTrim, jamb, opening, gasStruts } from './vehicle-door-trim'
import { clamp } from '../core/math'
import { drivingPosition } from './cabin'

type Kind = 'hinge' | 'climb' | 'canopy'
export type DoorLayout = Readonly<{
  kind: Kind
  seatX: number
  seatY: number
  seatZ: number
  sillX: number
  sillY: number
  frontZ: number
  rearZ: number
  stepX: number
  stepZ: number
  angle: number
}>

// In metres, measured from the same axle origin as drivingPosition.
// Mirroring affects X only. Rows give the sill height, opening bounds and
// the preferred foot station just beyond the running board.
const access = [
  [0.383, -0.79, 0.601, 0.224],
  [0.424, -0.684, 0.592, 0.187],
  [0.65, -0.694, 0.54, 0.043],
  [0.321, -0.87, 0.613, 0.196],
  [0.443, -0.827, 0.623, 0.219],
  [1.123, -0.731, 0.639, 0.054],
  [0.452, -0.877, 0.191, 0.043],
  [0.819, -1.408, 1.593, 0.048],
] as const
export function layoutFor(
  model: number,
  shape: BodySpec,
  seat: { seatX: number; hip: number; seatZ: number }
): DoorLayout {
  const [sillY, frontZ, rearZ, stepZ] = access[model]
  const kind = model === 5 ? 'climb' : model === 7 ? 'canopy' : 'hinge'
  const sillX = model === 2 ? 1.117 : model === 5 ? 0.969 : model === 7 ? 1.225 : shape.width
  return Object.freeze({
    kind,
    seatX: seat.seatX,
    seatY: seat.hip,
    seatZ: seat.seatZ - 0.17,
    sillX,
    sillY,
    frontZ,
    rearZ,
    stepX: Math.max(shape.width, sillX) + 0.467,
    stepZ,
    angle: kind === 'hinge' ? 1.165 : kind === 'canopy' ? 0.833 : 0,
  })
}

export type DoorParts = {
  body: T.Group
  paint: T.Mesh
  glass: T.Mesh
  cabin: T.Mesh<T.BufferGeometry, T.Material>
  panels?: ReadonlyMap<number, readonly PanelRange[]>
}
type Side = -1 | 1
type Swap = { mesh: T.Mesh; closed: T.BufferGeometry; open: T.BufferGeometry }

const axisX = new T.Vector3(1, 0, 0),
  axisY = new T.Vector3(0, 1, 0)
function hinge(model: number, layout: DoorLayout, shape: BodySpec, side: Side) {
  return layout.kind === 'canopy'
    ? new T.Vector3(0, 0.676, layout.frontZ)
    : new T.Vector3(side * ((model === 2 ? 1.019 : shape.width) - 0.023), 0, layout.frontZ)
}
export function handleAt(
  model: number,
  layout: DoorLayout,
  shape: BodySpec,
  side: Side,
  open: number,
  inside: boolean
) {
  const { kind } = layout
  if (kind === 'climb') return new T.Vector3(side * 0.857, 1.076, 0)
  const { frontZ, rearZ, sillY } = layout
  const { belt, inner } = jamb(model, shape, layout)
  const origin = hinge(model, layout, shape, side)
  const handle = new T.Vector3()
  if (kind === 'canopy') handle.set(side * 0.598, 0.782, 0.318)
  else if (inside) {
    const y = sillY + (belt - sillY) * 0.641 + 0.064
    handle.set(side * (inner + (belt - y) * 0.166 - 0.045), y, (frontZ + rearZ) * 0.5 - 0.169)
  } else if (model === 2) handle.set(side * 1.064, 1.34, 0.184)
  else if (model === 4) handle.set(side * shape.width, 0.878, 0.28)
  else if (model === 6) handle.set(side * (shape.width + 0.023), 1.014, -0.118)
  else handle.set(side * shape.width * 0.995, shape.deck - 0.132, 0.459)
  const angle = layout.angle * clamp(open)
  return handle
    .sub(origin)
    .applyAxisAngle(kind === 'canopy' ? axisX : axisY, kind === 'canopy' ? -angle : side * angle)
    .add(origin)
}

/** An optional open-car mesh set, created once for the active side. The
 * driving car and its material uniforms remain intact. The pivot group
 * carries unmodified car-local coordinates (also used by the wrap shader). */
export class VehicleDoor {
  private active = false
  private stage = new T.Group()
  private pivot = new T.Group()
  private origin: T.Vector3
  private swaps: Swap[] = []
  private hidden: { original: T.Mesh; copy: T.Mesh }[] = []
  private owned: T.BufferGeometry[] = []
  private trinket?: T.Group
  private struts?: T.Mesh
  constructor(
    private parts: DoorParts,
    private layout: DoorLayout,
    model: number,
    shape: BodySpec,
    paint: string,
    readonly side: Side
  ) {
    const { kind } = layout
    const cuts = opening(model, shape, layout, side)
    const canopy = kind === 'canopy'
    this.stage.name = 'entry'
    this.origin = hinge(model, layout, shape, side)
    this.pivot.name = canopy ? 'canopy' : 'front-door'
    this.stage.add(this.pivot)
    const shell = panelCut(parts.paint.geometry, cuts.body, cuts.exterior, {
      marked: parts.panels?.get(canopy ? 0 : side),
    })
    this.swap(parts.paint, shell)
    const { half } = drivingPosition(model, shape)
    this.swap(parts.cabin, panelCut(parts.cabin.geometry, cuts.lining, undefined, { rim: half - 0.075 }))
    const seat = interior(model, shape, layout, side, paint).mesh(parts.cabin.material, false)
    this.stage.add(seat)
    this.owned.push(seat.geometry)
    if (canopy) {
      this.borrow(parts.glass)
      this.struts = gasStruts().mesh(parts.cabin.material, false)
      this.struts.position.set(0, 0.751, -0.514)
      this.stage.add(this.struts)
      this.owned.push(this.struts.geometry)
    } else {
      this.swap(parts.glass, panelCut(parts.glass.geometry, cuts.glass, [side, 0, 0, -0.51]))
      const trim = doorTrim(model, shape, layout, side, paint).mesh(parts.cabin.material, false)
      this.pivot.add(trim)
      this.owned.push(trim.geometry)
      // The original roundels and the pickup's smaller rally badge use
      // textured planes. Leave the registration plate and lamps in place.
      for (const piece of parts.body.children) {
        if (
          piece instanceof T.Mesh &&
          piece.geometry instanceof T.PlaneGeometry &&
          piece.position.x * side > 0.74 &&
          Math.abs(piece.position.z) < 0.64
        )
          this.borrow(piece)
      }
    }
  }
  private swap(mesh: T.Mesh, cut: ReturnType<typeof panelCut>) {
    this.swaps.push({ mesh, closed: mesh.geometry, open: cut.fixed })
    this.owned.push(cut.fixed)
    if (!cut.moving) return
    const moving = mesh.clone(false)
    moving.geometry = cut.moving
    this.owned.push(cut.moving)
    this.pivot.add(moving)
  }
  private borrow(mesh: T.Mesh) {
    const copy = mesh.clone(false)
    this.hidden.push({ original: mesh, copy })
    this.pivot.add(copy)
  }
  set(value: number) {
    if (value <= 0) {
      if (!this.active) return
      this.stage.removeFromParent()
      for (const { mesh, closed } of this.swaps) mesh.geometry = closed
      for (const { original, copy } of this.hidden) original.visible = copy.visible
      if (this.trinket?.parent === this.pivot) this.parts.body.add(this.trinket)
      this.trinket = undefined
      this.active = false
      return
    }
    if (!this.active) {
      for (const { mesh, open } of this.swaps) mesh.geometry = open
      for (const { original, copy } of this.hidden) {
        copy.visible = original.visible
        original.visible = false
      }
      this.parts.body.add(this.stage)
      this.active = true
    }
    const angle = this.layout.angle * clamp(value)
    if (this.layout.kind === 'canopy') {
      this.pivot.rotation.x = -angle
      // Keepsakes owns this group and can still detach or replace it.
      if (this.trinket?.parent !== this.pivot) {
        for (const item of this.parts.body.children) {
          if (item instanceof T.Group && item.position.y > 1.2 && Math.abs(item.position.x) < 0.08) {
            this.trinket = item
            this.pivot.add(item)
            break
          }
        }
      }
    } else this.pivot.rotation.y = this.side * angle
    this.pivot.position.copy(this.origin).applyQuaternion(this.pivot.quaternion).negate().add(this.origin)
    if (this.struts) {
      const end = rod.set(0, 0.72, -0.782).applyQuaternion(this.pivot.quaternion).add(this.pivot.position)
      const stroke = end.sub(this.struts.position)
      this.struts.scale.y = stroke.length()
      this.struts.quaternion.setFromUnitVectors(axisY, stroke.normalize())
    }
  }
  dispose() {
    this.set(0)
    for (const geometry of this.owned) geometry.dispose()
    this.owned.length = 0
  }
}
const rod = new T.Vector3()
