import { describe, expect, it } from 'vitest'
import { ageAt, formatAge, formatAgeShort, formatExpected, monthBirthday, monthProgress } from './age'
import { addMonths, fullMonths } from './dates'

describe('fechas', () => {
  it('suma meses respetando el fin de mes', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonths('2026-12-15', 2)).toBe('2027-02-15')
  })

  it('cuenta meses completos', () => {
    expect(fullMonths('2026-01-31', '2026-02-27')).toBe(0)
    expect(fullMonths('2026-01-31', '2026-02-28')).toBe(1)
    expect(fullMonths('2026-03-10', '2027-03-09')).toBe(11)
    expect(fullMonths('2026-03-10', '2027-03-10')).toBe(12)
  })
})

describe('edad', () => {
  const birth = '2026-03-10'
  it('se expresa como se diría en voz alta', () => {
    expect(formatAge(birth, '2026-03-01')).toBe('Nace en 9 días')
    expect(formatAge(birth, '2026-03-10')).toBe('Primeros días')
    expect(formatAge(birth, '2026-03-11')).toBe('1 día')
    expect(formatAge(birth, '2026-03-17')).toBe('1 semana')
    expect(formatAge(birth, '2026-03-26')).toBe('2 semanas y 2 días')
    expect(formatAge(birth, '2026-05-10')).toBe('2 meses')
    expect(formatAge(birth, '2026-08-22')).toBe('5 meses y 12 días')
    expect(formatAge(birth, '2028-06-10')).toBe('2 años y 3 meses')
    expect(formatAge(birth, '2029-03-10')).toBe('3 años')
  })

  it('formato corto', () => {
    expect(formatAgeShort(birth, '2026-03-20')).toBe('10 d')
    expect(formatAgeShort(birth, '2026-04-10')).toBe('4 sem')
    expect(formatAgeShort(birth, '2026-08-22')).toBe('5 m')
    expect(formatAgeShort(birth, '2028-06-10')).toBe('2 a 3 m')
  })

  it('cumplemés', () => {
    expect(monthBirthday('2026-01-31', 1)).toBe('2026-02-28')
    expect(ageAt('2026-01-31', '2026-03-02').daysIntoMonth).toBe(2)
  })
})

describe('antes de nacer', () => {
  it('cuenta atrás hasta la fecha prevista', () => {
    expect(formatExpected('2026-10-26', '2026-10-08')).toBe('Nace en 18 días')
    expect(formatExpected('2026-10-26', '2026-10-25')).toBe('Fecha prevista: mañana')
    expect(formatExpected('2026-10-26', '2026-10-26')).toBe('Hoy es la fecha prevista')
    expect(formatExpected('2026-10-26', '2026-10-28')).toBe('La fecha prevista fue hace 2 días')
    expect(formatExpected('2026-10-26', '2026-06-01')).toBe('Nace en unas 21 semanas')
  })
})

describe('monthProgress (el anillo de su foto, encargo 001)', () => {
  it('el día del cumplemés da 0 y la víspera casi 1', () => {
    expect(monthProgress('2026-10-14', '2026-11-14')).toBe(0)
    expect(monthProgress('2026-10-14', '2026-10-14')).toBe(0)
    const eve = monthProgress('2026-10-14', '2026-11-13')
    expect(eve).toBeCloseTo(30 / 31, 5)
    expect(eve).toBeLessThan(1)
  })

  it('cuenta con meses de 28 a 31 días', () => {
    // 14 oct → 14 nov: 31 días.
    expect(monthProgress('2026-10-14', '2026-10-29')).toBeCloseTo(15 / 31, 5)
    // 14 nov → 14 dic: 30 días.
    expect(monthProgress('2026-10-14', '2026-11-29')).toBeCloseTo(15 / 30, 5)
    // 14 feb → 14 mar de 2027: 28 días.
    expect(monthProgress('2026-10-14', '2027-02-28')).toBeCloseTo(14 / 28, 5)
    // 14 feb → 14 mar de 2028 (bisiesto): 29 días.
    expect(monthProgress('2027-10-14', '2028-02-28')).toBeCloseTo(14 / 29, 5)
  })

  it('del 31 de enero al 28 o al 29 de febrero', () => {
    // Nacida un 31 de enero: cumple el mes el 28 de febrero (o el 29 en bisiesto).
    expect(monthProgress('2027-01-31', '2027-02-27')).toBeCloseTo(27 / 28, 5)
    expect(monthProgress('2027-01-31', '2027-02-28')).toBe(0)
    expect(monthProgress('2028-01-31', '2028-02-28')).toBeCloseTo(28 / 29, 5)
    expect(monthProgress('2028-01-31', '2028-02-29')).toBe(0)
    // Y de ahí al 31 de marzo: 31 días desde el 28 de febrero.
    expect(monthProgress('2027-01-31', '2027-03-15')).toBeCloseTo(15 / 31, 5)
  })

  it('antes de nacer no avanza', () => {
    expect(monthProgress('2026-10-26', '2026-10-01')).toBe(0)
  })
})
