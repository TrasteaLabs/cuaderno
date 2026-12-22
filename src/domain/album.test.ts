import { describe, expect, it } from 'vitest'
import type { AlbumData, AnyEntry, DataByType, Entry, FileMeta, RecordType } from './types'
import { addDays } from './dates'
import { ageWhen, assign, kindOf, autoSelection, customAlbum, dailyPool, detectTrips, layoutAlbum, measureTag, mergeSelection, newAlbum, photoPool, pickSection, rangeLabel, recommendations, replaceInSelection, sectionsOf, type PoolPhoto } from './album'
import { isLowRes, templatesFor } from './albumTemplates'

const BIRTH = '2026-10-26'
let n = 0
function e<K extends RecordType>(type: K, date: string, data: Partial<DataByType[K]>): Entry<K> {
  n++
  return { id: `e${n}`, type, childId: 'c', parentId: null, date, time: '12:00', data: { files: [], ...data } as unknown as DataByType[K], createdAt: '', updatedAt: '', deletedAt: null, hlc: '', device: 'd' } as Entry<K>
}
function file(id: string, w = 1600, h = 1200, mime = 'image/jpeg'): FileMeta {
  return { id, mime, name: id, ext: 'jpg', size: 1, width: w, height: h, hasThumb: true, takenAt: null, createdAt: '', deletedAt: null, hlc: '', device: 'd' }
}
/** Un momento con `k` fotos el día `d` de vida. */
function moment(d: number, k: number, extra: Partial<DataByType['note']> = {}, files: FileMeta[] = []) {
  const ids = Array.from({ length: k }, () => `f${++n}`)
  for (const id of ids) files.push(file(id))
  return e('note', addDays(BIRTH, d), { files: ids, ...extra })
}
function world(entries: AnyEntry[], files: FileMeta[]) {
  return photoPool(BIRTH, entries, new Map(files.map((f) => [f.id, f])))
}

describe('Las fotos del álbum', () => {
  it('deja fuera lo privado, las cartas y los vídeos; la foto del mes va a su mes', () => {
    const files = [file('a'), file('b'), file('v', 1920, 1080, 'video/mp4'), file('c'), file('d')]
    const entries: AnyEntry[] = [
      e('monthly', addDays(BIRTH, 40), { month: 1, files: ['a', 'b'], coverFileId: 'b' }),
      e('note', addDays(BIRTH, 50), { files: ['v', 'c'], private: true }),
      e('note', addDays(BIRTH, 51), { files: ['d'], letter: true }),
    ]
    const pool = world(entries, files)
    expect(pool.map((p) => p.fileId)).toEqual(['a', 'b'])
    expect(pool.find((p) => p.fileId === 'b')?.cover).toBe(true)
    expect(pool.every((p) => p.month === 1)).toBe(true)
  })

  it('elige primero la foto del mes, los hitos y los favoritos, y completa hasta 3', () => {
    const files: FileMeta[] = []
    const a = moment(35, 4, {}, files)
    const fav = moment(40, 1, { favorite: true }, files)
    const pool = world([a, fav], files)
    const picked = pickSection(pool, 8, 3)
    expect(picked[0].entryId).toBe(fav.id)
    expect(picked).toHaveLength(3)
  })

  it('agrupa por meses de vida, por semanas o por días', () => {
    const files: FileMeta[] = []
    const pool = world([moment(2, 1, {}, files), moment(9, 1, {}, files), moment(40, 1, {}, files)], files)
    expect(sectionsOf(BIRTH, pool, 'month').map((s) => s.title)).toEqual(['Primeros días', '1 mes'])
    expect(sectionsOf(BIRTH, pool, 'week').map((s) => s.title)).toEqual(['Su primera semana', 'Su segunda semana', 'Su sexta semana'])
    expect(sectionsOf(BIRTH, pool, 'day')).toHaveLength(3)
  })

  it('una foto de antes de nacer va aparte y la primera, por meses y por semanas', () => {
    const files: FileMeta[] = []
    const pool = world([moment(40, 1, {}, files), moment(2, 1, {}, files), moment(-20, 1, {}, files), moment(-120, 1, {}, files)], files)
    expect(sectionsOf(BIRTH, pool, 'month').map((s) => [s.title, s.photos.length])).toEqual([['Antes de nacer', 2], ['Primeros días', 1], ['1 mes', 1]])
    expect(sectionsOf(BIRTH, pool, 'week').map((s) => [s.title, s.photos.length])).toEqual([['Antes de nacer', 2], ['Su primera semana', 1], ['Su sexta semana', 1]])
  })

  it('una foto que está en un momento y es la del mes cuenta una vez, como la del mes y con lo del momento', () => {
    const files = [file('a'), file('b')]
    const entries: AnyEntry[] = [
      e('note', addDays(BIRTH, 50), { title: 'En la playa', files: ['a', 'b'], captions: { a: 'La orilla' }, people: ['Tía Marta'] }),
      e('monthly', addDays(BIRTH, 45), { month: 1, files: ['a'] }),
    ]
    for (const list of [entries, [...entries].reverse()]) {
      const pool = world(list, files)
      expect(pool.map((p) => p.fileId)).toEqual(['a', 'b'])
      expect(pool[0]).toMatchObject({ kind: 'monthly', month: 1, cover: true, caption: 'La orilla', people: ['Tía Marta'], date: addDays(BIRTH, 50) })
    }
  })
})

