import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'

// Assert that nothing essential is left as a second file in the portable build.
const version = JSON.parse(await readFile('package.json', 'utf8')).version
const marker = '<meta name="application-version" content="' + version + '"'
const portable = resolve('portable', 'ISLA-RUSH.html')
const html = await readFile(portable, 'utf8')
assert.deepEqual(await readdir('portable'), ['ISLA-RUSH.html'])
assert.match(html, /<title>风屿飞驰 · ISLA RUSH<\/title>/)
assert.doesNotMatch(html, /<script\b[^>]+src=|<link\b[^>]+(?:stylesheet|modulepreload)/i)
assert.doesNotMatch(html, /__ISLA_(?:AUDIO|SKY|DAY)__|@vite\/client|test\/visual\.html/)
assert.match(html, /data:font\/woff2;base64/)
for (const asset of ['sunset.png', 'daylight.png', 'audio/tangerine.mp3', 'isla.svg']) {
  const actual = await readFile(resolve('public', asset))
  const copy = await readFile(resolve('dist', asset))
  assert.deepEqual(actual, copy)
  assert.ok(html.includes(actual.toString('base64')), asset + ' was not inlined')
}
const cards = await readdir('src/art/cards')
assert.equal(cards.filter(name => /^\d+\.webp$/.test(name)).length, 7)
for (let i = 0; i < 7; i++) {
  const img = await readFile(resolve('src/art/cards', i + '.webp'))
  assert.ok(html.includes(img.toString('base64')), 'Missing island photograph ' + i)
}
assert.ok(html.includes('third-party-licenses'))
assert.ok(html.includes(marker), 'Portable version missing')
const web = await readFile('dist/index.html', 'utf8')
assert.ok(web.includes(marker), 'Web version missing')
for (const file of web.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)) {
  const asset = await readFile(resolve('dist', file[1]))
  assert.ok(asset.length > 0)
}
const files = await readdir('dist')
assert.ok(!files.includes('test') && !files.includes('.work'))
console.log('Web distribution and single-file build verified.')
