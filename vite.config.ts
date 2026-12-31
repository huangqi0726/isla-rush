import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'

const version = JSON.parse(readFileSync('package.json', 'utf8')).version as string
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
      __ISLA_VERSION__: JSON.stringify(version),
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
            html = html.replace('</head>', '<meta name="application-version" content="' + version + '" />\n</head>')
            if (standalone) html = html.replace('./isla.svg', inline('isla.svg', 'image/svg+xml'))
            else if (command === 'build')
              html = html.replace(
                '</head>',
                `
              <meta property="og:type" content="website" />
              <meta property="og:title" content="风屿飞驰 · ISLA RUSH" />
              <meta property="og:description" content="和季遥穿过七座岛、160 公里的山海公路。自由驾驶、徒步、海钓和环岛竞速。" />
              <meta property="og:url" content="https://huangqi0726.github.io/isla-rush/" />
              <meta property="og:image" content="https://huangqi0726.github.io/isla-rush/gallery/jiyao.jpg" />
              <meta property="og:image:alt" content="季遥与赤狐 R4 在风屿码头" />
              <meta name="twitter:card" content="summary_large_image" />
            </head>`
              )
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
