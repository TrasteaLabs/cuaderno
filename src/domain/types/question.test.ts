import { describe, expect, expectTypeOf, it } from 'vitest'
import type { Origin } from '../../assistant/ask'
import { ORIGIN_LABEL } from '../../assistant/origin'
import { MEMORY_TYPES } from '../memories'
import { captureRows } from '../capture'
import { TIMELINE_TYPES, TYPE_CATEGORY, TYPE_LABEL, summarize } from '../kinds'
import type { AnyEntry, Entry, QuestionData, QuestionOrigin } from '../types'
import { familyFactSpec } from './family_fact'
import { questionOriginLabel, questionSpec } from './question'
import { ALL_SPECS, TYPE_SPECS } from './registry'

/**
 * 005 P4 (H22, H24, H25): la duda y el hecho de «Lo que sabe de vosotros» son dos tipos de registro con la receta de
 * docs/ARQUITECTURA.md. No salen en el Diario ni en «+»; la duda tiene su vista en la hoja de registro.
 */

const base = { id: 'x', childId: 'c', parentId: null, date: '2026-10-03', time: '10:00', createdAt: '', updatedAt: '', deletedAt: null, hlc: '', device: '' }
const question = (data: Partial<QuestionData> = {}): Entry<'question'> => ({
  ...base,
  type: 'question',
  data: { question: '¿Cuándo puede tomar huevo?', answer: 'Desde los 6 meses…', origin: [{ kind: 'ai' }], forPediatrician: false, provider: 'fake', model: 'fake-fast', ...data },
})

describe('Los tipos de la duda y del hecho', () => {
  it('están en el registro, al final, con su nombre y su categoría', () => {
    expect(Object.keys(TYPE_SPECS).slice(-2)).toEqual(['question', 'family_fact'])
    expect(ALL_SPECS).toContain(questionSpec)
    expect(ALL_SPECS).toContain(familyFactSpec)
    expect(TYPE_LABEL.question).toBe('Duda')
    expect(TYPE_LABEL.family_fact).toBe('Lo que sabe de vosotros')
    expect(TYPE_CATEGORY.question).toBe('health')
    expect(TYPE_CATEGORY.family_fact).toBe('other')
  })

  it('no salen en el Diario, en los recuerdos ni en «+» (H25)', () => {
    for (const t of ['question', 'family_fact'] as const) {
      expect(TIMELINE_TYPES).not.toContain(t)
      expect(MEMORY_TYPES).not.toContain(t)
      expect(TYPE_SPECS[t].inTimeline).toBeFalsy()
      expect(TYPE_SPECS[t].capture ?? []).toEqual([])
    }
    const kinds = [0, 6, 12, 36].flatMap((m) => captureRows(m, true, ['photo', 'milestone', 'sleep']).flatMap((g) => g.kinds))
    expect(kinds).not.toContain('question')
    expect(kinds).not.toContain('family_fact')
  })

  it('la duda se resume con su pregunta; marcada, lo dice', () => {
    expect(summarize(question() as AnyEntry)).toEqual({ title: '¿Cuándo puede tomar huevo?' })
    expect(summarize(question({ forPediatrician: true }) as AnyEntry)).toEqual({ title: '¿Cuándo puede tomar huevo?', subtitle: 'Para preguntar al pediatra' })
  })

  it('el hecho se resume con su texto', () => {
    const fact: Entry<'family_fact'> = { ...base, type: 'family_fact', data: { text: 'Vamos a la guardería desde enero' } }
    expect(summarize(fact as AnyEntry)).toEqual({ title: 'Vamos a la guardería desde enero' })
  })

  it('las marcas de origen dicen lo mismo que en la conversación', () => {
    expect(questionOriginLabel({ kind: 'notebook' })).toBe(ORIGIN_LABEL.notebook)
    expect(questionOriginLabel({ kind: 'ai' })).toBe(ORIGIN_LABEL.ai)
    expect(questionOriginLabel({ kind: 'guide', title: 'Fiebre', sourceTitle: 'AEP: Fiebre', url: 'https://x', reviewedAt: '2026-10-01' })).toBe('Fiebre')
  })

  it('la marca guardada tiene la misma forma que la de la conversación (Origin de ask.ts)', () => {
    // Si una de las dos cambia y la otra no, esto deja de compilar.
    expectTypeOf<QuestionOrigin>().toEqualTypeOf<Origin>()
  })

  it('una duda guardada con datos raros (de otra versión) no rompe el resumen', () => {
    const odd = { ...question(), data: { answer: 'algo' } } as unknown as AnyEntry
    expect(summarize(odd).title).toBe('Duda')
    expect(questionSpec.summarize({ ...question(), data: { question: '  ' } } as unknown as Entry<'question'>).title).toBe('Duda')
  })
})
