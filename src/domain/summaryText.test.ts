import { describe, expect, it } from 'vitest'
import { FICHA, PROPOSAL_NOW, testNotebook } from '../assistant/testNotebook'
import { memoryStore } from '../test/memoryStore'
import { buildSummary, DRAFT_MARK, summaryText, SUMMARY_SIGNATURE, type PediatricianSummary } from './pediatrician'
import type { Entry } from './types'

/**
 * 006 P7 (H20): el texto plano que se comparte. El de la maqueta (`maquetas/pediatra.html`, el panel «El texto que
 * sale») con las cifras de Vera, y el del cuaderno de prueba, que no lleva números de la Ficha ni nombres de fichero.
 */

const VERA = { id: 'c1', type: 'child', data: { name: 'Vera', birthDate: '2026-03-03', born: true } } as unknown as Entry<'child'>

/** El resumen de la maqueta: desde la revisión de los 6 meses (4 sep) hasta el jueves 12 nov 2026. */
const MOCK: PediatricianSummary = {
  from: '2026-09-04',
  to: '2026-11-12',
  days: 69,
  growth: [
    { indicator: 'weight', date: '2026-11-11', value: 8.14, percentile: 38, diff: 0.62, diffFrom: '2026-09-04' },
    { indicator: 'length', date: '2026-11-11', value: 70.5, percentile: 52, diff: 3.5, diffFrom: '2026-09-04' },
    { indicator: 'head', date: '2026-11-11', value: 44, percentile: 47, diff: 1.2, diffFrom: '2026-09-04' },
  ],
  vaccines: { given: [{ date: '2026-10-15', names: ['Gripe, primera dosis'] }], next: [{ date: '2027-02-03', names: ['Hexavalente', 'Neumococo'] }], source: 'Calendario de Andalucía 2026' },
  sleep: { hoursPerDay: 13 + 20 / 60, napsPerDay: 2.4, wakesPerNight: 1.8, days: 41 },
  foods: [
    { date: '2026-10-28', name: 'Huevo', allergen: 'Huevo', reaction: 'Reacción apuntada: ronchas alrededor de la boca' },
    { date: '2026-11-02', name: 'Lentejas', allergen: null, reaction: 'Sin reacción' },
  ],
  doubts: [
    { id: 'q1', question: '¿Cuántas veces es habitual que se despierte por la noche a los 8 meses?' },
    { id: 'q2', question: '¿Cuándo se puede dar el huevo entero?' },
  ],
  empty: false,
}

const PARA = 'Desde la revisión de los 6 meses (4 sep) Vera ha pasado de 7,52 a 8,14 kg y de 67,0 a 70,5 cm.'

