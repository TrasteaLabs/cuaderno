import { describe, expect, it } from 'vitest'
import { ARTICLES } from '../../content/guides'
import { memoryStore } from '../../test/memoryStore'
import { callTool, testNotebook } from '../testNotebook'
import { guidesTool } from './guides'

type Section = { title: string; text: string }

describe('guides (H13, H17)', () => {
  it('ofrece las guías de la app por su id, y la fiebre no está (D79)', () => {
    const topic = (guidesTool.def.parameters.properties as Record<string, { enum?: string[] }>).topic
    expect(topic.enum).toEqual(ARTICLES.map((a) => a.id))
    expect(topic.enum!.some((id) => /fiebre|fever/.test(id))).toBe(false)
  })

  it('devuelve las frases de la guía con su solidez y sus fuentes, y la marca de la guía', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'guides', { topic: 'dormir-seguro' })
    const article = ARTICLES.find((a) => a.id === 'dormir-seguro')!
    expect(data.title).toBe(article.title)
    const sections = data.sections as Section[]
    expect(sections.length).toBeGreaterThan(0)
    expect(sections.every((s) => s.text.length > 0)).toBe(true)
    const sources = data.sources as { n: number; org: string; title: string; url?: string }[]
    expect(sources.length).toBeGreaterThan(0)
    expect(sections.map((s) => s.text).join(' ')).toMatch(/\[\d+\]/)
    const origin = result.output!.origin!
    expect(origin.kind).toBe('guide')
    if (origin.kind !== 'guide') return
    expect(origin.title).toBe(article.title)
    expect(origin.url).toMatch(/^https:\/\//)
    expect(origin.sourceTitle.length).toBeGreaterThan(3)
    expect(origin.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('cada guía cabe en un resultado y trae su marca', async () => {
    const nb = await testNotebook(await memoryStore())
    for (const a of ARTICLES) {
      const { result } = await callTool(nb, 'guides', { topic: a.id })
      expect(result.isError, a.id).toBeFalsy()
      expect(result.content.length, a.id).toBeLessThanOrEqual(6000)
      expect(result.output!.origin!.kind, a.id).toBe('guide')
    }
  })

  it('una guía larga nunca pierde su apartado de seguridad (revisión de P3)', async () => {
    const nb = await testNotebook(await memoryStore())
    for (const a of ARTICLES) {
      const { data } = await callTool(nb, 'guides', { topic: a.id })
      const omitted = (data.omitted as string[] | undefined) ?? []
      expect(omitted.filter((t) => /segur|riesgo|evitar|atragant|consultar/i.test(t)), a.id).toEqual([])
      const kept = (data.sections as Section[]).map((s) => s.title)
      for (const s of a.sections) if (/segur/i.test(s.title)) expect(kept, a.id).toContain(s.title)
    }
    const { data } = await callTool(nb, 'guides', { topic: 'comer-6-8' })
    expect((data.sections as Section[]).map((s) => s.title)).toContain('Seguridad en cada comida')
  })

  it('un tema que no existe vuelve como error', async () => {
    const nb = await testNotebook(await memoryStore())
    expect((await callTool(nb, 'guides', { topic: 'fiebre' })).result.isError).toBe(true)
    expect((await callTool(nb, 'guides', {})).result.isError).toBe(true)
  })
})
