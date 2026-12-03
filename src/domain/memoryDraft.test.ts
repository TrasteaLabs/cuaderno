import { describe, expect, it } from 'vitest'
import { captionFacts, captionText, type CaptionInput } from './memoryDraft'

/** 007 P1 (H2, H3): lo que sale para el pie de una foto: solo lo escrito, sin ids, ficheros ni coordenadas. */

const base: CaptionInput = {
  birth: '2026-03-03',
  type: 'note',
  date: '2026-06-15',
  fileId: 'f-b',
  data: {
    title: 'En la playa',
    text: 'Su primera vez en la playa',
    people: ['Papá', 'Abuela Carmen'],
    place: 'Playa de Matalascañas',
    geo: { lat: 37.123, lon: -6.456 },
    files: ['f-a', 'f-b', 'f-c'],
    captions: { 'f-a': 'Con el gorro', 'f-b': 'Este es el suyo', 'f-c': 'Mirando el mar' },
  },
}

describe('captionFacts (H2, H3)', () => {
  it('lleva la fecha, la edad de ese día, el tipo, lo escrito y los pies de las otras fotos, sin el de esta', () => {
    const f = captionFacts(base)!
    expect(f).toEqual({
      name: null,
      date: '2026-06-15',
      age: '3 meses y 12 días',
      kind: 'note',
      title: 'En la playa',
      text: 'Su primera vez en la playa',
      people: ['Papá', 'Abuela Carmen'],
      place: 'Playa de Matalascañas',
      otherCaptions: ['Con el gorro', 'Mirando el mar'],
    })
  })

  it('sin lugar escrito y con geo, no hay lugar', () => {
    const f = captionFacts({ ...base, data: { ...base.data, place: undefined } })!
    expect(f.place).toBeNull()
    expect(captionText(f)).not.toMatch(/Dónde|37\.123|6\.456/)
  })

  it('un hito lleva su tipo', () => {
    expect(captionFacts({ ...base, type: 'milestone' })!.kind).toBe('milestone')
    expect(captionText(captionFacts({ ...base, type: 'milestone' })!)).toContain('hito')
  })

  it('sin título, texto, «con quién» ni lugar, null (aunque haya pies en otras fotos)', () => {
    const empty = { ...base, data: { files: base.data.files, captions: base.data.captions, geo: base.data.geo, title: '  ', text: '', people: [] } }
    expect(captionFacts(empty)).toBeNull()
  })

  it('basta uno solo de los cuatro', () => {
    const only = (patch: Record<string, unknown>) => captionFacts({ ...base, data: { files: base.data.files, ...patch } })
    expect(only({ title: 'Hola' })).not.toBeNull()
    expect(only({ text: 'Hola' })).not.toBeNull()
    expect(only({ people: ['Papá'] })).not.toBeNull()
    expect(only({ place: 'Casa' })).not.toBeNull()
  })
})

describe('el nombre en el pie (007 P3, desliz 3)', () => {
  it('sale solo el nombre de pila, sin apellidos ni sexo, y como primera línea', () => {
    const f = captionFacts({ ...base, name: '  Lucía García Núñez ' })!
    expect(f.name).toBe('Lucía')
    const text = captionText(f)
    expect(text.startsWith('Nombre: Lucía\n')).toBe(true)
    expect(text).not.toMatch(/García|Núñez|niña|niño|hija|hijo/i)
  })

  it('sin nombre, no hay línea', () => {
    expect(captionText(captionFacts({ ...base, name: '  ' })!)).not.toContain('Nombre')
    expect(captionText(captionFacts(base)!)).not.toContain('Nombre')
  })

  it('el nombre solo no basta para preguntar (H3)', () => {
    expect(captionFacts({ ...base, name: 'Lucía', data: { files: base.data.files } })).toBeNull()
  })
})

describe('captionText (H2)', () => {
  it('no lleva ids de fichero, nombres de fichero, coordenadas ni el id del registro', () => {
    const text = captionText(captionFacts(base)!)
    for (const bad of ['f-a', 'f-b', 'f-c', '.jpg', 'image/', '37.123', '-6.456', 'lat', 'lon']) expect(text).not.toContain(bad)
    expect(text).toContain('En la playa')
    expect(text).toContain('15 de junio de 2026')
    expect(text).toContain('3 meses y 12 días')
    expect(text).toContain('Con el gorro')
    expect(text).not.toContain('Este es el suyo')
  })
})
