import assert from 'node:assert/strict'
import test from 'node:test'
import type { Kit } from '../src/view/kit'
import { streetDetails } from '../src/view/market'
import { metroProps } from '../src/view/metro'
import { localModels } from '../src/view/town'
import { shop } from '../src/view/village'

const models = new Map<string, Kit[]>()
for (let i = 0; i < 5; i++) models.set('shop' + i, [shop(i)])
for (const { kit, emission } of [localModels(), metroProps(), streetDetails()]) {
  for (const [name, k] of Object.entries(kit)) {
    if (/^(tower|home|shoten|izakaya|produce|ramenCart|coffee)/.test(name)) models.set(name, [k, emission[name]])
  }
}

test('storefronts keep their original meshes, night layers and signage anchors', () => {
  assert.equal(models.size, 37)
  for (const [name, parts] of models) {
    for (const model of parts) {
      assert.ok(model.p.length > 0 && model.p.length % 9 === 0, name)
      assert.equal(model.n.length, model.p.length)
      assert.equal(model.c.length, model.p.length)
      assert.ok(
        model.p.every(Number.isFinite) && model.n.every(Number.isFinite) && model.c.every(Number.isFinite),
        name
      )
    }
    if (name.startsWith('shop')) {
      const frame = name === 'shop4' ? 3.923 : 5.487
      // Existing signage is drawn in scenery.ts. No added geometry may
      // project through the face of a shop sign.
      const { p } = parts[0]
      for (let j = 0; j < p.length; j += 3) {
        if (Math.abs(p[j]) < 2.31 && Math.abs(p[j + 1] - (name === 'shop4' ? 4.057 : 3.514)) < 0.441)
          assert.ok(p[j + 2] < frame, name)
      }
    }
  }
})

test('wall relief and display details remain below the previous triangle budgets', () => {
  for (const [prefix, limit] of [
    ['shop', 24570],
    ['tower', 35608],
    ['home', 8078],
    ['shoten', 24384],
    ['izakaya', 9024],
    ['produce', 1068],
    ['ramenCart', 924],
    ['coffee', 984],
  ] as const) {
    let triangles = 0
    for (const [name, parts] of models)
      if (name.startsWith(prefix)) for (const p of parts) triangles += p.p.length / 9
    assert.ok(triangles > 0 && triangles <= limit, prefix + ' ' + triangles)
  }
})
