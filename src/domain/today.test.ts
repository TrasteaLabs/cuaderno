import { describe, expect, it } from 'vitest'
import { todayBlocks, weekWindow, type TodayFacts } from './today'

const base: TodayFacts = { born: true, ageDays: 69, day: '2027-01-03', lastSleepDate: '2027-01-02', sleepRunning: false, activeMeds: 0, pending: 0, upcoming: 2, weekPhotos: 3, hasPast: false, developmentIdea: true, ideas: 1, total: 400 }

describe('Hoy por etapas (01 §4)', () => {
  it('a los 2 meses, con sueño ayer: el sueño destacado y la semana después de lo próximo', () =>
    expect(todayBlocks(base)).toEqual(['sleep', 'upcoming', 'week', 'development', 'ideas']))
  it('a los 2 años sin sueño en 40 días: la semana destacada, el sueño en una fila y «Tal día como hoy»', () =>
    expect(todayBlocks({ ...base, ageDays: 730, lastSleepDate: '2026-11-24', hasPast: true, upcoming: 1 })).toEqual(['week', 'upcoming', 'sleep-row', 'past', 'development', 'ideas']))
  it('a los 2 años con el cronómetro en marcha, el sueño vuelve a ser el destacado', () =>
    expect(todayBlocks({ ...base, ageDays: 730, lastSleepDate: '2026-11-24', sleepRunning: true })[0]).toBe('sleep'))
  it('recién nacida sin nada apuntado: el sueño destacado los diez primeros días', () =>
    expect(todayBlocks({ ...base, ageDays: 3, lastSleepDate: null, weekPhotos: 0, upcoming: 0, developmentIdea: false, ideas: 0, total: 1 })).toEqual(['sleep', 'first-steps']))
  it('a los 8 meses con medicación: la medicación antes que el sueño', () =>
    expect(todayBlocks({ ...base, ageDays: 245, activeMeds: 1 }).slice(0, 2)).toEqual(['medication', 'sleep']))
  it('a los 15 meses, sin fotos esta semana y sin sueño en 12 días: solo la fila del sueño', () =>
    expect(todayBlocks({ ...base, ageDays: 460, lastSleepDate: '2026-12-22', weekPhotos: 0 })).toEqual(['upcoming', 'sleep-row', 'development', 'ideas']))
  it('pasados los 3 años sin sueño, ni fila', () =>
    expect(todayBlocks({ ...base, ageDays: 1200, lastSleepDate: null })).not.toContain('sleep-row'))
  it('con el cuaderno casi vacío y más de 10 días, solo «Apuntar lo primero» (no tres «aún no…» delante)', () =>
    expect(todayBlocks({ ...base, ageDays: 40, lastSleepDate: null, weekPhotos: 0, total: 1 })).toEqual(['first-steps']))
  it('recién nacida con el cuaderno casi vacío: el sueño y «Apuntar lo primero», aunque haya algo próximo', () =>
    expect(todayBlocks({ ...base, ageDays: 3, lastSleepDate: null, weekPhotos: 0, upcoming: 2, total: 1 })).toEqual(['sleep', 'first-steps']))
  // Encargo 004 (H2): sin la barra, Hoy es el único sitio que enseña el sueño en curso: sale siempre.
  it('con el cronómetro en marcha y el cuaderno casi vacío, el sueño sale aunque pasen los diez primeros días', () =>
    expect(todayBlocks({ ...base, ageDays: 40, lastSleepDate: null, weekPhotos: 0, total: 1, sleepRunning: true })).toContain('sleep'))
  it('antes de nacer', () =>
    expect(todayBlocks({ ...base, born: false, ageDays: -20, upcoming: 1, total: 1 })).toEqual(['expecting', 'upcoming', 'ideas', 'first-steps']))
  it('la ventana de la semana son 7 días contando hoy', () =>
    expect(weekWindow('2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' }))
})
