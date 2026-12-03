import { describe, expect, it } from 'vitest'
import { homeWords, wordHash } from './test/casa'
import { textsOf, visibleTexts } from './test/visibleTexts'

/**
 * Nada de «esta casa» a la vista (016): ni los nombres de la familia ni su ciudad (`test/casa.ts`, como huellas). La
 * ciudad solo queda en las ayudas andaluzas y en el Cheque Bebé retirado (019), que pinta lo que alguien ya apuntó. La
 * firma del estudio en Acerca de sí va: es quien hace la app, no la familia que la usa. Todo el repo, en
 * `casaFuera.test.ts` (021).
 */
const CITY = wordHash('cordoba')
const CITY_OK = ['src/content/ayudas/retiradas.ts', 'src/content/ayudas/andalucia.ts']

const SIGNATURE = { file: 'src/app/settings/SettingsScreen.tsx', text: 'Hecho por Álvaro García · Córdoba' }

const leaks = (texts: { file: string; line: number; text: string }[]) =>
  texts.filter((t) => {
    if (t.file === SIGNATURE.file && t.text === SIGNATURE.text) return false
    // Como se leen: con mayúscula (los identificadores en minúsculas los caza `casaFuera.test.ts`).
    const words = homeWords(t.text).filter((w) => /^\p{Lu}/u.test(w))
    if (CITY_OK.includes(t.file)) return words.some((w) => wordHash(w) !== CITY)
    return words.length > 0
  })

// Recorre todo `src` (con los 20 calendarios, más de 5 s con el PC cargado).
describe('Lo de casa fuera (016)', { timeout: 30_000 }, () => {
  it('caza lo que promete', () => {
    const src = `const a = 'Hecho por Álvaro · Córdoba'\nconst b = <p>Mayo en Córdoba</p>\nconst c = 'Alvaro duerme'\nconst d = 'Alvarez'
const e = 'Hecho por Álvaro'`
    expect(leaks(textsOf('src/x.tsx', src)).map((t) => t.line)).toEqual([1, 2, 3, 5])
    expect(leaks(textsOf('src/content/ayudas/retiradas.ts', `const x = 'Ayuntamiento de Córdoba'`))).toEqual([])
    expect(leaks(textsOf('src/content/ayudas/retiradas.ts', `const x = 'Álvaro, de Córdoba'`))).toHaveLength(1)
  })

  it('ningún texto visible nombra a la familia ni la ciudad', () => {
    expect(leaks(visibleTexts()).map((t) => `${t.file}:${t.line} ${t.text}`)).toEqual([])
  })
})
