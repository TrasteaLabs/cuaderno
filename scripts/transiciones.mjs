// El inventario de transiciones (encargo 014; lo vuelve a pasar el 015): abre cada pantalla desde su sitio real con
// toques de verdad (Playwright, con el Edge instalado y sin ventana), vuelve atrás, abre una encima de otra, las hojas
// sueltas y las pestañas, y muestrea cada fotograma de cada movimiento. El juez (`transiciones-juez.mjs`) marca lo que
// no debe verse: una capa que no es la que se va ni la que llega, una pantalla vacía o a medias, «Aquí no hay nada»
// y dos «Guardar». De lo que falla repite el movimiento congelando la página en el primer fotograma malo y lo captura.
//
// Requiere `npm run dev` y `npm install --no-save playwright-core`.
//   node scripts/transiciones.mjs [--tema claro|oscuro|noche] [--solo <texto>] [--salida <carpeta>] [--md <fichero>]
// «noche» es claro con el bebé de prueba dormido (el bloque del sueño y lo suyo en noche). Sin --tema, pasa los tres.
// Sale con 1 si alguna fila sale en rojo.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { SAMPLER, judge } from './transiciones-juez.mjs'
import { TRANSITIONS } from './transiciones-lista.mjs'

const argv = process.argv.slice(2)
const opt = (k) => {
  const i = argv.indexOf('--' + k)
  return i >= 0 ? argv[i + 1] : undefined
}
const URL = opt('url') ?? 'http://localhost:5174/'
const themes = opt('tema') ? [opt('tema')] : ['claro', 'oscuro', 'noche']
const only = opt('solo')
const outDir = opt('salida')
const mdOut = opt('md')
if (outDir) mkdirSync(outDir, { recursive: true })

