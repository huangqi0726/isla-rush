import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'

const licenses = [
  'three',
  '@fontsource-variable/noto-sans-sc',
  '@fontsource-variable/teko',
  '@fontsource/racing-sans-one',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
]
const credits =
  readFileSync('LICENSE', 'utf8') +
  '\n' +
  licenses.map(name => '\n' + name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8')).join('\n')
const inline = (path: string, mime: string) =>
  'data:' + mime + ';base64,' + readFileSync('public/' + path).toString('base64')
export default defineConfig(({ mode, command }) => {
  const standalone = mode === 'portable'
  const path = command === 'serve' ? '/' : './'
  return {
    base: path,
    server: { watch: { ignored: ['**/.work/**', '**/release/**', '**/portable/**', '**/dist/**'] } },
    publicDir: standalone ? false : 'public',
    define: {
      __ISLA_SKY__: JSON.stringify(standalone ? inline('sunset.png', 'image/png') : path + 'sunset.png'),
      __ISLA_DAY__: JSON.stringify(standalone ? inline('daylight.png', 'image/png') : path + 'daylight.png'),
      __ISLA_AUDIO__: JSON.stringify(
        standalone ? inline('audio/tangerine.mp3', 'audio/mpeg') : path + 'audio/tangerine.mp3'
      ),
    },
    plugins: [
      {
        name: 'isla-credits',
        transformIndexHtml: {
          order: 'pre' as const,
          handler(html: string) {
            if (standalone) html = html.replace('./isla.svg', inline('isla.svg', 'image/svg+xml'))
            if (command === 'build')
              html = html.replace(
                '</body>',
                '<template id="third-party-licenses">' +
                  credits.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
                  '</template></body>'
              )
            return html
          },
        },
      },
      ...(standalone ? [viteSingleFile({ outputFileName: 'ISLA-RUSH.html' })] : []),
    ],
    build: {
      outDir: standalone ? 'portable' : 'dist',
      target: 'es2022',
      // Keep the stable engine cacheable across game updates. The portable
      // target intentionally remains a single self-contained document.
      rolldownOptions: standalone
        ? undefined
        : { output: { codeSplitting: { groups: [{ name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ }] } } },
      chunkSizeWarningLimit: 1150,
    },
  }
})
