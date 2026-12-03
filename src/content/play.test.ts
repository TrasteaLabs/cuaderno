import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import play from './play.json'

/** La investigación de la que sale (010): `docs/investigacion/juego.json`, con su `primary` por fuente. */
interface ResearchSource {
  id: string
  org: string
  url: string
  primary: boolean
}
interface ResearchIdea {
  id: string
  text: string
  sourceIds: string[]
  strength: string
  where: string
}
interface Research {
  meta: { bands: number[][]; verified: string }
  sources: ResearchSource[]
  bands: { from: number; to: number; ideas: ResearchIdea[] }[]
  unverified: { band: number[] | null; text: string; reason: string }[]
}
const research = JSON.parse(readFileSync(new URL('../../docs/investigacion/juego.json', import.meta.url), 'utf8')) as Research

const BANDS = [
  [0, 2],
  [2, 4],
  [4, 6],
  [6, 9],
  [9, 12],
  [12, 15],
  [15, 18],
  [18, 24],
  [24, 30],
  [30, 36],
]
/**
 * Los tramos que se quedan con menos de 3 ideas son los que `docs/investigacion/juego.md` apunta en
 * «NO VERIFICADO o pendiente» como tramo corto. Ahora ninguno: los diez llegan a 3 o más ideas
 * verificadas, y lo que se dejó fuera (la AEP no se deja leer, una idea con riesgo) no deja ningún tramo corto.
 */
const SHORT_BANDS: number[][] = []

/** Las palabras prohibidas de H4 y H8 (plan.md: «móvil» de cuna pasa, el teléfono no). */
const FORBIDDEN = /deber[ií]a|tiene que|tendr[ií]a que|para que aprenda|estimul|pantalla|tablet|televis|\btele\b|\bm[oó]vil\b(?! de cuna)|tel[eé]fono|\d+\s*(mes|año)/i

const ids = (bands: { ideas: { id: string }[] }[]) => bands.flatMap((b) => b.ideas.map((i) => i.id))

afterEach(() => vi.useRealTimers())

