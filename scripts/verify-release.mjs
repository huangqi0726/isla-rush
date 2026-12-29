// Offline release checks. Run from the checkout root after scripts/archive.py.
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { posix, win32 } from 'node:path'
import { crc32, inflateRawSync } from 'node:zlib'

const latest = 'https://github.com/huangqi0726/isla-rush/releases/latest'
const html = 'ISLA-RUSH.html'
const play = 'ISLA-RUSH-Play.zip'
const portable = 'portable/' + html
const archive = 'release/' + play
const checksum = 'release/SHA256SUMS.txt'
const buildHint =
  'Windows 玩家请从 ' + latest + ' 下载 ' + play + ' 并完整解压。开发者请运行 npm ci 和 npm run portable。'

function check(ok, message) {
  if (!ok) throw new Error(message)
}

// Check the case of every component even on Windows. Do not follow a junction
// or a symlink from the checkout into a local profile.
function inspect(file, rules = []) {
  const parts = file.split('/')
  let path = '.'
  for (const part of parts) {
    if (part === '.') continue
    check(part !== '..' && part && !part.includes('\\'), '路径越界 ' + file)
    check(part !== '.git', '说明页不能指向本地仓库元数据')
    check(readdirSync(path).includes(part), '文件缺失或大小写不匹配 ' + file)
    path = posix.join(path, part)
    const info = lstatSync(path)
    check(!info.isSymbolicLink(), '不允许链接到其他位置 ' + file)
    let ignored = false
    for (const { pattern, directory, negate, anchored } of rules) {
      if (directory && !info.isDirectory()) continue
      const name = anchored ? path : part
      // Git globs also match leading dots, unlike path.matchesGlob.
      const visibleDots = name.replace(/(^|\/)\./g, '$1_.')
      if (posix.matchesGlob(name, pattern) || (name !== visibleDots && posix.matchesGlob(visibleDots, pattern)))
        ignored = !negate
    }
    check(!ignored, '说明页指向 .gitignore 排除的路径 ' + file)
  }
  return lstatSync(path)
}

function read(file) {
  check(inspect(file).isFile(), '需要常规文件 ' + file)
  return readFileSync(file)
}

