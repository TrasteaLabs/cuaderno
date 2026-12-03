import { describe, expect, it } from 'vitest'
import { CiteFilter, stripCites } from './cite'

const ID = '3f2a9c1e-0b7d-4e55-9a10-6c2b8d4e7f01'

function feed(chunks: string[]): { text: string; ids: string[]; out: string[] } {
  const f = new CiteFilter()
  const out = chunks.map((c) => f.push(c))
  out.push(f.flush())
  return { text: out.join(''), ids: [...f.ids], out }
}

describe('Las citas de registros en el texto del modelo (cite)', () => {
  it('quita la marca y se queda con el id', () => {
    expect(feed([`Pesaba 4,2 kg [registro:${ID}].`])).toMatchObject({ text: 'Pesaba 4,2 kg.', ids: [ID] })
  })

  it('aunque la marca llegue partida en varios trozos, también el espacio de delante', () => {
    const r = feed(['Pesaba 4,2 kg ', '[reg', `istro:${ID.slice(0, 10)}`, `${ID.slice(10)}]`, ' al mes.'])
    expect(r).toMatchObject({ text: 'Pesaba 4,2 kg al mes.', ids: [ID] })
    expect(r.out.join('')).not.toContain('[')
  })

  it('varias marcas, sin repetir ids', () => {
    expect(feed([`Uno [registro:a1] y dos [registro:b2], otra vez [registro:a1].`])).toMatchObject({ text: 'Uno y dos, otra vez.', ids: ['a1', 'b2'] })
  })

  it('lo que solo se parece a una marca se deja tal cual, sin retenerlo de más', () => {
    const r = feed(['Mira [esto] ', 'y [registro sin id] y [reg'])
    expect(r.text).toBe('Mira [esto] y [registro sin id] y [reg')
    expect(r.out[0]).toBe('Mira [esto]')
  })

  it('una marca a medias al final se quita', () => {
    expect(feed(['Hecho. [registro:ab'])).toMatchObject({ text: 'Hecho.', ids: [] })
  })

  it('el texto normal sale en cuanto llega, salvo el espacio del final', () => {
    const f = new CiteFilter()
    expect(f.push('Al mes ')).toBe('Al mes')
    expect(f.push('pesaba')).toBe(' pesaba')
    expect(f.flush()).toBe('')
  })

  it('tolera las variantes de un modelo: espacios, mayúsculas y varios ids', () => {
    expect(feed(['Uno [Registro: a1] y dos [registro:b2 , c3 ].'])).toMatchObject({ text: 'Uno y dos.', ids: ['a1', 'b2', 'c3'] })
    expect(feed(['Uno ', '[REGISTRO: ', 'a1', ',b2]', '.'])).toMatchObject({ text: 'Uno.', ids: ['a1', 'b2'] })
  })

  it('un id de registro suelto entre corchetes, sin «registro:», también se quita y se guarda (H31 pregunta 11)', () => {
    const other = '61501095-5b4b-4c3e-9d2a-0a1b2c3d4e5f'
    expect(feed([`No hay notas [${ID}] y otra [${ID}, ${other}].`])).toMatchObject({ text: 'No hay notas y otra.', ids: [ID, other] })
    const r = feed(['No hay notas ', `[${ID.slice(0, 7)}`, `${ID.slice(7, 20)}`, `${ID.slice(20)}]`, '.'])
    expect(r).toMatchObject({ text: 'No hay notas.', ids: [ID] })
    expect(r.out.join('')).not.toContain('[')
  })

  it('lo que no es un id entero entre corchetes se queda: [1], [abc], [3f2a]', () => {
    expect(feed(['Nota [1] y [abc] y [3f2a].'])).toMatchObject({ text: 'Nota [1] y [abc] y [3f2a].', ids: [] })
  })

  it('stripCites quita las marcas de un texto entero', () => {
    expect(stripCites(`Mira [registro:${ID}].`)).toBe('Mira.')
    expect(stripCites(`Mira [${ID}].`)).toBe('Mira.')
  })
})