describe('summaryText (H20)', () => {
  it('el texto de la maqueta, línea a línea', () => {
    expect(summaryText(MOCK, VERA, {})).toBe(
      [
        'Vera · 8 meses y 9 días (nació el 3 mar de 2026)',
        'Para el pediatra · desde el 4 sep hasta el 12 nov de 2026',
        '',
        'Medidas',
        '- Peso: 8,14 kg (11 nov · percentil 38); +0,62 kg desde el 4 sep (7,52 kg)',
        '- Longitud: 70,5 cm (11 nov · percentil 52); +3,5 cm desde el 4 sep (67,0 cm)',
        '- Perímetro de la cabeza: 44,0 cm (11 nov · percentil 47); +1,2 cm desde el 4 sep (42,8 cm)',
        '  Percentiles de la OMS.',
        '',
        'Vacunas',
        '- Gripe, primera dosis: 15 oct',
        '- Siguientes: Hexavalente, Neumococo, a partir del 3 feb de 2027',
        '  Calendario de Andalucía 2026.',
        '',
        'Sueño, de media (41 días apuntados)',
        '- 13 h 20 min de sueño al día',
        '- 2,4 siestas al día',
        '- 1,8 despertares por noche',
        '',
        'Alimentos nuevos',
        '- Huevo: 28 oct · alérgeno: huevo. Reacción apuntada: ronchas alrededor de la boca',
        '- Lentejas: 2 nov. Sin reacción',
        '',
        'Dudas',
        '- ¿Cuántas veces es habitual que se despierte por la noche a los 8 meses?',
        '- ¿Cuándo se puede dar el huevo entero?',
        '',
        'Hecho con Cuaderno desde el móvil de la familia.',
      ].join('\n'),
    )
  })

  it('con el párrafo, tras el periodo y con «Redactado por IA y revisado por nosotros»; con la cita, su título', () => {
    const t = summaryText(MOCK, VERA, { draft: `  ${PARA} `, visitTitle: 'Revisión de los 9 meses' })
    expect(t.split('\n').slice(0, 5)).toEqual(['Vera · 8 meses y 9 días (nació el 3 mar de 2026)', 'Para el pediatra (Revisión de los 9 meses) · desde el 4 sep hasta el 12 nov de 2026', '', PARA, `(${DRAFT_MARK})`])
    expect(DRAFT_MARK).toBe('Redactado por IA y revisado por nosotros')
    // Un párrafo vacío (lo han quitado o borrado) no deja la marca.
    expect(summaryText(MOCK, VERA, { draft: '   ' })).not.toContain(DRAFT_MARK)
  })

  it('sin líneas en blanco de más: el párrafo editado con saltos dobles y una duda con saltos quedan en su sitio', () => {
    const t = summaryText({ ...MOCK, doubts: [{ id: 'q', question: '¿Y esto?\n\nOtra línea' }] }, VERA, { draft: 'Primera frase.\n\n\nSegunda frase.\n' })
    const blocks = t.split('\n\n')
    expect(blocks[1]).toBe(`Primera frase.\nSegunda frase.\n(${DRAFT_MARK})`)
    expect(blocks.at(-2)).toBe('Dudas\n- ¿Y esto? Otra línea')
    expect(blocks.map((b) => b.split('\n')[0])).toEqual(['Vera · 8 meses y 9 días (nació el 3 mar de 2026)', 'Primera frase.', 'Medidas', 'Vacunas', 'Sueño, de media (41 días apuntados)', 'Alimentos nuevos', 'Dudas', SUMMARY_SIGNATURE])
  })

  it('pocos datos y apartados vacíos lo dicen; sin dudas marcadas, sin apartado de dudas', () => {
    const t = summaryText({ ...MOCK, growth: [], vaccines: { ...MOCK.vaccines, given: [], next: [] }, sleep: { few: true, days: 2 }, foods: [], doubts: [], empty: true }, VERA)
    expect(t).toContain('Medidas\nNo hay medidas apuntadas desde el 4 sep.')
    expect(t).toContain('Vacunas\nNinguna puesta desde el 4 sep.')
    expect(t).toContain('Sueño\nPocos datos: solo 2 días con el sueño apuntado desde el 4 sep (hacen falta 3).')
    expect(t).toContain('Alimentos nuevos\nNingún alimento nuevo apuntado desde el 4 sep.')
    expect(t).not.toMatch(/Dudas|Percentiles/)
    expect(t.endsWith(`\n\n${SUMMARY_SIGNATURE}`)).toBe(true)
  })

  it('el del cuaderno de prueba: sin números de la Ficha ni nombres de fichero, y acaba en la firma', async () => {
    const nb = await testNotebook(await memoryStore())
    const s = nb.store
    const summary = buildSummary({
      child: nb.child,
      from: nb.child.data.birthDate,
      to: '2026-11-12',
      measurements: await s.list<'measurement'>({ types: ['measurement'], order: 'asc' }),
      vaccines: await s.list<'vaccine'>({ types: ['vaccine'], order: 'asc' }),
      sleeps: await s.list<'sleep'>({ types: ['sleep'], order: 'asc' }),
      foodTries: await s.list<'food_try'>({ types: ['food_try'], order: 'asc' }),
      questions: await s.list<'question'>({ types: ['question'], order: 'desc' }),
      now: PROPOSAL_NOW,
    })
    const t = summaryText(summary, nb.child, { visitTitle: 'Revisión de los 9 meses' })
    expect(t).toMatch(/^Vera · 8 meses y 9 días \(nació el 3 mar de 2026\)\n/)
    expect(t).toContain('Medidas\n- Peso: ')
    for (const v of Object.values(FICHA)) expect(t.toLowerCase()).not.toContain(v.toLowerCase())
    expect(t).not.toMatch(/an\s*0123\s*4567\s*89/i)
    for (const f of ['f-dia-5', 'f-dia-2', 'f-playa', 'f-risa', '.jpg', 'image/jpeg', 'files']) expect(t).not.toContain(f)
    expect(t.endsWith(SUMMARY_SIGNATURE)).toBe(true)
  })
})
