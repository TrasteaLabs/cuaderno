import { describe, expect, it } from 'vitest'
import { closeWakeAt, continuesSleep, currentSleepDay, dropsLater, finishAt, finishLeftOpen, nightEve, openWakeAt, placeClock, startAt, wakesProblem, wasFed } from './sleepEdit'
import type { Entry, SleepData } from './types'

const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', extra: Partial<SleepData> = {}) =>
  ({ id: `s${s.getTime()}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes: [], ...extra } }) as Entry<'sleep'>

describe('Colocar una hora de reloj', () => {
  it('es la última vez que fue esa hora', () => {
    expect(placeClock('23:55', at(20, 0, 10))).toEqual(at(19, 23, 55))
    expect(placeClock('13:35', at(20, 16, 57))).toEqual(at(20, 13, 35))
    // Un minuto de margen hacia delante: no salta a ayer.
    expect(placeClock('16:58', at(20, 16, 57))).toEqual(at(20, 16, 58))
  })
})

describe('Despertares dentro de un sueño en marcha', () => {
  it('se abre, se cierra con «ha tomado» y termina la noche', () => {
    let d = mk(at(19, 20, 30), null, 'noche').data
    d = openWakeAt(d, at(20, 2, 10))
    expect(wakesProblem(d, at(20, 2, 20))).toBeNull()
    d = closeWakeAt(d, at(20, 2, 40), true)
    expect(d.wakes).toHaveLength(1)
    expect(wasFed(d.wakes![0])).toBe(true)
    d = closeWakeAt(openWakeAt(d, at(20, 5)), at(20, 5, 20), false)
    expect(wasFed(d.wakes![1])).toBe(false)
    d = finishAt(d, at(20, 7, 15))
    expect(d.end).toBe(at(20, 7, 15).toISOString())
    expect(d.kind).toBe('noche')
    expect(d.wakes).toHaveLength(2)
  })

  it('terminar estando despierta quita el despertar abierto', () => {
    const d = finishAt(openWakeAt(mk(at(19, 20, 30), null, 'noche').data, at(20, 6, 50)), at(20, 6, 50))
    expect(d.wakes).toHaveLength(0)
    expect(d.end).toBe(at(20, 6, 50).toISOString())
  })

  it('«ha tomado» respeta lo que ya hubiera (consuelo de antes)', () => {
    const d = mk(at(19, 20, 30), null, 'noche', { wakes: [{ start: at(20, 1).toISOString(), end: null, what: ['consuelo'] }] }).data
    expect(closeWakeAt(d, at(20, 1, 30), true).wakes![0].what).toEqual(['consuelo', 'toma'])
  })

  it('dice lo que no cuadra', () => {
    const base = mk(at(19, 20, 30), at(20, 7), 'noche').data
    expect(wakesProblem({ ...base, wakes: [{ start: at(19, 19).toISOString(), end: at(19, 19, 30).toISOString() }] })).toMatch(/antes de dormirse/)
    expect(wakesProblem({ ...base, wakes: [{ start: at(20, 2).toISOString(), end: at(20, 1).toISOString() }] })).toMatch(/va antes/)
    expect(
      wakesProblem({ ...base, wakes: [{ start: at(20, 2).toISOString(), end: at(20, 3).toISOString() }, { start: at(20, 2, 30).toISOString(), end: at(20, 4).toISOString() }] }),
    ).toMatch(/se solapan/)
  })

  it('cambiar la hora de dormirse vuelve a decidir noche o siesta', () => {
    expect(startAt(mk(at(20, 13), null, 'siesta').data, at(20, 20, 30)).kind).toBe('noche')
  })
})

describe('A qué día pertenece ahora (D52)', () => {
  it('con la noche en marcha de madrugada, al día en que la acostaron', () => {
    expect(currentSleepDay([mk(at(19, 20, 30), null, 'noche')], at(20, 3))).toBe('2027-03-19')
    expect(currentSleepDay([mk(at(20, 0, 30), null, 'noche')], at(20, 3))).toBe('2027-03-19')
  })

  it('ya levantada, al día nuevo; de madrugada sin nada apuntado, al de ayer', () => {
    expect(currentSleepDay([mk(at(19, 20, 30), at(20, 7), 'noche')], at(20, 9))).toBe('2027-03-20')
    expect(currentSleepDay([mk(at(19, 20, 30), at(20, 4, 30), 'noche')], at(20, 4, 45))).toBe('2027-03-20')
    expect(currentSleepDay([], at(20, 3))).toBe('2027-03-19')
  })

  it('una noche que empieza pasada la medianoche es de la víspera', () => {
    expect(nightEve(at(20, 0, 30))).toBe('2027-03-19')
    expect(nightEve(at(20, 21))).toBe('2027-03-20')
  })
})

describe('El sueño que se dejó abierto al despertarse (D115)', () => {
  const open = (h: number) => mk(at(19, 21), null, 'noche', { wakes: [{ start: at(20, h).toISOString(), end: null }] })
  it('se cierra a la hora de ese despertar, y solo si lo nuevo empieza después', () => {
    const night = open(7)
    expect(finishLeftOpen([night], at(20, 9))).toMatchObject({ entry: night, data: { end: at(20, 7).toISOString(), wakes: [] } })
    expect(finishLeftOpen([night], at(20, 6))).toBeNull()
    expect(finishLeftOpen([mk(at(19, 21), null, 'noche')], at(20, 9))).toBeNull()
    expect(finishLeftOpen([mk(at(19, 21), at(20, 7), 'noche')], at(20, 9))).toBeNull()
  })

  it('dormirse otra vez de madrugada sigue la misma noche; a media mañana o por la noche, no', () => {
    const night = open(3)
    expect(continuesSleep([night], at(20, 3, 30))).toBe(night)
    expect(continuesSleep([open(7)], at(20, 9, 30))).toBeNull()
    expect(continuesSleep([open(7)], at(20, 21))).toBeNull()
  })

  it('terminarlo antes de un despertar ya cerrado quita lo que durmió después', () => {
    const d = mk(at(19, 21), at(20, 11), 'noche', { wakes: [{ start: at(20, 7).toISOString(), end: at(20, 9, 30).toISOString() }] }).data
    expect(dropsLater(d, at(20, 7))).toBe(true)
    expect(dropsLater(d, at(20, 10, 45))).toBe(false)
  })
})