describe('las ideas de juego (play.json)', () => {
  it('están los diez tramos, en orden, contiguos y sin solaparse, de 0 a 36 meses', () => {
    expect(play.bands.map((b) => [b.from, b.to])).toEqual(BANDS)
    for (let i = 1; i < play.bands.length; i++) expect(play.bands[i].from, `tramo ${i}`).toBe(play.bands[i - 1].to)
    expect(play.bands[0].from).toBe(0)
    expect(play.bands[play.bands.length - 1].to).toBe(36)
  })

  it('cada tramo tiene como mucho 8 ideas, y los de menos de 3 son los apuntados como pendientes', () => {
    for (const b of play.bands) expect(b.ideas.length, `tramo ${b.from}-${b.to}`).toBeLessThanOrEqual(8)
    const short = play.bands.filter((b) => b.ideas.length < 3).map((b) => [b.from, b.to])
    expect(short).toEqual(SHORT_BANDS)
    // Si la investigación apunta un tramo corto en «unverified» sin que lo sea, o al revés, no cuadra.
    const noted = research.unverified.filter((u) => u.band && /tramo corto/i.test(u.reason)).map((u) => u.band)
    expect(noted).toEqual(SHORT_BANDS)
  })

  it('cada idea tiene texto, solidez válida y fuentes que existen en la lista de fuentes', () => {
    const known = new Set(play.sources.map((s) => s.id))
    for (const b of play.bands)
      for (const idea of b.ideas) {
        expect(idea.text.trim().length, idea.id).toBeGreaterThan(0)
        expect(['consenso', 'recomendacion', 'orientativo'], idea.id).toContain(idea.strength)
        expect(idea.sources.length, idea.id).toBeGreaterThan(0)
        for (const s of idea.sources) expect(known.has(s), `${idea.id} → ${s}`).toBe(true)
      }
  })

  it('las fuentes tienen organismo, título, URL y una fecha o null', () => {
    expect(new Set(play.sources.map((s) => s.id)).size).toBe(play.sources.length)
    for (const s of play.sources) {
      expect(s.org.length, s.id).toBeGreaterThan(0)
      expect(s.title.length, s.id).toBeGreaterThan(0)
      expect(s.url, s.id).toMatch(/^https:\/\//)
      expect(s.date === null || /^\d{4}-\d{2}-\d{2}$/.test(s.date), s.id).toBe(true)
    }
  })

  it('los ids no se repiten y tienen la forma juego-<desde>-<hasta>-…', () => {
    const all = ids(play.bands)
    expect(new Set(all).size).toBe(all.length)
    for (const b of play.bands)
      for (const idea of b.ideas) expect(idea.id, idea.id).toMatch(new RegExp(`^juego-${b.from}-${b.to}-[a-z0-9-]+$`))
  })

  it('ningún texto lleva palabras prohibidas (valorar, estimular, pantallas, cifras de edad)', () => {
    for (const b of play.bands) for (const idea of b.ideas) expect(idea.text, idea.id).not.toMatch(FORBIDDEN)
  })

  it('el «móvil» de cuna pasa, el del teléfono no', () => {
    expect(FORBIDDEN.test('Un móvil de cuna con figuras')).toBe(false)
    expect(FORBIDDEN.test('Dejarle el móvil')).toBe(true)
    expect(FORBIDDEN.test('Hacia los 3 años')).toBe(true)
  })

  it('ningún texto dice «NO VERIFICADO»', () => {
    for (const b of play.bands)
      for (const idea of b.ideas) {
        expect(idea.text, idea.id).not.toMatch(/NO VERIFICADO/i)
        expect(idea.strength, idea.id).not.toMatch(/NO VERIFICADO/i)
      }
  })

  it('los textos van en neutro: ni «él», ni «lo/la» que sustituya al bebé, ni adjetivos con género sobre ella o él', () => {
    // «gendered()» solo cambia «o/a»; aquí no se usa, así que el neutro tiene que estar escrito. Lo que
    // sí vale: «el bebé» como nombre, «le/su», y «lo/la» que se refieren a un objeto (devolvérselo, un libro…).
    const gender = /(?<![\p{L}])(él|ella)(?![\p{L}])|\w+o\/a\b|\bque (lo|la) (imit|derrib|busc|sig|mir|agarr|cog|repit)\w*|\b(sostener|soltar|dejar|perder|levantar|bajar|atragantar|rebotar|coger|cargar|acostar)(lo|la)\b|\b(despiert|cansad|dormid|asustad|sentad|sujet|apoyad|agarrad)[oa]s?\b/iu
    for (const b of play.bands) for (const idea of b.ideas) expect(idea.text, idea.id).not.toMatch(gender)
    expect(gender.test('Sostenerlo bien')).toBe(true)
    expect(gender.test('que él los derribe')).toBe(true)
    expect(gender.test('Sostener al bebé con firmeza')).toBe(false)
  })

  it('ninguna idea da una finalidad con «para que» (el juego, sin objetivo de desarrollo)', () => {
    for (const b of play.bands) for (const idea of b.ideas) expect(idea.text, idea.id).not.toMatch(/\bpara que\b/i)
  })

  it('las ideas con riesgo llevan la advertencia dentro: agua, bolsas, bloques, disfraces, columpio, pelotas y ceras', () => {
    const text = (id: string) => play.bands.flatMap((b) => b.ideas).find((i) => i.id === id)?.text ?? ''
    expect(text('juego-6-9-chapoteo-en-el-bano')).toMatch(/con alguien a su lado/)
    expect(text('juego-12-15-esponjas-en-el-bano')).toMatch(/sin dejar nunca solo/)
    expect(text('juego-24-30-arena-y-agua')).toMatch(/persona adulta siempre al lado/)
    expect(text('juego-24-30-en-sus-marcas-en-el-columpio')).toMatch(/persona adulta siempre al lado/)
    expect(text('juego-9-12-bolsa-de-objetos')).toMatch(/bolsa de tela/)
    expect(text('juego-12-15-bolsa-de-ropa')).toMatch(/bolsa de tela/)
    expect(text('juego-9-12-bloques-y-recipiente')).toMatch(/no quepan en su boca/)
    for (const id of ['juego-18-24-dibujar-con-ceras', 'juego-24-30-pintar-y-colgar', 'juego-30-36-dibujar-con-ceras-o-tiza'])
      expect(text(id), id).toMatch(/persona adulta al lado/)
    expect(text('juego-24-30-disfrazarse')).toMatch(/sin cordones ni cintas/)
    expect(text('juego-4-6-llevarse-a-la-boca')).toMatch(/atragante/)
    // Las pelotas, grandes: que no quepan en la boca.
    for (const id of ['juego-9-12-rodar-la-pelota', 'juego-18-24-rodar-la-pelota-de-ida-y-vuelta', 'juego-24-30-pelotas-para-patear'])
      expect(text(id), id).toMatch(/pelotas? grandes?/)
  })

  it('reviewedAt es una fecha ISO, no posterior a hoy, y es la de la investigación', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 15, 10))
    expect(play.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(new Date(play.reviewedAt).getTime()).toBeLessThanOrEqual(Date.now())
    expect(play.reviewedAt).toBe(research.meta.verified)
  })

  it('la lista de fuentes del contenido no trae nada que no use alguna idea', () => {
    const used = new Set(play.bands.flatMap((b) => b.ideas.flatMap((i) => i.sources)))
    for (const s of play.sources) expect(used.has(s.id), s.id).toBe(true)
  })

  it('hay al menos dos organismos de primer orden en el bloque (H3)', () => {
    const prim = new Set(research.sources.filter((s) => s.primary).map((s) => s.org))
    expect(prim.size).toBeGreaterThanOrEqual(2)
  })
})

describe('la solidez de cada idea sigue la regla de H1', () => {
  it('dos o más organismos de primer orden = consenso; uno = recomendación; solo sin primer orden = orientativo', () => {
    const src = new Map(research.sources.map((s) => [s.id, s]))
    for (const b of research.bands)
      for (const idea of b.ideas) {
        const given = idea.sourceIds.map((id) => {
          const s = src.get(id)
          expect(s, `${idea.id} → ${id}`).toBeDefined()
          return s as ResearchSource
        })
        // Dos páginas del mismo organismo (dos de los CDC) cuentan como una sola fuente.
        const orgs = new Set(given.filter((s) => s.primary).map((s) => s.org))
        const expected = orgs.size >= 2 ? 'consenso' : orgs.size === 1 ? 'recomendacion' : 'orientativo'
        expect(idea.strength, idea.id).toBe(expected)
        expect(idea.where.trim().length, `${idea.id}: where`).toBeGreaterThan(0)
      }
  })

  it('el JSON de la app tiene las mismas ideas y la misma solidez que la investigación', () => {
    const fromResearch = research.bands.flatMap((b) => b.ideas.map((i) => [i.id, i.strength, i.text]))
    const fromApp = play.bands.flatMap((b) => b.ideas.map((i) => [i.id, i.strength, i.text]))
    expect(fromApp).toEqual(fromResearch)
  })

  it('ninguna idea de la investigación queda fuera del contenido por tener una fuente que no existe', () => {
    const known = new Set(research.sources.map((s) => s.id))
    for (const b of research.bands) for (const i of b.ideas) for (const s of i.sourceIds) expect(known.has(s), `${i.id} → ${s}`).toBe(true)
  })
})
