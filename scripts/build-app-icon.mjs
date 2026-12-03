// El icono de la web (encargo 001, P8, H11): escribe public/icon.svg y, desde él, icon-192.png, icon-512.png y
// apple-touch-icon.png. Se lanza a mano cuando cambie el icono (`node scripts/build-app-icon.mjs`); el resultado
// va al repo. Rasteriza con Edge por playwright-core (como scripts/album-pdf.mjs): `npm install --no-save playwright-core`.
//
// El cuaderno con el acabado de Cristal (016): tile salvia (--accent-text arriba, --accent abajo) con la luz
// entrando desde abajo (el salvia del tema oscuro, --accent de [data-theme=dark]), el cuaderno en --paper y la
// cinta de marcar en --dot. Sin letras. Es el mismo dibujo que el icono adaptativo de Android
// (res/drawable/ic_launcher_{background,foreground,monochrome}.xml): si cambia uno, cambia el otro.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = (f) => join(root, 'public', f)

export const ICON = {
  top: '#2F5A3D',
  bottom: '#3F6B4C',
  light: '#8FBC9B',
  ink: '#F3F5F4',
  dot: '#E39A78',
}

// El cuaderno, en el lienzo de 108 del icono adaptativo (zona segura de 66): el lomo, la tapa con el hueco de la
// cinta y la cinta.
const SPINE = 'M33,31A5,5 0,0 1,38 26V82A5,5 0,0 1,33 77Z'
const COVER = 'M40,26H55.5V54.6L60,50.9L64.5,54.6V26H70A5,5 0,0 1,75 31V77A5,5 0,0 1,70 82H40Z'
const RIBBON = 'M57,22H63V52L60,49L57,52Z'

/** El icono a sangre (`rx` 0, para PNG que el sistema recorta) o con esquinas (favicon). `zoom` agranda el cuaderno. */
export function iconSvg({ rx = 0, zoom = 1 } = {}) {
  const z = zoom === 1 ? '' : ` transform="translate(54 54) scale(${zoom}) translate(-54 -54)"`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">
<defs>
<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ICON.top}"/><stop offset="1" stop-color="${ICON.bottom}"/></linearGradient>
<radialGradient id="light" cx="54" cy="118" r="74" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${ICON.light}" stop-opacity="0.55"/><stop offset="1" stop-color="${ICON.light}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="108" height="108" rx="${rx}" fill="url(#tile)"/>
<rect width="108" height="108" rx="${rx}" fill="url(#light)"/>
<g${z}><path d="${SPINE}" fill="${ICON.ink}"/><path d="${COVER}" fill="${ICON.ink}"/><path d="${RIBBON}" fill="${ICON.dot}"/></g>
</svg>
`
}

async function main() {
  // El favicon y la pestaña: con esquinas y el cuaderno más grande (a 16–32 px, la zona segura de 66 la deja diminuta).
  writeFileSync(pub('icon.svg'), iconSvg({ rx: 24, zoom: 1.35 }))
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  const page = await browser.newPage()
  // icon-192/512 son `any maskable`: a sangre y con el cuaderno dentro de la zona segura. El de iPhone, a sangre
  // (iOS pone las esquinas) y algo más grande.
  const out = [
    ['icon-192.png', 192, 1],
    ['icon-512.png', 512, 1],
    ['apple-touch-icon.png', 180, 1.2],
  ]
  for (const [file, size, zoom] of out) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<html><body style="margin:0">${iconSvg({ zoom }).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`)
    await page.screenshot({ path: pub(file), omitBackground: false, clip: { x: 0, y: 0, width: size, height: size } })
    console.log(`public/${file} (${size} px)`)
  }
  await browser.close()
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main()
