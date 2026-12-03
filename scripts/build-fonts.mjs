// Recorta las fuentes de la interfaz y las deja en src/ui/fonts/ (encargo 001, P1; plan.md «Letra e iconos»).
// Se lanza a mano con `npm run build:fonts` cuando cambie la fuente o los caracteres: el resultado va al repo,
// así la app no necesita internet ni estas dependencias para compilar.
//
// Google Sans Flex (OFL), de @fontsource-variable/google-sans-flex (el fichero «full», que trae el eje ROND):
// latín con los signos del español; ejes wght 200–700, ROND 0–100 y opsz; wdth, slnt y GRAD fijos.
// Presupuesto: 250 KB (lo vigila src/ui/fonts.test.ts).
// Material Symbols Rounded, más abajo (P2).
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import subsetFont from 'subset-font'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'src/ui/fonts')
mkdirSync(out, { recursive: true })

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)).join('')
// ASCII imprimible, latín-1 (ñ, tildes, ü, ¿, ¡, ·, «», º, ª, °, ×) y la puntuación tipográfica que usa la app.
export const SANS_CHARS =
  range(0x20, 0x7e) + range(0xa0, 0xff) + '‘’‚“”„…–—−•€′″‹›  ⁠'

const gsfDir = join(root, 'node_modules/@fontsource-variable/google-sans-flex')
const gsf = readFileSync(join(gsfDir, 'files/google-sans-flex-latin-full-normal.woff2'))
const gsfOut = await subsetFont(gsf, SANS_CHARS, {
  targetFormat: 'woff2',
  variationAxes: {
    wght: { min: 200, max: 700 },
    ROND: { min: 0, max: 100 },
    opsz: { min: 8, max: 144 },
    wdth: 100,
    slnt: 0,
    GRAD: 0,
  },
})
writeFileSync(join(out, 'google-sans-flex.woff2'), gsfOut)
copyFileSync(join(gsfDir, 'LICENSE'), join(out, 'google-sans-flex.LICENSE.txt'))
console.log(`google-sans-flex.woff2 · ${(gsfOut.length / 1024).toFixed(1)} KB`)

// Material Symbols Rounded (Apache 2.0), de material-symbols (encargo 001, P2): solo los glifos de ICON_NAMES
// (src/ui/icons/names.ts), con FILL, wght 300–400, GRAD −25–0 y opsz 20–24. Presupuesto: 150 KB (icons.test.ts).
// Los iconos se pintan por su codepoint (zona privada), no por ligadura: se guardan en codepoints.gen.ts.
const { createHash } = await import('node:crypto')
const fontkit = await import('fontkit')
const namesSrc = readFileSync(join(root, 'src/ui/icons/names.ts'), 'utf8')
const ICON_NAMES = [...namesSrc.slice(namesSrc.indexOf('ICON_NAMES')).matchAll(/^\s+'([a-z0-9_]+)',$/gm)].map((m) => m[1])
const msDir = join(root, 'node_modules/material-symbols')
const msBuf = readFileSync(join(msDir, 'material-symbols-rounded.woff2'))
const ms = fontkit.create(msBuf)
const pua = new Map() // id del glifo → su primer codepoint de la zona privada
for (const cp of ms.characterSet) {
  if (cp < 0xe000) continue
  const id = ms.glyphForCodePoint(cp).id
  if (!pua.has(id)) pua.set(id, cp)
}
const codepoints = {}
for (const name of ICON_NAMES) {
  const glyphs = ms.layout(name).glyphs
  const cp = glyphs.length === 1 ? pua.get(glyphs[0].id) : undefined
  if (!cp) throw new Error(`Material Symbols no tiene el icono «${name}»`)
  codepoints[name] = cp
}
const msOut = await subsetFont(msBuf, String.fromCodePoint(...Object.values(codepoints)), {
  targetFormat: 'woff2',
  variationAxes: { FILL: { min: 0, max: 1 }, wght: { min: 300, max: 400 }, GRAD: { min: -25, max: 0 }, opsz: { min: 20, max: 24 } },
})
writeFileSync(join(out, 'material-symbols-rounded.woff2'), msOut)
copyFileSync(join(msDir, 'LICENSE'), join(out, 'material-symbols-rounded.LICENSE.txt'))
const hash = createHash('sha256').update(ICON_NAMES.join('\n')).digest('hex').slice(0, 16)
const lines = ICON_NAMES.map((n) => `  ${n}: 0x${codepoints[n].toString(16)},`)
writeFileSync(
  join(root, 'src/ui/icons/codepoints.gen.ts'),
  `// Generado por scripts/build-fonts.mjs (npm run build:fonts). No se edita a mano.\nimport type { IconName } from './names'\n\nexport const ICON_CODEPOINTS: Record<IconName, number> = {\n${lines.join('\n')}\n}\n\nexport const ICON_NAMES_HASH = '${hash}'\n`,
)
console.log(`material-symbols-rounded.woff2 · ${(msOut.length / 1024).toFixed(1)} KB · ${ICON_NAMES.length} iconos`)
