import { describe, expect, it } from 'vitest'
import type { AnyEntry, DataByType, Entry, RecordType } from './types'
import {
  altText,
  birthdayLetterDue,
  chapterLabel,
  chapterMonths,
  chaptersOf,
  highlightOf,
  interviewDue,
  isSealed,
  knownPeople,
  knownPlaces,
  monthCover,
  monthLabel,
  monthOf,
  monthRange,
  nextBirthday,
  onThisDay,
  togetherPicks,
  yearRange,
} from './memories'

const BIRTH = '2026-10-26'
let n = 0
function e<K extends RecordType>(type: K, date: string, data: Partial<DataByType[K]>): Entry<K> {
  n++
  return { id: `id${n}`, type, childId: 'c', parentId: null, date, time: null, data: { files: [], ...data } as unknown as DataByType[K], createdAt: `2026-01-01T00:00:${String(n).padStart(2, '0')}Z`, updatedAt: '', deletedAt: null, hlc: '', device: 'd' } as Entry<K>
}

describe('Meses y capítulos', () => {
  it('el mes de vida de una fecha, contando desde el cumplemés', () => {
    expect(monthOf(BIRTH, '2026-10-26')).toBe(0)
    expect(monthOf(BIRTH, '2026-11-25')).toBe(0)
    expect(monthOf(BIRTH, '2026-11-26')).toBe(1)
    expect(monthOf(BIRTH, '2027-02-04')).toBe(3)
    expect(monthOf(BIRTH, '2026-09-01')).toBe(-1)
  })

  it('cada página abarca del cumplemés al día antes del siguiente', () => {
    expect(monthRange(BIRTH, 3)).toEqual({ from: '2027-01-26', to: '2027-02-25' })
  })

  it('etiquetas de mes y de capítulo', () => {
    expect([0, 1, 3, 23, 24, 27].map(monthLabel)).toEqual(['Primeros días', '1 mes', '3 meses', '23 meses', '2 años', '2 años y 3 meses'])
    expect([0, 1, 2, 12].map(chapterLabel)).toEqual(['Su primer año', 'Su segundo año', 'Su tercer año', 'De 12 a 13 años'])
  })

  it('los meses de un capítulo solo hasta el mes actual', () => {
    expect(chapterMonths(0, 3)).toEqual([0, 1, 2, 3])
    expect(chapterMonths(0, 13)).toHaveLength(12)
    expect(chapterMonths(1, 13)).toEqual([12, 13])
  })

  it('«Antes de nacer» solo si hay algo de antes', () => {
    expect(chaptersOf(BIRTH, '2027-12-15', [])).toEqual([0, 1])
    expect(chaptersOf(BIRTH, '2027-12-15', [e('note', '2026-10-12', { letter: true })])).toEqual([-1, 0, 1])
  })
})

describe('Portada del mes y texto alternativo', () => {
  it('manda la foto del mes elegida; sin ella, la favorita', () => {
    const monthly = e('monthly', '2027-01-26', { month: 3, files: ['a', 'b'], coverFileId: 'b' })
    expect(monthCover(3, [monthly])?.fileId).toBe('b')
    const plain = e('note', '2027-02-01', { files: ['x'] })
    const fav = e('note', '2027-02-02', { files: ['y'], favorite: true })
    expect(monthCover(3, [plain, fav])?.fileId).toBe('y')
    expect(monthCover(3, [e('note', '2027-02-01', { letter: true })])).toBeNull()
  })

  it('el pie de la foto o, si no hay, lo que se sabe', () => {
    const withCaption = e('note', '2027-02-13', { files: ['f'], captions: { f: 'En el sofá de la abuela' } })
    expect(altText(withCaption, 'f', BIRTH)).toBe('En el sofá de la abuela')
    const monthly = e('monthly', '2027-01-26', { month: 3, files: ['g'] })
    expect(altText(monthly, 'g', BIRTH)).toBe('Foto del mes, 3 meses, 26 de enero de 2027')
    const ms = e('milestone', '2027-02-04', { title: 'Primera carcajada', files: ['h'] })
    expect(altText(ms, 'h', BIRTH)).toBe('Foto: Primera carcajada, 3 meses y 9 días, 4 de febrero de 2027')
  })
})

