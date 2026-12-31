import assert from 'node:assert/strict'
import test from 'node:test'
import { bridges } from '../src/core/roads'
import { type V3 } from '../src/core/math'
import { riverBridges } from '../src/core/outer-islands'
import { bridgePanel } from '../src/game/ambience'
import { Kit } from '../src/view/kit'
import { dash, expansionJoints } from '../src/view/road-markings'
import { oceanSpan, seaSpans } from '../src/view/sea-spans'

test('all sea crossings fit their guarded deck and 11.79 m overhead clearance', () => {
  const ocean = bridges.filter(r => !riverBridges.includes(r.id))
  assert.equal(ocean.length, Object.keys(seaSpans).length)
  assert.equal(new Set(ocean.map(r => seaSpans[r.id][0])).size, 4)
  for (const r of ocean) {
    const n = r.length > 800 ? 5 : 3,
      length = (r.length - 64) / n,
      w = r.width / 2
    const pos = (s: number, u: number, h: number): V3 => [u, 16 + h, -s]
    for (let j = 0; j < n; j++) {
      const kit = new Kit(),
        lit = new Kit()
      oceanSpan(kit, lit, pos, 32 + j * length, length, w, 0, seaSpans[r.id], j === 0, j === n - 1)
      assert.ok(lit.p.length > 0)
      assert.ok((kit.p.length + lit.p.length) / 9 < 3000)
      for (const { p, n, c } of [kit, lit]) {
        assert.ok(p.every(Number.isFinite) && n.every(Number.isFinite) && c.every(Number.isFinite))
        for (let i = 0; i < p.length; i += 3) {
          const x = Math.abs(p[i]),
            h = p[i + 1] - 16
          assert.ok(
            h <= 35 && (h < 0 || h >= 11.79 || x >= w + 0.111),
            r.id + ' at ' + (-p[i + 2]).toFixed(1) + 'm'
          )
        }
      }
    }
  }
})

test('visible expansion joints agree with axle sounds at both abutments and each panel', () => {
  for (const r of bridges) {
    const joints = expansionJoints(r.length)
    assert.equal(joints[0], 16)
    assert.ok(Math.abs(joints.at(-1)! - (r.length - 16)) < 0.00001)
    for (const [i, s] of joints.entries()) {
      assert.equal(bridgePanel(r.at(s - 0.03)), i)
      assert.equal(bridgePanel(r.at(s + 0.03)), i === joints.length - 1 ? 0 : i + 1)
    }
  }
})

test('paint lengths stay in metres across irregular tile and geometry boundaries', () => {
  for (const [period, paint] of [
    [8.6, 4.3],
    [10.7, 4.28],
    [11.9, 0.168],
    [5.6, 0.36],
  ]) {
    let total = 0
    for (let i = 0; i < 83; i++) {
      const from = (period * 12 * i) / 83,
        to = (period * 12 * (i + 1)) / 83
      const mark = dash(from, to, period, paint)
      if (mark) {
        assert.ok(mark[0] >= from && mark[1] <= to)
        total += mark[1] - mark[0]
      }
    }
    assert.ok(Math.abs(total - paint * 12) < 1e-7)
  }
})
