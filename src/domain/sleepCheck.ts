import { runningKind } from './sleepKinds'
import type { Entry, SleepData } from './types'

/**
 * Lo raro de lo apuntado (D100): regla fija, no criterio de nadie. Un sueño ya terminado que se pisa con otro (el mismo
 * sueño apuntado en los dos móviles) o que dura más de lo plausible (un cronómetro parado tarde) sale en Sueño con
 * «Revisad este sueño», y su día no cuenta en las medias hasta que se corrija. Nada se corrige solo.
 *
 * Los umbrales son decisión de diseño, no evidencia: los mismos del aviso de cronómetro olvidado, bastante por encima
 * de lo habitual para que casi siempre sea un olvido. Hablan del registro, nunca de que ella duerma demasiado.
 */
export const FORGOTTEN_NAP_HOURS = 4
export const FORGOTTEN_NIGHT_HOURS = 14

/**
 * Con cuántas horas en marcha parece olvidado. Uno que empieza a las 18:45 a las 4 h ya es la noche (D115): se mira cómo
 * se leerá entonces, para no preguntar por el cronómetro a media noche.
 */
export const forgottenHours = (d: Pick<SleepData, 'start' | 'kind'>): number =>
  runningKind(d, new Date(new Date(d.start).getTime() + FORGOTTEN_NAP_HOURS * 3600_000)) === 'noche' ? FORGOTTEN_NIGHT_HOURS : FORGOTTEN_NAP_HOURS

/** Un minuto de margen, como al guardar (`sleepConflict`): dos sueños que se tocan no se pisan. */
const MARGIN = 60_000

export type SleepIssue = { kind: 'overlap'; with: string } | { kind: 'long'; hours: number }

const startMs = (s: Entry<'sleep'>) => new Date(s.data.start).getTime()
const endMs = (s: Entry<'sleep'>, now: number) => (s.data.end ? new Date(s.data.end).getTime() : now)

/**
 * Lo raro de cada sueño, por su id. Uno en marcha solo se marca por largo, desde el mismo umbral que el aviso de
 * cronómetro olvidado (una noche olvidada 48 h no puede contar 48 h en Sueño sin decir nada); nunca por pisarse.
 */
export function sleepIssues(sessions: Entry<'sleep'>[], now = new Date()): Map<string, SleepIssue> {
  const nowMs = now.getTime()
  const out = new Map<string, SleepIssue>()
  const sorted = [...sessions].sort((a, b) => startMs(a) - startMs(b))
  for (const s of sorted) {
    const hours = (endMs(s, nowMs) - startMs(s)) / 3600_000
    if (hours >= (!s.data.end ? forgottenHours(s.data) : s.data.kind === 'noche' ? FORGOTTEN_NIGHT_HOURS : FORGOTTEN_NAP_HOURS)) out.set(s.id, { kind: 'long', hours })
  }
  // Los que se pisan: barrido por la hora de empezar.
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]
      if (startMs(b) >= endMs(a, nowMs) - MARGIN) break
      if (endMs(b, nowMs) <= startMs(a) + MARGIN) continue
      if (a.data.end && !out.has(a.id)) out.set(a.id, { kind: 'overlap', with: b.id })
      if (b.data.end && !out.has(b.id)) out.set(b.id, { kind: 'overlap', with: a.id })
    }
  }
  return out
}
