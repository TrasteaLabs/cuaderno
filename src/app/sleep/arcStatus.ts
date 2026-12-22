import { formatCompactDate, theHour, toIsoDate } from '../../domain/dates'
import { asleepMinutes, openWake, wakeCount } from '../../domain/sleep'
import type { Arc } from '../../domain/sleepArc'
import type { SleepDayDetail } from '../../domain/sleepDay'
import type { Entry } from '../../domain/types'
import { plural } from '../../domain/plural'
import { durShort } from './format'

/** Lo que va en el centro del arco: una etiqueta, una cifra grande, una línea pequeña y, si los hay, los despertares. */
export interface ArcStatus {
  label: string
  big: string | null
  small: string | null
  wakes?: string
}

export const arcClock = (d: Date | string | number) => {
  const t = new Date(d)
  return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`
}

/** Con más de esto sin dormir, casi siempre es que falta algo por apuntar: no se cuenta. */
const MAX_AWAKE_HOURS = 16

/** Minutos cumplidos, como el cronómetro del widget. */
const minutesSince = (from: Date | string, now: Date) => Math.floor((now.getTime() - new Date(from).getTime()) / 60000)

/**
 * Ahora mismo (D115), igual en Hoy y en Sueño. La cifra grande es siempre un hecho, lo que lleva durmiendo o sin
 * dormir; lo que viene va debajo, en horas de reloj, las mismas que lo sombreado del arco y, dichas igual, el widget
 * (D111).
 */
export function nowStatus({ arc, running, awakeSince, now }: { arc: Arc; running: Entry<'sleep'> | null; awakeSince: Date | null; now: Date }): ArcStatus {
  const open = running && openWake(running.data)
  if (running && !open) {
    const wakes = wakeCount(running.data)
    return { label: 'Durmiendo', big: durShort(asleepMinutes([running.data], -Infinity, Infinity, now)), small: `desde ${theHour(arcClock(running.data.start))}`, ...(wakes ? { wakes: plural(wakes, 'despertar', 'despertares') } : {}) }
  }
  const since = open ? new Date(open.start) : awakeSince
  if (!since) return { label: 'Sueño de hoy', big: null, small: 'Nada apuntado' }
  if (minutesSince(since, now) > MAX_AWAKE_HOURS * 60) {
    const day = toIsoDate(since) === toIsoDate(now) ? '' : ` del ${formatCompactDate(toIsoDate(since), now)}`
    return { label: 'Sueño de hoy', big: null, small: `Nada apuntado desde ${theHour(arcClock(since))}${day}` }
  }
  const next = arc.proposal
  return {
    label: 'Lleva sin dormir',
    big: durShort(minutesSince(since, now)),
    small: next ? `${next.kind === 'siesta' ? 'Siesta' : 'Noche'} hacia ${theHour(arcClock(next.lo))}–${arcClock(next.hi)}` : `desde ${theHour(arcClock(since))}`,
  }
}

/** Un día que ya ha terminado: lo que durmió, o qué falta por apuntar para saberlo. */
export function dayStatus(d: SleepDayDetail): ArcStatus {
  const t = d.totals
  const sleeps = d.naps.length + d.nights.length
  if (!sleeps) return { label: 'Nada apuntado', big: null, small: null }
  const big = durShort(t.sleepMinutes)
  if (!d.nights.length) return { label: 'Apuntado', big, small: 'Falta la noche' }
  if (d.wokeAt == null) return { label: 'Apuntado', big, small: 'Falta a qué hora se levantó' }
  // Un día de D52 que no dura 24 h lo dice junto a la cifra (D100).
  const long = t.dayMinutes != null && Math.abs(t.dayMinutes - 1440) >= 30
  return { label: 'Durmió', big, small: long ? `en un día de ${Math.round(t.dayMinutes! / 60)} h` : 'noche y siestas' }
}
