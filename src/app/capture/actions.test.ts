import { describe, expect, it } from 'vitest'
import { CAPTURE_ACTIONS, captureSub } from './actions'

const at = (ageMonths: number, born = true) => ({ born, ageMonths, day: '2027-01-03' })

describe('Los textos de «+»', () => {
  it('la foto del mes dice cuál toca, con su concordancia', () => {
    expect(captureSub(CAPTURE_ACTIONS.monthly, at(0))).toBe('La de sus primeros días')
    expect(captureSub(CAPTURE_ACTIONS.monthly, at(1))).toBe('La de su primer mes, con el encuadre del mes anterior')
    expect(captureSub(CAPTURE_ACTIONS.monthly, at(2))).toBe('La de sus 2 meses, con el encuadre del mes anterior')
    expect(captureSub(CAPTURE_ACTIONS.monthly, at(27))).toBe('La de sus 2 años y 3 meses, con el encuadre del mes anterior')
    expect(captureSub(CAPTURE_ACTIONS.monthly, at(0, false))).toBeUndefined()
  })

  it('la medida, según la edad: la longitud y la cabeza hasta los 2 años, la talla después', () => {
    expect(captureSub(CAPTURE_ACTIONS.measurement, at(8))).toBe('Peso, longitud, perímetro craneal')
    expect(captureSub(CAPTURE_ACTIONS.measurement, at(30))).toBe('Peso y talla')
  })

  it('el sueño pasado no lleva el mismo icono que el interruptor', () => expect(CAPTURE_ACTIONS['past-sleep'].icon).not.toBe(CAPTURE_ACTIONS.sleep.icon))
})