describe('Tal día como hoy', () => {
  it('el mismo día de años anteriores, sin cartas ni lo ocultado', () => {
    const a = e('milestone', '2026-12-15', { title: 'Primera sonrisa' })
    const hidden = e('note', '2026-12-15', { text: 'mal día', hideFromPast: true })
    const letter = e('note', '2026-12-15', { letter: true })
    const sameYear = e('note', '2027-12-15', { text: 'hoy' })
    const r = onThisDay([a, hidden, letter, sameYear], '2027-12-15')
    expect(r.map((x) => [x.entry.id, x.yearsAgo])).toEqual([[a.id, 1]])
  })

  it('el 29 de febrero vuelve el 28 en los años no bisiestos', () => {
    const leap = e('note', '2028-02-29', { text: 'bisiesto' })
    expect(onThisDay([leap], '2029-02-28')).toHaveLength(1)
    expect(onThisDay([leap], '2032-02-28')).toHaveLength(0)
  })
})

describe('El destacado de Recuerdos', () => {
  it('si hoy cumple meses y falta la foto, eso primero', () => {
    expect(highlightOf(BIRTH, '2027-01-27', [])).toEqual({ kind: 'monthly', month: 3, date: '2027-01-26' })
    const done = e('monthly', '2027-01-26', { month: 3, files: ['a'] })
    expect(highlightOf(BIRTH, '2027-01-27', [done])?.kind).toBe('latest')
  })

  it('después, tal día como hoy; después, lo último con foto (sin favoritos, D44)', () => {
    const past = e('milestone', '2026-12-15', { title: 'Primera sonrisa' })
    const fav = e('note', '2027-11-01', { files: ['f'], favorite: true })
    const later = e('note', '2027-11-05', { files: ['g'] })
    expect(highlightOf(BIRTH, '2027-12-15', [past, fav, later])?.kind).toBe('past')
    expect(highlightOf(BIRTH, '2027-12-16', [past, fav, later])).toEqual({ kind: 'latest', entry: later })
  })
})

describe('Cartas cerradas y cumpleaños', () => {
  it('una carta está cerrada hasta su día, salvo que se abra antes', () => {
    const l = e('note', '2026-11-02', { letter: true, openOn: '2044-10-26' })
    expect(isSealed(l, '2030-01-01')).toBe(true)
    expect(isSealed(l, '2044-10-26')).toBe(false)
    expect(isSealed({ ...l, data: { ...l.data, openedEarly: '2030-01-01T10:00:00Z' } } as AnyEntry, '2030-01-01')).toBe(false)
  })

  it('el próximo cumpleaños', () => {
    expect(nextBirthday(BIRTH, '2027-10-20')).toEqual({ age: 1, date: '2027-10-26', days: 6 })
    expect(nextBirthday(BIRTH, '2027-10-26')).toEqual({ age: 1, date: '2027-10-26', days: 0 })
  })

  it('propone la carta de su cumpleaños hasta que se escribe', () => {
    expect(birthdayLetterDue(BIRTH, '2027-10-01', [])).toBeNull()
    expect(birthdayLetterDue(BIRTH, '2027-10-15', [])).toEqual({ age: 1, date: '2027-10-26' })
    expect(birthdayLetterDue(BIRTH, '2027-11-01', [])).toEqual({ age: 1, date: '2027-10-26' })
    expect(birthdayLetterDue(BIRTH, '2027-10-15', [e('note', '2027-10-14', { letter: true })])).toBeNull()
  })

  it('la entrevista, desde los 3 años y hasta 60 días después del cumpleaños', () => {
    expect(interviewDue(BIRTH, '2028-10-26', [])).toBeNull()
    expect(interviewDue(BIRTH, '2029-10-27', [])).toEqual({ age: 3, date: '2029-10-26' })
    expect(interviewDue(BIRTH, '2030-01-30', [])).toBeNull()
    expect(interviewDue(BIRTH, '2029-10-27', [e('interview', '2029-10-26', { age: 3, answers: [] })])).toBeNull()
  })
})

