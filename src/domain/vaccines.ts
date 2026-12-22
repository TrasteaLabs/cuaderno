import { VACCINE_PLANS, type PlanId, type PlannedDose, type VaccinePlan } from '../content/vaccines'
import { addMonths, diffDays, formatCompactDate, parseDate } from './dates'
import type { Entry, IsoDate } from './types'

type DoseStatus = 'puesta' | 'pendiente' | 'proxima' | 'futura'

export interface DoseState {
  dose: PlannedDose
  dueDate: IsoDate
  status: DoseStatus
  given: Entry<'vaccine'> | null
}

/**
 * El calendario de un territorio (D104, antes D8). Sin valor (un `child` anterior a guardarlo), el andaluz, el de
 * siempre; con uno que esta versión no conoce (lo escribió un móvil más nuevo), el común del Ministerio.
 */
export function planOf(id: string | null | undefined): VaccinePlan {
  if (id == null) return VACCINE_PLANS.andalucia
  return VACCINE_PLANS[id as PlanId] ?? VACCINE_PLANS.comun
}

/** El calendario de un niño: el de su territorio (`vaccinePlan`, que es de la casa). */
export const planForChild = (child: { data: { vaccinePlan?: string | null } }): VaccinePlan => planOf(child.data.vaccinePlan)

/** Si una dosis es de la cohorte de quien nació ese día (cambios de calendario por fecha de nacimiento). */
export const inCohort = (dose: PlannedDose, birth: IsoDate): boolean => (!dose.bornFrom || birth >= dose.bornFrom) && (!dose.bornUntil || birth <= dose.bornUntil)

/** Días antes de la fecha en que una dosis pasa a «próxima». */
const SOON_DAYS = 21

/** Estado de cada dosis del calendario en `at` según la edad y las vacunas registradas; una con fecha posterior aún no está puesta. */
export function doseStates(plan: VaccinePlan, birth: IsoDate, at: IsoDate, given: Entry<'vaccine'>[]): DoseState[] {
  const byDose = new Map<string, Entry<'vaccine'>>()
  for (const v of given.filter((g) => !g.date || g.date <= at)) for (const id of v.data.doseIds) if (!byDose.has(id)) byDose.set(id, v)
  return plan.doses.filter((dose) => inCohort(dose, birth)).map((dose) => {
    const dueDate = addMonths(birth, dose.ageMonths)
    const g = byDose.get(dose.id) ?? null
    let status: DoseStatus
    if (g) status = 'puesta'
    else if (dueDate <= at) status = 'pendiente'
    else if (diffDays(at, dueDate) <= SOON_DAYS) status = 'proxima'
    else status = 'futura'
    return { dose, dueDate, status, given: g }
  })
}

export interface DoseGroup {
  ageMonths: number
  label: string
  dueDate: IsoDate
  doses: DoseState[]
}

function ageLabel(months: number): string {
  if (months === 0) return 'Al nacer'
  if (months < 24) return `${months} ${months === 1 ? 'mes' : 'meses'}`
  if (months % 12 === 0) return `${months / 12} años`
  return `${Math.floor(months / 12)} años y ${months % 12} meses`
}

/** Cuándo toca una dosis, en palabras: su rango o curso si lo tiene («6.º de Primaria»); si no, su edad. */
const doseWhen = (dose: PlannedDose): string => dose.when ?? ageLabel(dose.ageMonths)

/** Lo mismo detrás de «las de…»: «los 4 meses», «6.º de Primaria (11-12 años)», «entre los 2 y los 6 meses». */
export const doseWhenAfterDe = (dose: PlannedDose): string => (dose.when ? dose.when.charAt(0).toLowerCase() + dose.when.slice(1) : `los ${ageLabel(dose.ageMonths).toLowerCase()}`)

/** La clave de una visita: misma edad y mismo rango o curso. */
export const visitKey = (dose: PlannedDose): string => `${dose.ageMonths}|${dose.when ?? ''}`

/** Agrupa las dosis por edad (como se ponen en la misma visita); las de un rango o curso propio, en su grupo. */
export function groupByAge(states: DoseState[]): DoseGroup[] {
  const groups = new Map<string, DoseGroup>()
  for (const s of states) {
    const key = visitKey(s.dose)
    const g = groups.get(key) ?? { ageMonths: s.dose.ageMonths, label: doseWhen(s.dose), dueDate: s.dueDate, doses: [] }
    g.doses.push(s)
    groups.set(key, g)
  }
  // A la misma edad, primero el grupo de la edad justa y después el del rango o curso.
  const plain = (g: DoseGroup) => (g.label === ageLabel(g.ageMonths) ? 0 : 1)
  return [...groups.values()].sort((a, b) => a.ageMonths - b.ageMonths || plain(a) - plain(b))
}

/** Una vacuna apuntada que cubre una dosis que este calendario no tiene (de otra comunidad o de otra cohorte). */
export interface OutsideDose {
  doseId: string
  /** El nombre de esa dosis en el calendario que la tenga («Neumococo (VNC20) · 4.ª dosis»), o el de la vacuna. */
  name: string
  given: Entry<'vaccine'>
}

/**
 * Lo puesto que no está en este calendario (018): tras cambiar de comunidad o corregirla, lo apuntado nunca
 * desaparece; se ve aparte, «Fuera de este calendario».
 */
