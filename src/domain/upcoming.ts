import { ageAt, monthBirthday } from './age'
import { addDays, diffDays, today, theHour } from './dates'
import type { ChildData, Entry, IsoDate } from './types'
import { to, type Path } from './paths'
import { effectiveDue, isRetired } from './procedures'
import { birthdayLetterDue, interviewDue, ofAge } from './memories'
import { plural } from './plural'

/** Cosas próximas o pendientes que se muestran en «Hoy» y generan avisos. */
export interface Upcoming {
  id: string
  kind: 'monthly' | 'procedure' | 'food' | 'vaccine' | 'reminder' | 'backup' | 'appointment' | 'memory'
  title: string
  detail?: string
  date: IsoDate | null
  /** Ruta a la que lleva al tocarlo. */
  path: Path
  priority: number
  /** Va en «Pendiente» aunque sea de hoy (una cita que ya pasó sin apuntar). */
  pending?: boolean
}

/** Próximo cumplemés (o el de hoy) y si ya tiene su foto. */
export function nextMonthly(birth: IsoDate, at: IsoDate, monthlies: Entry<'monthly'>[]): Upcoming | null {
  const age = ageAt(birth, at)
  // Hasta los 3 años, y la de ese día se puede hacer los tres siguientes, como las demás.
  if (age.days < 0 || age.months > 36) return null
  const done = new Set(monthlies.map((m) => m.data.month))
  // Si hoy cumple meses (o hace ≤ 3 días) y falta la foto, eso primero.
  if (age.months >= 1 && age.daysIntoMonth <= 3 && !done.has(age.months)) {
    return {
      id: `monthly-${age.months}`,
      kind: 'monthly',
      title: age.daysIntoMonth === 0 ? `Hoy cumple ${plural(age.months, 'mes', 'meses')}` : age.months === 1 ? 'Foto de su primer mes' : `Foto de sus ${age.months} meses`,
      detail: 'Haced la foto del mes',
      date: monthBirthday(birth, age.months),
      path: to.photoChoice({ mes: age.months }),
      priority: 1,
    }
  }
  const n = age.months + 1
  if (n > 36) return null
  const date = monthBirthday(birth, n)
  const days = diffDays(at, date)
  if (days > 7) return null
  return {
    id: `monthly-${n}`,
    kind: 'monthly',
    title: `Cumple ${n} ${n === 1 ? 'mes' : 'meses'} ${days === 1 ? 'mañana' : `en ${days} días`}`,
    detail: 'Preparad la foto del mes',
    date,
    path: to.create('monthly', { month: n, date }),
    priority: 4,
  }
}

/** Trámites abiertos con plazo, del más urgente al menos. */
export function procedureItems(procs: Entry<'procedure'>[], at: IsoDate, child: ChildData): Upcoming[] {
  return procs
    .filter((p) => !isRetired(p) && (p.data.status === 'pendiente' || p.data.status === 'en_curso'))
    .map((p) => ({ p, due: effectiveDue(p.data, child) }))
    .filter(({ due }) => due && diffDays(at, due) <= 30)
    .map(({ p, due }) => {
      const days = diffDays(at, due!)
      return {
        id: p.id,
        kind: 'procedure' as const,
        title: p.data.title,
        detail: days < -1 ? `Plazo vencido hace ${-days} días` : days === -1 ? 'Plazo vencido ayer' : days === 0 ? 'El plazo acaba hoy' : days === 1 ? 'El plazo acaba mañana' : `Plazo en ${days} días`,
        date: due!,
        path: to.entry(p.id),
        priority: days <= 3 ? 2 : 5,
      }
    })
}

/** Alimentos probados en los últimos días sin anotar cómo le sentaron. */
export function foodItems(tries: Entry<'food_try'>[], at: IsoDate): Upcoming[] {
  const since = addDays(at, -7)
  return tries
    .filter((t) => t.data.reaction == null && t.date && t.date >= since)
    .map((t) => ({
      id: t.id,
      kind: 'food' as const,
      title: `${t.data.foodName}: ¿qué tal le sentó?`,
      detail: 'Apuntad en su registro cómo fue',
      date: t.date,
      path: to.entry(t.id),
      priority: 3,
    }))
}

/**
 * Aviso de copia: con datos que proteger y sin copia en los últimos 14 días. Con la sincronización
 * conectada, la carpeta de Drive es la copia (D39, P-06): solo avisa si lleva 14 días sin sincronizar,
 * y lo dice así, porque lo que hay que mirar es la sincronización.
 */
