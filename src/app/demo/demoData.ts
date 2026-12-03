import type { Store } from '../../store/records'
import type { FileStore } from '../../store/files'
import type { Db } from '../../store/db/types'
import { importFile } from '../../store/media'
import { addDays, diffDays, toIsoDate } from '../../domain/dates'
import { artPhoto, poseFor, poseVariety, TONES, type ArtSpec } from './art'
import { DEMO_DATA_VERSION, META_DEMO_DATA, type DemoStage } from '../notebook'
import { procedureFromTemplate } from '../../domain/procedures'
import { planOf } from '../../domain/vaccines'
import { classifySleep } from '../../domain/sleep'
import { NEWBORN_AGE_DAYS, newbornWeekSleeps } from './newbornWeek'
import type { ChildData, ProcedureStatus } from '../../domain/types'

type Sex = ChildData['sex']

/** El hermano o la gemela del cuaderno de prueba (017): del otro sexo, con su nombre inventado. */
export function siblingOf(sex: Sex): { name: string; sex: Sex } {
  return sex === 'm' ? { name: 'Lucía', sex: 'f' } : { name: 'Hugo', sex: 'm' }
}

/** Con hermanos, el pequeño nació unos diez meses después; los gemelos, el mismo día. */
export const SIBLING_GAP_DAYS = 300

/**
 * Datos de ejemplo del cuaderno de prueba (D13) y del entorno de desarrollo: una niña de unos
 * 15 meses con un uso «natural» del cuaderno. Revisiones con medidas y vacunas, foto de cada mes,
 * hitos, cartas, alimentos desde los 6 meses, un catarro, trámites, médicos y sueño: mucho
 * registro las primeras semanas, a ratos en los meses intermedios y constante los últimos meses.
 * Pseudoaleatorio con semilla fija: los mismos datos cada vez.
 * Con `stage` `hermanos` o `gemelos` (017), dos hijos: este y `siblingOf`.
 */
