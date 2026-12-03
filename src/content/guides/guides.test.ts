import { describe, expect, it } from 'vitest'
import { ARTICLES, articleById, articleForAge, FEEDING_STAGE_ARTICLES, SLEEP_AGE_ARTICLES } from '.'
import { allBlocks, numbering, POINTS, pointsOf, readingMinutes, reviewedDates, sentencesOf, SOURCES, type Basis } from './model'

const bases = (from: Basis | undefined) => (from ? (Array.isArray(from) ? from : [from]) : [])

describe('guías como artículos (D29)', () => {
  it('cada frase sale de un punto verificado, y de uno solo', () => {
    const problems: string[] = []
    for (const a of ARTICLES)
      for (const b of allBlocks(a))
        for (const s of sentencesOf(b))
          for (const prefix of bases(s.from)) {
            const n = POINTS.filter((p) => p.text.startsWith(prefix)).length
            if (n !== 1) problems.push(`${a.id}: «${prefix}» encaja con ${n} puntos`)
          }
    expect(problems).toEqual([])
  })

  it('solo las frases de enlace van sin punto verificado', () => {
    const loose: string[] = []
    for (const a of ARTICLES)
      for (const b of allBlocks(a)) {
        if (b.type === 'p') for (const s of b.parts) if (!s.from) loose.push(`${a.id}: ${s.text}`)
        if (b.type === 'essentials' || b.type === 'checks' || b.type === 'list') for (const s of b.items) if (!s.from) loose.push(`${a.id}: ${s.text}`)
      }
    // Las únicas sin fuente son frases que no afirman nada sanitario; si se añade una, se revisa aquí.
    expect(loose).toEqual([
      'dormir-seguro: Además de cómo y dónde duerme, hay cosas que reducen el riesgo por sí mismas.',
      'comer-6-8: Hay tres formas de ofrecer los alimentos. En la ficha de cada uno veréis cuáles le van y cómo prepararlo.',
    ])
  })

  it('ningún punto verificado se queda fuera de las guías', () => {
    const used = new Set(ARTICLES.flatMap((a) => allBlocks(a).flatMap((b) => sentencesOf(b).flatMap((s) => pointsOf(s.from)))))
    const missing = POINTS.filter((p) => !used.has(p)).map((p) => `${p.collection}: ${p.text.slice(0, 60)}`)
    expect(missing).toEqual([])
    // Lo que se pinta desde los datos también tiene su sitio.
    const types = new Set(ARTICLES.flatMap((a) => allBlocks(a).map((b) => b.type)))
    for (const t of ['forms', 'meal', 'avoid', 'hours'] as const) expect(types.has(t)).toBe(true)
  })

  it('las fuentes existen y se numeran sin huecos', () => {
    for (const a of ARTICLES) {
      const n = numbering(a)
      expect([...n.values()]).toEqual([...n.keys()].map((_, i) => i + 1))
      for (const id of n.keys()) expect(SOURCES.has(id), `${a.id}: falta la fuente ${id}`).toBe(true)
    }
  })

  it('ids únicos, «siguiente» válido y datos de cabecera', () => {
    expect(new Set(ARTICLES.map((a) => a.id)).size).toBe(ARTICLES.length)
    for (const a of ARTICLES) {
      if (a.next) expect(articleById(a.next), `${a.id} → ${a.next}`).toBeDefined()
      expect(reviewedDates(a).length).toBeGreaterThan(0)
      expect(readingMinutes(a)).toBeGreaterThanOrEqual(1)
      expect(new Set(a.sections.map((s) => s.id)).size).toBe(a.sections.length)
    }
  })

  it('la guía de su edad', () => {
    expect(articleForAge(SLEEP_AGE_ARTICLES, -1).id).toBe('sueno-0-3')
    expect(articleForAge(SLEEP_AGE_ARTICLES, 3).id).toBe('sueno-0-3')
    expect(articleForAge(SLEEP_AGE_ARTICLES, 4).id).toBe('sueno-4-12')
    expect(articleForAge(SLEEP_AGE_ARTICLES, 15).id).toBe('sueno-1-2')
    expect(articleForAge(SLEEP_AGE_ARTICLES, 80).id).toBe('sueno-3-5')
    expect(articleForAge(FEEDING_STAGE_ARTICLES, 6).id).toBe('comer-6-8')
    expect(articleForAge(FEEDING_STAGE_ARTICLES, 11).id).toBe('comer-9-11')
    expect(articleForAge(FEEDING_STAGE_ARTICLES, 30).id).toBe('comer-24-60')
  })
})
