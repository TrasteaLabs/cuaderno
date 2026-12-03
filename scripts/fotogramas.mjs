// Cuántos fotogramas salen lentos al desplazar una pantalla en «Cuaderno dev» (encargo 001, H8; plan «Herramientas
// de prueba»). Por CDP abre la pantalla con `__demo`, desplaza con `adb shell input swipe` (gestos de dedo
// de verdad: Input.synthesizeScrollGesture no termina nunca en el WebView de Android) y mide los intervalos de
// requestAnimationFrame. Un fotograma es lento si tarda más de 1,5 veces la mediana.
// Se mide con la compilación `perf` (release, no depurable) y el cuaderno de prueba (15 meses de datos).
//
//   node scripts/fotogramas.mjs <Hoy|Diario|Recuerdos|id de pantallas.md|/ruta> [--veces 3] [--tema claro|oscuro] [--serie <adb>]
//   → «Hoy · claro · 1.240 fotogramas · 4,8 % lentos»
// Con --tema, lo pone antes de medir (003 P1); sin él, mide en el que tenga la app y lo dice en la línea.
//
// Por transición (encargo 002, M11): desde Hoy, la abre y vuelve atrás en cada pasada, y cuenta solo esos fotogramas.
//   node scripts/fotogramas.mjs --transicion <20|tab:Diario|apuntar> [--veces 5] [--tema claro|oscuro]   (20: Vacunas, en pantallas.md)
//   → «Pantalla 20 (abrir y volver) · claro · 310 fotogramas · 2,6 % lentos»
import { pathToFileURL } from 'node:url'
import { adb, args, connect, ready } from './capturas.mjs'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const fmt = (n, d = 0) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' })

/** Lentos sobre la mediana (puro, lo usa también el test de la herramienta si hiciera falta). */
export function slowShare(intervals) {
  if (!intervals.length) return { frames: 0, slow: 0, median: 0 }
  const sorted = [...intervals].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const slow = intervals.filter((t) => t > 1.5 * median).length
  return { frames: intervals.length, slow, median }
}

/** El tema que pide `--tema` (`light`, `dark` o null si no se pide); otro valor es un error. Puro. */
export function themeArg(a) {
  if (a.tema === undefined) return null
  if (a.tema === 'claro') return 'light'
  if (a.tema === 'oscuro') return 'dark'
  throw new Error(`--tema ${a.tema}: tiene que ser claro u oscuro`)
}

/** Pone el tema pedido (si se pide) y devuelve el que queda, en español, para la línea del resultado. */
async function applyTheme(cdp, a) {
  const theme = themeArg(a)
  if (theme) {
    await cdp.evaluate(`__demo.theme('${theme}')`)
    await sleep(600)
  }
  const now = await cdp.evaluate(`document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')`)
  return now === 'dark' ? 'oscuro' : 'claro'
}

/** Empieza a contar los intervalos entre fotogramas en la página. */
const START = `(() => {
  window.__frames = []; let last = performance.now()
  const loop = (t) => { window.__frames.push(t - last); last = t; if (window.__measuring) requestAnimationFrame(loop) }
  window.__measuring = true; requestAnimationFrame(loop)
})()`
const STOP = `(() => { window.__measuring = false; return window.__frames.slice(1) })()`

/** Lo que abre y lo que vuelve de cada transición, por CDP (sin depender de herramientas de la app). */
function transition(t) {
  if (t === 'apuntar') return { open: `document.querySelector('.nav__capture').click()`, back: 'history.back()', name: 'Apuntar (abrir y cerrar la hoja)' }
  if (t.startsWith('tab:')) {
    const label = t.slice(4)
    const click = (l) => `[...document.querySelectorAll('.nav__item')].find((b) => b.textContent.trim() === ${JSON.stringify(l)}).click()`
    return { open: click(label), back: click('Hoy'), name: `Pestaña ${label} (ir y volver a Hoy)` }
  }
  // Una pantalla de pantallas.md por su número (las de la pila): `__demo.open` la abre como se abre en la app.
  if (/^\d+$/.test(t)) return { open: `__demo.open('${t}')`, back: 'history.back()', name: `Pantalla ${t} (abrir y volver)`, check: true }
  throw new Error(`Transición desconocida: «${t}» (un número de pantallas.md, tab:<nombre> o apuntar)`)
}

