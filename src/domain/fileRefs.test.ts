import { describe, expect, it } from 'vitest'
import { fileRefsIn, replaceFileRef } from './fileRefs'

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

  it('si no lo usa, devuelve el mismo objeto', () => {
    expect(replaceFileRef(data, 'f4', 'x')).toBe(data)
  })
})
