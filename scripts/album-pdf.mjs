// Genera el PDF real de un álbum con el Edge instalado (sin ventana): siembra el cuaderno de ejemplo
// en un perfil nuevo, abre el álbum y usa el mismo camino que «Crear el PDF».
// Requiere `npm run dev` y `npm install --no-save playwright-core` (usa el Edge instalado).
// Uso: node scripts/album-pdf.mjs "Su primer año" salida.pdf [captura-previa.png]
// Con ALBUM_URL=http://localhost:5180/ usa otro servidor; con ALBUM_SEXO=m (o «ninguno») siembra un niño o un bebé sin sexo (016).
// Después: python -I scripts/pdf_check.py salida.pdf hoja.png (necesita `pip install pymupdf`).
import { chromium } from 'playwright-core'

const [title = 'Su primer año', out = 'album.pdf', shot] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const ctx = await browser.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
page.on('console', (m) => m.type() === 'error' && console.log('consola:', m.text()))
page.on('pageerror', (e) => console.log('error:', e.message))
const t0 = Date.now()
await page.goto(process.env.ALBUM_URL ?? 'http://localhost:5174/')
await page.waitForFunction(() => typeof window.__seed === 'function', null, { timeout: 60000 })
const sex = { m: 'm', ninguno: null }[process.env.ALBUM_SEXO ?? ''] ?? 'f'
await page.evaluate((sex) => window.__seed(460, { sex }), sex)
console.log('sembrado en', Math.round((Date.now() - t0) / 1000), 's')
await page.waitForTimeout(4000)
await page.waitForTimeout(2500)
const click = async (text) => {
  await page.getByRole('button', { name: text }).last().click()
  await page.waitForTimeout(1500)
}
if (await page.getByText('Se ha despertado').count()) {
  // Si hay una escena de noche encima, se cierra; si no la hay (el sueño va en Hoy), se sigue.
  await page.getByRole('button', { name: /Cuaderno|Volver|Salir/ }).filter({ visible: true }).first().click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(1500)
}
await click('Recuerdos')
await page.getByRole('button', { name: /^Álbumes/ }).click()
await page.waitForTimeout(2000)
await page.getByRole('button', { name: new RegExp('^' + title) }).first().click()
await page.waitForTimeout(3000)
if (shot) await page.screenshot({ path: shot, fullPage: true })
await page.evaluate(() => {
  window.print = () => {
    window.__printed = true
  }
})
await page.getByRole('button', { name: 'Crear el PDF' }).click()
await page.waitForFunction(() => window.__printed === true, null, { timeout: 180000 })
await page.emulateMedia({ media: 'print' })
await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true })
console.log('PDF:', out, 'en', Math.round((Date.now() - t0) / 1000), 's')
await browser.close()
