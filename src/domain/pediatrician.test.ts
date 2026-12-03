import { beforeAll, describe, expect, it } from 'vitest'
import { PROPOSAL_NOW, TEST_BIRTH, testNotebook, type TestNotebook } from '../assistant/testNotebook'
import { memoryStore } from '../test/memoryStore'
import type { Store } from '../store/records'
import { CATALOG, foodHistories } from './food'
import { assess } from './growth'
import { mean, statsRange } from './sleepTrends'
import { doseStates, planOf } from './vaccines'
import type { Entry, IsoDate } from './types'
import { buildSummary, clampPeriodStart, defaultPeriodStart, MIN_SLEEP_DAYS, type SummaryInput } from './pediatrician'

/**
 * 006 P6 (H17, H18): el periodo y los cinco apartados del resumen para el pediatra, calculados por la app con las mismas
 * funciones que sus pantallas (Crecimiento `assess`, Vacunas `doseStates`, Sueño `statsRange`, Alimentación
 * `foodHistories`). Sobre el cuaderno de prueba de Vera, el jueves 12 nov 2026 a las 17:30, más lo que piden los casos
 * (todo inventado): medidas del 11 nov, la gripe del 15 oct, tres días enteros de sueño, el huevo y las lentejas.
 */

const TODAY: IsoDate = '2026-11-12'
const local = (iso: string) => new Date(iso).toISOString()

async function addSleep(store: Store, childId: string, start: string, end: string, kind: 'siesta' | 'noche', wakes: { start: string; end: string }[] = []) {
  const s = new Date(start)
  const date = `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(s.getDate()).padStart(2, '0')}` as IsoDate
  await store.create({ type: 'sleep', childId, date, time: `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`, data: { start: local(start), end: local(end), kind, wakes: wakes.map((w) => ({ start: local(w.start), end: local(w.end) })) } })
}

/** Días enteros de sueño: la noche anterior, dos siestas y la noche de ese día (con un despertar). */
async function fullDays(store: Store, childId: string, days: IsoDate[]) {
  const prev = (d: IsoDate) => {
    const x = new Date(`${d}T12:00:00`)
    x.setDate(x.getDate() - 1)
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  }
  const next = (d: IsoDate) => {
    const x = new Date(`${d}T12:00:00`)
    x.setDate(x.getDate() + 1)
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  }
  await addSleep(store, childId, `${prev(days[0])}T20:30:00`, `${days[0]}T07:00:00`, 'noche')
  for (const d of days) {
    await addSleep(store, childId, `${d}T09:30:00`, `${d}T10:40:00`, 'siesta')
    await addSleep(store, childId, `${d}T13:00:00`, `${d}T14:15:00`, 'siesta')
    await addSleep(store, childId, `${d}T20:15:00`, `${next(d)}T07:05:00`, 'noche', [{ start: `${next(d)}T03:00:00`, end: `${next(d)}T03:20:00` }])
  }
}

async function inputOf(nb: TestNotebook, from: IsoDate, to: IsoDate = TODAY): Promise<SummaryInput> {
  const s = nb.store
  return {
    child: nb.child,
    from,
    to,
    measurements: await s.list<'measurement'>({ types: ['measurement'], order: 'asc' }),
    vaccines: await s.list<'vaccine'>({ types: ['vaccine'], order: 'asc' }),
    sleeps: await s.list<'sleep'>({ types: ['sleep'], order: 'asc' }),
    foodTries: await s.list<'food_try'>({ types: ['food_try'], order: 'asc' }),
    questions: await s.list<'question'>({ types: ['question'], order: 'desc' }),
    now: PROPOSAL_NOW,
  }
}

const health = (date: IsoDate, kind: Entry<'health'>['data']['kind']): Entry<'health'> =>
  ({ id: `h-${date}-${kind}`, type: 'health', childId: 'c', parentId: null, date, time: '10:00', data: { kind, title: kind, files: [] }, createdAt: '', updatedAt: '', deletedAt: null, hlc: '', device: '' }) as Entry<'health'>

