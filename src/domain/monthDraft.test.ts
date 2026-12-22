import { beforeAll, describe, expect, it } from 'vitest'
import { fichaValues, redactFicha } from '../assistant/ficha'
import { memoryStore } from '../test/memoryStore'
import type { Store } from '../store/records'
import { CATALOG } from './food'
import { monthRange } from './memories'
import { buildSummary, summaryText } from './pediatrician'
import type { AnyEntry, Entry, IsoDate } from './types'
import { monthChips, monthFacts, monthText, type MonthInput } from './memoryDraft'

/**
 * 007 P2 (H6, H7): lo que sale para «Redactar el mes». Un cuaderno escrito aquí (Vera, nacida el 3 mar 2026, el mes 3 va del
 * 3 jun al 2 jul), reloj fijo. Cada cifra de medidas, vacunas y alimentos sale de `buildSummary` con el rango del mes, así
 * que es la que enseña su pantalla; lo privado, las cartas, la salud que no son vacunas, el sueño y lo borrado no entran.
 */

const BIRTH: IsoDate = '2026-03-03'
const NOW = new Date('2026-11-12T17:30:00')
const DNI = '12345678Z'
const [FOOD_A, FOOD_B] = [CATALOG[0], CATALOG[1]]

let store: Store
let child: Entry<'child'>
let selfId = ''
let deletedId = ''

async function input(over: Partial<MonthInput> = {}): Promise<MonthInput> {
  const list = async <T extends 'measurement' | 'vaccine' | 'food_try' | 'word'>(type: T) => store.list<T>({ types: [type], order: 'asc' })
  return {
    child,
    month: 3,
    selfId: null,
    measurements: await list('measurement'),
    vaccines: await list('vaccine'),
    foodTries: await list('food_try'),
    words: await list('word'),
    memories: (await store.list({ types: ['note', 'milestone', 'daily', 'monthly'], order: 'asc' })) as AnyEntry[],
    now: NOW,
    ...over,
  }
}

beforeAll(async () => {
  store = await memoryStore()
  child = await store.create({
    type: 'child',
    date: BIRTH,
    data: { name: 'Vera', sex: 'f', born: true, birthDate: BIRTH, ids: [{ label: 'DNI', value: DNI }], vaccinePlan: 'andalucia' },
  })
  const childId = child.id
  // Medidas: una del mes 2 (la base de la diferencia) y dos del mes 3.
  await store.create({ type: 'measurement', childId, date: '2026-05-20', data: { weightKg: 5.4, lengthCm: 58 } })
  await store.create({ type: 'measurement', childId, date: '2026-06-20', data: { weightKg: 6.2, lengthCm: 61.5, headCm: 40.2 } })
  await store.create({ type: 'measurement', childId, date: '2026-06-28', data: { weightKg: 6.4 } })
  // Vacunas puestas: una en el mes 3 y otra en el mes 4 (fuera).
  await store.create({ type: 'vaccine', childId, date: '2026-06-10', data: { doseIds: ['hexa-1', 'vnc-1'], name: 'Visita de los 3 meses', files: [] } })
  await store.create({ type: 'vaccine', childId, date: '2026-07-06', data: { doseIds: ['hexa-2'], name: 'Visita de los 4 meses', files: [] } })
  // Alimentos: A por primera vez en el mes 3, B ya probado en el mes 2 (no es nuevo), A otra vez más tarde.
  await store.create({ type: 'food_try', childId, date: '2026-06-12', data: { foodId: FOOD_A.id, foodName: FOOD_A.name, reaction: null, files: [] } })
  await store.create({ type: 'food_try', childId, date: '2026-05-25', data: { foodId: FOOD_B.id, foodName: FOOD_B.name, reaction: null, files: [] } })
  await store.create({ type: 'food_try', childId, date: '2026-06-15', data: { foodId: FOOD_B.id, foodName: FOOD_B.name, reaction: null, files: [] } })
  // Palabras: «papá» ya dicha en el mes 2 y repetida en el 3; «agua» nueva del mes 3.
  await store.create({ type: 'word', childId, date: '2026-05-22', data: { word: 'papá' } })
  await store.create({ type: 'word', childId, date: '2026-06-18', data: { word: 'Papá' } })
  await store.create({ type: 'word', childId, date: '2026-06-25', data: { word: 'agua' } })
  // Recuerdos del mes.
  await store.create({ type: 'milestone', childId, date: '2026-06-14', data: { title: 'Primera risa', text: 'Se rió con la abuela', files: ['f1'], captions: { f1: 'Riéndose' } } })
  await store.create({ type: 'note', childId, date: '2026-06-16', data: { title: 'En la playa', text: `Su primera vez en la playa, con el DNI ${DNI} en el bolsillo`, people: ['Papá'], files: ['f2'], captions: { f2: 'Con el gorro' } } })
  await store.create({ type: 'daily', childId, date: '2026-06-17', data: { day: 107, text: 'Día tranquilo', files: [] } })
  // Lo que no entra.
  await store.create({ type: 'note', childId, date: '2026-06-18', data: { title: 'Privado', text: 'Cosa PRIVADA', private: true, files: [] } })
  await store.create({ type: 'note', childId, date: '2026-06-19', data: { title: 'Carta', text: 'Texto de CARTA abierta', letter: true, files: [] } })
  await store.create({ type: 'note', childId, date: '2026-06-19', data: { title: 'Carta cerrada', text: 'Texto de CARTA cerrada', letter: true, openOn: '2040-01-01', files: [] } })
  const gone = await store.create({ type: 'note', childId, date: '2026-06-20', data: { title: 'Borrada', text: 'Nota BORRADA', files: [] } })
  deletedId = gone.id
  await store.remove(gone.id)
  await store.create({ type: 'note', childId, date: '2026-08-20', data: { title: 'Otro mes', text: 'Cosa de AGOSTO', files: [] } })
  const self = await store.create({ type: 'monthly', childId, date: '2026-06-30', data: { month: 3, text: 'Texto de la PROPIA foto del mes', files: [] } })
  selfId = self.id
  await store.create({ type: 'monthly', childId, date: '2026-05-30', data: { month: 2, text: 'Foto del mes dos', files: [] } })
  // Salud que no son vacunas, medicinas y sueño: existen en el cuaderno y no se pasan.
  await store.create({ type: 'health', childId, date: '2026-06-11', data: { kind: 'consulta', title: 'Consulta por tos', text: 'CONSULTA con el pediatra', files: [] } })
  await store.create({ type: 'medication', childId, date: '2026-06-11', data: { name: 'Ibuprofeno', everyHours: 8 } })
  await store.create({ type: 'sleep', childId, date: '2026-06-12', data: { start: '2026-06-12T20:00:00.000Z', end: '2026-06-13T06:00:00.000Z', kind: 'noche' } })
})

