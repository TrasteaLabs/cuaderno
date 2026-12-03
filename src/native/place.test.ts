import { describe, expect, it } from 'vitest'
import { placeLabel } from './place'

describe('Nombre del sitio', () => {
  it('un sitio con nombre propio y su localidad', () => {
    expect(placeLabel({ feature: 'Hospital Universitario Virgen del Rocío', street: 'Avenida Menéndez Pidal', number: 's/n', locality: 'Sevilla' })).toBe('Hospital Universitario Virgen del Rocío, Sevilla')
  })
  it('si el nombre es el número, la calle', () => {
    expect(placeLabel({ feature: '12', street: 'Calle Sierpes', number: '12', locality: 'Sevilla' })).toBe('Calle Sierpes, Sevilla')
  })
  it('sin calle, el barrio o la localidad', () => {
    expect(placeLabel({ area: 'Ciudad Jardín', locality: 'Sevilla' })).toBe('Ciudad Jardín, Sevilla')
    expect(placeLabel({ locality: 'Sevilla' })).toBe('Sevilla')
    expect(placeLabel({})).toBeNull()
  })
})