describe('El periodo (H17)', () => {
  it('por defecto, desde la última revisión o consulta pasada', () => {
    const visits = [health('2026-07-03', 'revision'), health('2026-09-04', 'revision'), health('2026-10-20', 'urgencias'), health('2026-12-03', 'revision')]
    const r = defaultPeriodStart(visits, TEST_BIRTH, TODAY)
    expect(r.from).toBe('2026-09-04')
    expect(r.visit?.date).toBe('2026-09-04')
  })

  it('con solo una consulta, desde ella', () => {
    const r = defaultPeriodStart([health('2026-10-15', 'consulta'), health('2026-11-01', 'enfermedad')], TEST_BIRTH, TODAY)
    expect(r.from).toBe('2026-10-15')
    expect(r.visit?.data.kind).toBe('consulta')
  })

  it('sin ninguna revisión ni consulta pasada, desde el nacimiento', () => {
    const r = defaultPeriodStart([health('2026-12-03', 'revision'), health('2026-10-20', 'urgencias')], TEST_BIRTH, TODAY)
    expect(r).toEqual({ from: TEST_BIRTH, visit: null })
    expect(defaultPeriodStart([], TEST_BIRTH, TODAY)).toEqual({ from: TEST_BIRTH, visit: null })
  })

  it('una visita de hoy aún no cuenta como pasada (es la que se prepara)', () => {
    expect(defaultPeriodStart([health(TODAY, 'revision')], TEST_BIRTH, TODAY).from).toBe(TEST_BIRTH)
  })

  it('la fecha a mano no va antes del nacimiento ni después de hoy', () => {
    expect(clampPeriodStart('2025-12-01', TEST_BIRTH, TODAY)).toBe(TEST_BIRTH)
    expect(clampPeriodStart('2027-01-01', TEST_BIRTH, TODAY)).toBe(TODAY)
    expect(clampPeriodStart('2026-10-01', TEST_BIRTH, TODAY)).toBe('2026-10-01')
    expect(clampPeriodStart('no es fecha', TEST_BIRTH, TODAY)).toBe(TEST_BIRTH)
  })
})

