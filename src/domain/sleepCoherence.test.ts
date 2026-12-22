import { describe, expect, it } from 'vitest'
import { addDays, toIsoDate } from './dates'
import { sleepRhythm } from './sleepRhythm'
import { dayArc } from './sleepArc'
import { sleepDayDetail } from './sleepDay'
import { dayStrip } from './sleepTrends'
import { widgetSnapshot } from './sleepWidget'
import { sleepProfile, sleepsAsOf, truthById, SLEEP_PROFILES, type SleepProfile } from '../dev/sleepProfiles'
import type { Entry } from './types'

/**
 * Lo que propone el sueño, coherente (encargos 025 y 029, D111 y D115), sobre cuatro niños inventados con semilla fija
 * (`src/dev/sleepProfiles.ts`), recorriendo el día de media hora en media hora.
 */

const MIN = 60_000
const at = (date: string, h: number, m = 0) => {
  const [y, mo, d] = date.split('-').map(Number)
  return new Date(y, mo - 1, d, h, m)
}
const child = (p: SleepProfile) => ({ id: 'c', type: 'child', data: { name: 'Prueba', born: true, birthDate: addDays(p.today, -p.ageDays) } }) as unknown as Entry<'child'>

function look(p: SleepProfile, now: Date, sessions = sleepsAsOf(p, now)) {
  const arc = dayArc(sessions, p.today, p.ageDays, now)
  return { arc, next: arc.proposal, sessions }
}

/** Las horas del día que se recorren: de 07:00 a 22:00, cada media hora. */
const HOURS = Array.from({ length: 31 }, (_, i) => 7 * 60 + i * 30)
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

describe.each(SLEEP_PROFILES)('El perfil «%s», de hora en hora', (name) => {
  const p = sleepProfile(name)
  const truth = p.sleeps.filter((s) => s.start.getTime() >= at(p.today, 0).getTime())
  const bed = p.days.find((d) => d.date === p.today)!.bed

  it('nunca propone un rango ancho: como mucho hora y media, y a los 5 minutos', () => {
    for (const m of HOURS) {
      const now = at(p.today, 0, m)
      const { next } = look(p, now)
      if (!next) continue
      expect((next.hi - next.lo) / MIN, `${name} a las ${hm(m)}`).toBeLessThanOrEqual(90)
      expect([next.lo % (5 * MIN), next.hi % (5 * MIN)]).toEqual([0, 0])
    }
  })

  it('dice algo casi todo el día: sin dormir, propone en al menos tres de cada cuatro horas', () => {
    let awake = 0
    let said = 0
    for (const m of HOURS) {
      const now = at(p.today, 0, m)
      if (now >= bed) continue
      const { arc, next } = look(p, now)
      if (arc.items.some((i) => i.running)) continue
      awake++
      if (next) said++
    }
    expect(said / awake, name).toBeGreaterThanOrEqual(0.75)
  })

  it('nunca dice «Noche en» a media mañana ni con siestas de día por delante', () => {
    for (const m of HOURS) {
      const now = at(p.today, 0, m)
      const { next } = look(p, now)
      if (next?.kind !== 'noche') continue
      expect(m, `${name} a las ${hm(m)}`).toBeGreaterThanOrEqual(15 * 60)
      // Las siestas que quedan de verdad hasta acostarse: como mucho la de última hora de la tarde.
      const left = truth.filter((s) => s.truth === 'siesta' && s.start > now && s.start < bed)
      expect(left.filter((s) => s.start.getHours() < 18).length, `${name} a las ${hm(m)}`).toBe(0)
    }
  })

  it('lo sombreado y la foto del widget dicen la misma hora', () => {
    let seen = 0
    for (const m of HOURS) {
      const now = at(p.today, 0, m)
      const { arc, next, sessions } = look(p, now)
      const snap = widgetSnapshot(sessions, child(p), 'always', now)
      if (!next) {
        expect(snap.expected, `${name} a las ${hm(m)}`).toEqual([])
        continue
      }
      seen++
      expect(snap.expected).toEqual([{ kind: next.kind, lo: next.lo, hi: next.hi }])
      expect(arc.end, `${name} a las ${hm(m)}`).toBeGreaterThanOrEqual(next.hi)
    }
    expect(seen).toBeGreaterThan(0)
  })

  it('cada sueño se llama igual que lo diría quien lo mira, en el Día, el arco y la Semana', () => {
    const now = at(p.today, 23, 59)
    const sessions = sleepsAsOf(p, now)
    const real = truthById(p)
    for (const d of p.days.slice(1, -1)) {
      const detail = sleepDayDetail(sessions, d.date, p.ageDays, now)
      for (const n of detail.naps) expect(real.get(n.id), `${name} ${d.date} siesta de las ${n.data.start}`).toBe('siesta')
      for (const n of detail.nights) expect(real.get(n.id), `${name} ${d.date} noche de las ${n.data.start}`).toBe('noche')
      for (const i of dayArc(sessions, d.date, p.ageDays, now).items) expect(i.kind, `${name} ${d.date} arco`).toBe(real.get(i.id))
      for (const s of dayStrip(sessions, d.date, now)) expect(s.kind, `${name} ${d.date} semana`).toBe(real.get(s.id))
    }
  })

  it('su hora de dormirse y de despertarse caen dentro de lo que hace', () => {
    const now = at(p.today, 6)
    const r = sleepRhythm(sleepsAsOf(p, now), p.today, p.ageDays, now)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const recent = p.days.filter((d) => d.date >= addDays(p.today, -14) && d.date < p.today)
    const beds = recent.map((d) => (d.bed.getTime() - at(d.date, 12).getTime()) / MIN)
    const wakes = recent.slice(1).map((d) => d.wake.getHours() * 60 + d.wake.getMinutes())
    expect(r.rhythm.bedtime!.lo).toBeGreaterThanOrEqual(Math.min(...beds))
    expect(r.rhythm.bedtime!.hi).toBeLessThanOrEqual(Math.max(...beds))
    expect(r.rhythm.wake!.lo).toBeGreaterThanOrEqual(Math.min(...wakes))
    expect(r.rhythm.wake!.hi).toBeLessThanOrEqual(Math.max(...wakes))
  })
})

