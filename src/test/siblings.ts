import { memoryStore } from './memoryStore'
import { memoryFileStore } from '../store/files'
import type { Services } from '../app/services'
import type { Entry } from '../domain/types'
import { addDays, today } from '../domain/dates'

/**
 * Dos hermanos con datos distintos (017), para el test de multiplicidad: Lucía (la mayor, la primera creada, la que se
 * abre) y Hugo. Todo lo de Hugo lleva la marca `HUGOB` (o cifras que solo tiene él: 8,88 kg, 77,7 cm, un sueño a las
 * 03:33), y lo de Lucía, `LUCIAA`. Los contactos son de la casa: llevan el `childId` de quien los creó, pero se ven
 * con los dos.
 */
export const MARK_A = 'LUCIAA'
export const MARK_B = 'HUGOB'
/** Lo que solo es de Hugo, tal como puede salir en pantalla o en lo que lee el asistente. */
export const ONLY_B = [MARK_B, '8,88', '8.88', '77,7', '77.7', '03:33']

export async function twoSiblings(): Promise<{ services: Services; a: Entry<'child'>; b: Entry<'child'> }> {
  const store = await memoryStore()
  const mem = memoryFileStore()
  const files = Object.assign(mem, { clearAll: async () => mem.files.clear() })
  const services: Services = { notebook: 'prueba', store, files, sync: null }
  const t = today()
  const aBirth = addDays(t, -700)
  const bBirth = addDays(t, -200)
  const aId = crypto.randomUUID()
  const bId = crypto.randomUUID()
  const a = await store.create({ id: aId, type: 'child', childId: aId, date: aBirth, data: { name: 'Lucía', sex: 'f', born: true, birthDate: aBirth, ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
  // Lucía, la primera creada (el orden de hermanos va por fecha de alta, `byCreation`): no en el mismo milisegundo.
  await new Promise((r) => setTimeout(r, 3))
  const b = await store.create({ id: bId, type: 'child', childId: bId, date: bBirth, data: { name: 'Hugo', sex: 'm', born: true, birthDate: bBirth, ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
  const ped = await store.create({ type: 'contact', childId: a.id, data: { name: 'Pediatra de la casa', role: 'Pediatra', kind: 'persona', sector: 'publica' } })
  for (const [child, m, kg, cm, sleepAt] of [
    [a, MARK_A, 12.34, 85.5, '22:10'],
    [b, MARK_B, 8.88, 77.7, '03:33'],
  ] as const) {
    const id = child.id
    const c = store.create.bind(store)
    await c({ type: 'note', childId: id, date: addDays(t, -3), time: '18:00', data: { title: `Paseo ${m}`, files: [] } })
    await c({ type: 'note', childId: id, date: addDays(t, -30), data: { title: `Carta ${m}`, text: `Para ti ${m}`, letter: true, files: [] } })
    await c({ type: 'milestone', childId: id, date: addDays(t, -10), time: '18:00', data: { title: `Gatea ${m}`, files: [] } })
    await c({ type: 'word', childId: id, date: addDays(t, -8), data: { word: `pelota${m}` } })
    await c({ type: 'monthly', childId: id, date: addDays(t, -15), data: { month: 1, text: `Mes ${m}`, files: [] } })
    await c({ type: 'measurement', childId: id, date: addDays(t, -5), time: '10:00', data: { weightKg: kg, lengthCm: cm, position: 'lying' } })
    await c({ type: 'vaccine', childId: id, date: addDays(t, -40), time: '10:00', data: { name: `Vacuna ${m}`, doseIds: [], files: [] } })
    await c({ type: 'health', childId: id, date: addDays(t, 3), time: '10:00', data: { kind: 'consulta', title: `Consulta ${m}`, contactId: ped.id, files: [] } })
    await c({ type: 'health', childId: id, date: addDays(t, -20), time: '10:00', data: { kind: 'enfermedad', title: `Catarro ${m}`, files: [] } })
    await c({ type: 'health_fact', childId: id, data: { kind: 'alergia', title: `Alergia ${m}`, status: 'activa', files: [] } })
    await c({ type: 'medication', childId: id, date: addDays(t, -1), data: { name: `Jarabe ${m}`, everyHours: 8, endDate: addDays(t, 3) } })
    await c({ type: 'food_try', childId: id, date: addDays(t, -2), time: '13:00', data: { foodId: `kiwi-${m}`, foodName: `Kiwi ${m}`, reaction: 'ninguna', files: [] } })
    await c({ type: 'procedure', childId: id, data: { title: `Trámite ${m}`, category: 'identidad', status: 'pendiente', documentIds: [], files: [], history: [] } })
    await c({ type: 'document', childId: id, data: { title: `Informe ${m}`, category: 'salud', files: [] } })
    await c({ type: 'question', childId: id, date: addDays(t, -4), data: { question: `¿Duda ${m}?`, answer: `Respuesta ${m}`, origin: [], forPediatrician: true, provider: 'fake', model: 'fake' } })
    const day = addDays(t, -1)
    const start = new Date(`${day}T${sleepAt}:00`)
    await c({ type: 'sleep', childId: id, date: day, time: sleepAt, data: { start: start.toISOString(), end: new Date(start.getTime() + 47 * 60_000).toISOString(), kind: 'siesta' } })
  }
  return { services, a: (await store.get<'child'>(a.id))!, b: (await store.get<'child'>(b.id))! }
}
