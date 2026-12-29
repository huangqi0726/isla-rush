import { createServer } from 'node:http'
import { access, readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const html = await readFile(new URL('../portable/ISLA-RUSH.html', import.meta.url)).catch(error => {
  if (error.code !== 'ENOENT') throw error
  console.error('当前目录只有源码。请先运行 npm ci 和 npm run portable，或下载已构建的游玩包。')
  console.error('https://github.com/huangqi0726/isla-rush/releases/latest')
  process.exit(1)
})
const host = '127.0.0.1'
const check = process.argv.includes('--check')
const server = createServer((req, res) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || req.url?.split('?')[0] !== '/') {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': html.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Isla-Rush': '1',
  })
  res.end(req.method === 'HEAD' ? undefined : html)
})

async function listen() {
  let port = check ? 0 : 4173
  for (let attempt = 0; attempt < 10; attempt++, port++) {
    try {
      server.listen(port, host)
      await once(server, 'listening')
      return 'http://' + host + ':' + server.address().port + '/'
    } catch (err) {
      if (err.code !== 'EADDRINUSE') throw err
      // Reuse a previous launch of this game without opening a second copy of the server.
      const url = 'http://' + host + ':' + port + '/'
      try {
        const response = await fetch(url, {
          redirect: 'error',
          headers: { 'Accept-Encoding': 'identity' },
          signal: AbortSignal.timeout(750),
        })
        const type = response.headers.get('content-type') || ''
        if (response.headers.get('x-isla-rush') === '1') {
          // Reuse the same bundle only. An older launch may still be in memory
          // after the user has installed a new build in another folder.
          if (
            Number(response.headers.get('content-length')) === html.length &&
            Buffer.from(await response.arrayBuffer()).equals(html)
          )
            return url
          await response.body?.cancel().catch(() => {})
          console.warn(
            '已有其他版本占用 ' + url + '，将尝试下一个本机端口。要沿用同一存档，请关闭旧版服务后重新启动。'
          )
          continue
        }
        const size = Number(response.headers.get('content-length'))
        if (response.ok && type.startsWith('text/html') && size > 0 && size < 200000) {
          if ((await response.text()).includes('<title>风屿飞驰 · ISLA RUSH</title>')) return url
        } else await response.body?.cancel()
      } catch {
        /* Another local service is using this port. */
      }
    }
  }
  throw new Error('没有可用的本机端口，请打开 portable 中的 ISLA-RUSH.html。')
}

// Ask an installed browser for a visible window, even if it already has a
// background process. A successful spawn alone doesn't mean the command ran.
function launch(exe, args, waitForExit = false) {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, args, { stdio: 'ignore', detached: !waitForExit })
    const timer = setTimeout(
      () => {
        child.unref()
        if (waitForExit) reject(new Error('打开浏览器的命令超时'))
        else resolve()
      },
      waitForExit ? 6000 : 1800
    )
    child.once('error', err => {
      clearTimeout(timer)
      reject(err)
    })
    child.once('exit', code => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error('浏览器启动命令退出，代码 ' + code))
    })
  })
}

async function openWindowsGame(url) {
  const dirs = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(
    Boolean
  )
  for (const browser of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe']) {
    for (const dir of dirs) {
      const exe = join(dir, browser)
      if (
        !(await access(exe).then(
          () => true,
          () => false
        ))
      )
        continue
      try {
        await launch(exe, ['--new-window', url])
        return
      } catch (err) {
        console.warn(err.message)
      }
    }
  }
  // The only URL here is the numeric loopback address returned by listen().
  await launch(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'start', '""', url], true)
}

const url = await listen()
if (check) {
  const data = await (await fetch(url)).arrayBuffer()
  const badPath = await fetch(url + 'package.json')
  const badMethod = await fetch(url, { method: 'POST' })
  server.close()
  if (!Buffer.from(data).equals(html) || badPath.status !== 404 || badMethod.status !== 404)
    throw new Error('Launcher check failed.')
  console.log('Launcher check passed.')
} else {
  console.log('风屿飞驰 · ISLA RUSH   ' + url)
  console.log(server.listening ? '游玩时保持本窗口开启。按 Ctrl+C 关闭本地服务。' : '本地游戏服务已在运行。')
  if (process.argv.includes('--open') && process.platform === 'win32') {
    console.log('正在打开游戏窗口。如果没有看到游戏，请在浏览器打开上面的地址。')
    try {
      await openWindowsGame(url)
      if (!server.listening) await delay(3500)
    } catch (err) {
      console.error('自动打开失败，游戏仍可通过以下地址访问。', err.message, '\n' + url)
      if (!server.listening) process.exitCode = 2
    }
  }
}
