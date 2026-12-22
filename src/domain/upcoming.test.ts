import { describe, expect, it } from 'vitest'
import { backupReminder, birthdayItems, nextMonthly, visitFollowUps } from './upcoming'
import { specOf } from './types/registry'
import type { Entry, HealthData } from './types'
import { to } from './paths'

const visit = (date: string, time: string | null, createdAt: string, updatedAt = createdAt, data: Partial<HealthData> = {}): Entry<'health'> => ({
  id: `v-${date}-${time}`,
  type: 'health',
  childId: 'c',
  parentId: null,
  date,
  time,
  data: { kind: 'revision', title: 'Revisión de los 2 meses', files: [], ...data },
  createdAt,
  updatedAt,
  deletedAt: null,
  hlc: '',
  device: '',
})

const local = (s: string) => new Date(s).toISOString()

describe('visitFollowUps (P-01)', () => {
  it('pide completar una cita que ya pasó y nadie ha abierto', () => {
    const v = visit('2026-10-20', '10:30', local('2026-10-15T09:00'))
    expect(visitFollowUps([v], new Date('2026-10-20T10:00'))).toEqual([])
    const [f] = visitFollowUps([v], new Date('2026-10-20T11:00'))
    expect(f.title).toBe('Revisión de los 2 meses: ¿qué os dijeron?')
    expect(f.path).toBe(`/editar/${v.id}`)
    expect(f.pending).toBe(true)
  })

  it('deja de pedirlo al guardarla después de la cita, o a los 3 días', () => {
    expect(visitFollowUps([visit('2026-10-20', '10:30', local('2026-10-15T09:00'), local('2026-10-20T12:00'))], new Date('2026-10-20T13:00'))).toEqual([])
    const v = visit('2026-10-20', '10:30', local('2026-10-15T09:00'))
    expect(visitFollowUps([v], new Date('2026-10-23T20:00'))).toHaveLength(1)
    expect(visitFollowUps([v], new Date('2026-10-24T08:00'))).toEqual([])
  })

  it('no lo pide para una consulta apuntada después de ir', () => {
    expect(visitFollowUps([visit('2026-10-20', '10:30', local('2026-10-20T12:00'))], new Date('2026-10-20T13:00'))).toEqual([])
    expect(visitFollowUps([visit('2026-10-20', null, local('2026-10-20T12:00'))], new Date('2026-10-21T09:00'))).toEqual([])
  })

  it('sin hora, la pide al día siguiente', () => {
    const v = visit('2026-10-20', null, local('2026-10-15T09:00'), local('2026-10-15T09:00'), { title: '' })
    expect(visitFollowUps([v], new Date('2026-10-20T20:00'))).toEqual([])
    expect(visitFollowUps([v], new Date('2026-10-21T08:00'))[0].title).toBe('La cita: ¿qué os dijeron?')
  })
})

describe('Aviso de copia con la sincronización (P-06)', () => {
  const now = new Date('2026-11-20T10:00:00')
  it('sincronizando hace poco, no avisa', () => {
    expect(backupReminder('2026-11-19T10:00:00', 50, now, true)).toBeNull()
  })
  it('si lleva 14 días sin sincronizar, lo dice así y lleva a Sincronización', () => {
    expect(backupReminder('2026-11-01T10:00:00', 50, now, true)).toMatchObject({ title: 'Sin sincronizar desde hace 19 días', path: to.sync })
  })
  it('sin sincronización, el aviso de siempre', () => {
    expect(backupReminder(null, 50, now)).toMatchObject({ title: 'Haced vuestra primera copia de seguridad', path: to.settings })
  })
})

describe('La foto de los 36 meses, la última', () => {
  it('se pide el día que cumple 3 años y los tres siguientes; después, ninguna más', () => {
    expect(nextMonthly('2026-10-12', '2029-10-12', [])).toMatchObject({ id: 'monthly-36', title: 'Hoy cumple 36 meses' })
    expect(nextMonthly('2026-10-12', '2029-10-15', [])?.title).toBe('Foto de sus 36 meses')
    for (const day of ['2029-10-16', '2029-11-10']) expect(nextMonthly('2026-10-12', day, [])).toBeNull()
    expect(nextMonthly('2026-10-12', '2029-10-13', [{ data: { month: 36, files: ['f'] } } as never])).toBeNull()
  })
})

describe('edades de un mes y de un año, en singular', () => {
  it('la foto del primer mes, pasado el día', () => {
    expect(nextMonthly('2026-01-10', '2026-02-11', [])?.title).toBe('Foto de su primer mes')
  })

  it('el día que cumple, sin exclamaciones', () => {
    expect(nextMonthly('2026-01-10', '2026-02-10', [])).toMatchObject({ title: 'Hoy cumple 1 mes', detail: 'Haced la foto del mes' })
  })

  it('la carta del primer cumpleaños', () => {
    expect(birthdayItems('2026-01-10', '2027-01-10', [], [])[0].title).toBe('La carta del primer año')
  })

  it('la entrevista de 1 año', () => {
    const e = { data: { age: 1, answers: [{ questionId: 'a', text: 'Agua' }], files: [] } } as never
    expect(specOf('interview').summarize(e)).toEqual({ title: 'Su entrevista del primer año', subtitle: '1 respuesta' })
  })
})
