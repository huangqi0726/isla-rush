import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { citizens } from '../src/core/residents'
import { FishingGame, fishSpecies, type FishCatch } from '../src/game/fishing'
import { Fishing } from '../src/view/fishing'
import { buildFish } from '../src/view/fishing-fish'

// Use the same one-button input as Session. A synthetic visitor can wait two
// seconds after the strike, then react only three times a second while reeling.
function hook(game: FishingGame) {
  game.press()
  for (let j = 0; j < 500 && game.phase !== 'bite'; j++) game.tick(0.01)
  assert.equal(game.phase, 'bite')
  game.tick(1.8)
  game.press()
  assert.equal(game.phase, 'reel')
}
function land(game: FishingGame) {
  let caught: FishCatch | undefined
  for (let i = 0; i < 1650 && !caught; i++) {
    if (i % 33 === 0 && game.phase === 'reel' && game.inZone) game.press()
    caught = game.tick(0.01)
  }
  assert.ok(caught)
  assert.equal(game.phase, 'caught')
  assert.equal(game.tick(0.01), undefined)
  return caught
}
test('first catch allows a late strike, recovers from early pulls and lands with a single button', () => {
  const game = new FishingGame(() => 0.294)
  game.press()
  for (let i = 0; i < 100; i++) game.tick(0.01)
  assert.equal(game.phase, 'wait')
  game.press()
  assert.equal(game.feedback, 'early')
  for (let i = 0; i < 100 && game.phase === 'wait'; i++) game.tick(0.025)
  game.tick(3.15)
  game.press()
  assert.equal(game.phase, 'reel')
  game.press()
  assert.ok(game.tension > 0.21)
  const caught = land(game)
  assert.ok(caught.first && caught.record && caught.best === caught.cm)
  assert.equal(game.count, 1)
})
test('six visits can fill the book, and a shorter repeat preserves the best centimetres', () => {
  const game = new FishingGame(() => 0)
  for (let i = 0; i < fishSpecies.length; i++) {
    game.reset(game.records)
    hook(game)
    const caught = land(game),
      kind = fishSpecies[caught.index]
    assert.equal(caught.name, kind.name)
    assert.ok(caught.first && caught.cm >= kind.min && caught.cm <= kind.max)
    assert.equal(game.count, i + 1)
  }
  const best = fishSpecies.map(type => type.max)
  game.reset(best)
  hook(game)
  const caught = land(game)
  assert.ok(!caught.first && !caught.record && caught.cm < caught.best)
  assert.deepEqual(game.records, best)
})
test('missing a bite or ignoring line tension ends a cast without changing any record', () => {
  const game = new FishingGame(() => 0.417)
  game.reset([43, 0, 0, 0, 0, 0])
  game.press()
  for (let i = 0; i < 720; i++) game.tick(0.01)
  assert.equal(game.feedback, 'lost')
  hook(game)
  for (let i = 0; i < 15; i++) game.tick(1)
  assert.equal(game.feedback, 'snap')
  assert.deepEqual(game.records, [43, 0, 0, 0, 0, 0])
})
test('the line, wake and catch belong to one reusable scene, with one save per landing', () => {
  let writes = 0
  const sim = {
    panel: 'fishing' as const,
    save: { fish: [0, 0, 0, 0, 0, 0] },
    fx: () => {},
    persist: () => {
      writes++
    },
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(50, 16 / 9, 0.1, 3000)
  const sport = new Fishing(scene, camera)
  assert.equal(scene.children.length, 0)
  sport.press()
  let landed = 0
  for (let i = 0; i < 840; i++) {
    const game = sport.game
    if (game.phase === 'bite' || (game.phase === 'reel' && game.inZone && i % 14 === 0)) sport.press()
    const result = sport.update(0.025, sim)
    if (result) {
      landed++
      assert.equal(sim.save.fish[result.index], result.cm)
    }
    assert.ok(camera.position.toArray().every(Number.isFinite))
  }
  assert.equal(landed, 1)
  assert.equal(writes, 1)
  sport.hide()
  assert.ok(!scene.children[0].visible)
  sport.update(0.016, sim)
  assert.equal(sport.game.phase, 'ready')
  assert.equal(sport.game.count, 1)
  sport.dispose()
  assert.equal(scene.children.length, 0)
})
test('every species has distinct, finite geometry and an articulated tail', () => {
  const forms = new Set<string>()
  for (const i of fishSpecies.keys()) {
    const { root, length, tail } = buildFish(i)
    assert.ok(length > 0.8 && length < 1.4 && root.children.includes(tail))
    const bounds = new T.Box3().setFromObject(root)
    forms.add(
      bounds
        .getSize(new T.Vector3())
        .toArray()
        .map(v => v.toFixed(2))
        .join(',')
    )
    root.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
      assert.ok(o.geometry.attributes.position.count / 3 < 5000)
      o.geometry.dispose()
    })
    tail.material.dispose()
  }
  assert.equal(forms.size, 6)
})

test('the angler and moving float stay framed in both phone orientations and on desktop', () => {
  const { x, z } = citizens[0].pose
  for (const aspect of [360 / 780, 16 / 9, 844 / 390]) {
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(50, aspect, 0.1, 3000)
    const sport = new Fishing(scene, camera)
    const sim = { panel: 'fishing' as const, save: { fish: [0, 0, 0, 0, 0, 0] }, fx() {}, persist() {} }
    sport.update(0.01, sim)
    camera.updateMatrixWorld()
    const npc = new T.Vector3(x, 5.46, z).project(camera)
    assert.ok(Math.abs(npc.x) < 0.83 && Math.abs(npc.y) < 0.65)
    const float = scene.getObjectByName('pier-float')!
    sport.press()
    for (let i = 0; i < 96; i++) {
      sport.update(0.01, sim)
      camera.updateMatrixWorld()
      const marker = float.position.clone().project(camera)
      assert.ok(Math.abs(marker.x) < 0.81 && Math.abs(marker.y) < 0.8)
    }
    sport.dispose()
  }
})
