import { describe, expect, it } from 'vitest'
import { dailyDays, dateOfDay, dayOfLife, nextDaily } from './daily'
import type { Entry } from './types'

const BIRTH = '2026-10-14'
const daily = (day: number, files = ['f']): Entry<'daily'> => ({ id: `d${day}`, type: 'daily', childId: 'c', parentId: null, date: dateOfDay(BIRTH, day), time: null, data: { day, files }, createdAt: '', updatedAt: `2026-10-${String(13 + day).padStart(2, '0')}`, deletedAt: null, hlc: '', device: 'd' })

describe('Su primer mes, día a día', () => {
  it('el día que nace es el día 1', () => {
    expect(dayOfLife(BIRTH, BIRTH)).toBe(1)
    expect(dayOfLife(BIRTH, '2026-10-16')).toBe(3)
    expect(dateOfDay(BIRTH, 30)).toBe('2026-11-12')
  })

  it('en Hoy pide la foto del día mientras falte, solo el primer mes', () => {
    expect(nextDaily(BIRTH, '2026-10-16', [daily(1)])?.title).toBe('Su foto del día 3')
    expect(nextDaily(BIRTH, '2026-10-16', [daily(1)])?.detail).toBe('Su primer mes, día a día · 1 de 30')
    expect(nextDaily(BIRTH, '2026-10-16', [daily(3)])).toBeNull()
    expect(nextDaily(BIRTH, '2026-11-13', [])).toBeNull()
    expect(nextDaily(BIRTH, '2026-10-13', [])).toBeNull()
  })

  it('un día sin fotos no cuenta', () => {
    expect(dailyDays([daily(2, [])]).size).toBe(0)
  })
})