async function measureTransition(a) {
  const veces = Number(a.veces ?? 5)
  const serial = typeof a.serie === 'string' ? a.serie : process.env.ANDROID_SERIAL
  const t = transition(a.transicion)
  const cdp = await connect(serial)
  await ready(cdp)
  const tema = await applyTheme(cdp, a)
  await cdp.evaluate(`__demo.open('1')`)
  await sleep(1500)
  const all = []
  // Cada pasada por separado, para dar la mediana entre pasadas (el ruido de una sola es grande).
  const passes = []
  let worst = 0
  for (let i = 0; i < veces; i++) {
    await cdp.evaluate(START)
    await cdp.evaluate(t.open)
    await sleep(900)
    // Que se haya abierto de verdad: si no, se mediría una pantalla quieta.
    if (t.check && !(await cdp.evaluate(`document.querySelectorAll('section[data-root="false"]:not(.is-leaving)').length`))) throw new Error(`${t.name}: no se abrió`)
    await cdp.evaluate(t.back)
    await sleep(900)
    const frames = await cdp.evaluate(STOP)
    worst = Math.max(worst, ...frames)
    all.push(...frames)
    const one = slowShare(frames)
    passes.push(one.frames ? (100 * one.slow) / one.frames : 0)
    await sleep(400)
  }
  cdp.close()
  const { frames, slow, median } = slowShare(all)
  const pct = frames ? (100 * slow) / frames : 0
  const mid = [...passes].sort((x, y) => x - y)[Math.floor(passes.length / 2)]
  console.log(`${t.name} · ${tema} · ${fmt(frames)} fotogramas · ${fmt(pct, 1)} % lentos (por pasada: ${passes.map((x) => fmt(x, 1)).join(' · ')}; mediana ${fmt(mid, 1)} %) · fotograma mediano ${fmt(median, 1)} ms, el peor ${fmt(worst, 0)} ms`)
}

async function main() {
  const a = args()
  if (typeof a.transicion === 'string') return measureTransition(a)
  const target = a._[0]
  if (!target) throw new Error('Uso: node scripts/fotogramas.mjs <Hoy|Diario|Recuerdos|id|/ruta> [--veces 3] [--tema claro|oscuro] [--serie <adb>]')
  const veces = Number(a.veces ?? 3)
  const serial = typeof a.serie === 'string' ? a.serie : process.env.ANDROID_SERIAL
  const cdp = await connect(serial)
  await ready(cdp)
  const tema = await applyTheme(cdp, a)
  const screens = await cdp.evaluate('__demo.screens()')
  const screen = screens.find((s) => s.id === target || s.name.toLowerCase() === target.toLowerCase())
  if (target.startsWith('/')) await cdp.evaluate(`__demo.open('1').then(() => (location.hash = '#${target}'))`)
  else if (screen) await cdp.evaluate(`__demo.open('${screen.id}')`)
  else throw new Error(`No hay pantalla «${target}» en __demo.screens()`)
  const name = screen?.name ?? target
  await sleep(1500)

  // La parte que se desplaza (la pantalla menos la barra de pestañas), en px del aparato.
  const box = await cdp.evaluate(`(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, nav: document.querySelector('.nav')?.getBoundingClientRect().height ?? 0 }))()`)
  const px = (n) => String(Math.round(n * box.dpr))
  const x = px(box.w / 2)
  const top = px((box.h - box.nav) * 0.2)
  const bottom = px((box.h - box.nav) * 0.85)
  const swipe = async (from, to) => (adb(serial, 'shell', 'input', 'swipe', x, from, x, to, '250'), sleep(350))

  const all = []
  for (let i = 0; i < veces; i++) {
    await cdp.evaluate(`(() => {
      window.__frames = []; let last = performance.now()
      const loop = (t) => { window.__frames.push(t - last); last = t; if (window.__measuring) requestAnimationFrame(loop) }
      window.__measuring = true; requestAnimationFrame(loop)
    })()`)
    // Hacia abajo cuatro veces y otra vez arriba, como quien busca algo.
    for (let k = 0; k < 4; k++) await swipe(bottom, top)
    for (let k = 0; k < 4; k++) await swipe(top, bottom)
    await sleep(600)
    const frames = await cdp.evaluate(`(() => { window.__measuring = false; return window.__frames.slice(1) })()`)
    all.push(...frames)
    await sleep(500)
  }
  cdp.close()
  const { frames, slow, median } = slowShare(all)
  const pct = frames ? (100 * slow) / frames : 0
  console.log(`${name} · ${tema} · ${fmt(frames)} fotogramas · ${fmt(pct, 1)} % lentos (mediana ${fmt(median, 1)} ms, ${veces} pasadas)`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
