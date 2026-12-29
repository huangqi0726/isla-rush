// Copy just the production Vite build to the existing documentation tree.
// GitHub Pages serves main:/docs. Never empty the directory containing the gallery.
import {
  readFileSync,
  readdirSync,
  lstatSync,
  copyFileSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  unlinkSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { strict as assert } from 'node:assert'

const root = 'docs'
const assets = 'assets'
const common = ['isla.svg', 'daylight.png', 'sunset.png', 'audio/tangerine.mp3']
const generated = /^(?:[0-6]|index|three|[a-z0-9-]+-normal|[a-z0-9-]+-italic)-[\w-]{8,}\.(?:webp|woff2|js|css)$/
const html = readFileSync('dist/index.html', 'utf8')
assert.ok(html.includes('风屿飞驰 · ISLA RUSH') && html.includes('third-party-licenses'))
assert.ok(!html.includes('@vite/client'))
const bundle = readdirSync('dist/assets')
assert.ok(bundle.some(f => f.endsWith('.js')) && bundle.some(f => f.endsWith('.css')))
for (const name of bundle) assert.ok(generated.test(name), 'Unexpected production asset ' + name)
for (const file of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  assert.ok(file[1].startsWith('./'), 'Non-relative project URL ' + file[1])
  assert.ok(
    common.includes(file[1].slice(2)) || bundle.some(name => file[1] === './assets/' + name),
    'Missing URL ' + file[1]
  )
}
for (const folder of [root, join(root, assets), join(root, 'audio')]) {
  if (!existsSync(folder)) mkdirSync(folder)
  assert.ok(lstatSync(folder).isDirectory())
}
function place(source, dest) {
  assert.ok(lstatSync(source).isFile() && lstatSync(dirname(dest)).isDirectory())
  if (existsSync(dest)) assert.ok(lstatSync(dest).isFile())
  copyFileSync(source, dest)
  assert.deepEqual(readFileSync(dest), readFileSync(source))
}
for (const name of [...common, ...bundle.map(f => assets + '/' + f), 'index.html'])
  place(join('dist', name), join(root, name))
place('LICENSE', 'docs/LICENSE')
if (!existsSync('docs/.nojekyll')) writeFileSync('docs/.nojekyll', '', { flag: 'wx' })
for (const name of readdirSync('docs/assets')) {
  if (!generated.test(name) || bundle.includes(name)) continue
  const file = join(root, assets, name)
  assert.ok(lstatSync(file).isFile())
  unlinkSync(file)
}
console.log('GitHub Pages · main/docs · ' + bundle.length + ' production assets verified.')