export function outsidePlan(plan: VaccinePlan, birth: IsoDate, given: Entry<'vaccine'>[]): OutsideDose[] {
  const own = new Set(plan.doses.filter((d) => inCohort(d, birth)).map((d) => d.id))
  const all = Object.values(VACCINE_PLANS).flatMap((p) => p?.doses ?? [])
  const out: OutsideDose[] = []
  const seen = new Set<string>()
  for (const v of given)
    for (const id of v.data.doseIds) {
      if (own.has(id) || seen.has(id)) continue
      seen.add(id)
      const known = all.find((d) => d.id === id)
      out.push({ doseId: id, name: known ? `${known.name} · ${known.doseNumber}.ª dosis` : v.data.name, given: v })
    }
  return out
}

/** Dosis no estacionales ni opcionales que tocan ya («próxima») o están pendientes (hasta 3 meses de retraso). */
export function dueSoon(states: DoseState[], at: IsoDate): DoseState[] {
  return states.filter((s) => !s.dose.seasonal && !s.dose.optional && (s.status === 'proxima' || (s.status === 'pendiente' && diffDays(s.dueDate, at) <= 90)))
}

/** «Neumococo (VNC20)» → «Neumococo»: en una línea basta el nombre de siempre. */
const shortName = (dose: PlannedDose) => dose.name.replace(/\s*\(.*\)$/, '')

/** Lo que cubre, para la segunda línea de una fila: `null` si solo repite el nombre («Varicela»). */
export const doseCovers = (dose: PlannedDose): string | null => (dose.covers === shortName(dose) ? null : dose.covers)

/**
 * Una línea para el expediente. Cuenta solo las dosis del calendario (`!dose.seasonal && !dose.optional`:
 * ni VRS ni gripe ni la tercera del rotavirus) y sin ventana: una dosis `pendiente` lo es aunque lleve
 * cuatro meses de retraso.
 *  - alguna pendiente → «Sin apuntar: Hexavalente (1.ª), Neumococo (1.ª) · desde el 26 dic» (desde cuándo tocaba la
 *    más antigua)
 *  - si no, las siguientes (`proxima`/`futura`) → «Al día · las de los 4 meses, el 26 feb», como en el lienzo
 *    (fecha concreta, D68; con su año si no es el de `at`); «la de los 6 años» si es una sola
 *  - si no queda ninguna → «Al día · calendario completo»
 * Antes de nacer no hay nada al día: «Las de los 2 meses, el 26 dic».
 */
export function vaccineSummary(states: DoseState[], at: IsoDate, { born = true }: { born?: boolean } = {}): string {
  const now = parseDate(at)
  const calendar = states.filter((s) => !s.dose.seasonal && !s.dose.optional)
  const pending = calendar.filter((s) => s.status === 'pendiente')
  if (pending.length) {
    const names = pending.map((s) => `${shortName(s.dose)} (${s.dose.doseNumber}.ª)`).join(', ')
    // El mismo día en que tocan no llegan tarde (Hoy dice «tocan hoy»): solo con alguna de antes, «desde el…».
    return pending.every((s) => s.dueDate === at) ? `Tocan hoy: ${names}` : `Sin apuntar: ${names} · desde el ${formatCompactDate(pending[0].dueDate, now)}`
  }
  const open = calendar.filter((s) => s.status === 'proxima' || s.status === 'futura')
  const next = [...open].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
  if (!next) return 'Al día · calendario completo'
  const several = open.filter((s) => visitKey(s.dose) === visitKey(next.dose)).length > 1
  // Con rango o curso, «la de 6.º de Primaria»; si no, «las de los 4 meses».
  const which = `${several ? 'las' : 'la'} de ${doseWhenAfterDe(next.dose)}, el ${formatCompactDate(next.dueDate, now)}`
  return born ? `Al día · ${which}` : which.charAt(0).toUpperCase() + which.slice(1)
}

/** «hexa-2» → «hexa», «dtpa-vpi-6» → «dtpa-vpi»: lo que comparten las dosis de una misma vacuna en el calendario. */
const vaccineKey = (dose: PlannedDose) => dose.id.replace(/-\d+$/, '')

/**
 * «2.ª dosis» para la dosis de una vacuna que tiene varias en el calendario (mismo id sin su número final) o
 * cuyo número pasa de la primera; `null` si solo tiene una. Sin total: no dice «de 4».
 */
export function doseOrdinal(plan: VaccinePlan, dose: PlannedDose): string | null {
  const several = plan.doses.filter((d) => vaccineKey(d) === vaccineKey(dose)).length > 1
  return several || dose.doseNumber > 1 ? `${dose.doseNumber}.ª dosis` : null
}

/** Dosis candidatas para registrar en una fecha: las de la edad más cercana sin poner. */
export function candidateDoses(states: DoseState[], at: IsoDate): DoseState[] {
  const open = states.filter((s) => s.status !== 'puesta' && !s.dose.seasonal)
  if (open.length === 0) return []
  const nearest = open.reduce((best, s) => (Math.abs(diffDays(s.dueDate, at)) < Math.abs(diffDays(best.dueDate, at)) ? s : best))
  return open.filter((s) => s.dose.ageMonths === nearest.dose.ageMonths)
}
