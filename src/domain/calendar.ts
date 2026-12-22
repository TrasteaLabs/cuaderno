import { doseStates, doseWhenAfterDe, planOf, visitKey } from './vaccines'
import { monthBirthday } from './age'
import { addDays, addMonths, daysInMonth, parseDate, toIsoTime, today } from './dates'
import { effectiveDue, isRetired } from './procedures'
import type { Category } from './kinds'
import type { ChildData, Entry, IsoDate } from './types'
import { to, type Path } from './paths'

/**
 * Calendario (D44): lo que tiene fecha y aún no es un registro. Las citas sí lo son (una revisión con
 * fecha futura); esto son las fechas que salen solas: vacunas del calendario, plazos de trámites,
 * cumplemeses y cumpleaños.
 */
export interface PlannedItem {
  id: string
  date: IsoDate
  category: Category
  title: string
  detail?: string
  path: Path
}

/** Mes 'YYYY-MM' en semanas de lunes a domingo; los huecos fuera del mes, `null`. */
export function monthGrid(month: string): (IsoDate | null)[][] {
  const [y, m] = month.split('-').map(Number)
  const first = `${month}-01`
  const lead = (parseDate(first).getDay() + 6) % 7
  const cells: (IsoDate | null)[] = Array.from({ length: lead }, () => null)
  for (let d = 0; d < daysInMonth(y, m - 1); d++) cells.push(addDays(first, d))
  while (cells.length % 7) cells.push(null)
  const weeks: (IsoDate | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** Mes siguiente o anterior de un 'YYYY-MM'. */
export function shiftMonth(month: string, n: number): string {
  return addMonths(`${month}-01`, n).slice(0, 7)
}

/** Lo previsto entre `from` y `until` (ambos incluidos). `at` es hoy: decide qué vacunas faltan. */
export function plannedItems(child: ChildData, from: IsoDate, until: IsoDate, at: IsoDate, vaccines: Entry<'vaccine'>[], procs: Entry<'procedure'>[]): PlannedItem[] {
  const inRange = (d: IsoDate | null): d is IsoDate => !!d && d >= from && d <= until
  const out: PlannedItem[] = []
  const born = child.born !== false

  if (!born) {
    if (inRange(child.birthDate)) out.push({ id: 'due', date: child.birthDate, category: 'memory', title: 'Fecha prevista de parto', path: to.profile })
  } else {
    // Vacunas del calendario que aún no están registradas, agrupadas por la visita en que tocan.
    const open = doseStates(planOf(child.vaccinePlan), child.birthDate, at, vaccines).filter((s) => s.status !== 'puesta' && !s.dose.seasonal && !s.dose.optional && inRange(s.dueDate))
    const byVisit = new Map<string, typeof open>()
    for (const s of open) byVisit.set(visitKey(s.dose), [...(byVisit.get(visitKey(s.dose)) ?? []), s])
    for (const doses of byVisit.values()) {
      const date = doses[0].dueDate
      const first = doses[0].dose
      out.push({
        id: first.when ? `vac-${first.ageMonths}-${first.when}` : `vac-${first.ageMonths}`,
        date,
        category: 'health',
        title: `Vacunas de ${doseWhenAfterDe(first)}`,
        detail: `${doses.map((d) => d.dose.name).join(', ')}${date < at ? ' · sin apuntar' : ''}`,
        path: to.vaccines,
      })
    }

    // Cumplemeses hasta los 3 años y cumpleaños después.
    for (let n = 1; n <= 12 * 18; n++) {
      if (n > 36 && n % 12) continue
      const date = monthBirthday(child.birthDate, n)
      if (date > until) break
      if (!inRange(date)) continue
      const years = n % 12 === 0 ? n / 12 : null
      out.push({
        id: `month-${n}`,
        date,
        category: 'memory',
        title: years ? `Cumple ${years} ${years === 1 ? 'año' : 'años'}` : `Cumple ${n} ${n === 1 ? 'mes' : 'meses'}`,
        path: n <= 36 ? to.month(n) : to.months,
      })
    }
  }

  // Plazos de los trámites abiertos.
  for (const p of procs) {
    if (isRetired(p)) continue
    if (p.data.status !== 'pendiente' && p.data.status !== 'en_curso') continue
    const due = effectiveDue(p.data, child)
    if (!inRange(due)) continue
    out.push({ id: p.id, date: due, category: 'papers', title: p.data.title, detail: 'Acaba el plazo', path: to.entry(p.id) })
  }

  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Una cita es una consulta apuntada para más adelante: otro día, u hoy a una hora que aún no ha
 * llegado. Su formulario es corto; el día que se va, se completa con lo que os digan.
 */
export function isAppointment(date: IsoDate, time: string | null | undefined, now: Date = new Date()): boolean {
  const day = today(now)
  if (date !== day) return date > day
  return !!time && time > toIsoTime(now)
}

/**
 * Lo mismo con una ya apuntada: la de hoy sin hora sigue siendo una cita todo el día si se apuntó antes de hoy. Si es de
 * hoy mismo, es la consulta de la que acabáis de volver.
 */
export function isComing(v: { date: IsoDate | null; time: string | null; createdAt?: string }, now: Date = new Date()): boolean {
  if (!v.date) return false
  const day = today(now)
  return isAppointment(v.date, v.time, now) || (v.date === day && !v.time && !!v.createdAt && today(new Date(v.createdAt)) < day)
}
