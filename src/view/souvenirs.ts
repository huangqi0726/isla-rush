import * as T from 'three/webgpu'
import { TAU } from '../core/math'
import { Kit, unlit, solids } from './kit'
import type { Vehicle } from './car'
import { carSpecs } from '../game/data'
const ink = '#272039',
  cream = '#fff2c8',
  sky = '#78e9fa',
  pink = '#f6546c',
  gold = '#ffbf24',
  leaf = '#26a665'
const axis: [number, number, number] = [Math.PI * 0.5, 0, 0]

function trinket(id: number) {
  const k = new Kit(),
    lit = new Kit(),
    root = new T.Group()
  if (id !== 1) {
    k.bevel(ink, [0, 0.047, 0], [0.962, 0.126, 0.627], 0.046)
    k.bevel(gold, [0, 0.109, 0], [0.876, 0.054, 0.552], 0.023)
  }
  if (id === 1) {
    for (const z of [-0.31, 0.311]) {
      k.box(ink, [0, 0.063, z], [1.486, 0.136, 0.147])
      k.box('#68718a', [0, 0.153, z], [1.36, 0.068, 0.139])
    }
    for (const side of [-1, 1]) {
      const x = 0.306 * side
      k.ball(side === 1 ? pink : '#178eb3', [x, 0.224, 0], [0.303, 0.086, 1.364], [0, 0, 0], 2)
      for (const z of [-0.331, 0.338]) k.box(cream, [x, 0.271, z], [0.576, 0.077, 0.095])
      k.box(gold, [x, 0.295, 0], [0.084, 0.044, 1.81])
      k.tri([x, 0.253, 0.694], [x, 0.286, 1.12], [x, 0.583, 1.027], ink)
    }
  } else if (id === 2) {
    k.ball('#d2f0ff', [0, 0.412, 0], [0.378, 0.342, 0.34], [0, 0, 0], 1, 0.182)
    k.ball('#fffaff', [0, 0.855, 0], [0.316, 0.302, 0.312], [0, 0, 0], 2)
    k.tube('#df3943', [0, 0.63, 0], 0.298, 0.341, 0.136, 12)
    k.bevel(pink, [0.194, 0.516, 0.284], [0.133, 0.335, 0.083], 0.017, [0, 0, 0.337])
    k.tube(ink, [0, 1.109, 0], 0.372, 0.362, 0.058, 13)
    k.tube(ink, [0, 1.247, 0], 0.21, 0.237, 0.307, 12)
    k.tube(gold, [0, 1.182, 0], 0.244, 0.249, 0.069, 12)
    for (const s of [-1, 1]) {
      k.ball(ink, [0.122 * s, 0.892, 0.282], [0.039, 0.048, 0.037])
      k.beam('#71372c', [0, 0.398, 0], [s * 0.52, 0.717, 0], 0.067)
      k.bevel(pink, [s * 0.512, 0.717, 0], [0.167, 0.202, 0.19], 0.049)
    }
    k.tube('#ff7014', [0, 0.807, 0.36], 0.009, 0.071, 0.18, 8, axis)
  } else if (id === 3) {
    k.tube('#c45a37', [0, 0.321, 0], 0.327, 0.239, 0.371, 11)
    k.tube('#ffc161', [0, 0.489, 0], 0.349, 0.351, 0.094, 11)
    k.tube(ink, [0, 0.536, 0], 0.31, 0.316, 0.052, 11)
    for (const [x, h] of [
      [0, 1.133],
      [0.277, 0.941],
      [-0.269, 0.849],
    ]) {
      const b = x ? 0.676 : 0.517
      k.tube(leaf, [x, (b + h) / 2, 0], x ? 0.094 : 0.168, x ? 0.096 : 0.151, h - b + 0.036, 10)
      k.ball('#47c779', [x, h, 0], [x ? 0.096 : 0.168, 0.139, x ? 0.096 : 0.168], [0, 0, 0], 1)
      if (x) k.beam(leaf, [x, b, 0], [0, b - 0.036, 0], 0.169)
    }
    for (let j = 0; j < 5; j++)
      k.ball(pink, [Math.sin(j * 1.256) * 0.124, 1.212, 0.093 + Math.cos(j * 1.256) * 0.118], [0.094, 0.076, 0.093])
    k.ball(gold, [0, 1.261, 0.094], [0.073, 0.049, 0.074])
    for (const s of [-1, 1]) k.ball(ink, [s * 0.079, 0.997, 0.144], [0.025, 0.036, 0.028])
  } else if (id === 4) {
    k.bevel(cream, [0, 0.423, 0], [1.348, 0.552, 0.619], 0.081)
    k.bevel(ink, [0, 0.521, 0], [1.371, 0.239, 0.636], 0.047)
    k.box('#e6394f', [0, 0.311, 0], [1.354, 0.098, 0.64])
    k.box(ink, [0, 0.716, 0], [0.751, 0.087, 0.308])
    for (const side of [-1, 1]) {
      for (let i = -2; i <= 2; i++) k.box(sky, [i * 0.245, 0.527, side * 0.321], [0.188, 0.159, 0.019])
      for (const pos of [-0.477, 0.477]) {
        k.tube(ink, [pos, 0.186, side * 0.276], 0.103, 0.102, 0.068, 11, axis)
        k.tube(gold, [pos, 0.185, side * 0.323], 0.039, 0.041, 0.018, 9, axis)
      }
      lit.box('#fffce3', [0.681, 0.351, side * 0.169], [0.03, 0.062, 0.121])
    }
  } else if (id === 5) {
    k.ball(leaf, [0, 0.167, 0], [0.449, 0.148, 0.258], [0, 0, 0], 1)
    k.ball(cream, [0, 0.468, 0], [0.229, 0.323, 0.186], [0, 0, 0], 1)
    k.tube(pink, [0, 0.846, 0], 0.164, 0.464, 0.327, 14)
    k.ball('#f14440', [0, 0.987, 0], [0.213, 0.097, 0.212], [0, 0, 0], 1)
    k.tube(cream, [0, 0.704, 0], 0.46, 0.402, 0.047, 12)
    for (let j = 0; j < 9; j++) {
      const a = (j * TAU) / 9
      lit.ball('#fff498', [0.319 * Math.sin(a), 0.865, 0.326 * Math.cos(a)], [0.062, 0.068, 0.063])
    }
    for (const s of [-1, 1]) k.ball(ink, [s * 0.097, 0.538, 0.168], [0.031, 0.045, 0.029])
  } else if (id === 6) {
    k.tube('#ed9734', [0, 0.347, 0], 0.457, 0.38, 0.384, 12)
    k.tube('#ffe994', [0, 0.241, 0], 0.421, 0.411, 0.091, 12)
    for (let j = 0; j < 6; j++) {
      const t = (j * TAU) / 6
      k.tri(
        [Math.sin(t - 0.569) * 0.416, 0.443, Math.cos(t - 0.569) * 0.416],
        [Math.sin(t + 0.569) * 0.416, 0.443, Math.cos(t + 0.569) * 0.416],
        [Math.sin(t) * 0.567, 0.992, Math.cos(t) * 0.567],
        gold
      )
      k.ball('#fff1a0', [Math.sin(t) * 0.56, 0.969, Math.cos(t) * 0.56], [0.097, 0.1, 0.096], [0, 0, 0], 1)
      lit.ball(j % 2 ? pink : sky, [Math.sin(t) * 0.43, 0.384, Math.cos(t) * 0.43], [0.076, 0.099, 0.091])
    }
  } else if (id === 7) {
    // A folded paper pinwheel with a brass centre, facing the chase camera.
    k.tube('#418878', [0, 0.354, 0], 0.123, 0.326, 0.47, 8)
    k.tube(cream, [0, 0.284, 0], 0.292, 0.327, 0.075, 8)
    k.tube(ink, [0, 0.573, 0], 0.048, 0.061, 0.364, 8)
    k.tube(gold, [0, 0.712, 0.075], 0.064, 0.064, 0.249, 8, axis)
    const folded = new Kit()
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + Math.PI * 0.25
      const p = (u: number, v: number, z: number): [number, number, number] => [
        u * Math.cos(a) - v * Math.sin(a),
        u * Math.sin(a) + v * Math.cos(a),
        z,
      ]
      const tint = [pink, sky, gold, '#88dd82'][i]
      folded.tri(p(0, 0, 0), p(-0.242, 0.443, -0.044), p(0.176, 0.346, 0.021), tint, tint, cream)
      folded.tri(p(0, 0, 0.061), p(0.176, 0.346, 0.021), p(0.215, 0.174, 0.103), tint, cream, tint)
      folded.tri(p(0, 0, 0.061), p(0.215, 0.174, 0.103), p(0.116, 0.023, 0.094), cream, cream, tint)
    }
    folded.tube(ink, [0, 0, 0.081], 0.102, 0.098, 0.101, 10, axis)
    folded.ball(gold, [0, 0, 0.131], [0.078, 0.078, 0.063], [0, 0, 0], 1)
    const rotor = folded.mesh()
    rotor.name = 'pinwheel'
    rotor.position.set(0, 0.712, 0.181)
    root.add(rotor)
  } else if (id === 8) {
    // Two ridges with emissive lava running down the taller crater.
    k.tube('#39344c', [0, 0.234, 0], 0.491, 0.536, 0.208, 10)
    k.tube('#604655', [0, 0.464, 0], 0.245, 0.467, 0.398, 10)
    k.tube('#473945', [0, 0.687, 0], 0.238, 0.291, 0.173, 10)
    lit.tube('#ff7228', [0, 0.782, 0], 0.221, 0.237, 0.056, 10)
    lit.tube('#ffdf56', [0, 0.815, 0], 0.139, 0.148, 0.032, 10)
    for (let j = 0; j < 5; j++) {
      const a = 0.219 + (j * TAU) / 5
      const p = (angle: number, r: number, y: number): [number, number, number] => [
        r * Math.sin(angle),
        y,
        r * Math.cos(angle),
      ]
      const bend = p(a + 0.203, 0.306, 0.585)
      lit.beam('#ffbc31', p(a, 0.217, 0.799), bend, 0.058)
      lit.beam('#fd5430', bend, p(a - 0.184, 0.441, 0.329), 0.049)
    }
    k.tube('#554456', [-0.347, 0.308, -0.123], 0.128, 0.238, 0.361, 7)
    lit.tube('#ff7b36', [-0.347, 0.49, -0.123], 0.109, 0.121, 0.032, 7)
    for (const side of [-1, 1]) k.ball(cream, [side * 0.148, 0.351, 0.397], [0.037, 0.055, 0.037])
    const embers = new Kit()
    for (const [x, y, z] of [
      [0.084, 0.869, 0.071],
      [-0.104, 0.956, -0.065],
      [0.141, 0.994, -0.091],
      [-0.041, 0.907, 0.116],
    ])
      embers.ball(y > 0.93 ? '#ff7354' : '#ffcc26', [x, y, z], [0.054, 0.076, 0.054], [0.263, 0, -0.29])
    const sparks = embers.mesh(unlit, false)
    sparks.name = 'embers'
    root.add(sparks)
  } else {
    k.bevel('#bf723c', [0, 0.479, 0], [0.936, 0.711, 0.808], 0.065)
    k.box('#f9c75a', [0, 0.485, 0], [0.14, 0.732, 0.833])
    k.box('#ffdf8d', [0, 0.554, 0], [0.953, 0.106, 0.818])
    k.box(cream, [0.262, 0.678, 0.412], [0.254, 0.17, 0.015], [0, 0, -0.138])
    k.box('#de5146', [0.315, 0.71, 0.421], [0.092, 0.079, 0.01], [0, 0, -0.138])
    for (const s of [-1, 1]) k.tube(pink, [s * 0.089, 0.878, 0], 0.104, 0.101, 0.087, 7, axis)
  }
  root.add(k.mesh(solids))
  if (lit.p.length) root.add(lit.mesh(unlit, false))
  return root
}
export class Keepsakes {
  // IDs 1–8 are collectible. ID 9 carries the delivery mission's parcel.
  private items = Array.from({ length: 9 }, (_, i) => trinket(i + 1))
  private rotor = this.items[6].getObjectByName('pinwheel')!
  private sparks = this.items[7].getObjectByName('embers')!
  private active?: T.Group
  detach() {
    this.active?.removeFromParent()
    this.active = undefined
  }
  equip(car: Vehicle, id: number, t: number) {
    const item = this.items[id - 1]
    if (item !== this.active) {
      this.detach()
      if (!item) return
      this.active = item
      car.body.add(item)
    }
    if (item) {
      const { mountY, mountZ } = carSpecs[car.model]
      item.position.set(0, mountY, mountZ)
      item.scale.setScalar(car.model === 2 ? 0.928 : 0.814)
      item.rotation.z = id === 1 ? 0 : Math.sin(t * 4.173) * 0.019
      if (id === 7) this.rotor.rotation.z = -t * 2.28 + 0.186 * Math.sin(t * 1.76)
      if (id === 8) {
        this.sparks.rotation.y = t * 1.81
        this.sparks.position.y = 0.03 * Math.sin(t * 5.43)
      }
    }
  }
}
