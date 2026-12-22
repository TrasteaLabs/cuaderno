import { toIsoDate, toIsoTime } from './dates'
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
 * - **un despertar largo** (más de 45 min) dentro de un mismo registro lo parte en dos (D115), salvo que los dos trozos
 *   sean de la misma noche: la que se dejó abierta al levantarse termina cuando se despertó, y no arrastra la mañana
 *   entera ni se une a la noche siguiente.
 *
 * Un sueño en marcha conserva el que se guardó al dormirse, porque aún no se sabe cuánto durará, y pasa a noche en
 * cuanto cumple una de las dos primeras (D115, `runningKind`): el que empieza a las 18:45 no es una siesta a medianoche.
 * Sirve de ancla para los trozos de antes. La regla mira solo las horas, nunca su hora habitual (que sale de las noches). Los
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
/** Un hueco así hasta el sueño siguiente es que falta algo por apuntar. */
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

/** Toca la madrugada, o llega de la tarde-noche hasta las 23:00 o dura 2 h 30: noche, sin mirar lo de alrededor. */
function isNightSpan(a: number, b: number): boolean {
  const h = hourOf(a)
  const m = nightMidnight(a)
  // Las 06:00 del reloj, también el día del cambio de hora.
  if ((h >= CORE_FROM_H || h < CORE_UNTIL_H) && a < new Date(m).setHours(CORE_UNTIL_H) && b > m) return true
  return h >= NIGHT_FROM_H && (b >= m - (24 - BED_REACH_H) * H || b - a >= BED_LONG_H * H)
}

/** Un sueño en marcha, a esa hora: el que se guardó, o noche si ya no puede ser una siesta (D115). */
export const runningKind = (d: Pick<SleepData, 'start' | 'kind'>, at: Date): SleepData['kind'] =>
  d.kind === 'noche' || isNightSpan(new Date(d.start).getTime(), at.getTime()) ? 'noche' : 'siesta'

