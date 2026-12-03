import { describe, expect, it } from 'vitest'
import { distinctWords, findMeaning, findWord, lastWordLine, wordKey, wordShown, wordsLine, wordsOfDay } from './words'
import type { Entry, WordData } from './types'

let n = 0
function w(word: string, date: string, more: Partial<WordData> & { updatedAt?: string; deletedAt?: string | null } = {}): Entry<'word'> {
  const { updatedAt, deletedAt, ...data } = more
  n += 1
  return { id: `w${n}`, type: 'word', childId: 'c', date, time: null, parentId: null, data: { word, ...data }, createdAt: '', updatedAt: updatedAt ?? `2027-01-01T00:00:0${n % 10}`, deletedAt: deletedAt ?? null, v: 1 } as unknown as Entry<'word'>
}

describe('Sus palabras', () => {
  it('una palabra es la misma con mayúsculas o espacios de más; con otra tilde, no («papá» no es «papa»)', () => {
    expect(wordKey('  Agua ')).toBe('agua')
    expect(wordKey('más  agua')).toBe('más agua')
    expect(wordKey('papá')).not.toBe(wordKey('papa'))
  })

  it('se enseña lo que quiere decir y, si no se dijo, la palabra tal cual', () => {
    expect(wordShown({ word: 'aba', means: 'agua' })).toBe('agua')
    expect(wordShown({ word: 'pan' })).toBe('pan')
    expect(wordShown({ word: 'pan', means: '  ' })).toBe('pan')
  })

  it('cada palabra cuenta una vez, sin las quitadas; la que se queda es la del primer día', () => {
    const list = [w('agua', '2027-03-14'), w('Agua', '2027-03-02'), w('pan', '2027-03-20'), w('mamá', '2027-03-21', { deletedAt: '2027-03-22' })]
    const out = distinctWords(list)
    expect(out.map((e) => e.data.word)).toEqual(['pan', 'Agua'])
    expect(out[1].date).toBe('2027-03-02')
  })

  it('findWord encuentra la que ya está, sin contar la que se está corrigiendo', () => {
    const a = w('aba', '2027-03-14', { means: 'agua' })
    const list = [a, w('pan', '2027-03-20')]
    expect(findWord(list, ' ABA')?.id).toBe(a.id)
    expect(findWord(list, 'aba', a.id)).toBeNull()
    expect(findWord(list, '')).toBeNull()
    expect(findWord(list, 'agua')).toBeNull()
  })

  // Revisión de la 2.2.0: con dos copias (apuntada en los dos móviles), al corregir una la otra contaba como repetida.
  it('al corregir una palabra apuntada dos veces, su otra copia no cuenta como repetida', () => {
    const a = w('aba', '2027-03-14', { means: 'agua' })
    const b = w('aba', '2027-03-15', { means: 'agua' })
    const list = [a, b, w('pan', '2027-03-20')]
    expect(findWord(list, 'aba', a.id)).toBeNull()
    expect(findWord(list, 'aba', b.id)).toBeNull()
    expect(findMeaning(list, 'agua', a.id)).toBeNull()
    expect(findWord(list, 'pan', a.id)?.data.word).toBe('pan')
  })

  it('findMeaning avisa de la que ya quiere decir eso, dicha de otra forma', () => {
    const a = w('aba', '2027-03-14', { means: 'agua' })
    const list = [a, w('pan', '2027-03-20')]
    expect(findMeaning(list, 'Agua')?.id).toBe(a.id)
    expect(findMeaning(list, 'aba')).toBeNull()
    expect(findMeaning(list, 'pan')).toBeNull()
    expect(findMeaning(list, 'agua', a.id)).toBeNull()
  })

  it('la línea de Su voz: cuántas y la última', () => {
    expect(wordsLine([])).toBe('Ninguna apuntada')
    expect(wordsLine([w('pan', '2027-03-20')])).toBe('1 palabra · «pan»')
    expect(wordsLine([w('aba', '2027-03-14', { means: 'agua' }), w('pan', '2027-03-20'), w('aba', '2027-03-25')])).toBe('2 palabras · la última, «pan»')
  })

  it('la fila de Su desarrollo, sin la cuenta: la última y su día', () => {
    expect(lastWordLine([])).toBeUndefined()
    expect(lastWordLine([w('pan', '2027-03-20')], new Date('2027-05-20'))).toBe('«pan», el 20 mar')
    expect(lastWordLine([w('aba', '2027-03-14', { means: 'agua' }), w('pan', '2027-03-20')], new Date('2027-05-20'))).toBe('la última, «pan», el 20 mar')
  })

  it('las de un día, en una fila del Diario: «3 palabras nuevas: agua, pan, mamá»', () => {
    expect(wordsOfDay([w('aba', '2027-03-14', { means: 'agua' }), w('pan', '2027-03-14'), w('mamá', '2027-03-14')])).toBe('3 palabras nuevas: agua, pan, mamá')
  })
})