describe('Los apartados, con las cifras de sus pantallas (H18)', () => {
  let nb: TestNotebook
  beforeAll(async () => {
    nb = await testNotebook(await memoryStore())
    const childId = nb.child.id
    await nb.store.create({ type: 'measurement', childId, date: '2026-11-11', data: { weightKg: 8.14, lengthCm: 70.5, headCm: 44 } })
    await nb.store.create({ type: 'vaccine', childId, date: '2026-10-15', data: { doseIds: ['gripe'], name: 'Gripe', files: [] } })
    await fullDays(nb.store, childId, ['2026-10-21', '2026-10-22', '2026-10-23'])
    await nb.store.create({ type: 'food_try', childId, date: '2026-10-28', data: { foodId: 'huevo', foodName: 'Huevo de gallina', reaction: 'algo', text: 'Ronchas alrededor de la boca', files: [] } })
    await nb.store.create({ type: 'food_try', childId, date: '2026-11-02', data: { foodId: 'lentejas', foodName: 'Lentejas', reaction: 'ninguna', files: [] } })
    await nb.store.create({ type: 'food_try', childId, date: '2026-11-05', data: { foodId: 'lentejas', foodName: 'Lentejas', reaction: 'ninguna', files: [] } })
  }, 30_000)

  it('el periodo y sus días', async () => {
    const s = buildSummary(await inputOf(nb, '2026-09-04'))
    expect(s.from).toBe('2026-09-04')
    expect(s.to).toBe(TODAY)
    expect(s.days).toBe(69)
    expect(s.empty).toBe(false)
  })

  it('medidas: la última del periodo, su percentil de assess y la diferencia con la del inicio', async () => {
    const s = buildSummary(await inputOf(nb, '2026-09-04'))
    expect(s.growth.map((g) => g.indicator)).toEqual(['weight', 'length', 'head'])
    const w = s.growth.find((g) => g.indicator === 'weight')!
    expect(w).toMatchObject({ date: '2026-11-11', value: 8.14, diffFrom: '2026-09-04' })
    expect(w.diff).toBeCloseTo(8.14 - 7.3, 6)
    expect(w.percentile).toBe(assess('weight', TEST_BIRTH, '2026-11-11', 8.14, 'f')!.percentile)
    const l = s.growth.find((g) => g.indicator === 'length')!
    expect(l.percentile).toBe(assess('length', TEST_BIRTH, '2026-11-11', 70.5, 'f')!.percentile)
    expect(l.diff).toBeCloseTo(4.5, 6)
    const h = s.growth.find((g) => g.indicator === 'head')!
    expect(h.percentile).toBe(assess('head', TEST_BIRTH, '2026-11-11', 44, 'f')!.percentile)
  })

  it('medidas: la base es la última en o antes del inicio (o la del nacimiento); con una sola, sin diferencia', async () => {
    const s = buildSummary(await inputOf(nb, '2026-09-05'))
    const w = s.growth.find((g) => g.indicator === 'weight')!
    // La del 4 sep queda antes del inicio: es la base.
    expect(w.diffFrom).toBe('2026-09-04')
    const late = buildSummary(await inputOf(nb, '2026-11-01'))
    const lw = late.growth.find((g) => g.indicator === 'weight')!
    expect(lw.diffFrom).toBe('2026-09-04')
    // Desde que nació: la base es la del nacimiento.
    const all = buildSummary(await inputOf(nb, TEST_BIRTH))
    expect(all.growth[0]).toMatchObject({ diffFrom: TEST_BIRTH })
    expect(all.growth[0].diff).toBeCloseTo(8.14 - 3.2, 6)
    // Solo con la del inicio (la última del periodo es la misma): sin diferencia.
    const only = buildSummary(await inputOf(nb, '2026-09-04', '2026-09-30'))
    expect(only.growth[0]).toMatchObject({ date: '2026-09-04', diff: null, diffFrom: null })
  })

  it('vacunas: las puestas en el periodo y las siguientes, como doseStates (Andalucía)', async () => {
    const input = await inputOf(nb, '2026-09-04')
    const s = buildSummary(input)
    const states = doseStates(planOf('andalucia'), TEST_BIRTH, TODAY, input.vaccines)
    const putIn = states.filter((x) => x.status === 'puesta' && x.given!.date! >= '2026-09-04')
    expect(s.vaccines.given).toEqual([{ date: '2026-10-15', names: putIn.map((x) => x.dose.name) }])
    // Las siguientes: las del calendario sin poner, por fecha, como en Vacunas.
    const open = states.filter((x) => x.status !== 'puesta' && !x.dose.seasonal && !x.dose.optional)
    expect(s.vaccines.next.length).toBeGreaterThan(0)
    for (const g of s.vaccines.next) {
      for (const n of g.names) expect(open.some((x) => x.dueDate === g.date && x.dose.name === n)).toBe(true)
    }
    expect(s.vaccines.next.map((g) => g.date)).toEqual([...s.vaccines.next.map((g) => g.date)].sort())
    expect(s.vaccines.source).toBe(planOf('andalucia').title)
    // Las anteriores al periodo no salen como puestas.
    const later = buildSummary(await inputOf(nb, '2026-10-16'))
    expect(later.vaccines.given).toEqual([])
  })

  it('vacunas: lo puesto que su calendario no tiene para él sale con su nombre, como «Fuera de este calendario» (018)', async () => {
    const input = await inputOf(nb, '2026-09-04')
    // Un registro con una dosis del común y otra que el común no tiene (vnc-4), y otro sin dosis (una privada).
    const v = (id: string, doseIds: string[], name: string) => ({ ...input.vaccines[0], id, date: '2026-10-20', data: { doseIds, name, files: [] } }) as Entry<'vaccine'>
    const child = { ...input.child, data: { ...input.child.data, vaccinePlan: 'comun' } }
    const s = buildSummary({ ...input, child, vaccines: [...input.vaccines, v('x1', ['hexa-1', 'vnc-4'], 'Hexavalente y neumococo'), v('x2', [], 'Una privada')] })
    const row = s.vaccines.given.find((g) => g.date === '2026-10-20')!
    expect(row.names).toContain('Neumococo (VNC20) · 4.ª dosis')
    expect(row.names).toContain('Una privada')
  })

  it('sueño: las medias de statsRange con 3 días o más enteros', async () => {
    const input = await inputOf(nb, '2026-09-04')
    const s = buildSummary(input)
    const days = statsRange(input.sleeps, '2026-09-04', TODAY, TEST_BIRTH, PROPOSAL_NOW)
    const counted = days.filter((d) => d.totalSleep != null)
    expect(counted.length).toBeGreaterThanOrEqual(MIN_SLEEP_DAYS)
    expect(s.sleep).toEqual({
      hoursPerDay: mean(days.map((d) => d.totalSleep))! / 60,
      napsPerDay: mean(days.map((d) => d.napCount))!,
      wakesPerNight: mean(days.map((d) => d.nightWakes))!,
      days: counted.length,
    })
  })

  it('sueño: con 2 días apuntados, «pocos datos»', async () => {
    const two = await testNotebook(await memoryStore(), { empty: true })
    await fullDays(two.store, two.child.id, ['2026-10-21', '2026-10-22'])
    const s = buildSummary(await inputOf(two, '2026-09-04'))
    expect(s.sleep).toEqual({ few: true, days: 2 })
  })

  it('alimentos: los probados por primera vez en el periodo, con su reacción tal como se apuntó y su alérgeno', async () => {
    const input = await inputOf(nb, '2026-09-04')
    const s = buildSummary(input)
    const firsts = [...foodHistories(input.foodTries).values()].filter((h) => h.first! >= '2026-09-04')
    expect(s.foods.map((f) => f.name).sort()).toEqual(firsts.map((h) => h.foodName).sort())
    const egg = s.foods.find((f) => f.name === 'Huevo de gallina')!
    expect(egg).toMatchObject({ date: '2026-10-28', reaction: 'Notamos algo: Ronchas alrededor de la boca' })
    expect(egg.allergen).toBeTruthy()
    expect(CATALOG.find((f) => f.id === 'huevo')!.allergens.length).toBeGreaterThan(0)
    // Las lentejas: la fecha de la primera vez, no la de la segunda.
    expect(s.foods.find((f) => f.name === 'Lentejas')).toMatchObject({ date: '2026-11-02', reaction: 'Sin reacción', allergen: null })
    // En orden de fecha.
    expect(s.foods.map((f) => f.date)).toEqual([...s.foods.map((f) => f.date)].sort())
    // Lo probado antes del periodo no es nuevo.
    const late = buildSummary(await inputOf(nb, '2026-10-01'))
    expect(late.foods.map((f) => f.name)).not.toContain('Calabacín')
  })

  it('alimentos: si la primera vez no se notó nada, sale la primera reacción en que notasteis algo (aunque antes hubiera «Sin reacción»)', async () => {
    const one = await testNotebook(await memoryStore(), { empty: true })
    const childId = one.child.id
    await one.store.create({ type: 'food_try', childId, date: '2026-10-01', data: { foodId: 'pera', foodName: 'Pera', reaction: null, files: [] } })
    await one.store.create({ type: 'food_try', childId, date: '2026-10-03', data: { foodId: 'pera', foodName: 'Pera', reaction: 'ninguna', files: [] } })
    await one.store.create({ type: 'food_try', childId, date: '2026-10-04', data: { foodId: 'pera', foodName: 'Pera', reaction: 'algo', text: 'Granitos', files: [] } })
    const s = buildSummary(await inputOf(one, '2026-09-04'))
    expect(s.foods).toEqual([{ date: '2026-10-01', name: 'Pera', allergen: null, reaction: 'Notamos algo: Granitos' }])
  })

  it('medidas: sin ninguna en o antes del inicio, la diferencia es con la primera del periodo', async () => {
    const one = await testNotebook(await memoryStore(), { empty: true })
    const childId = one.child.id
    await one.store.create({ type: 'measurement', childId, date: '2026-09-20', data: { weightKg: 7.6 } })
    await one.store.create({ type: 'measurement', childId, date: '2026-11-11', data: { weightKg: 8.14 } })
    const s = buildSummary(await inputOf(one, '2026-09-04'))
    expect(s.growth).toHaveLength(1)
    expect(s.growth[0]).toMatchObject({ indicator: 'weight', date: '2026-11-11', diffFrom: '2026-09-20' })
    expect(s.growth[0].diff).toBeCloseTo(0.54, 6)
  })

  it('dudas: solo las marcadas «para preguntar al pediatra»', async () => {
    await nb.store.create({ type: 'question', childId: nb.child.id, date: '2026-11-11', data: { question: '¿Sin marcar?', answer: 'x', origin: [{ kind: 'ai' }], forPediatrician: false, provider: 'fake', model: 'fake' } })
    const s = buildSummary(await inputOf(nb, '2026-09-04'))
    expect(s.doubts.map((d) => d.id).sort()).toEqual([...nb.ids.doubts].sort())
    expect(s.doubts.map((d) => d.question)).not.toContain('¿Sin marcar?')
  })

  it('sin palabras de valoración (C6): solo cifras, fechas y lo apuntado', async () => {
    const s = buildSummary(await inputOf(nb, '2026-09-04'))
    // Las dudas son texto de la familia: se miran el resto de apartados.
    const text = JSON.stringify({ ...s, doubts: [] }).toLowerCase()
    for (const w of ['normal', 'bien', 'bajo', 'alto', 'preocupa', 'poco', 'mucho', 'correcto', 'adecuado', 'sano', 'riesgo']) expect(text, w).not.toMatch(new RegExp(`\\b${w}`))
  })

  it('no lleva números de la Ficha ni nada de sus fotos', async () => {
    const text = JSON.stringify(buildSummary(await inputOf(nb, TEST_BIRTH)))
    for (const v of ['AN0123456789', '12345678Z', '281234567890', 'POL-998877-66', 'files', 'fileId']) expect(text).not.toContain(v)
  })
})

describe('Cada apartado vacío lo dice (H18)', () => {
  it('sin nada en el periodo: todo vacío y `empty`', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    const s = buildSummary(await inputOf(nb, '2026-09-04'))
    expect(s.growth).toEqual([])
    expect(s.vaccines.given).toEqual([])
    expect(s.sleep).toEqual({ few: true, days: 0 })
    expect(s.foods).toEqual([])
    expect(s.doubts).toEqual([])
    expect(s.empty).toBe(true)
    // Las siguientes vacunas siguen: son del calendario, no de lo apuntado.
    expect(s.vaccines.next.length).toBeGreaterThan(0)
  })
})
