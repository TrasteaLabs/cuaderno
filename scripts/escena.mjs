// Cuánto tarda la escena en cambiar al volver a Hoy desde una pantalla de trabajo (encargo 003, P3; fila 6 del
// inventario: «la escena cambia 650 ms después de volver»). En «Cuaderno dev» (APK `perf`, cuaderno de prueba), por
// CDP: abre la pantalla, espera a que se asiente, vuelve atrás y mide, desde el «atrás»:
//   - empieza: el primer fotograma en que la luz de su foto (`.scene__photo`) ha empezado a subir (opacidad > 0,02);
//   - acaba:   cuando la luz llega a 1 (`transitionend`);
//   - se va:   cuando la pantalla que sale se quita de encima (ya no hay `.screen.is-leaving`).
// «Cambia» es lo que se ve: la escena ha empezado a cambiar y nada la tapa (el mayor de «empieza» y «se va»).
//
//   node scripts/escena.mjs [--desde /vacunas|<id de pantallas.md>] [--veces 5] [--serie <adb>]
//   → una línea por vez y la mediana y el máximo de cada medida
import { pathToFileURL } from 'node:url'
import { adb, args, connect, ready } from './capturas.mjs'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Mediana y máximo (puro). */
export function stats(xs) {
  if (!xs.length) return { median: NaN, max: NaN }
  const s = [...xs].sort((a, b) => a - b)
  const median = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
  return { median, max: s[s.length - 1] }
}

/** Las rutas de trabajo que se pueden dar con `--desde`, con su número de pantallas.md (`__demo.open`). */
const ROUTES = { '/vacunas': '20', '/ficha': '21', '/consultas': '22', '/buscar': '18', '/calendario': '19' }

/** Abre la pantalla de partida: un número de pantallas.md o una de las rutas de ROUTES. Puro (devuelve la expresión). */
export function openExpr(desde) {
  // En Git Bash, «/vacunas» llega como «C:/Program Files/Git/vacunas» si no se pone MSYS_NO_PATHCONV=1.
  const route = '/' + desde.replace(/^.*\/Git\//, '').replace(/^\//, '')
  const id = /^\d+$/.test(desde) ? desde : ROUTES[route]
  if (!id) throw new Error(`--desde ${desde}: un número de pantallas.md o una de ${Object.keys(ROUTES).join(', ')}`)
  return `__demo.open('${id}')`
}

/** Vuelve atrás y mide en la página; devuelve los tres tiempos en ms (null si no llega en 4 s). */
const MEASURE = `new Promise((done) => {
  const photo = document.querySelector('.scene__photo')
  const t0 = performance.now()
  const out = { empieza: null, acaba: null, seVa: null }
  const finish = () => { photo.removeEventListener('transitionend', onEnd); done(out) }
  // Solo el final del cruce que empieza ahora: uno que acaba antes de que la luz suba es del cambio anterior.
  const onEnd = (e) => { if (e.propertyName === 'opacity' && out.acaba == null && out.empieza != null && Number(getComputedStyle(photo).opacity) > 0.98) out.acaba = performance.now() - t0 }
  photo.addEventListener('transitionend', onEnd)
  const tick = () => {
    const now = performance.now() - t0
    if (out.empieza == null && Number(getComputedStyle(photo).opacity) > 0.02) out.empieza = now
    if (out.seVa == null && !document.querySelector('.screen.is-leaving')) out.seVa = now
    if ((out.empieza != null && out.acaba != null && out.seVa != null) || now > 4000) return finish()
    requestAnimationFrame(tick)
  }
  history.back()
  requestAnimationFrame(tick)
  // Sin fotogramas (la app no está delante), no se queda colgado.
  setTimeout(finish, 5000)
})`

async function main() {
  const a = args()
  const veces = Number(a.veces ?? 5)
  const desde = typeof a.desde === 'string' ? a.desde : '/vacunas'
  const serial = typeof a.serie === 'string' ? a.serie : process.env.ANDROID_SERIAL
  // Delante: en segundo plano el WebView no da fotogramas y no hay nada que medir.
  adb(serial, 'shell', 'monkey', '-p', 'com.trastealabs.cuaderno.dev', '-c', 'android.intent.category.LAUNCHER', '1', '>/dev/null', '2>&1')
  const cdp = await connect(serial)
  await ready(cdp)
  if (!(await cdp.evaluate(`document.visibilityState === 'visible'`))) throw new Error('Cuaderno dev no está delante en el móvil')
  await cdp.evaluate(`__demo.open('1')`)
  await sleep(1500)
  const rows = []
  for (let i = 0; i < veces; i++) {
    await cdp.evaluate(openExpr(desde))
    await sleep(1800)
    const kind = await cdp.evaluate(`document.querySelector('.scene')?.dataset.kind`)
    if (kind !== 'work') throw new Error(`Desde ${desde} la escena no es la de trabajo (${kind}): ¿se ha abierto?`)
    const r = await cdp.evaluate(MEASURE)
    const cambia = r.empieza == null || r.seVa == null ? null : Math.max(r.empieza, r.seVa)
    rows.push({ ...r, cambia })
    const f = (v) => (v == null ? '—' : `${Math.round(v)} ms`)
    console.log(`${i + 1}. empieza ${f(r.empieza)} · se va ${f(r.seVa)} · cambia ${f(cambia)} · acaba ${f(r.acaba)}`)
    await sleep(1500)
  }
  cdp.close()
  for (const k of ['empieza', 'seVa', 'cambia', 'acaba']) {
    const xs = rows.map((r) => r[k]).filter((v) => v != null)
    const { median, max } = stats(xs)
    console.log(`${k === 'seVa' ? 'se va' : k}: mediana ${Math.round(median)} ms · máximo ${Math.round(max)} ms (${xs.length}/${rows.length})`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
