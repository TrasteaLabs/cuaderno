import { addDays, addMonths } from '../../domain/dates'
import { dateOfDay } from '../../domain/daily'
import type { Entry } from '../../domain/types'
import type { Store } from '../../store/records'

/**
 * Lo que el cuaderno de ejemplo no siembra (sin fotos y a los 460 días): un registro de cada uno de los 10
 * tipos que faltan (`monthly`, `health_fact`, `food`, `document`, `album`, `reminder`, `interview`, `daily`,
 * `medication`, `dose`) y unos cuantos casos raros de los que sí siembra (una visita con su medicina y su
 * toma, una cita futura, una medicina antigua, una reacción de antes de la 0.8, un sueño en marcha…). Fechas
 * contadas desde el nacimiento: con la hora fijada por el test, salen siempre las mismas.
 */
export async function seedFixtures(store: Store, child: Entry<'child'>): Promise<void> {
  const birth = child.data.birthDate
  const childId = child.id
  const at = (days: number) => addDays(birth, days)

  await store.create({ type: 'monthly', childId, date: addMonths(birth, 3), data: { month: 3, text: 'Ya se ríe a carcajadas', files: [], author: 'Mamá', favorite: true } })
  await store.create({ type: 'daily', childId, date: dateOfDay(birth, 5), data: { day: 5, text: '', files: [] } })
  await store.create({
    type: 'interview',
    childId,
    date: addMonths(birth, 12),
    data: { age: 1, answers: [{ questionId: 'gusta-hacer', text: 'El agua' }, { questionId: 'amigo', text: '' }], files: [], author: 'Papá' },
  })
  await store.create({ type: 'health_fact', childId, date: at(200), data: { kind: 'alergia', title: 'Proteína de leche de vaca', status: 'activa', severity: 'Ronchas', text: 'La diagnosticó la pediatra', files: [] } })
  await store.create({ type: 'health_fact', childId, date: at(150), data: { kind: 'intolerancia', title: 'Lactosa', status: 'resuelta', resolvedOn: at(300), files: [] } })
  await store.create({ type: 'food', childId, date: at(210), data: { name: 'Chirimoya', group: 'fruta', allergen: null } })
  await store.create({ type: 'document', childId, date: at(30), data: { title: 'Tarjeta sanitaria', category: 'salud', number: 'AN0123456789', issuedOn: at(25), expiresOn: at(25 + 5 * 365), text: 'La del SAS', files: [] } })
  await store.create({
    type: 'album',
    childId,
    date: at(365),
    data: { title: 'Su primer año', from: birth, to: at(365), include: { monthly: true, milestones: true, letters: false, notes: true }, format: 'square21', grouping: 'month', kind: 'year', year: 0 },
  })
  await store.create({ type: 'reminder', childId, date: at(400), data: { title: 'Pedir cita para la revisión', done: false } })
  // Los dos tipos del asistente (005 P4): una duda con guía y la marca del pediatra, y un hecho.
  await store.create({
    type: 'question',
    childId,
    date: at(410),
    time: '21:40',
    data: {
      question: '¿Puede tomar huevo entero?',
      answer: 'Sí, bien cocido y poco a poco.',
      origin: [{ kind: 'guide', title: 'Empezar a comer', sourceTitle: 'AEP: Alimentación complementaria', url: 'https://example.org/aep', reviewedAt: '2026-10-19' }, { kind: 'notebook' }],
      forPediatrician: true,
      author: 'Mamá',
      provider: 'anthropic',
      model: 'claude-haiku-5-5',
    },
  })
  await store.create({ type: 'family_fact', childId, date: at(412), data: { text: 'Va a la guardería por las mañanas', author: 'Papá' } })

  // Una medicina suelta con pauta y su toma; otra «si hace falta»; y una visita «está mala» con la suya y su toma.
  const med = await store.create({ type: 'medication', childId, date: at(420), time: '09:00', data: { name: 'Amoxicilina', dose: '2,5 ml', everyHours: 8, days: 7 } })
  await store.create({ type: 'dose', childId, parentId: med.id, date: at(420), time: '09:05', data: { at: `${at(420)}T07:05:00.000Z`, slot: `${at(420)}T07:00:00.000Z`, by: 'Mamá' } })
  await store.create({ type: 'medication', childId, date: at(430), time: null, data: { name: 'Paracetamol', dose: '3 ml', everyHours: null, minHours: 6, text: 'Solo si hay fiebre' } })
  const ill = await store.create({ type: 'health', childId, date: at(440), time: '17:30', data: { kind: 'enfermedad', title: 'Otitis', diagnosis: 'Otitis media', text: 'Volver si sigue con fiebre', files: [], endDate: at(447) } })
  const illMed = await store.create({ type: 'medication', childId, parentId: ill.id, date: at(440), time: '20:00', data: { name: 'Ibuprofeno', dose: '2 ml', everyHours: 8, endDate: at(444) } })
  await store.create({ type: 'dose', childId, parentId: illMed.id, date: at(440), time: '20:10', data: { at: `${at(440)}T19:10:00.000Z`, slot: null } })

  // Lo raro de los tipos que sí siembra el ejemplo.
  await store.create({ type: 'health', childId, date: at(120), data: { kind: 'medicacion', title: 'Vitamina D', treatment: '1 gota al día', files: [] } })
  await store.create({ type: 'health', childId, date: at(470), time: '10:15', data: { kind: 'revision', title: 'Revisión de los 15 meses', place: 'Centro de salud', files: [] } })
  await store.create({ type: 'food_try', childId, date: at(190), data: { foodId: 'huevo', foodName: 'Huevo', reaction: 'leve', liked: 1, form: 'Tortilla', files: [] } })
  await store.create({ type: 'note', childId, date: at(455), time: '11:00', data: { title: 'Su voz', text: '', files: [], private: true, people: ['Abuela'] } })
  await store.create({
    type: 'sleep',
    childId,
    date: at(459),
    time: '21:00',
    data: {
      start: `${at(459)}T19:00:00.000Z`,
      end: `${at(460)}T05:30:00.000Z`,
      kind: 'noche',
      wakes: [{ start: `${at(459)}T23:00:00.000Z`, end: `${at(459)}T23:20:00.000Z`, what: ['ha tomado'] }],
      wakings: 2,
      fellAsleep: 'en brazos',
      quality: 2,
      text: 'Le salen los dientes',
    },
  })
  await store.create({ type: 'contact', childId, date: at(60), data: { name: 'Hospital Reina Sofía', role: 'Hospital', kind: 'centro', sector: 'publica', phone: '957 01 00 00', address: 'Av. Menéndez Pidal', text: 'Urgencias de pediatría' } })
}
