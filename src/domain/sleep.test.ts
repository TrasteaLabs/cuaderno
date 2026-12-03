import { describe, expect, it } from 'vitest'
import { awakeGaps, classifySleep, minutesWithinDay, sleepToday, awakeRangeNow, awakeIntervals, sleepConflict } from './sleep'
import type { Entry } from './types'
import { sleepDays } from './sleepDay'

const s = (start: string, end: string | null, kind: 'siesta' | 'noche' = 'siesta') =>
  ({ id: start, type: 'sleep', data: { start: new Date(start).toISOString(), end: end ? new Date(end).toISOString() : null, kind } }) as unknown as Entry<'sleep'>

describe('sueño', () => {
  it('distingue siesta y noche por la hora', () => {
    expect(classifySleep(new Date(2026, 9, 8, 21, 0))).toBe('noche')
    expect(classifySleep(new Date(2026, 9, 8, 13, 0))).toBe('siesta')
    expect(classifySleep(new Date(2026, 9, 8, 4, 0))).toBe('noche')
    // Siesta corta a última hora de la tarde: no es la noche.
    expect(classifySleep(new Date(2026, 9, 8, 19, 15), new Date(2026, 9, 8, 19, 55))).toBe('siesta')
    // Acostarse a las 19:30 y dormir horas: noche.
    expect(classifySleep(new Date(2026, 9, 8, 19, 30), new Date(2026, 9, 9, 6, 30))).toBe('noche')
  })

  it('agrupa por día de sueño (de 7:00 a 7:00) y la noche cuenta para el día en que empieza', () => {
    const days = sleepDays([s('2026-10-08T09:00', '2026-10-08T10:30'), s('2026-10-08T21:00', '2026-10-09T06:30', 'noche'), s('2026-10-09T10:00', '2026-10-09T11:00')])
    expect(days.map((d) => d.date)).toEqual(['2026-10-09', '2026-10-08'])
    const d8 = days[1]
    expect(d8.napMinutes).toBe(90)
    expect(d8.nightMinutes).toBe(570)
    expect(d8.totalMinutes).toBe(660)
  })

  it('reparte los minutos entre días naturales', () => {
    expect(minutesWithinDay(s('2026-10-08T22:00', '2026-10-09T02:00').data, '2026-10-08')).toBe(120)
  })

  it('calcula el tiempo despierta entre sueños, ignorando huecos raros', () => {
    const gaps = awakeGaps([s('2026-10-08T09:00', '2026-10-08T10:00'), s('2026-10-08T11:30', '2026-10-08T12:30'), s('2026-10-09T15:00', '2026-10-09T16:00')])
    expect(gaps).toEqual([90])
  })
})

describe('Sueño de hoy', () => {
  const at = (h: number, min = 0, dayOffset = 0) => new Date(2026, 10, 10 + dayOffset, h, min).toISOString()
  const s = (id: string, start: string, end: string | null, kind: 'siesta' | 'noche') => ({ id, type: 'sleep', data: { start, end, kind } }) as Entry<'sleep'>

  it('recorta la noche al día, cuenta siestas y sabe desde cuándo está despierta', () => {
    const now = new Date(2026, 10, 10, 15, 0)
    const r = sleepToday(
      [s('n', at(21, 0, -1), at(7, 0), 'noche'), s('a', at(10, 0), at(11, 30), 'siesta'), s('b', at(13, 0), at(14, 0), 'siesta')],
      '2026-11-10',
      now,
    )
    expect(r.segments.map((x) => [x.from, x.to])).toEqual([
      [0, 420],
      [600, 690],
      [780, 840],
    ])
    expect(r.totalMinutes).toBe(420 + 90 + 60)
    expect(r.naps).toBe(2)
    expect(r.lastNight?.id).toBe('n')
    expect(r.awakeSince?.getHours()).toBe(14)
    expect(r.running).toBeNull()
  })

  it('con el cronómetro en marcha, el tramo llega hasta ahora y no hay «despierta desde»', () => {
    const now = new Date(2026, 10, 10, 16, 30)
    const r = sleepToday([s('c', at(16, 0), null, 'siesta')], '2026-11-10', now)
    expect(r.running?.id).toBe('c')
    expect(r.segments[0]).toMatchObject({ from: 960, to: 990, running: true })
    expect(r.awakeSince).toBeNull()
  })
})

