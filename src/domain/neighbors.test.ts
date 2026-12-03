import { describe, expect, it } from 'vitest'
import { entryNeighbors, swipeTypes } from './neighbors'
import type { AnyEntry } from './types'

const entry = (id: string, type: AnyEntry['type'], date: string | null, extra: Partial<AnyEntry> & { data?: object } = {}): AnyEntry =>
  ({
    id,
    type,
    childId: 'c',
    parentId: null,
    date,
    time: null,
    data: { title: id, files: [] },
    createdAt: `${date ?? '2026-01-01'}T10:00:00.000Z`,
    updatedAt: '',
    deletedAt: null,
    hlc: '',
    device: '',
    ...extra,
  }) as AnyEntry

describe('entryNeighbors (SU-09)', () => {
  it('los recuerdos van juntos y por fecha', () => {
    const list = [entry('hito', 'milestone', '2026-10-02'), entry('mes', 'monthly', '2026-10-05'), entry('nota', 'note', '2026-10-03'), entry('visita', 'health', '2026-10-04')]
    expect(entryNeighbors(list[2], list)).toEqual({ prev: 'hito', next: 'mes' })
    expect(entryNeighbors(list[0], list)).toEqual({ prev: null, next: 'nota' })
  })

  it('el mismo día, por hora y después por cuándo se apuntó', () => {
    const a = entry('a', 'sleep', '2026-10-05', { time: '09:00' })
    const b = entry('b', 'sleep', '2026-10-05', { time: '13:00' })
    const c = entry('c', 'sleep', '2026-10-05', { time: '13:00', createdAt: '2026-10-05T14:00:00.000Z' })
    expect(entryNeighbors(b, [c, a, b])).toEqual({ prev: 'a', next: 'c' })
  })

  it('sin cartas, sin lo que cuelga de otro y sin lo borrado', () => {
    const carta = entry('carta', 'note', '2026-10-03', { data: { title: 'carta', files: [], letter: true } })
    const borrada = entry('borrada', 'note', '2026-10-04', { deletedAt: '2026-10-06T00:00:00.000Z' })
    const nota = entry('nota', 'note', '2026-10-02')
    const otra = entry('otra', 'note', '2026-10-05')
    expect(entryNeighbors(nota, [carta, borrada, nota, otra])).toEqual({ prev: null, next: 'otra' })
    expect(swipeTypes(carta)).toBeNull()
    expect(swipeTypes(entry('vacuna', 'vaccine', '2026-10-02', { parentId: 'v' }))).toBeNull()
    expect(swipeTypes(entry('doc', 'document', '2026-10-02'))).toBeNull()
  })
})
