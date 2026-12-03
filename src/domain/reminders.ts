import { isAppointment } from './calendar'
import { addDays, combine, diffDays, formatCompactDate, toIsoDate, toIsoTime, weekday } from './dates'
import { givenDoses, isActive, slotsBetween } from './medication'
import { effectiveDue, isRetired } from './procedures'
import { doseStates, planOf } from './vaccines'
import { monthBirthday } from './age'
import { DAILY_DAYS, dailyDays, dateOfDay } from './daily'
import type { ChildData, Entry, IsoDate } from './types'
import { to, type Path } from './paths'

/**
 * Qué avisar y cuándo (D45). Aquí solo se decide; programar los avisos en Android es cosa de
 * `app/reminders`. Todo sale de lo apuntado o del calendario oficial: nada de recomendaciones.
 */
export interface ReminderPlan {
  /** Clave estable (para no repetir y para ordenar). */
  key: string
  title: string
  body: string
  at: Date
  path: Path
}

export interface DoseReminder extends ReminderPlan {
  medId: string
  slot: string
}

const hhmm = (d: Date) => toIsoTime(d)

/** Las tomas de los próximos días que aún no se han dado. */
export function planDoseReminders(meds: Entry<'medication'>[], doses: Entry<'dose'>[], now: Date, horizonDays = 7): DoseReminder[] {
  const out: DoseReminder[] = []
  const until = new Date(now.getTime() + horizonDays * 24 * 3600_000)
  for (const m of meds) {
    if (!m.data.everyHours || !isActive(m, now)) continue
    const given = new Set(givenDoses(doses.filter((d) => d.parentId === m.id)).map((d) => d.slot))
    for (const s of slotsBetween(m, now, until)) {
      const slot = s.toISOString()
      if (given.has(slot)) continue
      out.push({
        key: `${m.id}|${slot}`,
        medId: m.id,
        slot,
        title: `Toca darle ${m.data.name}`,
        body: [m.data.dose, `la de las ${hhmm(s)}`].filter(Boolean).join(' · '),
        at: s,
        path: to.entry(m.id),
      })
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime())
}

/** «mañana», «pasado mañana», «el jueves 23». */
function whenText(day: IsoDate, from: IsoDate): string {
  const n = diffDays(from, day)
  if (n === 0) return 'hoy'
  if (n === 1) return 'mañana'
  if (n === 2) return 'pasado mañana'
  return `el ${weekday(day)} ${Number(day.slice(8))}`
}

const at = (day: IsoDate, h: number, m = 0) => {
  const d = combine(day, '00:00')
  d.setHours(h, m, 0, 0)
  return d
}

export interface CalendarInput {
  child: ChildData
  visits: Entry<'health'>[]
  vaccines: Entry<'vaccine'>[]
  procs: Entry<'procedure'>[]
  /** Para no avisar de una foto que ya está. */
  monthlies?: Entry<'monthly'>[]
  dailies?: Entry<'daily'>[]
  placeOf: (v: Entry<'health'>) => string | undefined
  prefs: { appointments: boolean; daysBefore: number; sameDay: boolean; vaccines: boolean; procedures: boolean; photos?: boolean }
  now: Date
  horizonDays?: number
}

/**
 * Citas (unos días antes, a las 20:00, y el mismo día: dos horas antes o a las 9 si no tiene hora),
 * vacunas del calendario sin registrar ni cita cerca (el día que tocan, a las 10) y plazos de
 * trámites (tres días antes y el último día, a las 10). Y las fotos: el cumplemés (a las 10, hasta los
 * 3 años) y, durante su primer mes, la foto del día (a las 18, si aún no está).
 */
export function planCalendarReminders(input: CalendarInput): ReminderPlan[] {
  const { child, prefs, now } = input
  const day = toIsoDate(now)
  const until = addDays(day, input.horizonDays ?? 60)
  const out: ReminderPlan[] = []
  const coming = input.visits.filter((v) => v.date && !v.parentId && isAppointment(v.date, v.time, now) && v.date <= until)

  if (prefs.appointments) {
    for (const v of coming) {
      // Una cita no tiene tipo (D49): sin asunto, el aviso dice solo que hay cita.
      const what = v.data.title
      const place = input.placeOf(v)
      const detail = [v.time ? `A las ${v.time}` : null, place].filter(Boolean).join(' · ')
      const path = to.entry(v.id)
      if (prefs.daysBefore > 0) {
        const before = addDays(v.date!, -prefs.daysBefore)
        out.push({ key: `appt-before|${v.id}`, title: `Cita ${whenText(v.date!, before)}${what ? `: ${what}` : ''}`, body: [detail, v.data.text].filter(Boolean).join('. ') || 'Abridla para ver los detalles.', at: at(before, 20), path })
      }
      if (prefs.sameDay) {
        let when = at(v.date!, 9)
        if (v.time) {
          const t = combine(v.date!, v.time)
          when = new Date(t.getTime() - 2 * 3600_000)
          // Una cita a primera hora: el aviso, a las 7 o una hora antes, nunca de madrugada.
          if (when.getHours() < 7 && when.getDate() === t.getDate()) when = t.getHours() >= 8 ? at(v.date!, 7) : new Date(t.getTime() - 3600_000)
        }
        out.push({ key: `appt-day|${v.id}`, title: what ? `Hoy: ${what}` : 'Hoy tenéis cita', body: detail || 'Hoy tenéis esta cita.', at: when, path })
      }
    }
  }

  if (prefs.vaccines && child.born !== false) {
    const byDate = new Map<IsoDate, string[]>()
    for (const s of doseStates(planOf(child.vaccinePlan), child.birthDate, day, input.vaccines)) {
      if (s.status === 'puesta' || s.dose.seasonal || s.dose.optional || s.dueDate < day || s.dueDate > until) continue
      // Si hay una cita apuntada cerca de esa fecha, ya avisa la cita.
      if (coming.some((v) => Math.abs(diffDays(v.date!, s.dueDate)) <= 10)) continue
      byDate.set(s.dueDate, [...(byDate.get(s.dueDate) ?? []), s.dose.name])
    }
    for (const [date, names] of byDate) {
      out.push({ key: `vax|${date}`, title: `Le tocan vacunas: ${[...new Set(names)].join(', ')}`, body: 'Si aún no tenéis cita, pedidla en vuestro centro de salud.', at: at(date, 10), path: to.vaccines })
    }
  }

  if (prefs.procedures) {
    for (const p of input.procs) {
      if (isRetired(p) || (p.data.status !== 'pendiente' && p.data.status !== 'en_curso')) continue
      const due = effectiveDue(p.data, child)
      if (!due || due < day || due > until) continue
      const path = to.entry(p.id)
      const before = addDays(due, -3)
      if (before >= day) out.push({ key: `proc-before|${p.id}`, title: `Plazo: ${p.data.title}`, body: `Vence el ${weekday(due)} ${formatCompactDate(due)}.`, at: at(before, 10), path })
      out.push({ key: `proc-day|${p.id}`, title: `Hoy vence: ${p.data.title}`, body: p.data.nextStep || 'Es el último día del plazo.', at: at(due, 10), path })
    }
  }

  if (prefs.photos && child.born !== false) {
    const done = new Set((input.monthlies ?? []).map((m) => m.data.month))
    for (let n = 1; n <= 36; n++) {
      const date = monthBirthday(child.birthDate, n)
      if (date < day) continue
      if (date > until) break
      if (done.has(n)) continue
      const months = n % 12 === 0 ? `${n / 12} ${n === 12 ? 'año' : 'años'}` : `${n} ${n === 1 ? 'mes' : 'meses'}`
      out.push({ key: `monthly|${n}`, title: `Hoy ${child.name} cumple ${months}`, body: 'Es el día de la foto del mes.', at: at(date, 10), path: to.photoChoice({ mes: n }) })
    }
    const days = dailyDays(input.dailies ?? [])
    for (let n = 1; n <= DAILY_DAYS; n++) {
      const date = dateOfDay(child.birthDate, n)
      if (date < day || days.has(n)) continue
      out.push({ key: `daily|${n}`, title: `Su foto del día ${n}`, body: 'Su primer mes, día a día: aún falta la de hoy.', at: at(date, 18), path: to.photoChoice({ dia: n }) })
    }
  }

  return out.filter((r) => r.at.getTime() > now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime())
}