describe('Recomendados', () => {
  it('siempre el del año en curso; los de temporada, con 8 fotos o más', () => {
    const files: FileMeta[] = []
    const entries = [moment(10, 2, {}, files), moment(240, 5, {}, files), moment(250, 4, {}, files)] // junio-julio de 2027
    const recs = recommendations(BIRTH, '2027-08-01', world(entries, files))
    expect(recs.map((r) => r.key)).toEqual(['year:0', 'summer:2027'])
    expect(recs[0].current).toBe(true)
    expect(recs[1].title).toBe('Su primer verano')
  })

  it('mayo ya no se propone (era de una ciudad); un álbum guardado de mayo sigue siendo de mayo (016)', () => {
    const files: FileMeta[] = []
    const entries = [moment(190, 5, {}, files), moment(200, 5, {}, files)] // mayo de 2027
    const recs = recommendations(BIRTH, '2027-06-15', world(entries, files))
    expect(recs.some((r) => r.kind === 'may' || r.key.startsWith('may:'))).toBe(false)
    expect(kindOf('may:2027')).toBe('may')
  })

  it('las Navidades, hasta Reyes, y el álbum de una persona', () => {
    const files: FileMeta[] = []
    const entries = [moment(56, 4, { people: ['Abuela Carmen'] }, files), moment(70, 5, { people: ['Abuela Carmen'] }, files)] // 21 dic y 4 ene
    const recs = recommendations(BIRTH, '2027-02-01', world(entries, files))
    expect(recs.find((r) => r.kind === 'xmas')?.title).toBe('Sus primeras Navidades')
    expect(recs.find((r) => r.kind === 'people')?.title).toBe('Con Abuela Carmen')
  })

  it('detecta un viaje por la ubicación y le pone el nombre de «Dónde»', () => {
    const files: FileMeta[] = []
    const home = { lat: 37.888, lon: -4.779 }
    const cadiz = { lat: 36.277, lon: -6.088 }
    const entries = [
      ...Array.from({ length: 6 }, (_, i) => moment(100 + i * 5, 1, { geo: home }, files)),
      moment(280, 3, { geo: cadiz, place: 'Cádiz' }, files),
      moment(281, 2, { geo: cadiz }, files),
      moment(283, 2, { geo: cadiz, place: 'Cádiz' }, files),
      moment(290, 1, { geo: home }, files),
    ]
    const trips = detectTrips(world(entries, files))
    expect(trips).toHaveLength(1)
    expect(trips[0]).toMatchObject({ from: addDays(BIRTH, 280), to: addDays(BIRTH, 283), place: 'Cádiz', count: 7 })
  })

  it('sin ubicación, vale un «Dónde» distinto del de siempre', () => {
    const files: FileMeta[] = []
    const entries = [moment(10, 1, { place: 'Casa' }, files), moment(20, 1, { place: 'Casa' }, files), moment(25, 1, { place: 'Casa' }, files), moment(30, 4, { place: 'Sierra' }, files), moment(31, 3, { place: 'Sierra' }, files)]
    expect(detectTrips(world(entries, files))[0]?.place).toBe('Sierra')
  })
})

