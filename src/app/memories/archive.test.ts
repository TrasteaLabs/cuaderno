import { describe, expect, it } from 'vitest'
import type { AnyEntry, Entry, FileMeta } from '../../domain/types'
import { archiveFileName, buildArchive } from './archive'

const child = { id: 'c', type: 'child', data: { name: 'Lucía', birthDate: '2026-10-26', sex: 'f', ids: [] } } as unknown as Entry<'child'>
const file = (id: string, mime = 'image/jpeg', ext = 'jpg'): FileMeta => ({ id, mime, ext, name: id, size: 1000, width: 10, height: 10, hasThumb: true, takenAt: null, createdAt: '', deletedAt: null, hlc: '', device: '' })
const rec = (id: string, type: string, date: string, data: object): AnyEntry => ({ id, type, childId: 'c', parentId: null, date, time: null, data, createdAt: '', updatedAt: '', deletedAt: null, hlc: '', device: '' }) as unknown as AnyEntry

describe('Su archivo', () => {
  const records = [
    rec('m1', 'milestone', '2027-02-04', { title: 'Primera carcajada', files: ['a'], author: 'Mamá' }),
    rec('n1', 'note', '2027-02-13', { title: 'En casa de la abuela', files: ['b', 'v'], captions: { b: 'En el sofá' } }),
    rec('p1', 'note', '2027-02-14', { text: 'privado', files: ['p'], private: true }),
    rec('l1', 'note', '2026-11-02', { letter: true, title: 'Para tus 18', text: 'secreto', openOn: '2044-10-26', files: [] }),
    rec('l0', 'note', '2026-10-20', { letter: true, title: 'Antes de nacer', text: 'Te esperamos', files: [] }),
  ]
  const files = [file('a'), file('b'), file('v', 'video/mp4', 'mp4'), file('p')]
  const out = buildArchive(child, records, files, '0.12.0', '2027-12-01')

  it('nombra cada archivo con su fecha, su edad y su título, por años', () => {
    const names = out.entries.filter((e) => e.src).map((e) => e.name)
    expect(names).toEqual(['Año 01 · su primer año/2027-02-04 · 3 meses y 9 días · Primera carcajada.jpg', 'Año 01 · su primer año/2027-02-13 · 3 meses y 18 días · En casa de la abuela.jpg', 'Año 01 · su primer año/2027-02-13 · 3 meses y 18 días · En casa de la abuela.mp4'])
  })

  it('una almohadilla en el título no corta la dirección de la foto en la página', () => {
    const res = buildArchive(child, [rec('n2', 'note', '2027-02-13', { title: 'Vacuna #2, sin llorar', files: ['b'] })], files, '0.12.0', '2027-12-01')
    const media = res.entries.find((e) => e.src)!.name
    expect(media).toContain('Vacuna 2, sin llorar.jpg')
    expect(res.entries.find((e) => e.name === 'index.html')!.text!).toContain(encodeURI(media))
  })

  it('no lleva lo privado ni las cartas cerradas, ni en la página ni en los datos', () => {
    const index = out.entries.find((e) => e.name === 'index.html')!.text!
    const data = out.entries.find((e) => e.name === 'datos.json')!.text!
    for (const s of [index, data]) {
      expect(s).not.toContain('privado')
      expect(s).not.toContain('secreto')
    }
    expect(index).toContain('Te esperamos')
    expect(index).toContain('Antes de nacer')
    expect(index).toContain('<figcaption>En el sofá</figcaption>')
    expect(out.media).toBe(3)
  })

  it('lleva su primer mes, día a día, en su carpeta y en la página', () => {
    const withDaily = [...records, rec('d3', 'daily', '2026-10-28', { day: 3, files: ['d3'] }), rec('d1', 'daily', '2026-10-26', { day: 1, files: ['d1'] })]
    const res = buildArchive(child, withDaily, [...files, file('d1'), file('d3')], '0.25.0', '2027-12-01')
    const names = res.entries.filter((e) => e.name.includes('Su primer mes')).map((e) => e.name)
    expect(names).toEqual(['Año 01 · su primer año/Su primer mes/2026-10-26 · día 1.jpg', 'Año 01 · su primer año/Su primer mes/2026-10-28 · día 3.jpg'])
    const index = res.entries.find((e) => e.name === 'index.html')!.text!
    expect(index).toContain('Su primer mes, día a día')
    expect(index.indexOf('Día 1')).toBeLessThan(index.indexOf('Día 3'))
  })

  it('el nombre del ZIP', () => {
    expect(archiveFileName('Lucía', new Date('2027-10-26T10:00:00Z'))).toBe('archivo-lucia-2027-10-26.zip')
  })
})