function ignoreRules() {
  const rules = []
  for (let line of read('.gitignore').toString().split(/\r?\n/)) {
    line = line.trim()
    if (!line || line.startsWith('#')) continue
    const negate = line.startsWith('!')
    if (negate) line = line.slice(1)
    const directory = line.endsWith('/')
    if (directory) line = line.slice(0, -1)
    const anchored = line.includes('/')
    rules.push({ pattern: line.replace(/^\//, ''), directory, negate, anchored })
  }
  return rules
}

// The docs use inline Markdown destinations, reference definitions and HTML
// links. Skip fenced, indented and inline code examples before scanning them.
function* links(source) {
  let fence = ''
  for (const [index, raw] of source
    .replace(/<!--[\s\S]*?-->|<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, s => s.replace(/[^\n]/g, ' '))
    .split(/\r?\n/)
    .entries()) {
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(raw)
    if (fence) {
      if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = ''
      continue
    }
    if (marker) {
      fence = marker[1]
      continue
    }
    if (/^(?: {4}|\t)/.test(raw)) continue
    const line = raw.replace(/(\x60+).*?\1/g, '')
    const destinations = /(?:\[([^\]]*)\]\(\s*|^ {0,3}\[[^\]]+\]:\s*)(?:<([^>]+)>|((?:\\.|[^\s()\\]|\([^()]*\))+))/g
    for (const m of line.matchAll(destinations)) yield [m[2] ?? m[3], index + 1, m[1] ?? '']
    for (const m of line.matchAll(/<[a-z][^>]*?\s(?:href|src|poster)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi))
      yield [m[1] ?? m[2] ?? m[3], index + 1]
    for (const m of line.matchAll(/<((?:https?|file):[^>\s]+)>/gi)) yield [m[1], index + 1]
  }
}

function verifyDocs() {
  const rules = ignoreRules()
  const pages = new Set(['README.md'])
  const downloads = new Set([html, play].map(name => latest + '/download/' + name))
  let local = 0
  for (const page of pages) {
    for (const [url, line, label = ''] of links(read(page).toString())) {
      try {
        if (/^https?:\/\//i.test(url)) {
          const u = new URL(url)
          const host = u.hostname.replace(/\.$/, '')
          check(!u.username && !u.password, '外链不能带凭据')
          check(
            !/(?:^|\.)localhost$|\.local$|^(?:127\.|0\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|\[::1?\]$)/i.test(
              host
            ),
            '说明页不能链接本机或局域网地址'
          )
          if (/\/releases\/latest\/download(?:\/|$)/i.test(u.pathname)) {
            check(
              [html, play].some(name => url === latest + '/download/' + name),
              '下载链接的仓库、路径或文件名不正确'
            )
            if (/\.html|单文件/i.test(label)) check(url.endsWith('/' + html), '单文件版下载链接与名称不符')
            if (/\.zip|游玩包/i.test(label)) check(url.endsWith('/' + play), 'Windows 游玩包下载链接与名称不符')
            if (page === 'README.md') downloads.delete(url)
          }
          continue
        }
        if (url.startsWith('#') || url.startsWith('mailto:')) continue
        const target = decodeURIComponent(url.split(/[?#]/, 1)[0].replace(/\\([ ()])/g, '$1'))
        check(target && !win32.isAbsolute(target) && !/[:\\\0]|^~(?:\/|$)/.test(target), '禁止本机或绝对路径')
        const relative = posix.normalize(posix.join(posix.dirname(page), target)).replace(/\/$/, '')
        check(relative !== '..' && !relative.startsWith('../'), '说明页路径超出仓库')
        const entry = inspect(relative, rules)
        if (entry.isFile() && /\.(?:md|html?)$/i.test(relative)) pages.add(relative)
        local++
      } catch (error) {
        throw new Error(page + ' 第 ' + line + ' 行，' + error.message)
      }
    }
  }
  check(!downloads.size, 'README.md 缺少准确的下载链接 ' + [...downloads].join('、'))
  console.log('已校验 ' + pages.size + ' 个说明页、' + local + ' 个本地链接和两个 Release 下载路径。')
}

function verifyLauncher(bytes) {
  const cmd = bytes.toString('utf8')
  check(
    cmd.startsWith('@echo off\r\n') && !/(?<!\r)\n/.test(cmd),
    '启动游戏.cmd 应使用无 BOM 的 UTF-8 与 CRLF 换行'
  )
  const guard = /^if not exist "%game%" goto :([\w-]+)\s*$/im.exec(cmd)
  check(
    guard &&
      cmd.slice(0, guard.index).includes('set "game=%~dp0portable\\ISLA-RUSH.html"') &&
      guard.index < cmd.indexOf('node.exe "%~dp0scripts\\play.mjs" --open'),
    '启动游戏.cmd 未在启动前检查单文件版'
  )
  const notice = cmd.split(new RegExp('^:' + guard[1] + '\\s*$', 'im'))[1]?.split(/^:/m)[0] ?? ''
  check(
    [latest, play, html, 'npm run portable'].every(s => notice.includes(s)) &&
      /(?:缺少|没有|找不到|未找到)/.test(notice) &&
      /^pause\s*$/im.test(notice) &&
      /exit \/b [1-9]/i.test(notice),
    '启动游戏.cmd 缺少可读的下载、解压或构建提示'
  )
}

function verifyPortable(bytes) {
  const page = bytes.toString('utf8')
  check(
    page.includes('<title>风屿飞驰 · ISLA RUSH</title>') &&
      page.includes('third-party-licenses') &&
      page.includes('data:font/woff2;base64,') &&
      page.includes('data:audio/mpeg;base64,'),
    '单文件版缺少标题、许可、字体或电台'
  )
  check(
    !/<script\b[^>]+src=|<link\b[^>]+(?:stylesheet|modulepreload)|@vite\/client|__ISLA_(?:DAY|AUDIO|SKY)__|file:\/\/\/|[A-Z]:[\\/]+Users[\\/]/i.test(
      page
    ),
    '单文件版含外部依赖、开发标记或本机路径'
  )
  check(inspect('src/art/cards').isDirectory(), '找不到岛屿图片目录')
  const cards = readdirSync('src/art/cards').filter(p => /^\d+\.webp$/.test(p))
  check(
    cards.length > 0 && (page.match(/data:image\/webp;base64,/g) ?? []).length === cards.length,
    '单文件版与源码的岛屿图片数量不一致，请运行 npm run portable 重新构建'
  )
  for (const name of cards) {
    const image = read('src/art/cards/' + name)
    check(image.length && page.includes(image.toString('base64')), '单文件版缺少当前岛屿图片 ' + name)
  }
}

// Only the small, single-disk ZIP format produced by archive.py is needed.
// Validate both directories and each payload in memory without extracting or
// executing any files. Reject trailing data, comments, extras and extra files.
function verifyZip(zip, files) {
  const end = zip.length - 22
  check(
    end >= 0 && zip.readUInt32LE(end) === 0x06054b50 && zip.readUInt16LE(end + 20) === 0,
    '游玩包末尾损坏或含额外资料'
  )
  check(
    zip.readUInt32LE(end + 4) === 0 &&
      zip.readUInt16LE(end + 8) === files.size &&
      zip.readUInt16LE(end + 10) === files.size,
    '游玩包只能包含 archive.py 指定的四个文件'
  )
  const directory = zip.readUInt32LE(end + 16)
  check(directory + zip.readUInt32LE(end + 12) === end, '游玩包目录范围不正确')
  let cursor = directory,
    local = 0
  const expected = new Map(files)
  for (let i = 0; i < files.size; i++) {
    check(cursor + 46 <= end && zip.readUInt32LE(cursor) === 0x02014b50, '游玩包中央目录损坏')
    const length = zip.readUInt16LE(cursor + 28),
      flags = zip.readUInt16LE(cursor + 8)
    const method = zip.readUInt16LE(cursor + 10),
      size = zip.readUInt32LE(cursor + 20)
    const name = zip.subarray(cursor + 46, cursor + 46 + length)
    const key = name.toString('utf8')
    const original = expected.get(key)
    check(original && name.equals(Buffer.from(key)), '游玩包包含意外文件或重复条目')
    expected.delete(key)
    const mode = zip.readUInt32LE(cursor + 38) >>> 28
    check(
      (mode === 0 || mode === 8) &&
        (method === 0 || method === 8) &&
        flags === (/[^\x00-\x7f]/.test(key) ? 0x800 : 0) &&
        zip.readUInt32LE(cursor + 30) === 0 &&
        zip.readUInt16LE(cursor + 34) === 0,
      '游玩包内含额外元数据、链接或不支持的格式'
    )
    check(
      zip.readUInt32LE(cursor + 24) === original.length &&
        zip.readUInt32LE(cursor + 42) === local &&
        local + 30 <= directory &&
        zip.readUInt32LE(local) === 0x04034b50 &&
        zip.readUInt16LE(local + 28) === 0 &&
        zip.subarray(cursor + 8, cursor + 30).equals(zip.subarray(local + 6, local + 28)) &&
        name.equals(zip.subarray(local + 30, local + 30 + length)),
      '游玩包与本地文件或 ZIP 头不一致 ' + key
    )
    const start = local + 30 + length
    check(start + size <= directory && size > 0 && original.length > 0, '游玩包条目大小不正确 ' + key)
    const payload = zip.subarray(start, start + size)
    const result = method === 8 ? inflateRawSync(payload, { info: true, maxOutputLength: original.length }) : null
    const content = result?.buffer ?? payload
    check(
      (!result || result.engine.bytesWritten === size) &&
        crc32(content) === zip.readUInt32LE(cursor + 16) &&
        content.equals(original),
      '游玩包内容与当前构建不一致 ' + key
    )
    local = start + size
    cursor += 46 + length
  }
  check(cursor === end && local === directory && !expected.size, '游玩包存在未登记资料')
}

function main() {
  const pkg = JSON.parse(read('package.json').toString())
  const lock = JSON.parse(read('package-lock.json').toString())
  check(
    pkg.name === 'isla-rush' &&
      /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/.test(pkg.version) &&
      lock.version === pkg.version &&
      lock.packages?.['']?.version === pkg.version,
    'package.json 与锁文件的版本号缺失或不一致'
  )
  console.log('正在校验 ISLA RUSH v' + pkg.version)
  let page
  try {
    page = read(portable)
  } catch (error) {
    throw new Error('缺少或无法读取 ' + portable + '。' + buildHint + '（' + error.message + '）')
  }
  verifyDocs()
  const cmd = read('启动游戏.cmd')
  verifyLauncher(cmd)
  verifyPortable(page)
  const marker = '<meta name="application-version" content="' + pkg.version + '"'
  check(page.includes(marker), '单文件版的版本和 package.json 不一致')
  const published = read('docs/index.html')
  check(
    published.includes(marker) && published.equals(read('dist/index.html')),
    '网页版与当前构建不一致，请先运行 npm run build:pages'
  )
  for (const name of [
    'isla.svg',
    'daylight.png',
    'sunset.png',
    'audio/tangerine.mp3',
    ...readdirSync('dist/assets').map(n => 'assets/' + n),
  ]) {
    check(read('docs/' + name).equals(read('dist/' + name)), '网页版文件与构建不一致 ' + name)
  }
  const zip = read(archive)
  const files = new Map([
    ['ISLA-RUSH/' + portable, page],
    ['ISLA-RUSH/启动游戏.cmd', cmd],
    ['ISLA-RUSH/开始游玩.txt', read('开始游玩.txt')],
    ['ISLA-RUSH/scripts/play.mjs', read('scripts/play.mjs')],
  ])
  for (const [name, bytes] of files) {
    if (bytes === page) continue
    check(
      !/(?:file:\/\/\/|[A-Z]:[\\/]+(?:Users|Documents and Settings)[\\/]|\/home\/[^/]+\/|\/Users\/[^/]+\/)/i.test(
        bytes.toString()
      ),
      '游玩包包含个人目录路径 ' + name
    )
  }
  verifyZip(zip, files)
  const sum = (data, name) => createHash('sha256').update(data).digest('hex') + '  ' + name + '\n'
  const output = sum(page, html) + sum(zip, play)
  const temp = checksum + '.' + process.pid + '.tmp'
  writeFileSync(temp, output, { flag: 'wx' })
  try {
    renameSync(temp, checksum)
  } catch (error) {
    rmSync(temp, { force: true })
    throw error
  }
  console.log('游玩包四个文件均与本地一致。已写入 ' + checksum + '\n' + output.trimEnd())
}

try {
  main()
} catch (error) {
  console.error('发布校验失败。' + error.message)
  process.exitCode = 1
}