describe('Maquetar', () => {
  const measures = [e('measurement', addDays(BIRTH, 35), { weightKg: 4.36, lengthCm: 54 })]
  function yearAlbum(entries: AnyEntry[], files: FileMeta[], patch: Partial<AlbumData> = {}) {
    const pool = world(entries, files)
    const r = recommendations(BIRTH, '2027-03-01', pool)[0]
    const album = { ...newAlbum(pool, r, BIRTH), ...patch }
    return { pool, album, layout: layoutAlbum({ name: 'Lucía', birth: BIRTH, today: '2027-03-01', album, pool, entries, measures, sex: 'f' }) }
  }

  it('portada, apertura, un mes por página y número par de páginas', () => {
    const files: FileMeta[] = []
    const entries = [e('monthly', addDays(BIRTH, 31), { month: 1, files: ['m1'], text: 'Eres pura calma, de verdad' }), moment(33, 2, { favorite: true }, files)]
    files.push(file('m1', 1200, 1600))
    const { layout } = yearAlbum(entries, files)
    const keys = layout.pages.map((p) => p.key)
    expect(keys[0]).toBe('cover')
    expect(keys[1]).toBe('opening')
    expect(keys).toContain('m1')
    expect(keys[keys.length - 1]).toBe('back')
    expect(layout.pages.length % 2).toBe(0)
    const m1 = layout.pages.find((p) => p.key === 'm1')!
    expect(m1.photos).toHaveLength(3)
    expect(m1.photos[0].fileId).toBe('m1')
    expect(m1.text).toBe('Eres pura calma, de verdad')
    expect(m1.title).toBe('1 mes')
  })

  it('su primer mes, día a día, va en una página propia detrás de su primer mes', () => {
    const files: FileMeta[] = []
    const entries = [moment(5, 2, {}, files), moment(40, 2, {}, files)]
    const days = Array.from({ length: 8 }, (_, i) => {
      files.push(file(`d${i + 1}`, 1200, 1600))
      return e('daily', addDays(BIRTH, i), { day: i + 1, files: [`d${i + 1}`] })
    })
    const dailies = dailyPool([...days, e('daily', addDays(BIRTH, 9), { day: 10, files: ['x'], private: true })], new Map(files.map((f) => [f.id, f])))
    expect(dailies.map((p) => p.day)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    const pool = world(entries, files)
    const album: AlbumData = { ...newAlbum(pool, { key: 'year:0', kind: 'year', title: 'Su primer año', from: BIRTH, to: addDays(BIRTH, 364), grouping: 'month' }, BIRTH), selection: pool.map((p) => p.fileId) }
    const layout = layoutAlbum({ name: 'Lucía', birth: BIRTH, today: '2027-03-01', album, pool, entries, measures: [], dailies })
    const keys = layout.pages.map((p) => p.key)
    expect(keys.indexOf('daily')).toBe(keys.indexOf('m0') + 1)
    const daily = layout.pages.find((p) => p.key === 'daily')!
    expect(daily.days).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(daily.photos.every((p) => !pool.some((q) => q.fileId === p.fileId))).toBe(true)
    // Con menos de 6 fotos, o en otro álbum, no sale.
    const few = layoutAlbum({ name: 'Lucía', birth: BIRTH, today: '2027-03-01', album, pool, entries, measures: [], dailies: dailies.slice(0, 5) })
    expect(few.pages.some((p) => p.key === 'daily')).toBe(false)
  })

  it('en el del año, un mes ocupa como mucho 2 páginas y lo demás va a «Más momentos»', () => {
    const files: FileMeta[] = []
    const entries = [moment(35, 11, { favorite: true }, files)]
    const pool = world(entries, files)
    const album: AlbumData = { ...newAlbum(pool, { key: 'year:0', kind: 'year', title: 'Su primer año', from: BIRTH, to: addDays(BIRTH, 364), grouping: 'month' }, BIRTH), selection: pool.map((p) => p.fileId) }
    const layout = layoutAlbum({ name: 'Lucía', birth: BIRTH, today: '2027-03-01', album, pool, entries, measures: [] })
    expect(layout.pages.filter((p) => p.key.startsWith('m1')).map((p) => p.photos.length)).toEqual([4, 4])
    expect(layout.overflow).toBe(3)
    expect(layout.pages.find((p) => p.key === 'more')?.photos).toHaveLength(3)
    expect(layout.pages.find((p) => p.key === 'more')?.title).toBe('Nuestros momentos favoritos')
  })

  it('respeta lo hecho a mano: composición, textos y páginas quitadas', () => {
    const files: FileMeta[] = []
    const entries = [moment(35, 3, { favorite: true }, files), moment(70, 2, { favorite: true }, files)]
    const { layout } = yearAlbum(entries, files, { variants: { m1: 'three-b' }, texts: { 'm1:text': 'Nuestro texto' }, hidden: ['m2'], measures: true })
    const m1 = layout.pages.find((p) => p.key === 'm1')!
    expect(m1.template).toBe('three-b')
    expect(m1.text).toBe('Nuestro texto')
    expect(m1.suggested.text).toBe('Eres pura calma')
    expect(m1.tag).toBe('4,4 kg · 54 cm')
    expect(layout.pages.some((p) => p.key === 'm2')).toBe(false)
    expect(layout.hidden.map((p) => p.key)).toEqual(['m2'])
    expect(layout.pages.length % 2).toBe(0)
  })

  it('un álbum guardado con una foto repetida la enseña y la cuenta una vez', () => {
    const files: FileMeta[] = []
    const entries = [moment(35, 2, {}, files)]
    const [a, b] = files.map((f) => f.id)
    const { layout } = yearAlbum(entries, files, { selection: [a, a, b] })
    expect(layout.photoCount).toBe(2)
    expect(layout.pages.find((p) => p.key === 'm1')?.photos.map((p) => p.fileId)).toEqual([a, b])
  })

  it('la página de una carta lleva su foto, que no entra en las demás', () => {
    const files = [file('x'), file('c')]
    const entries: AnyEntry[] = [e('note', addDays(BIRTH, 35), { files: ['x'] }), e('note', addDays(BIRTH, 36), { title: 'Para ti', text: 'Hola', letter: true, files: ['c'] })]
    const metas = new Map(files.map((f) => [f.id, f]))
    const pool = world(entries, files)
    const album: AlbumData = { ...newAlbum(pool, recommendations(BIRTH, '2027-03-01', pool)[0], BIRTH), letters: true }
    const layout = layoutAlbum({ name: 'Lucía', birth: BIRTH, today: '2027-03-01', album, pool, entries, measures: [], letterPhotos: photoPool(BIRTH, entries, metas, true) })
    expect(layout.pages.find((p) => p.template === 'letter')?.photos.map((p) => p.fileId)).toEqual(['c'])
    expect(layout.pages.filter((p) => p.template !== 'letter').flatMap((p) => p.photos.map((x) => x.fileId))).not.toContain('c')
    expect(layout.photoCount).toBe(1)
  })

  it('una composición que ya no vale para el nuevo número de fotos se ignora', () => {
    const files: FileMeta[] = []
    const entries = [moment(35, 2, { favorite: true }, files)]
    const { layout } = yearAlbum(entries, files, { variants: { m1: 'four-grid' } })
    expect(layout.pages.find((p) => p.key === 'm1')?.template).toBe('two')
  })

  it('«Sus primeras veces» con la edad de cada hito', () => {
    const files: FileMeta[] = []
    const entries: AnyEntry[] = [moment(35, 1, { favorite: true }, files), e('milestone', addDays(BIRTH, 45), { title: 'Primera sonrisa' }), e('milestone', addDays(BIRTH, 140), { title: 'Primer giro' }), e('milestone', addDays(BIRTH, 3), { title: 'Primer baño' })]
    const { layout } = yearAlbum(entries, files)
    expect(layout.pages.find((p) => p.key === 'firsts')?.firsts?.map((f) => f.age)).toEqual(['Con 3 días', 'A las 6 semanas', 'A los 4 meses'])
  })
})

describe('Editar la selección', () => {
  it('conserva el orden de las que siguen y añade las nuevas al final', () => {
    expect(mergeSelection(['a', 'b', 'c'], new Set(['c', 'a', 'd']))).toEqual(['a', 'c', 'd'])
  })
  it('cambiar una foto la pone en el mismo sitio (o intercambia si ya estaba)', () => {
    expect(replaceInSelection(['a', 'b', 'c'], 'b', 'x')).toEqual(['a', 'x', 'c'])
    expect(replaceInSelection(['a', 'b', 'c'], 'a', 'c')).toEqual(['c', 'b', 'a'])
  })
  it('un álbum nuevo a partir de fotos sueltas: por días si son pocas semanas', () => {
    const files: FileMeta[] = []
    const entries = [moment(100, 2, {}, files), moment(103, 2, {}, files)]
    const pool = world(entries, files)
    const a = customAlbum(pool, pool.map((p) => p.fileId), 'Un finde')
    expect(a.grouping).toBe('day')
    expect(a.from).toBe(addDays(BIRTH, 100))
    expect(autoSelection(BIRTH, pool, 'day', 'trip')).toHaveLength(4)
  })
})

describe('Detalles', () => {
  it('la grande va al hueco grande y las demás según su forma', () => {
    const mk = (id: string, w: number, h: number) => ({ fileId: id, w, h }) as PoolPhoto
    const out = assign('three', [mk('hero', 3, 4), mk('wide', 4, 3), mk('tall', 3, 4)])
    expect(out[0].fileId).toBe('hero')
    expect(out[1].fileId).toBe('wide')
  })
  it('plantillas por número de fotos', () => {
    expect(templatesFor(1)).toEqual(['one', 'bleed'])
    expect(templatesFor(4)).toEqual(['four', 'four-grid'])
  })
  it('avisa si una foto pequeña se verá borrosa', () => {
    expect(isLowRes({ w: 640, h: 480 }, { w: 100, h: 100 })).toBe(true)
    expect(isLowRes({ w: 2560, h: 1920 }, { w: 50, h: 40 })).toBe(false)
  })
  it('textos de fechas y edades', () => {
    expect(rangeLabel('2027-06-21', '2027-09-22')).toBe('Del 21 de junio al 22 de septiembre de 2027')
    expect(rangeLabel('2027-08-05', '2027-08-09')).toBe('Del 5 al 9 de agosto de 2027')
    expect(ageWhen(BIRTH, '2028-01-26')).toBe('A los 15 meses')
    expect(measureTag([], BIRTH, 1)).toBeUndefined()
  })
})