describe('Noche y siesta, mirando el día (dos meses)', () => {
  const p = sleepProfile('dos-meses')
  const now = at(p.today, 23, 59)
  const sessions = sleepsAsOf(p, now)
  const real = truthById(p)
  const kindIn = (id: string) => {
    for (const d of p.days) {
      const detail = sleepDayDetail(sessions, d.date, p.ageDays, now)
      if (detail.naps.some((n) => n.id === id)) return 'siesta'
      if (detail.nights.some((n) => n.id === id)) return 'noche'
    }
    return null
  }

  it('el trozo de la noche que empieza a las 05:xx es noche', () => {
    const early = sessions.filter((s) => new Date(s.data.start).getHours() === 5)
    expect(early.length).toBeGreaterThan(5)
    for (const s of early) {
      expect(real.get(s.id)).toBe('noche')
      expect(kindIn(s.id), s.data.start).toBe('noche')
    }
  })

  it('la siesta de última hora de la tarde es siesta', () => {
    const late = sessions.filter((s) => new Date(s.data.start).getHours() >= 19 && real.get(s.id) === 'siesta')
    expect(late.length).toBeGreaterThan(2)
    for (const s of late) expect(kindIn(s.id), s.data.start).toBe('siesta')
  })
})

describe('Lo que propone sale del rato despierta', () => {
  it('no salta de un día a otro: con un día más de datos y todo igual, la hora se mueve poco', () => {
    const p = sleepProfile('cinco-meses')
    const now = at(p.today, 23, 59)
    const all = sleepsAsOf(p, now)
    // A cada hora de despertarse de la última semana, con y sin el día más antiguo de los que cuentan.
    for (const nap of p.sleeps.filter((s) => s.truth === 'siesta' && s.end.getTime() > at(addDays(p.today, -6), 0).getTime())) {
      const t = new Date(nap.end.getTime() + 10 * MIN)
      const known = all.filter((s) => new Date(s.data.end!) <= t)
      const date = toIsoDate(t)
      const one = dayArc(known, date, p.ageDays, t).proposal
      const less = dayArc(known.filter((s) => s.data.start > at(addDays(date, -13), 0).toISOString()), date, p.ageDays, t).proposal
      if (!one || !less || one.kind !== less.kind) continue
      expect(Math.abs(one.lo - less.lo) / MIN, `${date} ${t.toTimeString().slice(0, 5)}`).toBeLessThanOrEqual(20)
    }
  })

  const wokeAt = (name: (typeof SLEEP_PROFILES)[number], wake: number, now: number) => {
    const p = sleepProfile(name, { todayWake: wake })
    const { next } = look(p, at(p.today, 0, now))
    expect(next?.kind).toBe('siesta')
    return next!
  }

  it('con varias siestas, si se levantó una hora antes, la primera viene antes', () => {
    const shift = wokeAt('cinco-meses', 7 * 60 + 15, 7 * 60 + 30).lo - wokeAt('cinco-meses', 6 * 60 + 15, 7 * 60 + 30).lo
    expect(shift / MIN).toBeGreaterThanOrEqual(45)
  })

  it('con una sola siesta a hora fija, la hora no cambia porque se levante antes (D115)', () => {
    const shift = wokeAt('ano-y-medio', 7 * 60 + 45, 10 * 60 + 30).lo - wokeAt('ano-y-medio', 6 * 60 + 15, 10 * 60 + 30).lo
    expect(Math.abs(shift / MIN)).toBeLessThanOrEqual(20)
  })

  it('en el niño de una siesta fija, cae sobre su siesta de verdad', () => {
    const p = sleepProfile('ano-y-medio')
    const now = at(p.today, 10)
    const { next } = look(p, now)
    expect(next?.kind).toBe('siesta')
    const real = p.sleeps.find((s) => s.truth === 'siesta' && s.start > now)!
    expect(real.start.getTime()).toBeGreaterThanOrEqual(next!.lo - 30 * MIN)
    expect(real.start.getTime()).toBeLessThanOrEqual(next!.hi + 30 * MIN)
  })

  it('en el de dos siestas fijas, tras la segunda propone la noche', () => {
    const p = sleepProfile('diez-meses')
    const nap2 = p.sleeps.filter((s) => s.truth === 'siesta' && s.start.getTime() > at(p.today, 12).getTime())[0]
    const now = new Date(nap2.end.getTime() + 60 * MIN)
    const { next } = look(p, now)
    expect(next?.kind).toBe('noche')
  })
})

