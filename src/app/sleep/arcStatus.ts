import { theHour } from '../../domain/dates'
import { openWake, sleepMinutes, wakeCount } from '../../domain/sleep'
import { nextSleep, type Arc } from '../../domain/sleepArc'
import type { Entry } from '../../domain/types'
import { durShort, round5 } from './format'
import { plural } from '../../domain/plural'

/** Lo que va en el centro del arco: una etiqueta, una cifra grande y una línea pequeña. */
export interface ArcStatus {
  label: string
  big: string | null
  small: string | null
}

const clock = (d: Date | string | number) => {
  const t = new Date(d)
  return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`
}

/** «20–50 min», «50–75 min», «2 h – 2 h 30», «menos de 20 min» (D30: siempre un rango, nunca una cifra exacta). */
function countdownText(lo: number, hi: number): string {
  // Sin cortar una cifra por la mitad: si no cabe, la línea se parte solo tras el guion.
  const keep = (t: string) => t.replace(/ /g, ' ')
  if (lo <= 0) return `menos de ${durShort(hi)}`
  if (lo === hi) return keep(durShort(lo))
  if (hi < 120) return keep(`${lo}–${hi} min`)
  return `${keep(durShort(lo))} – ${keep(durShort(hi))}`
}

export function arcStatus({ arc, running, awakeSince, isToday, now }: { arc: Arc; running: Entry<'sleep'> | null; awakeSince: Date | null; isToday: boolean; now: Date }): ArcStatus {
  if (arc.mode === 'noche') {
    const n = arc.night
    // La noche de un día es la que empieza al acostarla ese día (D52).
    if (!n) return isToday ? { label: 'Esta noche', big: null, small: 'Aún no ha empezado' } : { label: 'Esa noche', big: null, small: 'Sin noche apuntada' }
    const wakes = wakeCount(n.data)
    const wakesText = wakes != null ? plural(wakes, 'despertar', 'despertares') : null
    if (!n.data.end) {
      const open = openWake(n.data)
      if (open) return { label: 'Sin dormir', big: durShort(round5((now.getTime() - new Date(open.start).getTime()) / 60000)), small: `desde ${theHour(clock(open.start))}` }
      return { label: 'Durmiendo', big: durShort(sleepMinutes(n.data, now)), small: wakesText ?? `desde ${theHour(clock(n.data.start))}` }
    }
    const endedToday = new Date(n.data.end).toDateString() === now.toDateString()
    return { label: endedToday ? 'Anoche durmió' : 'Esa noche durmió', big: durShort(arc.asleep), small: wakesText }
  }

  if (!isToday) {
    const naps = arc.items.filter((i) => i.kind === 'siesta')
    if (!naps.length && !arc.asleep) return { label: 'De día', big: null, small: 'Nada apuntado' }
    return { label: 'De día durmió', big: durShort(arc.asleep), small: plural(naps.length, 'siesta', 'siestas') }
  }
  if (running) {
    return { label: running.data.kind === 'noche' ? 'Noche en curso' : 'Durmiendo', big: durShort(sleepMinutes(running.data, now)), small: `desde ${theHour(clock(running.data.start))}` }
  }
  const next = nextSleep(arc, now)
  // De dónde sale (D111): lo que suele aguantar sin dormir a esa hora, estos días, con la misma forma que la cuenta
  // atrás («60–80 min», «1 h 15 – 1 h 35»). En neutro (D102).
  if (next && arc.proposal) return { label: next.kind === 'siesta' ? 'Próxima siesta en' : 'Noche en', big: countdownText(next.lo, next.hi), small: `suele estar ${countdownText(round5(arc.proposal.awake.lo), round5(arc.proposal.awake.hi))} sin dormir` }
  if (awakeSince) return { label: 'Lleva sin dormir', big: durShort((now.getTime() - awakeSince.getTime()) / 60000), small: `desde ${theHour(clock(awakeSince))}` }
  return { label: 'Sueño de hoy', big: null, small: 'Aún no hay nada apuntado' }
}

export { clock as arcClock }
