import { describe, expect, it } from 'vitest'
const { countTexts, BASELINE, MAX_WORDS } = (await import(/* @vite-ignore */ new URL('../../scripts/check-textos.mjs', import.meta.url).href)) as {
  countTexts: (source: string, file?: string) => { line: number; words: number; text: string }[]
  BASELINE: number
  MAX_WORDS: number
}

const words = (src: string) => countTexts(src).map((t) => t.words)

// Encargo 013: el contador de texto explicativo de `npm run check:textos`.
describe('check:textos', () => {
  it('cuenta un párrafo de cinco palabras o más, con las dos ramas de un `? :`', () => {
    expect(words(`const A = () => <p>Se guarda en este móvil y en Drive.</p>`)).toEqual([8])
    expect(words(`const A = ({ on }) => <p>{on ? 'Está conectada con Drive ahora' : 'Aún no está conectada'}</p>`)).toEqual([9])
  })

  it('deja fuera lo corto, los aria-* y lo que se compara', () => {
    expect(words(`const A = () => <p>Sin conexión</p>`)).toEqual([])
    expect(words(`const A = () => <p aria-label="esto es una etiqueta muy larga para lectores">Hola</p>`)).toEqual([])
    expect(words(`const A = ({ k }) => <p>{k === 'una clave con muchas palabras dentro' ? 'Sí' : 'No'}</p>`)).toEqual([])
  })

  it('cuenta sub, hint, note, detail y text, en JSX y en objetos', () => {
    expect(words(`const A = () => <Row title="Drive" sub="Una copia cifrada cada vez que cambia algo" />`)).toEqual([8])
    expect(words(`const T = { x: { text: 'Volved a escribir la frase de paso' } }`)).toEqual([7])
    expect(words(`const A = () => <Row title="Una fila con un título bastante largo" />`)).toEqual([])
  })

  it('un punto de lista cuenta su texto, y lo de dentro con etiqueta propia, aparte y una sola vez', () => {
    expect(words(`const A = () => <ul><li>Uno de los pasos <strong>muy importantes</strong> aquí</li></ul>`)).toEqual([7])
    expect(words(`const A = () => <ul><li><p>Un párrafo dentro de un punto</p></li></ul>`)).toEqual([6])
  })

  it('el tope queda en la mitad o menos de la línea base (013)', () => {
    expect(MAX_WORDS).toBeLessThanOrEqual(BASELINE / 2)
  })
})
