import { doseStates, doseWhenAfterDe, dueSoon, planOf, visitKey } from '../../domain/vaccines'
import { diffDays } from '../../domain/dates'
import type { Upcoming } from '../../domain/upcoming'
import type { Entry } from '../../domain/types'
import { to } from '../../domain/paths'

/**
 * Próximas dosis (o pendientes) agrupadas por la visita en que tocan (edad, o rango o curso), del calendario de su
 * comunidad (`vaccinePlan`, D104).
 */
export function vaccineUpcoming(child: Pick<Entry<'child'>, 'data'>, at: string, given: Entry<'vaccine'>[]): Upcoming[] {
  const soon = dueSoon(doseStates(planOf(child.data.vaccinePlan), child.data.birthDate, at, given), at)
  const byVisit = new Map<string, typeof soon>()
  for (const s of soon) byVisit.set(visitKey(s.dose), [...(byVisit.get(visitKey(s.dose)) ?? []), s])
  return [...byVisit.values()].map((doses) => {
    const days = diffDays(at, doses[0].dueDate)
    const first = doses[0].dose
    return {
      // El de siempre para una edad justa (`vac-4`); con rango o curso, su propia clave.
      id: first.when ? `vac-${first.ageMonths}-${first.when}` : `vac-${first.ageMonths}`,
      kind: 'vaccine' as const,
      title: `Vacunas de ${doseWhenAfterDe(first)}`,
      detail: `${doses.map((d) => d.dose.name).join(', ')} · ${days > 1 ? `en ${days} días` : days === 1 ? 'mañana' : days === 0 ? 'tocan hoy' : 'pendientes de registrar'}`,
      date: doses[0].dueDate,
      path: to.vaccines,
      priority: days <= 7 ? 2 : 4,
    }
  })
}
