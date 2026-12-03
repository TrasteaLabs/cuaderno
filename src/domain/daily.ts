import { addDays, diffDays } from './dates'
import type { Entry, IsoDate } from './types'
import type { Upcoming } from './upcoming'
import { to } from './paths'

/**
 * Su primer mes, día a día (U3-05): una foto cada día del 1 (el día que nace) al 30. Es lo que más
 * cambia la cara; después sigue «Mes a mes».
 */
export const DAILY_DAYS = 30

/** Día de vida de una fecha: 1 es el día que nace. */
export const dayOfLife = (birth: IsoDate, date: IsoDate) => diffDays(birth, date) + 1

/** Fecha del día `n` de vida. */
export const dateOfDay = (birth: IsoDate, n: number) => addDays(birth, n - 1)

/** La foto de cada día: la elegida, o la primera. */
export function dailyCover(e: Entry<'daily'>): string | null {
  const f = e.data.files
  return e.data.coverFileId && f.includes(e.data.coverFileId) ? e.data.coverFileId : (f[0] ?? null)
}

/** Los 30 días con su registro (el más reciente si hubiera dos del mismo día). */
export function dailyDays(entries: Entry<'daily'>[]): Map<number, Entry<'daily'>> {
  const out = new Map<number, Entry<'daily'>>()
  for (const e of [...entries].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))) {
    if (e.data.day >= 1 && e.data.day <= DAILY_DAYS && e.data.files.length) out.set(e.data.day, e)
  }
  return out
}

/** En Hoy, durante su primer mes: la foto de hoy, si aún no está. */
export function nextDaily(birth: IsoDate, at: IsoDate, entries: Entry<'daily'>[]): Upcoming | null {
  const n = dayOfLife(birth, at)
  if (n < 1 || n > DAILY_DAYS) return null
  const days = dailyDays(entries)
  if (days.has(n)) return null
  return {
    id: `daily-${n}`,
    kind: 'monthly',
    title: n === 1 ? 'Su foto del primer día' : `Su foto del día ${n}`,
    detail: `Su primer mes, día a día · ${days.size} de ${DAILY_DAYS}`,
    date: at,
    path: to.photoChoice({ dia: n }),
    priority: 1,
  }
}