describe('monthFacts (H6, H7)', () => {
  it('en el mes 3 entran el hito, la primera palabra, los alimentos nuevos, la medida con su diferencia, las vacunas y lo escrito', async () => {
    const f = monthFacts(await input())
    expect(f.month).toBe(3)
    expect(f.from).toBe('2026-06-03')
    expect(f.to).toBe('2026-07-02')
    expect(f.milestones).toEqual([{ date: '2026-06-14', title: 'Primera risa' }])
    expect(f.words).toEqual([{ date: '2026-06-25', word: 'agua' }])
    expect(f.foods.map((x) => x.name)).toEqual([FOOD_A.name])
    expect(f.growth.map((g) => g.indicator)).toEqual(['weight', 'length', 'head'])
    const weight = f.growth.find((g) => g.indicator === 'weight')!
    expect(weight.value).toBe(6.4)
    // La base es la del mes 2 (20 may): la diferencia cruza de mes.
    expect(weight.diffFrom).toBe('2026-05-20')
    expect(weight.diff).toBeCloseTo(1, 5)
    expect(f.vaccines).toHaveLength(1)
    expect(f.vaccines[0].date).toBe('2026-06-10')
    expect(f.memories.map((m) => m.date)).toEqual(['2026-06-14', '2026-06-16', '2026-06-17'])
    expect(f.empty).toBe(false)
  })

  it('una palabra repetida de otro mes no es la primera vez; un alimento ya probado antes, tampoco', async () => {
    const f = monthFacts(await input())
    expect(f.words.map((w) => w.word)).not.toContain('papá')
    expect(f.words.map((w) => w.word.toLowerCase())).not.toContain('papá')
    expect(f.foods.map((x) => x.name)).not.toContain(FOOD_B.name)
  })

  it('no entran lo privado, las cartas (abiertas o cerradas), lo borrado, otros meses ni el texto de la propia foto del mes', async () => {
    const f = monthFacts(await input({ selfId }))
    const all = JSON.stringify(f)
    for (const x of ['PRIVADA', 'CARTA', 'BORRADA', 'AGOSTO', 'PROPIA', 'Foto del mes dos']) expect(all).not.toContain(x)
    expect(JSON.stringify(f.memories)).not.toContain(deletedId)
  })

  it('ni consultas, ni medicinas, ni sueño', async () => {
    const text = monthText(monthFacts(await input()), child)
    for (const x of ['CONSULTA', 'consulta', 'Ibuprofeno', 'Sueño', 'sueño', 'siesta', 'noche']) expect(text).not.toContain(x)
  })

  it('lleva el texto y los pies de las notas, los hitos y los días, sin ids ni ficheros', async () => {
    const f = monthFacts(await input())
    const note = f.memories.find((m) => m.title === 'En la playa')!
    expect(note.text).toContain('Su primera vez')
    expect(note.captions).toEqual(['Con el gorro'])
    const milestone = f.memories.find((m) => m.date === '2026-06-14')!
    expect(milestone.captions).toEqual(['Riéndose'])
    const text = monthText(f, child)
    expect(text).not.toMatch(/\bf1\b|\bf2\b|\.jpg|image\/|\blat\b|\blon\b/)
  })

  it('el mes 0 va del nacimiento al día antes de cumplir uno', async () => {
    const f = monthFacts(await input({ month: 0 }))
    expect(f.from).toBe(BIRTH)
    expect(f.to).toBe(monthRange(BIRTH, 0).to)
    expect(f.to).toBe('2026-04-02')
    expect(f.empty).toBe(true)
  })

  it('un mes con una sola medida da un texto con solo eso', async () => {
    const lone = await memoryStore()
    const c = await lone.create({ type: 'child', date: BIRTH, data: { name: 'Vera', sex: 'f', born: true, birthDate: BIRTH, ids: [], vaccinePlan: 'andalucia' } })
    await lone.create({ type: 'measurement', childId: c.id, date: '2026-06-20', data: { weightKg: 6.2 } })
    const f = monthFacts({ child: c, month: 3, selfId: null, measurements: await lone.list<'measurement'>({ types: ['measurement'] }), vaccines: [], foodTries: [], words: [], memories: [], now: NOW })
    expect(f.empty).toBe(false)
    expect(f.growth).toHaveLength(1)
    expect(monthChips(f)).toEqual(['1 medida'])
    const text = monthText(f, c)
    expect(text).toContain('Peso: 6,20 kg')
    for (const x of ['Hitos', 'Primeras palabras', 'Alimentos', 'Vacunas', 'Recuerdos']) expect(text).not.toContain(x)
  })

  it('un mes sin nada, empty', async () => {
    const f = monthFacts(await input({ month: 7 }))
    expect(f.empty).toBe(true)
    expect(monthChips(f)).toEqual([])
  })
})

