import { describe, expect, it } from 'vitest'
import { centerOf, contactKind, contactLabel, groupContacts, healthContacts, schoolNames } from './contacts'
import type { ContactData, Entry } from './types'

const c = (id: string, data: ContactData) => ({ id, type: 'contact', data }) as Entry<'contact'>

describe('Médicos y centros', () => {
  it('deduce si es persona o centro en los registros antiguos', () => {
    expect(contactKind({ name: 'CS Levante', role: 'Centro de salud' })).toBe('centro')
    expect(contactKind({ name: 'Adela', role: 'Pediatra' })).toBe('persona')
    expect(contactKind({ name: 'Adela', role: 'Enfermería' })).toBe('persona')
  })

  it('describe especialidad y sanidad', () => {
    expect(contactLabel({ name: 'Luis', role: 'Especialista', specialty: 'Dermatología', sector: 'publica' })).toBe('Especialista en dermatología · Sanidad pública')
    expect(contactLabel({ name: 'Adela', role: 'Pediatra', sector: 'privada' }, { sector: false })).toBe('Pediatra')
    expect(contactLabel({ name: 'Marta', role: 'Fisioterapeuta' })).toBe('Fisioterapeuta')
  })

  it('agrupa: pública, privada y sin indicar; personas antes que centros', () => {
    const groups = groupContacts([
      c('1', { name: 'CS Levante', role: 'Centro de salud', kind: 'centro', sector: 'publica' }),
      c('2', { name: 'Adela', role: 'Pediatra', sector: 'privada' }),
      c('3', { name: 'Beatriz', role: 'Pediatra', sector: 'publica' }),
      c('4', { name: 'Marta', role: 'Fisioterapeuta' }),
    ])
    expect(groups.map((g) => [g.title, g.items.map((i) => i.data.name)])).toEqual([
      ['Sanidad pública', ['Beatriz', 'CS Levante']],
      ['Privada', ['Adela']],
      ['Sin indicar si es pública o privada', ['Marta']],
    ])
  })

  it('la escuela infantil va aparte, al final, aunque tenga sanidad guardada', () => {
    const groups = groupContacts([
      c('1', { name: 'EI Los Olivos', role: 'Escuela infantil', kind: 'escuela' }),
      c('2', { name: 'Beatriz', role: 'Pediatra', sector: 'publica' }),
      c('3', { name: 'EI Arcoíris', role: 'Escuela infantil', kind: 'escuela', sector: 'privada' }),
    ])
    expect(groups.map((g) => [g.title, g.items.map((i) => i.data.name)])).toEqual([
      ['Sanidad pública', ['Beatriz']],
      ['Escuela infantil', ['EI Arcoíris', 'EI Los Olivos']],
    ])
    expect(groups[1].kind).toBe('escuela')
    expect(contactLabel({ name: 'EI Los Olivos', role: 'Escuela infantil', kind: 'escuela', sector: 'publica' })).toBe('Escuela infantil')
    expect(contactKind({ name: 'EI Los Olivos', role: 'Escuela infantil', kind: 'escuela' })).toBe('escuela')
  })

  it('lo sanitario no incluye la escuela', () => {
    const all = [c('1', { name: 'EI Los Olivos', role: 'Escuela infantil', kind: 'escuela' }), c('2', { name: 'Beatriz', role: 'Pediatra' })]
    expect(healthContacts(all).map((x) => x.id)).toEqual(['2'])
    expect(schoolNames(all)).toEqual(['EI Los Olivos'])
  })
})

describe('Dónde atiende (D58)', () => {
  const c = (id: string, data: Partial<ContactData>) => ({ id, data: { name: '', role: '', ...data } as ContactData })
  const centers = [c('cs', { name: 'Centro de Salud Levante', kind: 'centro', role: 'Centro de salud' }), c('h', { name: 'Hospital Reina Sofía', kind: 'centro', role: 'Hospital' }), c('p', { name: 'Beatriz', kind: 'persona', role: 'Pediatra' })]

  it('el centro elegido manda', () => {
    expect(centerOf({ name: 'Beatriz', role: 'Pediatra', centerId: 'h', center: 'Centro de Salud Levante' }, centers)?.id).toBe('h')
  })

  it('en las guardadas antes, el centro que se llama igual que lo escrito', () => {
    expect(centerOf({ name: 'Beatriz', role: 'Pediatra', center: ' centro de salud levante ' }, centers)?.id).toBe('cs')
    expect(centerOf({ name: 'Beatriz', role: 'Pediatra', center: 'Consulta privada' }, centers)).toBeNull()
    expect(centerOf({ name: 'Beatriz', role: 'Pediatra', center: 'Beatriz' }, centers)).toBeNull()
  })
})
