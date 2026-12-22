import { formatDuration, toIsoDate, toIsoTime } from '../dates'
import { classifySleep, wakeCount } from '../sleep'
import type { SleepData } from '../types'
import type { TypeSpec } from './registry'

export const sleepSpec: TypeSpec<'sleep'> = {
  type: 'sleep',
  label: 'Sueño',
  category: 'sleep',
  summarize(e) {
    const kind = e.data.kind === 'noche' ? 'Noche' : 'Siesta'
    if (!e.data.end) return { title: `${kind} · durmiendo ahora` }
    const mins = (new Date(e.data.end).getTime() - new Date(e.data.start).getTime()) / 60000
    return { title: `${kind} · ${formatDuration(mins)}`, subtitle: wakeCount(e.data) ? `${wakeCount(e.data)} despertar${wakeCount(e.data) === 1 ? '' : 'es'}` : undefined }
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