describe('Sueño de hoy · anoche', () => {
  it('«anoche» es la noche que terminó esta mañana, no la que empieza esta noche', () => {
    const at = (h: number, dayOffset = 0) => new Date(2026, 10, 10 + dayOffset, h, 0).toISOString()
    const e = (id: string, start: string, end: string | null) => ({ id, type: 'sleep', data: { start, end, kind: 'noche' } }) as Entry<'sleep'>
    const r = sleepToday([e('ayer', at(21, -1), at(7)), e('hoy', at(21), null)], '2026-11-10', new Date(2026, 10, 10, 21, 30))
    expect(r.lastNight?.id).toBe('ayer')
  })
})

describe('Su rango despierta', () => {
  const mk = (id: string, s: Date, e: Date) => ({ id, type: 'sleep', data: { start: s.toISOString(), end: e.toISOString(), kind: 'siesta' } }) as Entry<'sleep'>
  const d = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)

  it('da el rango de sus días a esa hora y no inventa con pocos datos', () => {
    const sessions: Entry<'sleep'>[] = []
    // 6 días: despierta a las 7:00, siesta a las 8:40-9:30 (1 h 40) más o menos
    for (let day = 2; day <= 7; day++) {
      sessions.push(mk(`n${day}`, d(day - 1, 21), d(day, 7)))
      sessions.push(mk(`s${day}`, d(day, 8, 30 + day * 2), d(day, 9, 30)))
    }
    const now = d(8, 8, 0)
    const r = awakeRangeNow(sessions, d(8, 7, 0), 120, now)
    expect(r).not.toBeNull()
    expect(r!.lo).toBe(94)
    expect(r!.hi).toBe(104)
    // Antes de las 8 semanas, nada
    expect(awakeRangeNow(sessions, d(8, 7, 0), 40, now)).toBeNull()
    // Con solo 3 días, nada
    expect(awakeRangeNow(sessions.slice(0, 6), d(8, 7, 0), 120, now)).toBeNull()
  })

  it('descarta huecos de más de 8 h (falta apuntar algo)', () => {
    const s = [mk('a', d(1, 9), d(1, 10)), mk('b', d(1, 19), d(1, 20))]
    expect(awakeIntervals(s)).toEqual([])
  })
})

describe('Lo que no puede ser al guardar un sueño', () => {
  const at = (h: number, m = 0) => new Date(2027, 2, 10, h, m)
  const mkS = (id: string, s: Date, e: Date | null, kind: 'siesta' | 'noche' = 'siesta') =>
    ({ id, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind } }) as Entry<'sleep'>
  const now = at(22, 40)
  const nap = mkS('a', at(11, 40), at(13, 5))

  it('acepta un sueño que empezó antes y sigue en marcha', () => {
    expect(sleepConflict({ start: at(20, 40).toISOString(), end: null }, [nap], null, now)).toBeNull()
  })
  it('no deja horas que aún no han llegado', () => {
    expect(sleepConflict({ start: at(23).toISOString(), end: null }, [], null, now)).toMatch(/Todavía no son las 23:00/)
    expect(sleepConflict({ start: at(21).toISOString(), end: at(23, 30).toISOString() }, [], null, now)).toMatch(/se despertó/)
  })
  it('no deja dos cronómetros en marcha, salvo el mismo', () => {
    const running = mkS('r', at(22, 33), null, 'noche')
    expect(sleepConflict({ start: at(20, 40).toISOString(), end: null }, [running], null, now)).toMatch(/Ya hay un sueño en marcha desde las 22:33/)
    expect(sleepConflict({ start: at(20, 40).toISOString(), end: null }, [running], 'r', now)).toBeNull()
  })
  it('no deja dos sueños a la vez', () => {
    expect(sleepConflict({ start: at(12).toISOString(), end: at(12, 30).toISOString() }, [nap], null, now)).toMatch(/Se solapa con la siesta de 11:40 a 13:05/)
    // Pegados no es solaparse.
    expect(sleepConflict({ start: at(13, 5).toISOString(), end: at(14).toISOString() }, [nap], null, now)).toBeNull()
  })
})
