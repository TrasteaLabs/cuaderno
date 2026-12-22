import { formatDuration, toIsoDate, toIsoTime } from '../dates'
import { asleepMinutes, classifySleep, wakeCount } from '../sleep'
import { readSleeps } from '../sleepKinds'
import type { SleepData } from '../types'
import type { TypeSpec } from './registry'

export const sleepSpec: TypeSpec<'sleep'> = {
  type: 'sleep',
  label: 'Sueño',
  category: 'sleep',
  summarize(e) {
    // Leído como en Sueño (D111, D115): el que empezó a las 18:45 y llega a la mañana es la noche, y con un despertar
    // largo puede ser la noche y una siesta.
    const kinds = new Set(readSleeps([e]).map((s) => s.data.kind))
    const kind = kinds.size > 1 ? 'Noche y siesta' : kinds.has('noche') ? 'Noche' : 'Siesta'
    if (!e.data.end) return { title: `${kind} · durmiendo ahora` }
    // Lo dormido, sin los despertares: la misma cifra que en Sueño (D100, D115).
    return { title: `${kind} · ${formatDuration(asleepMinutes([e.data]))}`, subtitle: wakeCount(e.data) ? `${wakeCount(e.data)} despertar${wakeCount(e.data) === 1 ? '' : 'es'}` : undefined }
  },
  inTimeline: true,
  capture: [
    { kind: 'sleep', group: 'dia', bornOnly: true },
    { kind: 'past-sleep', group: 'dia', bornOnly: true },
  ],
  validate(d) {
    const s: SleepData = d.data
    if (!s.start) return 'Falta cuándo se durmió'
    if (s.end && s.end <= s.start) return 'Se despertó antes de dormirse: revisad las horas'
    if (s.end && new Date(s.end).getTime() - new Date(s.start).getTime() > 16 * 3600_000) return 'Más de 16 horas seguidas: revisad las horas'
    if (s.end && (s.wakes ?? []).some((w) => w.start < s.start || (w.end ?? w.start) > s.end!)) return 'Hay un despertar fuera de este sueño: revisad las horas'
    return null
  },
  // El día y la hora son los de cuando se durmió; noche o siesta lo deciden las horas (D20).
  prepare(d) {
    const start = new Date(d.data.start)
    return { date: toIsoDate(start), time: toIsoTime(start), data: { ...d.data, kind: classifySleep(start, d.data.end ? new Date(d.data.end) : null) } }
  },
}
