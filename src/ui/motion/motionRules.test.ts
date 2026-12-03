import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * D83: la tercera firma es «la hoja sube y se baja con el dedo». Este test mira el código: no queda nada de
 * «nace de donde lo tocas» y lo que cambia de posición, tamaño o forma no va con la curva de la casa.
 */
const SRC = join(__dirname, '..', '..')
const files: string[] = []
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p)
  }
}
walk(SRC)
const rel = (p: string) => relative(SRC, p).replace(/\\/g, '/')

describe('nada de «nace de donde lo tocas»', () => {
  it('ni las funciones de nacer ni un origen que pasar', () => {
    const old = new RegExp(['open' + 'From', 'close' + 'To', 'last' + 'Touched', 'origin' + '='].join('|'))
    const hits = files.filter((f) => old.test(readFileSync(f, 'utf8'))).map(rel)
    expect(hits).toEqual([])
  })

  it('ni la animación de subir por CSS ni las clases de nacer', () => {
    const old = /sheet-in|screen--nace|sheet--nace/
    expect(files.filter((f) => old.test(readFileSync(f, 'utf8'))).map(rel)).toEqual([])
  })
})

/**
 * Lo que mueve `transform` con la curva de la casa o con `--ease-out`: nada. Lo que se mueve va con muelle
 * (`animateSpring` o `--ease-spring-*`). 003 P1 quitó la lista de excepciones (Esta semana, `words.css`, el
 * interruptor de noche y `SwipeRow`).
 */
describe('lo que se mueve, con muelles (D83)', () => {
  it('ninguna transición de transform con --ease-house ni --ease-out', () => {
    const re = /transform\s+var\(--dur[\w-]*\)\s+var\(--ease-(house|out)\)/
    expect(files.filter((f) => re.test(readFileSync(f, 'utf8'))).map(rel)).toEqual([])
  })

  // Las excepciones de la web de Cristal 1.6 (D27; encargo 012), cada una en su sitio: la hoja va por tiempo con
  // --ease-hoja (solo en sheetDrag.ts, por JS, y lo nombra stackGestures.ts, que la usa) y el hundido al pulsar es `scale` con --ease-out (solo en state-layer.css
  // y en las transiciones de .btn e .icon-btn).
  it('--ease-hoja solo en la hoja y el hundido (scale) solo con --dur-sink y --ease-out', () => {
    const hoja = files.filter((f) => !rel(f).endsWith('tokens.css') && /--ease-hoja/.test(readFileSync(f, 'utf8'))).map(rel)
    expect(hoja).toEqual(['ui/motion/sheetDrag.ts', 'ui/stackGestures.ts'])
    const scale = /(?:^|[\s,])scale\s+var\(([^)]*)\)\s+var\(([^)]*)\)/g
    for (const f of files.filter((p) => p.endsWith('.css'))) {
      for (const m of readFileSync(f, 'utf8').matchAll(scale)) expect([rel(f), m[1], m[2]]).toEqual([rel(f), '--dur-sink', '--ease-out'])
    }
  })

  it('y tampoco con un tiempo de muelle y una curva por tiempo, ni al revés', () => {
    const re = /transform\s+var\(--dur-spring[\w-]*\)\s+var\(--ease-(?!spring)[\w-]*\)|transform\s+var\(--dur(?!-spring)[\w-]*\)\s+var\(--ease-spring/
    expect(files.filter((f) => re.test(readFileSync(f, 'utf8'))).map(rel)).toEqual([])
  })
})
