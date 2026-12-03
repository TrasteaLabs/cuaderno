// Capturas de las pantallas de pantallas.md en «Cuaderno dev» (encargo 001, P2; plan «Herramientas de prueba»).
// Por CDP abre cada pantalla con `__demo.open(id)` y la captura con `adb exec-out screencap`, un PNG por pantalla.
// Hace falta Cuaderno dev con las herramientas (APK `perf` o la de depuración con `npm run dev`), en el cuaderno de
// prueba: si está en el real, este script lo cambia al de prueba (el real no se toca).
//
//   node scripts/capturas.mjs --tema claro|oscuro --salida <carpeta> [--solo 1,4,15] [--serie <adb>]
//
// Las capturas sueltas van fuera de git (entregas/capturas-001/); al repo solo va la hoja de contactos (hoja.py),
// mirándola antes. La altura de la barra de estado de cada captura queda en <carpeta>/capturas.json para que
// hoja.py la recorte (que no se cuele una notificación).
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const APP = 'com.trastealabs.cuaderno.dev'

export function args(argv = process.argv.slice(2)) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) out[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i]
    else out._.push(argv[i])
  }
  return out
}

export function adb(serial, ...a) {
  return execFileSync('adb', [...(serial ? ['-s', serial] : []), ...a], { maxBuffer: 64 * 1024 * 1024, env: { ...process.env, MSYS_NO_PATHCONV: '1' } })
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Conecta por CDP con el WebView de Cuaderno dev (abre la app si no está y reenvía el puerto). */
export async function connect(serial, port = 9222) {
  let pid = ''
  for (let i = 0; i < 20 && !pid; i++) {
    try {
      pid = adb(serial, 'shell', 'pidof', APP).toString().trim().split(/\s+/)[0]
    } catch {
      if (i === 0) adb(serial, 'shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1')
      await sleep(500)
    }
  }
  if (!pid) throw new Error(`${APP} no arranca: ¿está instalada?`)
  adb(serial, 'forward', `tcp:${port}`, `localabstract:webview_devtools_remote_${pid}`)
  let page
  for (let i = 0; i < 20 && !page; i++) {
    try {
      page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page')
    } catch {
      /* el WebView aún no escucha */
    }
    if (!page) await sleep(500)
  }
  if (!page) throw new Error('El WebView no se abre a CDP: ¿es la APK perf o la de depuración?')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r, j) => (ws.addEventListener('open', r), ws.addEventListener('error', j)))
  let id = 0
  const waiting = new Map()
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data)
    if (msg.id && waiting.has(msg.id)) {
      waiting.get(msg.id)(msg)
      waiting.delete(msg.id)
    }
  })
  const send = (method, params = {}) =>
    new Promise((r, j) => {
      const n = ++id
      waiting.set(n, (msg) => (msg.error ? j(new Error(`${method}: ${msg.error.message}`)) : r(msg.result)))
      ws.send(JSON.stringify({ id: n, method, params }))
    })
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text)
    return res.result.value
  }
  return { send, evaluate, close: () => ws.close() }
}

/** Espera a `__demo` y deja abierto el cuaderno de prueba (con sus datos de ejemplo de 15 meses). */
export async function ready(cdp) {
  for (let i = 0; i < 60; i++) {
    const state = await cdp.evaluate(`(() => {
      if (typeof __demo === 'undefined') return 'sin-demo'
      if (!document.documentElement.hasAttribute('data-demo')) { localStorage.setItem('cuaderno.notebook', 'prueba'); location.reload(); return 'cambiando' }
      return document.querySelector('.nav') ? 'listo' : 'preparando'
    })()`).catch(() => 'recargando')
    if (state === 'listo') return
    await sleep(1000)
  }
  throw new Error('La app no llega a Hoy en el cuaderno de prueba (¿tiene las herramientas, VITE_DEV_TOOLS=1?)')
}

async function main() {
  const a = args()
  const tema = a.tema === 'oscuro' ? 'oscuro' : 'claro'
  if (!a.salida) throw new Error('Uso: node scripts/capturas.mjs --tema claro|oscuro --salida <carpeta> [--solo 1,4,15] [--serie <adb>]')
  const out = resolve(a.salida)
  mkdirSync(out, { recursive: true })
  const serial = typeof a.serie === 'string' ? a.serie : process.env.ANDROID_SERIAL
  const cdp = await connect(serial)
  await ready(cdp)
  await cdp.evaluate(`__demo.theme('${tema === 'oscuro' ? 'dark' : 'light'}')`)
  const all = await cdp.evaluate('__demo.screens()')
  const only = typeof a.solo === 'string' ? new Set(a.solo.split(',').map((s) => s.trim())) : null
  const metaFile = join(out, 'capturas.json')
  const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {}
  for (const s of all.filter((s) => !only || only.has(s.id))) {
    try {
      await cdp.evaluate(`__demo.open('${s.id}')`)
    } catch (e) {
      console.log(`${s.id.padStart(2)} · ${s.name}: ${String(e.message).replace(/^Error: /, '')}`)
      continue
    }
    await sleep(900)
    const bar = await cdp.evaluate(`(() => {
      const d = document.createElement('div'); d.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden'
      document.body.append(d); const h = d.getBoundingClientRect().height; d.remove(); return Math.ceil(h * devicePixelRatio)
    })()`)
    const file = `${s.id.padStart(2, '0')}-${tema}.png`
    writeFileSync(join(out, file), adb(serial, 'exec-out', 'screencap', '-p'))
    meta[file] = { id: s.id, name: s.name, tema, barra: bar }
    console.log(`${s.id.padStart(2)} · ${s.name} · ${file}`)
  }
  writeFileSync(metaFile, JSON.stringify(meta, null, 1))
  await cdp.evaluate(`__demo.open('1')`).catch(() => undefined)
  cdp.close()
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