export async function seedDemo(
  store: Store,
  opts: { name: string; ageDays: number; sex?: Sex; unborn?: boolean; stage?: DemoStage; sleepUntilMonths?: number; seed?: number; pediatricianId?: string },
  files?: FileStore,
): Promise<string> {
  // Niña salvo que se diga otra cosa (`__demo.sex`, `__seed(días, { sex })`): `null` es «no lo sé o no lo decimos».
  const sex: Sex = opts.sex === undefined ? 'f' : opts.sex
  if (opts.stage === 'hermanos' || opts.stage === 'gemelos') {
    // Dos hijos (017): el de siempre, que es el primero creado (el que se abre), y su hermano, con datos propios
    // (otra semilla) y el mismo pediatra: los médicos son de la casa.
    const first = await seedDemo(store, { ...opts, stage: 'nacida' }, files)
    const ped = (await store.list<'contact'>({ types: ['contact'] })).find((c) => c.data.role === 'Pediatra')
    const ageDays = opts.stage === 'gemelos' ? opts.ageDays : opts.ageDays - SIBLING_GAP_DAYS
    await seedDemo(store, { ...siblingOf(sex), ageDays, seed: 1, pediatricianId: ped?.id, sleepUntilMonths: opts.sleepUntilMonths }, files)
    return first
  }
  // Al empezar: así la franja deja de ofrecer «Datos nuevos» mientras se preparan.
  await store.setMeta(META_DEMO_DATA, String(DEMO_DATA_VERSION))
  if (opts.stage === 'vacia') {
    // Recién creado (las pantallas vacías, `__demo.empty`): la niña, nacida hace tres días, y nada más.
    const birth = toIsoDate(new Date(Date.now() - 3 * 86_400_000))
    const childId = crypto.randomUUID()
    await store.create({ id: childId, type: 'child', childId, date: birth, data: { name: opts.name, sex, born: true, birthDate: birth, ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    return childId
  }
  if (opts.stage === 'recien-nacida') {
    // El sueño de las primeras semanas (`__demo.newborn`, 013): la niña y una semana de sueño, nada más.
    const birth = toIsoDate(new Date(Date.now() - NEWBORN_AGE_DAYS * 86_400_000))
    const childId = crypto.randomUUID()
    await store.create({ id: childId, type: 'child', childId, date: birth, data: { name: opts.name, sex, born: true, birthDate: birth, ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    for (const data of newbornWeekSleeps(new Date())) {
      const start = new Date(data.start)
      await store.create({ type: 'sleep', childId, date: toIsoDate(start), time: start.toTimeString().slice(0, 5), data })
    }
    return childId
  }
  if (opts.unborn || opts.stage === 'sin-nacer') {
    // Aún no ha nacido: fecha prevista dentro de unas semanas, como el cuaderno real antes del parto.
    const due = toIsoDate(new Date(Date.now() + 20 * 86_400_000))
    const childId = crypto.randomUUID()
    await store.create({ id: childId, type: 'child', childId, date: due, data: { name: opts.name, sex, born: false, birthDate: due, ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    return childId
  }

  const rnd = mulberry32(20261026 + (opts.seed ?? 0))
  const today = toIsoDate(new Date())
  const birth = toIsoDate(new Date(Date.now() - opts.ageDays * 86_400_000))
  const at = (days: number) => addDays(birth, days)
  const past = (days: number) => at(days) <= today
  const id = crypto.randomUUID()

  // Las fotos se generan antes (fuera de la transacción) porque escriben archivos. Son dibujos de un
  // bebé según su edad o el hito (D34), en lugar de imágenes con números.
  const withPhotos = !!files && typeof document !== 'undefined'
  let photoN = 0
  const photos = async (specs: ArtSpec[]): Promise<string[]> => {
    if (!withPhotos) return []
    const ids: string[] = []
    for (const spec of specs) {
      const blob = await artPhoto(spec)
      if (!blob) continue
      const meta = await importFile(store, files!, new File([blob], `foto-${++photoN}.jpg`, { type: 'image/jpeg' }))
      ids.push(meta.id)
    }
    return ids
  }
  const dayOf = (date: string) => diffDays(birth, date)

  // Foto de cada mes, vertical, con el dibujo de su edad.
  const monthPhotos = new Map<number, string>()
  for (let m = 1; m <= Math.floor(opts.ageDays / 30.4); m++) {
    if (m === 9) continue // un mes sin foto, como en la vida real
    const [fid] = await photos([{ art: poseFor(Math.round(m * 30.44)), bg: TONES[m % TONES.length], zoom: m % 2 ? 0.95 : 1.3, landscape: false }])
    if (fid) monthPhotos.set(m, fid)
  }

  // Momentos con foto (D32): algunos favoritos, con pie, con quién y dónde.
  const momentPhotos = new Map<number, string[]>()
  for (const [d, label] of DEMO_MOMENTS.map((m) => [m[0], m[1]] as const)) {
    if (d > opts.ageDays) continue
    momentPhotos.set(d, await photos(momentArt(label, d)))
  }

  // Más momentos con foto, para los álbumes (D34): recién nacida, el día a día, Navidad, Mayo, su
  // cumpleaños y un viaje a la playa con la ubicación.
  const extra: ExtraMoment[] = []
  for (const x of extraMoments(birth, opts.ageDays, dayOf)) {
    if (x.day > opts.ageDays || x.day < 0) continue
    extra.push({ ...x, files: await photos(x.art) })
  }

  // Fotos de algunos hitos.
  const milestonePhotos = new Map<string, string[]>()
  for (const [sug, specs] of MILESTONE_ART) milestonePhotos.set(sug, await photos(specs))

  await store.batch(async (tx) => {
    const c = <T extends Parameters<Store['create']>[0]>(input: T) => store.create(input, tx)

    await c({ id, type: 'child', childId: id, date: birth, time: '09:15', data: { name: opts.name, sex, born: true, birthDate: birth, birthTime: '09:15', birthWeightKg: 3.25, birthLengthCm: 49.5, birthHeadCm: 34, birthPlace: 'Hospital Materno Infantil', ids: [{ label: 'NUHSA (tarjeta sanitaria)', value: 'AN0000000000' }], vaccinePlan: 'andalucia', photoFileId: monthPhotos.get(1) ?? null } })
    await c({ type: 'measurement', childId: id, date: birth, time: '09:15', data: { weightKg: 3.25, lengthCm: 49.5, headCm: 34, position: 'lying', note: 'Al nacer' } })

    // Médicos y centros
    // Con un hermano ya sembrado, su pediatra: los contactos son de la casa (017).
    const ped = opts.pediatricianId
      ? { id: opts.pediatricianId }
      : await c({ type: 'contact', childId: id, data: { name: 'Laura Méndez', role: 'Pediatra', kind: 'persona', sector: 'publica', center: 'Centro de salud de ejemplo', phone: '999 000 001' } })
    if (!opts.pediatricianId) {
      await c({ type: 'contact', childId: id, data: { name: 'Centro de salud de ejemplo', role: 'Centro de salud', kind: 'centro', sector: 'publica', phone: '999 000 000' } })
      await c({ type: 'contact', childId: id, data: { name: 'Marta Gil', role: 'Matrona', kind: 'persona', sector: 'publica', center: 'Centro de salud de ejemplo' } })
      await c({ type: 'contact', childId: id, data: { name: 'Hospital Materno Infantil', role: 'Hospital', kind: 'centro', sector: 'publica', phone: '999 010 000' } })
    }

    // Revisiones con medidas y vacunas (calendario de Andalucía)
    const plan = planOf('andalucia')
    const visits: [days: number, title: string, w: number, l: number, h: number, vaxAge: number | null][] = [
      [4, 'Revisión de los 3-5 días', 3.12, 50, 34.4, null],
      [15, 'Revisión de los 15 días', 3.6, 52, 35.5, null],
      [32, 'Revisión del mes', 4.2, 54, 37, null],
      [63, 'Revisión de los 2 meses', 5.2, 57.5, 38.6, 2],
      [124, 'Revisión de los 4 meses', 6.3, 62.5, 40.8, 4],
      [185, 'Revisión de los 6 meses', 7.3, 66, 42.5, 6],
      [276, 'Revisión de los 9 meses', 8.2, 70.2, 44, null],
      [337, 'Revisión de los 11 meses', 8.7, 72.8, 44.8, 11],
      [369, 'Revisión de los 12 meses', 8.9, 74, 45.1, 12],
      [458, 'Revisión de los 15 meses', 9.6, 77.5, 45.9, 15],
    ]
    for (const [d, title, w, l, h, vaxAge] of visits) {
      const date = at(d)
      if (date > today) {
        await c({ type: 'health', childId: id, date, time: '10:15', data: { kind: 'revision', title, place: 'Centro de salud de ejemplo', contactId: ped.id, files: [] } })
        continue
      }
      const v = await c({ type: 'health', childId: id, date, time: '10:15', data: { kind: 'revision', title, contactId: ped.id, files: [] } })
      await c({ type: 'measurement', childId: id, parentId: v.id, date, time: '10:15', data: { weightKg: w, lengthCm: l, headCm: h, position: 'lying' } })
      if (vaxAge != null) {
        for (const dose of plan.doses.filter((x) => x.ageMonths === vaxAge && !x.optional && !x.seasonal)) {
          await c({ type: 'vaccine', childId: id, parentId: v.id, date, time: '10:15', data: { name: dose.name, doseIds: [dose.id], files: [] } })
        }
      }
    }
    // Anticuerpo frente al VRS en la maternidad
    const vrs = plan.doses.find((x) => x.id === 'vrs')
    if (vrs) await c({ type: 'vaccine', childId: id, date: at(1), time: '12:00', data: { name: vrs.name, doseIds: [vrs.id], place: 'Hospital Materno Infantil', files: [] } })
    // Un catarro
    if (past(300)) {
      await c({ type: 'health', childId: id, date: at(298), time: '18:30', data: { kind: 'enfermedad', title: 'Catarro con fiebre', endDate: at(303), text: 'Fiebre dos días, mocos una semana. Lavados nasales.', files: [] } })
      // Suelto, el antitérmico «si hace falta» de esos días con sus tomas (con fin: si no, seguiría en Hoy).
      const antipyretic = await c({ type: 'medication', childId: id, date: at(298), time: null, data: { name: 'Paracetamol', everyHours: null, endDate: at(303), text: 'Lo que dijo la pediatra' } })
      for (const [time, by] of [['13:10', 'Mamá'], ['21:40', 'Papá']]) {
        await c({ type: 'dose', childId: id, parentId: antipyretic.id, date: at(298), time, data: { at: new Date(`${at(298)}T${time}:00`).toISOString(), slot: null, by } })
      }
    }

    // Foto de cada mes
    for (const [m, fileId] of monthPhotos) {
      await c({ type: 'monthly', childId: id, date: at(Math.round(m * 30.44)), data: { month: m, files: [fileId], author: m % 2 ? 'Mamá' : 'Papá', ...(m === 12 ? { text: '¡Un año!' } : m === 3 ? { text: 'Se ríe a carcajadas cuando papá le sopla en la barriga.' } : {}) } })
    }

    // Hitos
    const milestones: [number, string, string | null, string | undefined][] = [
      [45, 'Primera sonrisa', 'primera-sonrisa', 'Mientras le cantábamos en el cambiador.'],
      [95, 'Sostiene la cabeza', 'sostiene-cabeza', undefined],
      [112, 'Primera carcajada', 'primera-carcajada', 'Con las pedorretas en la tripa.'],
      [140, 'Primer giro', 'primer-giro', 'De boca abajo a boca arriba, en la alfombra.'],
      [182, 'Primera comida', 'primera-papilla', 'Calabacín. Cara de sorpresa total.'],
      [205, 'Se sienta sin apoyo', 'se-sienta', undefined],
      [232, 'Primer diente', 'primer-diente', 'Abajo, en el centro.'],
      [262, 'Empieza a gatear', 'gatea', 'Primero hacia atrás.'],
      [285, 'Aplaude', 'aplaude', 'Con la canción de los cinco lobitos.'],
      [301, 'Se pone de pie', 'se-pone-de-pie', 'Agarrada al sofá.'],
      [330, 'Dice adiós con la mano', 'dice-adios', undefined],
      [365, 'Primer cumpleaños', 'primer-cumple', 'Con los abuelos en casa.'],
      [398, 'Primeros pasos', 'primeros-pasos', 'Tres pasos seguidos hasta papá.'],
      [415, 'Dice «papá»', 'dice-mama-papa', undefined],
    ]
    for (const [d, title, sug, text] of milestones) {
      if (past(d)) await c({ type: 'milestone', childId: id, date: at(d), time: '18:00', data: { title, suggestionId: sug, files: (sug && milestonePhotos.get(sug)) || [], author: d % 2 ? 'Mamá' : 'Papá', ...(text ? { text } : {}) } })
    }


    // Sus palabras (2.2.0): desde el año; tres el mismo día (a los 430), para ver su fila en el Diario.
    const words: [number, string, string?, string?][] = [[370, 'mamá'], [372, 'no'], [385, 'aba', 'agua', 'Señalando el vaso'], [400, 'tete', 'chupete'], [415, 'papá'],
      [430, 'pan'], [430, 'guau', 'perro', 'Al ver al perro de la vecina'], [430, 'adiós'], [445, 'más'], [470, 'pelota'], [490, 'tata', 'la abuela'], [530, 'nene'],
      [560, 'bibi', 'biberón'], [600, 'zapato'], [640, 'coche'], [680, 'galleta'], [720, 'luna']]
    for (const [d, word, means, context] of words) if (past(d)) await c({ type: 'word', childId: id, date: at(d), data: { word, ...(means ? { means } : {}), ...(context ? { context } : {}) } })

    // Cartas y momentos
    await c({ type: 'note', childId: id, date: at(20), data: { title: 'Para cuando seas mayor', text: 'Hoy has dormido sobre mi pecho toda la tarde.\nNo quiero olvidarlo nunca.', letter: true, files: [], author: 'Papá' } })
    if (past(365)) await c({ type: 'note', childId: id, date: at(365), data: { title: 'Tu primer año', text: 'Un año contigo. Todo ha cambiado y todo es mejor.', letter: true, files: [], author: 'Mamá' } })
    await c({ type: 'note', childId: id, date: at(7), data: { title: 'Para cuando cumplas 18', text: 'Esta carta es para ti, para cuando seas mayor de edad.', letter: true, files: [], author: 'Mamá', openOn: addDays(birth, 18 * 365 + 4) } })
    for (const [d, , title, text, more] of DEMO_MOMENTS) {
      if (!past(d)) continue
      const ids = momentPhotos.get(d) ?? []
      const { caption, ...fields } = more
      await c({ type: 'note', childId: id, date: at(d), time: '18:30', data: { title, text, files: ids, geo: geoNear(HOME, rnd), ...fields, ...(ids[0] && caption ? { captions: { [ids[0]]: caption } } : {}) } })
    }
    for (const x of extra) {
      await c({ type: 'note', childId: id, date: at(x.day), time: x.time, data: { title: x.title, files: x.files, author: x.day % 2 ? 'Mamá' : 'Papá', geo: geoNear(x.place === 'La playa' ? BEACH : HOME, rnd), ...x.fields, ...(x.place ? { place: x.place } : {}) } })
    }

    // Alimentos desde los 6 meses: uno nuevo cada pocos días; algunos repetidos
    const foods: [string, string][] = [
      ['calabacin', 'Calabacín'], ['platano', 'Plátano'], ['aguacate', 'Aguacate'], ['pera', 'Pera'], ['lentejas', 'Lentejas'],
      ['ternera', 'Ternera'], ['boniato', 'Boniato'], ['pollo', 'Pollo'], ['huevo', 'Huevo de gallina'], ['manzana', 'Manzana'],
      ['merluza', 'Merluza / pescadilla'], ['garbanzos', 'Garbanzos'], ['brocoli', 'Brócoli'], ['pan', 'Pan'], ['calabaza', 'Calabaza'],
      ['yogur-natural', 'Yogur natural'], ['salmon', 'Salmón'], ['mango', 'Mango'], ['crema-cacahuete', 'Crema de cacahuete'], ['pavo', 'Pavo'],
      ['zanahoria', 'Zanahoria'], ['judia-verde', 'Judía verde'], ['naranja', 'Naranja'], ['pasta', 'Pasta'], ['queso-fresco', 'Queso fresco'],
      ['tomate', 'Tomate'], ['fresa', 'Fresa'], ['arroz', 'Arroz'], ['sardina', 'Sardina'], ['kiwi', 'Kiwi'],
    ]
    let day = 182
    for (const [foodId, foodName] of foods) {
      if (!past(day)) break
      const reaction = foodId === 'pera' ? ('algo' as const) : ('ninguna' as const)
      // Cómo lo tomó: al principio puré o con la mano; hacia los 9 meses, trocitos (D24).
      const form = day < 270 ? (rnd() < 0.5 ? 'Puré o chafado' : 'Para coger con la mano') : 'Trocitos'
      await c({ type: 'food_try', childId: id, date: at(day), time: '13:00', data: { foodId, foodName, reaction, form, liked: rnd() < 0.7 ? 1 : rnd() < 0.5 ? 0 : -1, files: [], ...(reaction === 'algo' ? { text: 'Unas manchitas rojas alrededor de la boca que se fueron solas.' } : {}) } })
      day += 3 + Math.floor(rnd() * 3)
    }
    if (past(day + 10)) await c({ type: 'food_try', childId: id, date: at(day + 10), time: '13:00', data: { foodId: 'pera', foodName: 'Pera', reaction: 'ninguna', form: 'Trocitos', liked: 1, text: 'Esta vez sin manchitas.', files: [] } })
    // El huevo, otras veces más: así se ve su historial y «le gustó X de Y».
    for (const d of [day + 14, day + 30]) if (past(d)) await c({ type: 'food_try', childId: id, date: at(d), time: '13:30', data: { foodId: 'huevo', foodName: 'Huevo de gallina', reaction: 'ninguna', form: 'Trocitos', liked: 1, files: [] } })

    // Trámites del nacimiento (hechos) y alguno abierto
    const procs: [string, ProcedureStatus][] = [
      ['registro-civil', 'hecho'], ['cribados-neonatales', 'hecho'], ['visita-puerperal', 'hecho'],
      ['alta-beneficiaria-ss', 'hecho'], ['tarjeta-sanitaria-pediatra', 'hecho'], ['empadronamiento', 'hecho'], ['prestacion-nacimiento-1', 'hecho'],
      ['deduccion-maternidad', 'en_curso'], ['escuela-infantil', 'pendiente'],
    ]
    for (const [tpl, status] of procs) await c({ type: 'procedure', childId: id, date: birth, data: procedureFromTemplate(tpl, status, { region: 'andalucia', territory: null }) })

    // Una cita futura con la pediatra (si no hay ya una revisión futura)
    if (at(458) <= today) await c({ type: 'health', childId: id, date: addDays(today, 6), time: '10:15', data: { kind: 'consulta', title: 'Revisión de los dientes', place: 'Centro de salud de ejemplo', contactId: ped.id, files: [] } })

    // Sueño
    await seedSleep(store, tx, id, opts.ageDays, rnd, opts.sleepUntilMonths)
  }, ['child', 'measurement', 'contact', 'health', 'vaccine', 'monthly', 'milestone', 'note', 'food_try', 'procedure', 'sleep', 'word'])
  return id
}

/**
 * Sueño con uso realista: casi todo las primeras 6 semanas, a ratos después y constante los últimos 4 meses.
 * Con `untilMonths`, la familia deja de apuntarlo a esa edad (un cuaderno de dos años sin siestas, para Hoy).
 */
async function seedSleep(store: Store, tx: Db, childId: string, ageDays: number, rnd: () => number, untilMonths?: number) {
  const now = Date.now()
  const startOfDay = (offsetDays: number) => {
    const d = new Date(now - offsetDays * 86_400_000)
    d.setHours(0, 0, 0, 0)
    return d
  }
  const add = async (start: Date, minutes: number, wakings?: number, detailed = false) => {
    const end = new Date(start.getTime() + minutes * 60000)
    if (start.getTime() > now) return
    // El sueño que está pasando ahora mismo queda en marcha (cronómetro), como en la vida real.
    const running = end.getTime() > now
    // Las últimas noches, con los despertares apuntados uno a uno (pantalla de la noche).
    const wakes =
      detailed && wakings != null && !running
        ? Array.from({ length: wakings }, (_, i) => {
            const t = start.getTime() + ((i + 1) / (wakings + 1)) * minutes * 60000 + jitter(40) * 60000
            return { start: new Date(t).toISOString(), end: new Date(t + (6 + Math.floor(rnd() * 14)) * 60000).toISOString(), ...(rnd() < 0.5 ? { what: [rnd() < 0.6 ? 'toma' : 'consuelo'] } : {}) }
          })
        : null
    const data = { start: start.toISOString(), end: running ? null : end.toISOString(), kind: classifySleep(start, running ? null : end), ...(wakes ? { wakes } : {}), ...(wakings != null && !running ? { wakings } : {}) }
    await store.create({ type: 'sleep', childId, date: toIsoDate(start), time: start.toTimeString().slice(0, 5), data }, tx)
  }
  const jitter = (min: number) => Math.round((rnd() - 0.5) * 2 * min)

  for (let back = ageDays - 1; back >= 0; back--) {
    const age = ageDays - back // días de vida ese día
    if (untilMonths != null && age / 30.44 >= untilMonths) continue
    const recent = back < 120
    const logged = back <= 1 || (age < 42 ? rnd() < 0.85 : recent ? rnd() < 0.92 : rnd() < 0.18)
    if (!logged) continue
    const day = startOfDay(back)
    const atHM = (h: number, m: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)

    if (age < 60) {
      // Recién nacida: sueños repartidos día y noche, sin patrón.
      let t = atHM(0, 30 + jitter(20))
      while (t.getDate() === day.getDate()) {
        const sleep = 70 + Math.floor(rnd() * 110)
        await add(t, sleep)
        t = new Date(t.getTime() + (sleep + 50 + Math.floor(rnd() * 60)) * 60000)
      }
      continue
    }
    const months = age / 30.44
    // De 3 siestas a 2 hacia los 7 meses; de 2 a 1 poco a poco hacia los 14-15 meses (cada vez más días con una).
    const oneNap = months >= 13.8 && rnd() < Math.min(0.85, (months - 13.8) / 1.2)
    const naps: [number, number, number][] = months < 7 ? [[8, 50, 45], [11, 40, 80], [15, 30, 35]] : oneNap ? [[12, 30, 120]] : [[9, 40, 65], [13, 45, 90]]
    for (const [h, m, dur] of naps) await add(atHM(h, m + jitter(15)), dur + jitter(15))
    // Con una sola siesta se acuesta un poco antes y la noche se alarga.
    const bed = atHM(20, (oneNap ? 25 : 45) + jitter(15))
    const nightLen = (months < 7 ? 590 : months < 12 ? 620 : oneNap ? 665 : 630) + jitter(25)
    await add(bed, nightLen, Math.max(0, Math.round((months < 9 ? 2 : 1) + (rnd() - 0.5) * 2)), back < 14)
  }
}

/** Momentos de ejemplo: [día, rótulo de la foto, título, texto, otros campos]. */
const DEMO_MOMENTS: [number, string, string, string, { favorite?: boolean; people?: string[]; place?: string; author?: string; caption?: string }][] = [
  [3, 'En casa', 'El primer día en casa', 'Dormiste todo el camino desde el hospital.', { favorite: true, author: 'Mamá', people: ['Papá'], place: 'Casa', caption: 'Recién llegadas a casa' }],
  [26, 'Abuelos', 'La primera visita de los abuelos', 'La abuela no te soltó en toda la tarde.', { people: ['Abuela Carmen', 'Abuelo Paco'], author: 'Papá' }],
  [58, 'Paseo', 'Paseo por la ribera', 'Primer paseo largo en el carrito.', { author: 'Mamá', place: 'Ribera del río' }],
  [104, 'Sofá', 'Lo que le hace reír estos días', 'Que la abuela le cante «Cucú cantaba la rana».', { favorite: true, people: ['Abuela Carmen'], author: 'Mamá', caption: 'En el sofá de la abuela' }],
  [118, 'Bañera', 'El primer baño en la bañera grande', 'Pataleó tanto que nos mojó a los dos.', { favorite: true, author: 'Papá' }],
  [176, 'Playa', 'Primera vez en la playa', 'La arena no le gustó nada; el agua, mucho.', { favorite: true, people: ['Papá', 'Mamá'], place: 'La playa', author: 'Mamá', caption: 'Con los pies en el agua' }],
  [240, 'Primos', 'En el parque con los primos', 'Primera vez en el parque con los primos.', { people: ['Primo Leo'], author: 'Papá' }],
  [330, 'Navidad', 'Sus primeras Navidades', 'Más interesada en el papel que en los regalos.', { favorite: true, author: 'Mamá' }],
  [365, 'Tarta', 'Su primer cumpleaños', 'Con los abuelos en casa y una tarta de plátano.', { favorite: true, people: ['Abuela Carmen', 'Abuelo Paco'], author: 'Papá', caption: 'Soplando la vela' }],
  [430, 'Columpio', 'El columpio', 'Ya pide «más, más».', { author: 'Mamá' }],
]

/** Dibujo de cada momento de ejemplo, según su rótulo y su edad. */
function momentArt(label: string, day: number): ArtSpec[] {
  const pose = poseFor(day)
  switch (label) {
    case 'En casa':
      return [{ art: 'primerosDias', bg: TONES[0] }, { art: 'pies', bg: TONES[1] }]
    case 'Abuelos':
      return [{ art: 'primerosDias', bg: TONES[4], zoom: 1.4 }]
    case 'Paseo':
      return [{ art: 'campo' }]
    case 'Sofá':
      return [{ art: 'bocaAbajo', bg: TONES[1] }, { art: 'mano', bg: TONES[0] }]
    case 'Bañera':
      return [{ art: 'bano', bg: TONES[2] }]
    case 'Playa':
      return [{ art: 'seSienta', bg: TONES[5] }, { art: 'pies', bg: TONES[3] }]
    case 'Primos':
      return [{ art: 'gatea', bg: TONES[6] }]
    case 'Tarta':
      return [{ art: 'dePie', bg: TONES[4], extra: 'tarta' }, { art: 'aplaude', bg: TONES[1] }]
    case 'Columpio':
      return [{ art: 'camina', bg: TONES[2] }, { art: 'campo', zoom: 1.2 }]
    default:
      return [{ art: pose, bg: TONES[day % TONES.length] }]
  }
}

const HOME = { lat: 40.42, lon: -3.7 }
const BEACH = { lat: 39.47, lon: -0.32 }

/** Ubicación aproximada cerca de un sitio (redondeada a 3 decimales, como la guarda la app). */
function geoNear(p: { lat: number; lon: number }, rnd: () => number) {
  const r = (v: number) => Math.round(v * 1000) / 1000
  return { lat: r(p.lat + (rnd() - 0.5) * 0.02), lon: r(p.lon + (rnd() - 0.5) * 0.02) }
}

interface ExtraMoment {
  day: number
  time: string
  title: string
  art: ArtSpec[]
  files: string[]
  place?: string
  fields: { favorite?: boolean; people?: string[] }
}

/** Fotos de ejemplo para que haya álbumes de temporada, de una persona y de un viaje (D34). */
function extraMoments(birth: string, ageDays: number, dayOf: (date: string) => number): Omit<ExtraMoment, 'files'>[] {
  const y = Number(birth.slice(0, 4))
  const out: Omit<ExtraMoment, 'files'>[] = []
  const add = (day: number, title: string, art: ArtSpec[], fields: ExtraMoment['fields'] = {}, place?: string) => out.push({ day, time: '17:30', title, art, fields, place })
  // Recién nacida
  add(1, 'Primeras horas', [{ art: 'primerosDias', bg: TONES[0], zoom: 1.4 }], { favorite: true })
  add(6, 'Su primera siesta en casa', [{ art: 'primerosDias', bg: TONES[2] }])
  add(10, 'Manitas', [{ art: 'mano', bg: TONES[4] }])
  add(15, 'Piececitos', [{ art: 'pies', bg: TONES[1] }])
  add(33, 'Con la abuela', [{ art: 'primerosDias', bg: TONES[3], zoom: 1.3 }], { people: ['Abuela Carmen'] })
  // El día a día: un momento cada tres semanas; uno de cada tres, con la abuela.
  const daily = ['Un rato en la alfombra', 'Tarde en casa', 'Jugando', 'Después del baño', 'Con sus juguetes', 'Merienda', 'Domingo en casa']
  for (let d = 45, i = 0; d < ageDays; d += 21, i++) {
    const withGran = i % 3 === 1
    add(d, withGran ? 'En casa de la abuela' : daily[i % daily.length], [{ art: poseVariety(d, i), bg: TONES[i % TONES.length], zoom: i % 3 === 2 ? 1.3 : 0.95, flip: i % 4 === 3 }], withGran ? { people: ['Abuela Carmen'] } : {})
  }
  // Sus primeras Navidades (hasta Reyes)
  const xmas: [string, string][] = [[`${y}-12-21`, 'Montando el belén'], [`${y}-12-24`, 'Nochebuena'], [`${y}-12-25`, 'Navidad'], [`${y}-12-28`, 'Con los primos'], [`${y + 1}-01-06`, 'Reyes']]
  xmas.forEach(([date, title], i) => {
    const d = dayOf(date)
    add(d, title, [{ art: poseFor(d), bg: TONES[4 - (i % 2)] }, { art: i % 2 ? 'mano' : 'pies', bg: TONES[1] }], { favorite: i === 2, ...(i === 1 ? { people: ['Abuela Carmen'] } : {}) })
  })
  // Primavera
  const may: [string, string, ArtSpec[]][] = [
    [`${y + 1}-05-03`, 'Primeras flores', [{ art: 'campo' }, { art: poseFor(dayOf(`${y + 1}-05-03`)), bg: TONES[6] }]],
    [`${y + 1}-05-10`, 'En el parque', [{ art: poseFor(dayOf(`${y + 1}-05-10`)), bg: TONES[3], flip: true }, { art: 'pies', bg: TONES[0] }]],
    [`${y + 1}-05-24`, 'Fiesta del barrio', [{ art: poseFor(dayOf(`${y + 1}-05-24`)), bg: TONES[4], zoom: 1.3 }, { art: 'mano', bg: TONES[1] }]],
  ]
  for (const [date, title, art] of may) add(dayOf(date), title, art, { favorite: title === 'Fiesta del barrio' })
  // Su primer cumpleaños
  add(364, 'La víspera', [{ art: 'dePie', bg: TONES[2] }, { art: 'mano', bg: TONES[0] }])
  add(366, 'Con sus regalos', [{ art: 'saluda', bg: TONES[1] }, { art: 'tarta', bg: TONES[3] }])
  // Un viaje a la playa, con la ubicación del móvil
  const trip = dayOf(`${y + 1}-08-05`)
  const days: [string, ArtSpec[], boolean][] = [
    ['Llegamos a la playa', [{ art: 'campo' }, { art: 'dePie', bg: TONES[5] }], false],
    ['Primer baño en el mar', [{ art: 'seSienta', bg: TONES[5] }, { art: 'pies', bg: TONES[3] }], true],
    ['Atardecer en la playa', [{ art: 'atardecer' }, { art: 'dePie', bg: TONES[4], zoom: 1.3 }], true],
    ['Paseo por el pueblo', [{ art: 'dePie', bg: TONES[2], flip: true }, { art: 'mano', bg: TONES[1] }, { art: 'campo', zoom: 1.25 }], false],
    ['Último día', [{ art: 'atardecer', zoom: 1.2 }, { art: 'dePie', bg: TONES[5] }], false],
  ]
  days.forEach(([title, art, favorite], i) => add(trip + i, title, art, { favorite }, 'La playa'))
  return out
}

/** Fotos de los hitos: el bebé haciendo cada uno (algunos, con dos fotos). */
const MILESTONE_ART: [string, ArtSpec[]][] = [
  ['primera-sonrisa', [{ art: 'primerosDias', bg: TONES[4], zoom: 1.4 }]],
  ['sostiene-cabeza', [{ art: 'bocaAbajo', bg: TONES[0] }]],
  ['primera-carcajada', [{ art: 'carcajada', bg: TONES[1] }]],
  ['primer-giro', [{ art: 'gira', bg: TONES[2] }]],
  ['primera-papilla', [{ art: 'come', bg: TONES[3] }, { art: 'cuenco', bg: TONES[1] }]],
  ['se-sienta', [{ art: 'seSienta', bg: TONES[0] }]],
  ['primer-diente', [{ art: 'diente', bg: TONES[4] }]],
  ['gatea', [{ art: 'gatea', bg: TONES[1] }]],
  ['aplaude', [{ art: 'aplaude', bg: TONES[6] }]],
  ['se-pone-de-pie', [{ art: 'dePie', bg: TONES[2] }]],
  ['dice-adios', [{ art: 'saluda', bg: TONES[5] }]],
  ['primer-cumple', [{ art: 'dePie', bg: TONES[4], extra: 'tarta' }, { art: 'tarta', bg: TONES[1] }]],
  ['primeros-pasos', [{ art: 'camina', bg: TONES[6] }]],
  ['dice-mama-papa', [{ art: 'habla', bg: TONES[3] }]],
]

/** Generador pseudoaleatorio con semilla (mismos datos en cada siembra). */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
