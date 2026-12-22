import { describe, expect, it } from 'vitest'
import { CHECKPOINTS, SUGGESTIONS, checkpointLabel, coveredIds, developmentIdea, doneMap, gendered, ideaSource, ideaTitle, isDevelopmentIdea, milestoneIdeas, motorWindowOf, nextCheckpoint } from './development'
import type { Entry } from './types'

const allIds = [...CHECKPOINTS.flatMap((c) => c.items.map((i) => i.id)), ...SUGGESTIONS.map((s) => s.id)]

const milestone = (id: string, suggestionId: string | null, date = '2026-12-01') => ({ id, type: 'milestone', date, data: { title: 'x', files: [], suggestionId } }) as unknown as Entry<'milestone'>

describe('Su desarrollo (D56)', () => {
  it('solo entra lo verificado de las listas de los CDC, de 2 meses a 5 años', () => {
    expect(CHECKPOINTS.map((c) => c.months)).toEqual([2, 4, 6, 9, 12, 15, 18, 24, 30, 36, 48, 60])
    for (const c of CHECKPOINTS) for (const i of c.items) expect(i.id).toMatch(new RegExp(`^m${c.months}-${i.area}-[0-9]+$`))
  })

  it('las sugerencias son del desarrollo: ni momentos (primer baño, viaje) ni el primer alimento', () => {
    const ids = SUGGESTIONS.map((s) => s.id)
    for (const x of ['primer-bano', 'primer-viaje', 'conoce-familia', 'primer-alimento', 'primera-noche-del-tiron']) expect(ids).not.toContain(x)
    expect(ids).toEqual(expect.arrayContaining(['primera-sonrisa', 'primeros-pasos', 'primer-diente']))
    for (const s of SUGGESTIONS) for (const c of s.checkpointIds) expect(isDevelopmentIdea(c)).toBe(true)
  })

  it('«contento/a» se dice para ella', () => {
    expect(gendered('Parece contento/a cuando os acercáis', 'f')).toBe('Parece contenta cuando os acercáis')
    expect(gendered('Se mantiene sentado/a sin apoyo', 'm')).toBe('Se mantiene sentado sin apoyo')
    expect(gendered('Parece contento/a', null)).toBe('Parece contento/a')
  })

  it('la lista que toca es la de la siguiente edad que va a cumplir', () => {
    expect(nextCheckpoint(0).months).toBe(2)
    expect(nextCheckpoint(2).months).toBe(4)
    expect(nextCheckpoint(4).months).toBe(6)
    expect(nextCheckpoint(80).months).toBe(60)
    expect(checkpointLabel(24)).toBe('2 años')
    expect(checkpointLabel(30)).toBe('30 meses')
  })

  it('una sugerencia apuntada cubre su indicador, y al revés', () => {
    expect(coveredIds('primera-sonrisa')).toEqual(['primera-sonrisa', 'm2-social-4'])
    expect(coveredIds('m2-social-4')).toEqual(['m2-social-4', 'primera-sonrisa'])
    const map = doneMap([milestone('b', 'm2-social-4', '2026-12-05'), milestone('a', 'primera-sonrisa', '2026-12-01'), milestone('c', null)])
    expect(map.get('m2-social-4')?.id).toBe('a')
    expect(map.get('primera-sonrisa')?.id).toBe('a')
  })

  it('las ideas del formulario no repiten lo ya apuntado', () => {
    const done = new Set(coveredIds('primera-sonrisa'))
    const groups = milestoneIdeas(3, 'f', done)
    const all = groups.flatMap((g) => g.ideas.map((i) => i.id))
    expect(all).not.toContain('primera-sonrisa')
    expect(all).not.toContain('m2-social-4')
    expect(groups.map((g) => g.label)).toEqual(['Lo más apuntado', 'Hacia los 2 meses', 'Hacia los 4 meses'])
    expect(milestoneIdeas(1, 'f', done).map((g) => g.label)).toEqual(['Hacia los 2 meses'])
    expect(ideaTitle('m2-social-3', 'f')).toBe('Parece contenta cuando os acercáis')
  })

  it('los hitos de antes con otro nombre siguen contando (primera carcajada, se sienta)', () => {
    expect(isDevelopmentIdea('primera-carcajada')).toBe(true)
    expect(coveredIds('primera-carcajada')).toEqual(['primera-risa', 'm6-social-3'])
    expect(motorWindowOf('se-sienta')?.median).toBe(5.9)
    expect(isDevelopmentIdea('primer-bano')).toBe(false)
  })

  it('los primeros pasos llevan la ventana de la OMS', () => {
    expect(motorWindowOf('primeros-pasos')).toMatchObject({ p1: 8.2, median: 12, p99: 17.6 })
    expect(motorWindowOf('primera-sonrisa')).toBeNull()
  })

  it('propone un indicador de su edad, nunca de más de un tramo atrás', () => {
    for (const months of [2, 8, 15, 24]) {
      const idea = developmentIdea(months, 'f', new Set())
      expect(idea).not.toBeNull()
      const prev = [...CHECKPOINTS].reverse().find((c) => c.months < nextCheckpoint(months).months)
      const item = CHECKPOINTS.flatMap((c) => c.items.map((i) => ({ ...i, months: c.months }))).find((i) => i.id === idea!.id)
      const sugg = SUGGESTIONS.find((s) => s.id === idea!.id)
      const at = item?.months ?? sugg?.months ?? sugg?.range?.[1]
      expect(at, `${months} meses → ${idea!.title}`).toBeGreaterThan(prev?.months ?? -1)
    }
  })

  it('a los 24 meses no propone la primera sonrisa aunque no esté apuntada', () => expect(developmentIdea(24, 'f', new Set())!.id).not.toBe('primera-sonrisa'))

  it('con su lista apuntada, una sugerencia de su tramo', () => {
    const done = new Set(CHECKPOINTS.find((c) => c.months === 9)!.items.map((i) => i.id))
    expect(developmentIdea(8, 'f', done)).toEqual({ id: 'de-pie-con-apoyo', title: 'Se mantiene de pie con apoyo' })
  })

  it('con todo apuntado, nada', () => expect(developmentIdea(8, 'f', new Set([...allIds]))).toBeNull())

  it('dice de dónde sale cada idea: la lista de los CDC de su tramo o lo más apuntado', () => {
    expect(ideaSource(CHECKPOINTS.find((c) => c.months === 4)!.items[0].id)).toBe('De la lista de los 4 meses de los CDC')
    expect(ideaSource(CHECKPOINTS.find((c) => c.months === 24)!.items[0].id)).toBe('De la lista de los 2 años de los CDC')
    expect(ideaSource('de-pie-con-apoyo')).toMatch(/^Lo más apuntado hacia los \d+ meses$/)
    expect(ideaSource('no-existe')).toBeNull()
  })
})
