import { addDays, toIsoDate, toIsoTime } from '../domain/dates'
import { classifySleep } from '../domain/sleep'
import type { Entry, IsoDate, SleepWake } from '../domain/types'

/**
 * Sueños inventados de cuatro niños tipo (encargo 025), con semilla fija: los tests de coherencia del sueño y
 * `window.__demo.sleepProfile(…)` los usan para ver lo que propone la app sin datos de nadie. Cada sueño lleva lo que es de
 * verdad (`truth`: noche o siesta, como lo diría quien lo mira), y cada día su hora de levantarse y de acostarse.
 *
 * - `dos-meses`: sin horas fijas, ratos despierta de 60–100 min, siestas de 30–110 min, una siesta al caer la tarde y
 *   la noche en tres trozos (el último empieza entre las 05:00 y las 05:50).
 * - `cinco-meses`: tres siestas (la última, corta) y la noche de un tirón con uno o dos despertares.
 * - `diez-meses`: dos siestas a horas fijas.
 * - `ano-y-medio`: una siesta fija después de comer.
 */

export type SleepProfileName = 'dos-meses' | 'cinco-meses' | 'diez-meses' | 'ano-y-medio'
export const SLEEP_PROFILES: SleepProfileName[] = ['dos-meses', 'cinco-meses', 'diez-meses', 'ano-y-medio']

interface ProfileSleep {
  start: Date
  end: Date
  truth: 'noche' | 'siesta'
  wakes: SleepWake[]
}

export interface SleepProfile {
  name: SleepProfileName
  /** El día «de hoy» del perfil. */
  today: IsoDate
  /** Su edad ese día. */
  ageDays: number
  sleeps: ProfileSleep[]
  /** Cada día: a qué hora se levantó y a qué hora se acostó (el primer trozo de su noche). */
  days: { date: IsoDate; wake: Date; bed: Date }[]
}

const AGES: Record<SleepProfileName, number> = { 'dos-meses': 65, 'cinco-meses': 152, 'diez-meses': 305, 'ano-y-medio': 548 }
const SEEDS: Record<SleepProfileName, number> = { 'dos-meses': 2, 'cinco-meses': 5, 'diez-meses': 10, 'ano-y-medio': 18 }

/** Generador con semilla (mulberry32): los mismos sueños en cada ejecución. */
function rng(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  /** Un entero entre `lo` y `hi`, los dos incluidos. */
  return (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1))
}

const MIN = 60_000
const plus = (d: Date, minutes: number) => new Date(d.getTime() + minutes * MIN)
const clockOf = (date: IsoDate, minutes: number) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 0, minutes)
}

interface Options {
  /** El día de hoy (por defecto, el 20/02/2027). */
  today?: IsoDate
  /** Cuántos días antes de hoy (por defecto, 16). */
  days?: number
  /** A qué hora se levanta hoy, en minutos desde la medianoche (para comparar la misma hora con distinto rato despierta). */
  todayWake?: number
  seed?: number
}

