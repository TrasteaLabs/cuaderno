import { formatDuration } from '../../domain/dates'
import { openWake, sleepMinutes, wakeCount } from '../../domain/sleep'
import { nextSleep, type Arc } from '../../domain/sleepArc'
import type { Entry } from '../../domain/types'
import { durRange, durShort, round5 } from './format'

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
  if (lo <= 0) return `menos de ${durShort(hi)}`
  if (lo === hi) return durShort(lo)
  if (hi < 120) return `${lo}–${hi} min`
  // Sin cortar una cifra por la mitad: si no cabe, la línea se parte solo tras el guion.
  const keep = (t: string) => t.replace(/ /g, ' ')
  return `${keep(durShort(lo))} – ${keep(durShort(hi))}`
}

/** Sin partir «1 h 15» al cambiar de línea (con la letra grande, la línea se parte por el guion). */
const nbsp = (t: string) => t.replace(/ /g, ' ')

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function arcStatus({ arc, running, awakeSince, isToday, now }: { arc: Arc; running: Entry<'sleep'> | null; awakeSince: Date | null; isToday: boolean; now: Date }): ArcStatus {
  if (arc.mode === 'noche') {
    const n = arc.night
    // La noche de un día es la que empieza al acostarla ese día (D52).
    if (!n) return isToday ? { label: 'Esta noche', big: null, small: 'Aún no ha empezado' } : { label: 'Esa noche', big: null, small: 'Sin noche apuntada' }
    const wakes = wakeCount(n.data)
    const wakesText = wakes != null ? plural(wakes, 'despertar', 'despertares') : null
    if (!n.data.end) {
      const open = openWake(n.data)
      if (open) return { label: 'Sin dormir', big: formatDuration(round5((now.getTime() - new Date(open.start).getTime()) / 60000)), small: `desde las ${clock(open.start)}` }
      return { label: 'Durmiendo', big: formatDuration(sleepMinutes(n.data, now)), small: wakesText ?? `desde las ${clock(n.data.start)}` }
    }
    const endedToday = new Date(n.data.end).toDateString() === now.toDateString()
    return { label: endedToday ? 'Anoche durmió' : 'Esa noche durmió', big: formatDuration(arc.asleep), small: wakesText }
  }

  if (!isToday) {
    const naps = arc.items.filter((i) => i.kind === 'siesta')
    return { label: 'De día durmió', big: formatDuration(arc.asleep), small: plural(naps.length, 'siesta', 'siestas') }
  }
  if (running) {
    return { label: running.data.kind === 'noche' ? 'Noche en curso' : 'Durmiendo', big: formatDuration(sleepMinutes(running.data, now)), small: `desde las ${clock(running.data.start)}` }
  }
  const next = nextSleep(arc, now)
  // De dónde sale (D111): lo que suele aguantar sin dormir a esa hora, estos días. En neutro (D102).
  if (next && arc.proposal) return { label: next.kind === 'siesta' ? 'Próxima siesta en' : 'Noche en', big: countdownText(next.lo, next.hi), small: `suele aguantar ${durRange(arc.proposal.awake).split(' – ').map(nbsp).join(' – ')} sin dormir` }
  if (awakeSince) return { label: 'Lleva sin dormir', big: formatDuration((now.getTime() - awakeSince.getTime()) / 60000), small: `desde las ${clock(awakeSince)}` }
  return { label: 'Sueño de hoy', big: null, small: 'Aún no hay nada apuntado' }
}

export { clock as arcClock }