describe('Cuándo calla', () => {
  const p = sleepProfile('diez-meses')

  it('pasado el rango, no dice nada', () => {
    // Se levantó y no se ha apuntado la siesta: a las 13:00 ya ha pasado la hora.
    const wake = p.days.find((d) => d.date === p.today)!.wake
    const now = at(p.today, 13)
    const sessions = sleepsAsOf(p, now).filter((s) => new Date(s.data.start) < wake)
    expect(look(p, now, sessions).next).toBeNull()
  })

  it('antes de las 8 semanas o sin días suficientes, no dice nada', () => {
    const now = at(p.today, 10)
    expect(dayArc(sleepsAsOf(p, now), p.today, 40, now).proposal).toBeNull()
    const few = sleepsAsOf(p, now).filter((s) => new Date(s.data.start) >= at(addDays(p.today, -3), 0))
    expect(look(p, now, few).next).toBeNull()
  })

  it('sin nada apuntado hoy (más de 8 h despierta), no dice nada', () => {
    const now = at(p.today, 10)
    const sessions = sleepsAsOf(p, at(addDays(p.today, -1), 17))
    expect(look(p, now, sessions).next).toBeNull()
  })

  it('con un sueño en marcha no hay nada sombreado ni hora siguiente en la foto', () => {
    const nap = p.sleeps.find((s) => s.truth === 'siesta' && s.start > at(p.today, 0))!
    const now = new Date(nap.start.getTime() + 20 * MIN)
    const { arc, sessions } = look(p, now)
    expect(arc.items.some((i) => i.running)).toBe(true)
    expect(arc.proposal).toBeNull()
    expect(widgetSnapshot(sessions, child(p), 'always', now).expected).toEqual([])
  })

  it('un día con dos registros que se pisan no cuenta (D100)', () => {
    const now = at(p.today, 8, 30)
    const sessions = sleepsAsOf(p, now)
    // El mismo sueño apuntado dos veces, en todos los días de antes: ningún día cuenta.
    const twins = sessions
      .filter((s) => s.data.end && new Date(s.data.start) < at(p.today, 0))
      .map((s) => ({ ...s, id: `${s.id}-otra`, data: { ...s.data, start: new Date(new Date(s.data.start).getTime() + 5 * MIN).toISOString() } }))
    expect(look(p, now).next).not.toBeNull()
    expect(look(p, now, [...sessions, ...twins]).next).toBeNull()
  })
})