export function sleepProfile(name: SleepProfileName, opts: Options = {}): SleepProfile {
  const today = opts.today ?? '2027-02-20'
  const count = opts.days ?? 16
  const r = rng(opts.seed ?? SEEDS[name])
  const sleeps: ProfileSleep[] = []
  const days: SleepProfile['days'] = []
  const nap = (start: Date, minutes: number) => {
    const end = plus(start, minutes)
    sleeps.push({ start, end, truth: 'siesta', wakes: [] })
    return end
  }

  // La mañana del primer día: se levanta a una hora de su perfil.
  const first = addDays(today, -count)
  let wake = clockOf(first, name === 'dos-meses' ? r(400, 450) : name === 'cinco-meses' ? r(390, 435) : r(405, 435))

  for (let i = 0; i <= count; i++) {
    const date = addDays(first, i)
    const at = (minutes: number) => clockOf(date, minutes)
    const next = addDays(date, 1)
    const nextAt = (minutes: number) => clockOf(next, minutes)
    let bed: Date
    if (name === 'dos-meses') {
      let t = wake
      for (;;) {
        const w = r(60, 100)
        const d = r(30, 110)
        if (plus(t, w + d) > at(18 * 60 + 30)) break
        t = nap(plus(t, w), d)
      }
      // La siesta de última hora de la tarde y, tras otro rato despierta, la noche en tres trozos.
      t = nap(plus(t, r(60, 100)), r(30, 60))
      bed = plus(t, r(60, 100))
      const p1 = plus(bed, r(150, 210))
      const p2a = plus(p1, r(20, 40))
      const p2b = nextAt(r(280, 315))
      const p3a = plus(p2b, r(20, 35))
      const p3b = nextAt(r(400, 450))
      sleeps.push({ start: bed, end: p1, truth: 'noche', wakes: [] }, { start: p2a, end: p2b, truth: 'noche', wakes: [] }, { start: p3a, end: p3b, truth: 'noche', wakes: [] })
      days.push({ date, wake, bed })
      wake = p3b
    } else {
      if (name === 'cinco-meses') {
        let t = nap(plus(wake, r(105, 135)), r(60, 90))
        t = nap(plus(t, r(105, 135)), r(60, 90))
        t = nap(plus(t, r(105, 135)), r(30, 45))
        bed = plus(t, r(120, 150))
      } else if (name === 'diez-meses') {
        nap(at(r(570, 600)), r(60, 90))
        nap(at(r(825, 855)), r(60, 90))
        bed = at(r(1155, 1185))
      } else {
        nap(at(r(735, 765)), r(100, 140))
        bed = at(r(1185, 1215))
      }
      const end = nextAt(r(405, 435))
      // Uno o dos despertares apuntados dentro de la noche.
      const wakes: SleepWake[] = []
      for (let k = 0, n = r(0, 2); k < n; k++) {
        const s = nextAt(r(60, 300) + k * 10)
        wakes.push({ start: s.toISOString(), end: plus(s, r(5, 20)).toISOString() })
      }
      wakes.sort((a, b) => a.start.localeCompare(b.start))
      sleeps.push({ start: bed, end, truth: 'noche', wakes })
      days.push({ date, wake, bed })
      wake = end
    }
    // Hoy puede levantarse a otra hora (se mueve la última noche).
    if (next === today && opts.todayWake != null) {
      const last = sleeps[sleeps.length - 1]
      last.end = nextAt(opts.todayWake)
      last.wakes = last.wakes.filter((w) => w.end! < last.end.toISOString())
      wake = last.end
    }
  }
  return { name, today, ageDays: AGES[name], sleeps: sleeps.sort((a, b) => a.start.getTime() - b.start.getTime()), days }
}

/**
 * Lo apuntado a una hora: los sueños que ya habían empezado, y el que sigue sin terminar, en marcha. El `kind` es el
 * que guarda la app (la regla de la hora, D20), no el de verdad.
 */
export function sleepsAsOf(p: SleepProfile, now: Date, childId = 'c'): Entry<'sleep'>[] {
  return p.sleeps
    .filter((s) => s.start < now)
    .map((s, i) => {
      const end = s.end <= now ? s.end : null
      const wakes = s.wakes.filter((w) => new Date(w.start) < now).map((w) => (w.end && new Date(w.end) > now ? { ...w, end: null } : w))
      return {
        id: `${p.name}-${i}`,
        type: 'sleep',
        childId,
        parentId: null,
        date: toIsoDate(s.start),
        time: toIsoTime(s.start),
        data: { start: s.start.toISOString(), end: end ? end.toISOString() : null, kind: classifySleep(s.start, end), wakes },
        createdAt: s.start.toISOString(),
        updatedAt: s.start.toISOString(),
        deletedAt: null,
        hlc: '',
        device: 'demo',
      } as Entry<'sleep'>
    })
}

/** Lo que es de verdad cada sueño apuntado, por su id (los mismos ids que `sleepsAsOf`). */
export function truthById(p: SleepProfile): Map<string, 'noche' | 'siesta'> {
  return new Map(p.sleeps.map((s, i) => [`${p.name}-${i}`, s.truth]))
}
