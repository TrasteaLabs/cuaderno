import { describe, expect, it } from 'vitest'
import { bySex, gendered } from './gender'

describe('gendered (016)', () => {
  it('o/a: niña, niño y, sin sexo, como está', () => {
    expect(gendered('Parece contento/a', 'f')).toBe('Parece contenta')
    expect(gendered('Parece contento/a', 'm')).toBe('Parece contento')
    expect(gendered('Parece contento/a', null)).toBe('Parece contento/a')
    expect(gendered('Parece contento/a', undefined)).toBe('Parece contento/a')
  })

  it('{niña|niño|neutro}: cada forma entera; sin la tercera, las dos con barra', () => {
    expect(gendered('Cartas para {ella|él|el bebé}', 'f')).toBe('Cartas para ella')
    expect(gendered('Cartas para {ella|él|el bebé}', 'm')).toBe('Cartas para él')
    expect(gendered('Cartas para {ella|él|el bebé}', null)).toBe('Cartas para el bebé')
    expect(gendered('Su {hija|hijo}', null)).toBe('Su hijo/hija')
    expect(gendered('{La|Lo|Le} acostáis {dormida|dormido|durmiendo}', 'm')).toBe('Lo acostáis dormido')
  })

  it('las dos marcas juntas, y un texto sin marcas se queda igual', () => {
    expect(gendered('{Ella|Él|El bebé} está tranquilo/a', 'f')).toBe('Ella está tranquila')
    expect(gendered('Sigue durmiendo', 'f')).toBe('Sigue durmiendo')
    expect(gendered('{a|b}{c|d}', 'm')).toBe('bd')
  })

  it('bySex elige de una tabla', () => {
    const t = { f: 'Bienvenida', m: 'Bienvenido', n: 'Hola' }
    expect([bySex('f', t), bySex('m', t), bySex(null, t)]).toEqual(['Bienvenida', 'Bienvenido', 'Hola'])
  })
})
