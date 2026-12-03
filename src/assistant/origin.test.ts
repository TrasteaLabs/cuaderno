import { describe, expect, it } from 'vitest'
import type { Origin } from './ask'
import { answerOrigin, ORIGIN_LABEL, originLabel, saveAsQuestion } from './origin'

const NOTEBOOK: Origin = { kind: 'notebook' }
const GUIDE: Origin = { kind: 'guide', title: 'Comer de 6 a 8 meses', sourceTitle: 'NHS · Your baby\'s first solid foods', url: 'https://www.nhs.uk/x', reviewedAt: '2026-10-08' }
const AI: Origin = { kind: 'ai' }

describe('La marca de origen la pone la app (H17)', () => {
  it('solo herramientas del cuaderno: «Del cuaderno»', () => {
    expect(answerOrigin([NOTEBOOK, NOTEBOOK])).toEqual([NOTEBOOK])
    expect(originLabel(NOTEBOOK)).toBe('Del cuaderno')
  })

  it('una guía: la guía, con su título, su fuente, su enlace y su fecha', () => {
    const [o] = answerOrigin([GUIDE])
    expect(o).toEqual(GUIDE)
    expect(originLabel(o)).toBe('Comer de 6 a 8 meses')
  })

  it('ninguna herramienta (o solo las que no dan datos): «Respuesta de IA, sin revisar»', () => {
    expect(answerOrigin([])).toEqual([AI])
    expect(answerOrigin([null, undefined])).toEqual([AI])
    expect(originLabel(AI)).toBe('Respuesta de IA, sin revisar')
    expect(ORIGIN_LABEL.ai).toBe('Respuesta de IA, sin revisar')
  })

  it('la mezcla da dos: el cuaderno y la guía, sin repetir', () => {
    expect(answerOrigin([NOTEBOOK, GUIDE, NOTEBOOK, { ...GUIDE }])).toEqual([NOTEBOOK, GUIDE])
  })

  it('dos guías distintas son dos marcas', () => {
    const other: Origin = { ...GUIDE, title: 'Alérgenos' }
    expect(answerOrigin([GUIDE, other])).toEqual([GUIDE, other])
  })
})

describe('Qué se guarda como duda (H22)', () => {
  it('con guía o con IA, y acabada bien: sí', () => {
    expect(saveAsQuestion([GUIDE], 'done')).toBe(true)
    expect(saveAsQuestion([AI], 'done')).toBe(true)
    expect(saveAsQuestion([NOTEBOOK, GUIDE], 'done')).toBe(true)
  })

  it('solo con el cuaderno: no', () => {
    expect(saveAsQuestion([NOTEBOOK], 'done')).toBe(false)
  })

  it('con una propuesta de apuntar (propose_entries): no, aunque la marca sea de IA o de guía (006 P2)', () => {
    expect(saveAsQuestion([AI], 'done', ['propose_entries'])).toBe(false)
    expect(saveAsQuestion([GUIDE], 'done', ['guides', 'propose_entries'])).toBe(false)
    expect(saveAsQuestion([AI], 'done', ['guides'])).toBe(true)
  })

  it('cortada, parada o con error: no', () => {
    for (const end of ['cut', 'aborted', 'error'] as const) {
      expect(saveAsQuestion([GUIDE], end)).toBe(false)
      expect(saveAsQuestion([AI], end)).toBe(false)
    }
  })
})