/** El `kind` de cada sueño, mirando el día, por su id. */
export function sleepKinds(sessions: Entry<'sleep'>[], now = new Date()): Map<string, SleepData['kind']> {
  const list = sessions
    .map((s) => ({ id: s.id, a: new Date(s.data.start).getTime(), b: s.data.end ? new Date(s.data.end).getTime() : null, stored: s.data.kind }))
    .sort((x, y) => x.a - y.a)
  const night = list.map((s, i) => {
    if (s.b == null) return runningKind({ start: new Date(s.a).toISOString(), kind: s.stored }, now) === 'noche'
    // Lo que no toca la madrugada y tiene detrás un hueco sin apuntar: la regla de la hora.
    const next = list[i + 1]
    if (next && hourOf(s.a) >= NIGHT_FROM_H && s.b <= nightMidnight(s.a) && next.a - s.b > MISSING_H * H) return classifySleep(new Date(s.a), new Date(s.b)) === 'noche'
    return isNightSpan(s.a, s.b)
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

/** El id del registro del que sale un trozo leído (D115): «abc#1» es el segundo trozo de «abc». */
export const recordId = (id: string) => id.split('#')[0]

const isoMs = (iso: string) => new Date(iso).getTime()

/**
 * Los despertares largos parten el registro al leerlo (D115). Uno ya cerrado, en el trozo de antes y el de después; uno
 * que sigue abierto, si dormirse ahora ya no sería seguir la noche, termina el sueño cuando se despertó. Si los dos
 * trozos son de la misma noche, no se parte: es un despertar de la noche, con su «Ha tomado». Lo guardado no se toca.
 */
function splitLongWakes(sessions: Entry<'sleep'>[], now: Date): Entry<'sleep'>[] {
  const long = (a: string, b: number) => b - isoMs(a) > SHORT_WAKE_MIN * MIN
  const nowMs = now.getTime()
  if (!sessions.some((s) => s.data.wakes?.some((w) => long(w.start, w.end ? isoMs(w.end) : s.data.end ? 0 : nowMs)))) return sessions
  const pieceOf = (s: Entry<'sleep'>, i: number, start: string, end: string | null): Entry<'sleep'> => {
    const from = isoMs(start)
    const to = end ? isoMs(end) : Infinity
    const wakes = (s.data.wakes ?? []).filter((w) => isoMs(w.start) >= from && isoMs(w.start) < to)
    if (i === 0) return { ...s, data: { ...s.data, end, wakes } }
    const at = new Date(start)
    const kind = classifySleep(at, end ? new Date(end) : null)
    return { ...s, id: `${s.id}#${i}`, date: toIsoDate(at), time: toIsoTime(at), data: { ...s.data, start, end, wakes, wakings: null, kind } }
  }
  return sessions.flatMap((s) => {
    const others = sessions.filter((o) => o !== s)
    // Noche a los dos lados del despertar, y la misma: la de anoche no sigue en la de hoy.
    const sameNight = (before: Entry<'sleep'>, after: Entry<'sleep'>) => {
      if (nightMidnight(isoMs(before.data.start)) !== nightMidnight(isoMs(after.data.start))) return false
      const kinds = sleepKinds([...others, before, after], now)
      return kinds.get(before.id) === 'noche' && kinds.get(after.id) === 'noche'
    }
    const out: Entry<'sleep'>[] = []
    let start = s.data.start
    for (const w of [...(s.data.wakes ?? [])].sort((a, b) => a.start.localeCompare(b.start))) {
      // Un despertar que acaba a la vez que el sueño: no volvió a dormirse, terminó al despertarse.
      if (w.end && s.data.end && isoMs(w.end) >= isoMs(s.data.end) && isoMs(w.start) > isoMs(start)) return [...out, pieceOf(s, out.length, start, w.start)]
      if (w.end && long(w.start, isoMs(w.end)) && isoMs(w.start) > isoMs(start)) {
        const before = pieceOf(s, out.length, start, w.start)
        const after = pieceOf(s, out.length + 1, w.end, s.data.end ?? new Date(Math.max(nowMs, isoMs(w.end) + MIN)).toISOString())
        if (sameNight(before, after)) continue
        out.push(before)
        start = w.end
      } else if (!w.end && !s.data.end && long(w.start, nowMs) && isoMs(w.start) > isoMs(start)) {
        const before = pieceOf(s, out.length, start, w.start)
        const nextSleep = { ...pieceOf(s, out.length + 1, now.toISOString(), new Date(nowMs + 3 * H).toISOString()) }
        if (!sameNight(before, nextSleep)) return [...out, before]
      }
    }
    return out.length ? [...out, pieceOf(s, out.length, start, s.data.end ?? null)] : [s]
  })
}

/** Los sueños ya leídos, con el `kind` decidido en su contexto (para no decidirlo otra vez con menos alrededor). */
const decided = new WeakSet<Entry<'sleep'>>()

/**
 * Los sueños con su noche o siesta decididas mirando el día (D111) y los despertares largos ya partidos (D115), para
 * contar y pintar. Devuelve copias; lo guardado no se toca. Si todos ya venían leídos (una parte de una lista ya leída),
 * se devuelven tal cual: un trozo de noche no deja de serlo porque la lista que lo trae sea más corta.
 */
export function readSleeps(all: Entry<'sleep'>[], now = new Date()): Entry<'sleep'>[] {
  if (all.every((s) => decided.has(s))) return all
  const sessions = splitLongWakes(all, now)
  const kinds = sleepKinds(sessions, now)
  return sessions.map((s) => {
    const kind = kinds.get(s.id) ?? s.data.kind
    // Siempre una copia: lo guardado se vuelve a leer con cada hora (un despertar abierto puede haberse hecho largo).
    const out = { ...s, data: kind === s.data.kind ? s.data : { ...s.data, kind } }
    decided.add(out)
    return out
  })
}
