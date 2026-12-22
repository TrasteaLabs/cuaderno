import { COMPLEMENTARY_START } from './food'
import { MONTHS, addMonths, diffDays, parseDate } from './dates'
import type { Entry, IsoDate } from './types'
import { to, type Path } from './paths'

/**
 * Sugerencias para su etapa (MEJ-09): ideas, no tareas. Van aparte de lo pendiente y de lo
 * próximo y nunca valoran nada: salen de sus propios datos y de las guías verificadas.
 */
export interface Suggestion {
  id: string
  kind: 'growth' | 'food' | 'memory'
  title: string
  detail: string
  path: Path
}

export function stageSuggestions(o: {
  months: number
  day: IsoDate
  /** Para decir el día de sus 6 meses, no solo la edad (003 P1). */
  birthDate: IsoDate
  lastMeasurement: IsoDate | null
  triedFoodIds: Set<string>
}): Suggestion[] {
  const out: Suggestion[] = []
  if (o.months < 0) return out

  // Pesar y medir: cada mes el primer año, cada tres meses hasta los dos años (solo recordatorio).
  const every = o.months < 12 ? 30 : o.months < 24 ? 90 : null
  const since = o.lastMeasurement ? diffDays(o.lastMeasurement, o.day) : null
  if (every && (since == null || since >= every)) {
    out.push({
      id: 'medir',
      kind: 'growth',
      title: 'Apuntad su peso y su talla',
      detail: since == null ? 'Aún no hay ninguna medida en el cuaderno' : `La última medida es de hace ${since} días`,
      path: to.create('measurement'),
    })
  }

  // Alimentación: antes de empezar, la guía. Desde los 6 meses, la idea de alimento va aparte, con su
  // propio ritmo y sus acciones (domain/foodIdea.ts, D26).
  if (o.months >= 4 && o.months < COMPLEMENTARY_START) {
    const start = parseDate(addMonths(o.birthDate, COMPLEMENTARY_START))
    const when = `${start.getDate()} de ${MONTHS[start.getMonth()]}`
    out.push({ id: 'comer-a-los-6', kind: 'food', title: `El ${when}, a los ${COMPLEMENTARY_START} meses, podrá empezar a comer`, detail: 'En la guía: las señales de que ya puede y desde cuándo', path: to.guide('comer-0-6') })
  }

  // Los hitos ya no van aquí: en Hoy los propone «Su desarrollo», con una idea de su edad (developmentIdea).
  return out
}

export const lastDate = (entries: Entry[]) => entries.reduce<IsoDate | null>((max, e) => (e.date && (!max || e.date > max) ? e.date : max), null)