describe('Personas y libro', () => {
  it('las personas, de la más usada a la menos', () => {
    const a = e('note', '2027-01-01', { people: ['Abuela Carmen', 'Papá'] })
    const b = e('note', '2027-01-02', { people: ['Abuela Carmen'] })
    expect(knownPeople([a, b])).toEqual(['Abuela Carmen', 'Papá'])
  })

  it('los sitios de otras veces, del más repetido al menos y sin duplicar por mayúsculas (D49)', () => {
    const a = e('note', '2027-01-01', { place: 'Casa de los abuelos' })
    const b = e('milestone', '2027-01-02', { place: 'casa de los abuelos ' })
    const c = e('note', '2027-01-03', { place: 'Cádiz' })
    const d = e('note', '2027-01-04', { place: '' })
    expect(knownPlaces([a, b, c, d])).toEqual(['Casa de los abuelos', 'Cádiz'])
  })

  it('la escuela guardada sale entre los sitios, primero y sin repetirse (incidencias)', () => {
    expect(knownPlaces([], ['EI Los Olivos'])).toEqual(['EI Los Olivos'])
    const a = e('note', '2027-01-01', { place: 'Cádiz' })
    const b = e('note', '2027-01-02', { place: 'ei los olivos' })
    expect(knownPlaces([a, b, b], ['EI Los Olivos'])).toEqual(['EI Los Olivos', 'Cádiz'])
  })

  it('el año de vida de un álbum', () => {
    expect(yearRange(BIRTH, 0)).toEqual({ from: '2026-10-26', to: '2027-10-25' })
  })
})

describe('Mirar juntas: la selección del día', () => {
  const items = Array.from({ length: 80 }, (_, i) => ({ id: `m${String(i).padStart(2, '0')}`, date: addDaysT('2026-10-20', i * 4), favorite: i % 9 === 0 }))
  function addDaysT(d: string, n: number) {
    const x = new Date(d + 'T12:00:00')
    x.setDate(x.getDate() + n)
    return x.toISOString().slice(0, 10)
  }
  const today = '2027-10-15'

  it('elige 10, siempre los mismos ese día y en orden de fecha', () => {
    const a = togetherPicks(items, today)
    expect(a).toHaveLength(10)
    expect(togetherPicks(items, today).map((i) => i.id)).toEqual(a.map((i) => i.id))
    expect([...a].sort((x, y) => x.date.localeCompare(y.date))).toEqual(a)
  })

  it('reparte por épocas: no se amontonan en un mes', () => {
    const a = togetherPicks(items, today)
    const span = new Date(a[9].date).getTime() - new Date(a[0].date).getTime()
    expect(span / 86_400_000).toBeGreaterThan(200)
  })

  it('«Otras 10» no repite las de antes ese día', () => {
    const a = togetherPicks(items, today, 0).map((i) => i.id)
    const b = togetherPicks(items, today, 1).map((i) => i.id)
    expect(b).toHaveLength(10)
    expect(b.filter((id) => a.includes(id))).toEqual([])
  })

  it('cambia de un día a otro y evita lo de ayer', () => {
    const a = togetherPicks(items, today).map((i) => i.id)
    const ayer = togetherPicks(items, '2027-10-14').map((i) => i.id)
    expect(a.filter((id) => ayer.includes(id))).toEqual([])
  })

  it('con pocos recuerdos, salen todos', () => {
    expect(togetherPicks(items.slice(0, 7), today)).toHaveLength(7)
  })
})
