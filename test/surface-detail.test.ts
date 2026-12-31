import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { roads, roadById } from '../src/core/roads'
import { Ribbon, roadSection, crossScale, stationScale } from '../src/view/surface-ribbon'
import { surfacePattern } from '../src/view/surface-patterns'

test('all island ribbons interpolate metres through tile seams and finish before road junctions', () => {
  const ribbon = new Ribbon()
  for (const r of roads) {
    const w = r.width * 0.5,
      n = Math.ceil(r.length / 117)
    assert.equal(roadSection(r, 0).weight, 0, r.id)
    assert.equal(roadSection(r, r.length).weight, 0, r.id)
    const pitch = w / (r.bridge || (r.region === 3 && r.width >= 17) ? 2 : 1)
    let previous: number[] | undefined
    for (let tile = 0; tile < n; tile++) {
      const start = (r.length * tile) / n,
        end = (r.length * (tile + 1)) / n
      const a = roadSection(r, start),
        b = roadSection(r, end)
      ribbon.reset()
      ribbon.quad(0, -w, w, a, b)
      const uv = ribbon.attribute(6)
      const values = (j: number) => [uv.getX(j), uv.getY(j), uv.getZ(j), uv.getW(j)]
      if (previous) assert.deepEqual(values(0), previous, r.id)
      assert.deepEqual(values(0), values(3))
      assert.deepEqual(values(2), values(4))
      assert.ok(Math.abs(uv.getX(0) * crossScale + w + a.bend) < 0.001)
      assert.ok(Math.abs(uv.getY(5) * stationScale - end) < 0.04, r.id)
      assert.ok(Math.abs(uv.getZ(5) * crossScale - (r.dirt ? -pitch : pitch)) < 0.001)
      previous = values(5)
    }
  }
})

test('lane metadata leaves paint and walkways unmarked, including after a large tile is reused', () => {
  const ribbon = new Ribbon(),
    road = roadById.AB
  const a = roadSection(road, 23),
    b = roadSection(road, 25)
  ribbon.quad(18000, -2, 2, a, b)
  const first = ribbon.attribute(18009)
  assert.equal(first.count, 18009)
  assert.equal(first.normalized, true)
  assert.equal(first.array.byteLength, 18009 * 8)
  assert.ok(first.getW(18003) > 0.6)
  ribbon.reset()
  ribbon.quad(6, -2, 2, a, b)
  const second = ribbon.attribute(18006)
  for (const i of [0, 5, 12, 18003, 18005]) {
    assert.equal(second.getW(i), 0)
    assert.equal(second.getZ(i), 0)
  }
  assert.ok(first.getW(18003) > 0.6)
})

test('grass, stone, repairs and polish share one repeatable, filtered detail texture', () => {
  const tex = surfacePattern()
  assert.equal(tex, surfacePattern())
  assert.equal(tex.wrapS, T.RepeatWrapping)
  assert.equal(tex.wrapT, T.RepeatWrapping)
  assert.equal(tex.generateMipmaps, true)
  assert.equal(tex.minFilter, T.LinearMipmapLinearFilter)
  const data = tex.image.data
  assert.ok(data)
  assert.equal(data.length, 512 * 512 * 4)
  for (let c = 0; c < 4; c++) {
    let dark = 0,
      light = 0
    for (let j = c; j < data.length; j += 4) {
      if (data[j] < 105) dark++
      if (data[j] > 148) light++
    }
    assert.ok(dark > 256 && light > 256)
  }
})
