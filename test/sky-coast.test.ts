import assert from 'node:assert/strict'
import test from 'node:test'
import { EDGE } from '../src/core/world'
import { tideLevel } from '../src/core/outer-islands'
import { coastMap, distantIslands, horizonParallax, unitsPerMetre, waterline } from '../src/view/sky-coast'

test('the R8 coast field separates deep channels and keeps the physical tide within half a sample', () => {
  const ebb = tideLevel(11.36)
  const flood = tideLevel(17.36)
  const levels = [-3, -3, -3, -3, -2, -1, ebb, 0.173, flood, 1, 17]
  const shore = [-163, -112, -67, -4, -2, -1, 0, -8, 0, 3, 7]
  const map = coastMap(Float32Array.from(levels), Float32Array.from(shore))
  assert.equal(map.byteLength, levels.length)
  assert.equal(map[0], 0)
  assert.equal(map.at(-1), 255)
  for (let i = 1; i < map.length; i++) assert.ok(map[i] > map[i - 1])
  for (let i = 3; i < levels.length - 1; i++) {
    const height = (map[i] - waterline) / unitsPerMetre
    assert.ok(Math.abs(height - levels[i]) <= 0.5 / unitsPerMetre)
  }
})

test('the horizon leaves open water and remains behind nearby islands even at the edge of the map', () => {
  const hills = distantIslands()
  const { position, normal } = hills.attributes
  const drift = Math.SQRT2 * EDGE * (1 - horizonParallax)
  const occupied = new Set<number>()
  assert.ok(position.count > 0 && position.count / 3 <= 2700)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const radius = Math.hypot(x, z)
    assert.ok(radius - drift > 950 && radius + drift < 2200)
    assert.ok(Number.isFinite(y))
    assert.ok(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > 0.99)
    assert.ok(x * normal.getX(i) + z * normal.getZ(i) < 0)
    if (y > 8) occupied.add(Math.floor((Math.atan2(x, z) * 36) / Math.PI))
  }
  assert.ok(occupied.size > 36 && occupied.size < 72)
  hills.dispose()
})