// Atrás en la pantalla de arriba: la flecha o la cruz de su barra (Sueño de hoy lleva la suya).
const BACK = '.app > section.screen:not([inert]):not(.is-leaving) :is(button[aria-label="Volver"], button[aria-label="Cerrar"])'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const rows = []
for (const theme of themes) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, colorScheme: theme === 'oscuro' ? 'dark' : 'light' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(URL)
  await page.waitForFunction(() => typeof window.__seed === 'function' && typeof window.__demo === 'object', null, { timeout: 90000 })
  await page.evaluate(() => window.__seed())
  await page.waitForTimeout(3000)
  await page.evaluate((t) => window.__demo.theme(t === 'oscuro' ? 'dark' : 'light'), theme)
  await page.evaluate((night) => window.__demo.sleep(night ? 'dormida' : 'despierta').catch(() => undefined), theme === 'noche')
  await page.evaluate(SAMPLER)
  const settle = async () => {
    // Quieta: nada con estilo en línea de movimiento ni animaciones en marcha durante 300 ms (o 4 s como mucho).
    await page.waitForFunction(
      () => {
        const busy = document.getAnimations().some((a) => a.playState === 'running' && !(a.effect?.getTiming().iterations === Infinity)) || document.querySelector('.app > section.is-leaving')
        const now = performance.now()
        if (busy) window.__txQuiet = now
        return now - (window.__txQuiet ?? 0) > 300
      },
      null,
      { timeout: 4000, polling: 50 },
    ).catch(() => undefined)
    await page.waitForTimeout(250)
  }
  const h = {
    page,
    tap: async (locator) => {
      const l = typeof locator === 'string' ? page.getByRole('button', { name: locator, exact: true }) : locator(page)
      await l.filter({ visible: true }).last().tap({ timeout: 4000 })
    },
    tab: async (name) => {
      await page.locator('.nav').getByRole('button', { name, exact: true }).tap({ timeout: 4000 })
    },
    home: async () => {
      // A la pestaña de Hoy sin nada encima, con toques: cierra lo de arriba hasta que no quede.
      // Si algo no tiene atrás a la vista, se vacía la pila por el enrutador (no se mide: solo deja el sitio).
      await page.keyboard.press('Escape').catch(() => undefined)
      for (let i = 0; i < 8; i++) {
        const back = page.locator(BACK).first()
        if (!(await back.count())) break
        await back.tap({ timeout: 2000 }).catch(() => undefined)
        await settle()
      }
      await page.keyboard.press('Escape').catch(() => undefined)
      await page.evaluate(() => {
        for (let i = 0; i < 10 && window.__nav?.stack?.length; i++) window.__nav.back()
      })
      await settle()
      await page.locator('.nav').getByRole('button', { name: 'Hoy', exact: true }).tap({ timeout: 4000 })
      await settle()
    },
    back: async () => {
      await page.locator(BACK).first().tap({ timeout: 4000 })
    },
    settle,
  }
  const measure = async (name, act, prep) => {
    await settle()
    const before = await page.evaluate(() => window.__tx.snap())
    await page.evaluate(() => window.__tx.start())
    let err = null
    try {
      await act()
    } catch (e) {
      err = e.message.split('\n')[0]
    }
    await settle()
    const frames = await page.evaluate(() => window.__tx.stop())
    const after = await page.evaluate(() => window.__tx.snap())
    const issues = err ? [{ kind: 'no-se-pudo', t: 'antes', label: '', detail: err }] : judge(before, frames, after)
    let shot = ''
    if (outDir && issues.some((i) => typeof i.t === 'number')) {
      // Otra vez, congelando la página en el primer fotograma malo para capturarlo.
      try {
        await prep()
        await settle()
        const labels = [...before, ...after].filter((l) => l.seen > 0.03).map((l) => l.label)
        await page.evaluate((ls) => (window.__tx.start(), window.__tx.freeze(ls)), labels)
        await act()
        await page.waitForFunction(() => window.__txFrozen === true, null, { timeout: 3000 })
        shot = join(outDir, `${theme}-${rows.length + 1}.png`)
        await page.screenshot({ path: shot, animations: 'allow' })
      } catch {
        shot = ''
      }
      await page.evaluate(() => (window.__tx.thaw(), window.__tx.stop()))
      await settle()
    }
    rows.push({ theme, name, frames: frames.length, issues, shot })
    const mark = issues.length ? '✗' : '✓'
    console.log(`${mark} ${theme} · ${name} · ${frames.length} fotogramas${issues.map((i) => `\n    ${i.kind}: ${i.label} ${i.detail}`).join('')}`)
  }
  for (const t of TRANSITIONS) {
    if (only && !t.name.toLowerCase().includes(only.toLowerCase())) continue
    try {
      await h.home()
      await t.from?.(h)
      await settle()
    } catch (e) {
      rows.push({ theme, name: t.name, frames: 0, issues: [{ kind: 'no-se-pudo', t: 'antes', label: '', detail: e.message.split('\n')[0] }], shot: '' })
      console.log(`✗ ${theme} · ${t.name} · no se llegó al sitio: ${e.message.split('\n')[0]}`)
      continue
    }
    const to = async () => (await h.home(), await t.from?.(h))
    await measure(t.name + ' · abrir', () => t.open(h), to)
    if (t.back !== false) await measure(t.name + ' · volver', () => (t.close ? t.close(h) : h.back()), async () => (await to(), await settle(), await t.open(h)))
  }
  if (errors.length) console.log('errores de la página:', [...new Set(errors)].join(' | '))
  await ctx.close()
}
await browser.close()

const bad = rows.filter((r) => r.issues.length)
console.log(`\n${rows.length} transiciones, ${bad.length} con algo que no debe verse`)
if (mdOut) {
  const esc = (s) => String(s).replace(/\|/g, '\\|')
  const lines = ['| Tema | Transición | Qué se ve | Arreglado |', '|---|---|---|---|']
  for (const r of rows) lines.push(`| ${r.theme} | ${esc(r.name)} | ${r.issues.length ? esc(r.issues.map((i) => `${i.kind}: ${i.label} ${i.detail}`).join('; ')) : 'limpio'} | ${r.issues.length ? 'no' : '—'} |`)
  writeFileSync(mdOut, lines.join('\n') + '\n')
}
process.exitCode = bad.length ? 1 : 0
