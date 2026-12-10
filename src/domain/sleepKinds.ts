import { classifySleep } from './sleep'
import type { Entry, SleepData } from './types'

/**
 * Noche o siesta, mirando el día (D111). Al guardar, la app apunta una primera suposición por la hora (D20,
 * `classifySleep`), y ese `kind` guardado no se toca nunca (D100: nada se corrige solo). Al leer, todas las cuentas y
 * pantallas usan este otro, que mira los sueños de alrededor, para que un mismo sueño se llame igual en todas partes:
 *
 * - **la madrugada**: lo que toca la franja de 00:00 a 06:00 es noche (el trozo que empieza a las 05:30 también, y
 *   una noche que empieza a las 17:50 y llega a la mañana); si empezó por la tarde, desde las 16:00;
 * - **al acostarse**: lo que empieza desde las 18:00 y llega hasta las 23:00, o dura 2 h 30 o más, es noche;
 * - **los trozos**: un sueño separado de la noche por un despertar corto (45 min o menos) es parte de ella, hacia
 *   atrás hasta las 18:00 y hacia delante hasta el mediodía;
 * - si después falta algo por apuntar (el siguiente sueño empieza más de 8 h después), uno de la tarde-noche no tiene con
 *   qué compararse: vale la regla de la hora (`classifySleep`);
 * - lo demás, siesta. Así la siesta de las 19:30 tras la que vuelve a estar un buen rato despierta es siesta.
 *
 * Un sueño en marcha conserva el suyo (los botones del widget y del modo noche lo miran mientras dura) y sirve de
 * ancla para los trozos de antes. La regla mira solo las horas, nunca su hora habitual (que sale de las noches). Los
 * umbrales son decisión de diseño, no evidencia (D111).
 */

const MIN = 60_000
const H = 60 * MIN
/** Despertar corto: el de una toma o un cambio de pañal de noche. Más largo, es un rato despierta (y lo que sigue, siesta). */
const SHORT_WAKE_MIN = 45
/** Desde qué hora puede empezar la noche (y su primer trozo). */
const NIGHT_FROM_H = 18
/** Hasta qué hora puede empezar un trozo de la noche por la mañana. */
const NIGHT_UNTIL_H = 12
/** La madrugada: lo que la toca es noche… */
const CORE_UNTIL_H = 6
/** …si empezó desde esta hora (antes es un sueño de 8 h o más empezado a media tarde: mejor lo dice «Revisad»). */
const CORE_FROM_H = 16
/** Al acostarse: llega hasta esta hora… */
const BED_REACH_H = 23
/** …o dura al menos esto. */
const BED_LONG_H = 2.5
/** Un hueco así hasta el sueño siguiente es que falta algo por apuntar (como en `awakeIntervals`). */
const MISSING_H = 8

const hourOf = (ms: number) => {
  const d = new Date(ms)
  return d.getHours() + d.getMinutes() / 60
}
/** La medianoche que abre la madrugada de un sueño: la siguiente si empieza por la tarde, la de ese día si de madrugada. */
const nightMidnight = (start: number) => {
  const d = new Date(start)
  if (d.getHours() >= NIGHT_UNTIL_H) d.setDate(d.getDate() + 1)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** El `kind` de cada sueño, mirando el día, por su id. */
export function sleepKinds(sessions: Entry<'sleep'>[]): Map<string, SleepData['kind']> {
  const list = sessions
    .map((s) => ({ id: s.id, a: new Date(s.data.start).getTime(), b: s.data.end ? new Date(s.data.end).getTime() : null, stored: s.data.kind }))
    .sort((x, y) => x.a - y.a)
  const night = list.map((s, i) => {
    if (s.b == null) return s.stored === 'noche'
    const h = hourOf(s.a)
    const m = nightMidnight(s.a)
    if ((h >= CORE_FROM_H || h < CORE_UNTIL_H) && s.a < m + CORE_UNTIL_H * H && s.b > m) return true
    // Lo que no toca la madrugada y tiene detrás un hueco sin apuntar: la regla de la hora.
    const next = list[i + 1]
    if (next && h >= NIGHT_FROM_H && next.a - s.b > MISSING_H * H) return classifySleep(new Date(s.a), new Date(s.b)) === 'noche'
    return h >= NIGHT_FROM_H && (s.b >= m - (24 - BED_REACH_H) * H || s.b - s.a >= BED_LONG_H * H)
  })
  // Los trozos: hacia delante (hasta el mediodía) y hacia atrás (desde las 18:00), mientras el despertar sea corto.
  const short = (prev: (typeof list)[number], next: (typeof list)[number]) => prev.b != null && next.a - prev.b <= SHORT_WAKE_MIN * MIN
  for (let i = 1; i < list.length; i++) {
    if (night[i - 1] && !night[i] && list[i].b != null && hourOf(list[i].a) < NIGHT_UNTIL_H && short(list[i - 1], list[i])) night[i] = true
  }
  for (let i = list.length - 2; i >= 0; i--) {
    if (night[i + 1] && !night[i] && hourOf(list[i].a) >= NIGHT_FROM_H && short(list[i], list[i + 1])) night[i] = true
  }
  return new Map(list.map((s, i) => [s.id, night[i] ? 'noche' : 'siesta']))
}

/** Los sueños ya leídos, con el `kind` decidido en su contexto (para no decidirlo otra vez con menos alrededor). */
const decided = new WeakSet<Entry<'sleep'>>()

/**
 * Los sueños con su noche o siesta decididas mirando el día (D111), para contar y pintar. Devuelve copias solo de los
 * que cambian; lo guardado no se toca. Si todos ya venían leídos (una parte de una lista ya leída), se devuelven tal
 * cual: un trozo de noche no deja de serlo porque la lista que lo trae sea más corta.
 */
export function readSleeps(sessions: Entry<'sleep'>[]): Entry<'sleep'>[] {
  if (sessions.every((s) => decided.has(s))) return sessions
  const kinds = sleepKinds(sessions)
  return sessions.map((s) => {
    const kind = kinds.get(s.id) ?? s.data.kind
    const out = kind === s.data.kind ? s : { ...s, data: { ...s.data, kind } }
    decided.add(out)
    return out
  })
}