export function backupReminder(lastBackupIso: string | null, records: number, now: Date, syncing = false): Upcoming | null {
  if (records < 8) return null
  const days = lastBackupIso ? Math.floor((now.getTime() - new Date(lastBackupIso).getTime()) / 86_400_000) : null
  if (days != null && days < 14) return null
  if (syncing && days != null)
    return { id: 'backup', kind: 'backup', title: `Sin sincronizar desde hace ${days} días`, detail: 'Mirad en Sincronización qué pasa: hasta entonces, lo nuevo solo está en este móvil', date: null, path: to.sync, priority: 3 }
  return {
    id: 'backup',
    kind: 'backup',
    title: days == null ? 'Haced vuestra primera copia de seguridad' : `Última copia hace ${days} días`,
    detail: 'Guardadla fuera del móvil: Drive, el ordenador o el otro móvil',
    date: null,
    path: to.settings,
    priority: days == null ? 3 : 4,
  }
}

/**
 * Citas: revisiones o consultas apuntadas con fecha futura (o de hoy). Salen en su día, con la
 * hora y el lugar, hasta 60 días antes.
 */
export function appointmentItems(visits: Entry<'health'>[], at: IsoDate, placeOf: (v: Entry<'health'>) => string | undefined = (v) => v.data.place, horizonDays = 60): Upcoming[] {
  return visits
    .filter((v) => v.date && v.date >= at && diffDays(at, v.date) <= horizonDays && !v.parentId)
    .map((v) => {
      const days = diffDays(at, v.date!)
      const when = days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : `En ${days} días`
      return {
        id: v.id,
        kind: 'appointment' as const,
        title: v.data.title || 'Cita',
        detail: [v.time ? `${when}, a ${theHour(v.time)}` : when, placeOf(v)].filter(Boolean).join(' · '),
        date: v.date!,
        path: to.entry(v.id),
        priority: days <= 1 ? 1 : 3,
      }
    })
}

/**
 * Citas que ya pasaron sin que nadie apuntara lo que os dijeron (P-01, D50): durante 3 días, en
 * «Pendiente», y al tocarla se abre para completarla. Era una cita si se creó antes de su hora, y
 * nadie la ha completado si no se ha guardado después. Sin hora, sale al día siguiente.
 */
export function visitFollowUps(visits: Entry<'health'>[], now: Date, days = 3): Upcoming[] {
  const at = today(now)
  return visits
    .filter((v) => v.date && !v.parentId && v.date <= at && diffDays(v.date, at) <= days)
    .filter((v) => {
      const due = new Date(`${v.date}T${v.time ?? '00:00'}`).getTime()
      const shown = v.time ? due : new Date(`${addDays(v.date!, 1)}T00:00`).getTime()
      return now.getTime() >= shown && new Date(v.createdAt).getTime() < due && new Date(v.updatedAt).getTime() < due
    })
    .map((v) => ({
      id: `followup-${v.id}`,
      kind: 'appointment' as const,
      title: `${v.data.title || 'La cita'}: ¿qué os dijeron?`,
      detail: 'Medidas, vacunas o lo que os mandaron. Si fue todo bien, basta con guardarla',
      date: v.date!,
      path: to.edit(v.id),
      priority: 2,
      pending: true,
    }))
}

/** Su cumpleaños (D32): la carta de ese año y, desde los 3, su entrevista. */
export function birthdayItems(birth: IsoDate, at: IsoDate, letters: Entry<'note'>[], interviews: Entry<'interview'>[]): Upcoming[] {
  const out: Upcoming[] = []
  const letter = birthdayLetterDue(birth, at, letters)
  if (letter) {
    out.push({
      id: `letter-${letter.age}`,
      kind: 'memory',
      title: `La carta ${ofAge(letter.age, 'de sus')}`,
      detail: 'Una carta por cumpleaños, para que la lea de mayor',
      date: letter.date,
      path: to.create('note', { letter: true, birthday: letter.age }),
      priority: 3,
    })
  }
  const interview = interviewDue(birth, at, interviews)
  if (interview) {
    out.push({
      id: `interview-${interview.age}`,
      kind: 'memory',
      title: `Su entrevista ${ofAge(interview.age, 'de los')}`,
      detail: 'Las mismas preguntas de cada cumpleaños',
      date: interview.date,
      path: to.create('interview', { age: interview.age }),
      priority: 3,
    })
  }
  return out
}
