import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { calendarDay, sleepRhythm } from './sleepRhythm'
import { dayArc, nextSleep } from './sleepArc'
import { sleepDayDetail } from './sleepDay'
import { widgetSnapshot } from './sleepWidget'
import { sleepProfile, sleepsAsOf, truthById, SLEEP_PROFILES, type SleepProfile } from '../dev/sleepProfiles'
import type { Entry } from './types'

/**
 * Lo que propone el sueño, coherente (encargo 025, D111), sobre cuatro niños inventados con semilla fija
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
  return { arc, next: nextSleep(arc, now), sessions }
}

/** Las horas del día que se recorren: de 07:00 a 22:00, cada media hora. */
const HOURS = Array.from({ length: 31 }, (_, i) => 7 * 60 + i * 30)
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

describe.each(SLEEP_PROFILES)('El perfil «%s», de hora en hora', (name) => {
  const p = sleepProfile(name)
  const truth = p.sleeps.filter((s) => s.start.getTime() >= at(p.today, 0).getTime())
  const bed = p.days.find((d) => d.date === p.today)!.bed

  it('nunca propone un rango ancho: como mucho 45 min o el 40 % de lo que suele estar despierta', () => {
    for (const m of HOURS) {
      const now = at(p.today, 0, m)
      const { arc, next } = look(p, now)
      if (!next) continue
      const e = arc.expected[0]
      const width = (e.startHi - e.startLo) / MIN
      expect(width, `${name} a las ${hm(m)}`).toBeLessThanOrEqual(Math.max(45, 0.4 * arc.proposal!.awake.mid))
      expect(next.hi - next.lo, `${name} a las ${hm(m)}`).toBeLessThanOrEqual(90)
    }
  })

  it('dice algo casi todo el día: con ella despierta, propone en al menos la mitad de las horas', () => {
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
    expect(said / awake, name).toBeGreaterThanOrEqual(0.5)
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

  it('lo sombreado, la cuenta atrás y la foto del widget dicen la misma hora', () => {
    let seen = 0
    for (const m of HOURS) {
      const now = at(p.today, 0, m)
      const { arc, next, sessions } = look(p, now)
      const snap = widgetSnapshot(sessions, child(p), 'always', now)
      if (!next) {
        expect(arc.expected, `${name} a las ${hm(m)}`).toEqual([])
        if (!snap.sleep) expect(snap.expected, `${name} a las ${hm(m)}`).toEqual([])
        continue
      }
      seen++
      expect(arc.expected).toHaveLength(1)
      const e = arc.expected[0]
      expect(next.hi).toBe(Math.round((e.startHi - now.getTime()) / MIN / 5) * 5)
      expect(snap.expected).toEqual([{ kind: next.kind, lo: e.startLo, hi: e.startHi }])
    }
    expect(seen).toBeGreaterThan(0)
  })

  it('cada sueño se llama igual que lo diría quien lo mira, en «Su día», el arco y la franja', () => {
    const now = at(p.today, 23, 59)
    const sessions = sleepsAsOf(p, now)
    const real = truthById(p)
    for (const d of p.days.slice(1, -1)) {
      const detail = sleepDayDetail(sessions, d.date, p.ageDays, now)
      for (const n of detail.naps) expect(real.get(n.id), `${name} ${d.date} siesta de las ${n.data.start}`).toBe('siesta')
      for (const n of detail.nights) expect(real.get(n.id), `${name} ${d.date} noche de las ${n.data.start}`).toBe('noche')
      for (const i of dayArc(sessions, d.date, p.ageDays, now).items) expect(i.kind, `${name} ${d.date} arco`).toBe(real.get(i.id))
      for (const s of calendarDay(sessions, d.date, now).segments) expect(s.kind, `${name} ${d.date} franja`).toBe(real.get(s.id))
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
  it('a la misma hora, si se levantó una hora antes, la siesta viene antes', () => {
    const early = sleepProfile('ano-y-medio', { todayWake: 6 * 60 + 15 })
    const late = sleepProfile('ano-y-medio', { todayWake: 7 * 60 + 45 })
    const now = at(early.today, 10, 30)
    const a = look(early, now).next
    const b = look(late, now).next
    expect(a?.kind).toBe('siesta')
    expect(b?.kind).toBe('siesta')
    expect(b!.lo - a!.lo).toBeGreaterThanOrEqual(45)
  })

  it('en el niño de una siesta fija, cae sobre su siesta de verdad', () => {
    const p = sleepProfile('ano-y-medio')
    const now = at(p.today, 10)
    const { arc, next } = look(p, now)
    expect(next?.kind).toBe('siesta')
    const real = p.sleeps.find((s) => s.truth === 'siesta' && s.start > now)!
    expect(real.start.getTime()).toBeGreaterThanOrEqual(arc.expected[0].startLo - 30 * MIN)
    expect(real.start.getTime()).toBeLessThanOrEqual(arc.expected[0].startHi + 30 * MIN)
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
    expect(nextSleep(dayArc(sleepsAsOf(p, now), p.today, 40, now), now)).toBeNull()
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
    expect(arc.expected).toEqual([])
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
