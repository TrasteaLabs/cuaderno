import { describe, expect, it } from 'vitest'
import { fileRefsIn, replaceFileRef, swapsBetween } from './fileRefs'

describe('Dónde se usa un archivo', () => {
  const data = { title: 'a', files: ['f1', 'f2'], coverFileId: 'f2', pages: [{ slots: [{ fileId: 'f3' }] }], text: 'f9 no es un id suelto' }
  const known = new Set(['f1', 'f2', 'f3', 'f4'])

  it('encuentra los ids en listas, campos sueltos y páginas', () => {
    expect([...fileRefsIn(data, known)].sort()).toEqual(['f1', 'f2', 'f3'])
  })

  it('cambia un archivo por otro en todos los sitios', () => {
    const out = replaceFileRef(data, 'f2', 'n2')
    expect(out.files).toEqual(['f1', 'n2'])
    expect(out.coverFileId).toBe('n2')
    expect(data.files).toEqual(['f1', 'f2'])
  })

  it('quitarlo lo saca de las listas y deja a null los campos', () => {
    const out = replaceFileRef(data, 'f2', null)
    expect(out.files).toEqual(['f1'])
    expect(out.coverFileId).toBeNull()
    expect(replaceFileRef(data, 'f3', null).pages[0].slots[0].fileId).toBeNull()
  })

  it('lo que va guardado con su id (el pie de una foto) pasa al nuevo, o se quita con ella', () => {
    const note = { files: ['f1', 'f2'], captions: { f1: 'En la orilla', f2: 'Chapotea' } }
    expect(replaceFileRef(note, 'f2', 'n2')).toEqual({ files: ['f1', 'n2'], captions: { f1: 'En la orilla', n2: 'Chapotea' } })
    expect(replaceFileRef(note, 'f2', null)).toEqual({ files: ['f1'], captions: { f1: 'En la orilla' } })
  })

  it('si no lo usa, devuelve el mismo objeto', () => {
    expect(replaceFileRef(data, 'f4', 'x')).toBe(data)
  })
})

describe('un archivo cambiado por otro en un móvil y el registro editado en el otro', () => {
  const swaps = (incoming: unknown, local: unknown, gone: string[], fresh: string[]) => [...swapsBetween(incoming, local, (id) => gone.includes(id), (id) => fresh.includes(id))]

  it('en listas, campos y páginas, el que ocupa su sitio', () => {
    expect(swaps({ files: ['f1', 'f2'], coverFileId: 'f2' }, { files: ['f1', 'n2'], coverFileId: 'n2' }, ['f2'], ['f1', 'n2'])).toEqual([['f2', 'n2']])
    expect(swaps({ files: ['f1', 'f2'] }, { files: ['n1', 'n2'] }, ['f1', 'f2'], ['n1', 'n2'])).toEqual([['f1', 'n1'], ['f2', 'n2']])
    expect(swaps({ pages: [{ slots: [{ fileId: 'f1' }] }] }, { pages: [{ slots: [{ fileId: 'n1' }] }] }, ['f1'], ['n1'])).toEqual([['f1', 'n1']])
  })

  it('con otra foto añadida en el otro móvil, también', () => {
    expect(swaps({ files: ['f1', 'nueva'] }, { files: ['n1'] }, ['f1'], ['n1', 'nueva'])).toEqual([['f1', 'n1']])
  })

  it('lo quitado sin más, lo que sigue vivo y lo que no se sabe emparejar no se cambia', () => {
    expect(swaps({ files: ['f1', 'f2'] }, { files: ['f1'] }, ['f2'], ['f1'])).toEqual([])
    expect(swaps({ files: ['f1'] }, { files: ['n1'] }, [], ['f1', 'n1'])).toEqual([])
    expect(swaps({ files: ['f1', 'f2'] }, { files: ['n1'] }, ['f1', 'f2'], ['n1'])).toEqual([])
    expect(swaps({ title: 'f1' }, {}, ['f1'], [])).toEqual([])
  })
})