describe('Cada cifra es la de buildSummary (H6)', () => {
  it('medidas, vacunas y alimentos: las mismas líneas que `summaryText` con el rango del mes', async () => {
    const i = await input({ selfId })
    const f = monthFacts(i)
    const s = buildSummary({ child, from: f.from, to: f.to, measurements: i.measurements, vaccines: i.vaccines, sleeps: [], foodTries: i.foodTries, questions: [], now: NOW })
    expect(f.growth).toEqual(s.growth)
    expect(f.foods).toEqual(s.foods)
    expect(f.vaccines).toEqual(s.vaccines.given)
    const reference = summaryText(s, child).split('\n')
    const section = (title: string) => {
      const start = reference.findIndex((l) => l === title)
      const out: string[] = []
      for (const l of reference.slice(start + 1)) {
        if (!l.startsWith('-') && !l.startsWith('  ')) break
        if (l.startsWith('- Siguientes')) continue
        // La fuente del calendario va con «Siguientes», que el mes no cuenta.
        if (l.startsWith('  ') && l.trim() !== 'Percentiles de la OMS.') continue
        out.push(l)
      }
      return out
    }
    const lines = monthText(f, child).split('\n')
    const expected = [...section('Medidas'), ...section('Vacunas'), ...section('Alimentos nuevos')]
    expect(expected.length).toBeGreaterThanOrEqual(5)
    for (const l of expected) expect(lines).toContain(l)
  })
})

describe('monthChips', () => {
  it('en el orden del plan, sin ceros', async () => {
    const f = monthFacts(await input())
    expect(monthChips(f)).toEqual(['1 hito', '1 palabra', '1 alimento', '3 medidas', '2 vacunas', '3 recuerdos'])
  })

  it('en plural y singular', () => {
    const f = { ...monthFacts({ child, month: 7, selfId: null, measurements: [], vaccines: [], foodTries: [], words: [], memories: [], now: NOW }), milestones: [{ date: '2026-06-14' as IsoDate, title: 'A' }, { date: '2026-06-15' as IsoDate, title: 'B' }] }
    expect(monthChips(f)).toEqual(['2 hitos'])
  })
})

describe('monthText', () => {
  it('lleva el nombre, el mes y el rango, y cada apartado con lo suyo', async () => {
    const text = monthText(monthFacts(await input({ selfId })), child)
    expect(text).toMatch(/^Vera · 3 meses/)
    expect(text).toContain('Hitos')
    expect(text).toContain('Primera risa')
    expect(text).toContain('Primeras palabras')
    expect(text).toContain('agua')
    expect(text).toContain('Alimentos nuevos')
    expect(text).toContain('Medidas')
    expect(text).toContain('Vacunas')
    expect(text).toContain('Lo escrito en los recuerdos')
    expect(text).toContain('En la playa')
  })

  it('un número de la Ficha escrito a mano en una nota sale como [dato de la Ficha] tras redactFicha', async () => {
    const text = monthText(monthFacts(await input()), child)
    expect(text).toContain(DNI)
    const sent = redactFicha(text, fichaValues(child))
    expect(sent).toContain('[dato de la Ficha]')
    expect(sent).not.toContain(DNI)
  })
})

describe('los pies del mes', () => {
  it('solo los de las fotos que siguen en su recuerdo', async () => {
    const note = await store.create({ type: 'note', childId: child.id, date: '2026-06-22', data: { title: 'En la piscina', files: ['sigue'], captions: { quitada: 'Con el flotador', sigue: 'En el bordillo' } } })
    const facts = monthFacts(await input({ memories: [note] }))
    expect(facts.memories.map((m) => m.captions)).toEqual([['En el bordillo']])
    expect(monthText(facts, child)).not.toContain('Con el flotador')
  })
})
