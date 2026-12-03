import { describe, expect, it } from 'vitest'
import { dismissKeys, ideaCandidates, ideaFor, ideaRhythm, pickIdea, type IdeaInput } from './foodIdea'
import { CATALOG } from './food'
import type { Entry, Reaction } from './types'

let n = 0
const tryOf = (foodId: string, date: string, reaction: Reaction | null = 'ninguna') =>
  ({ id: `t${n++}`, type: 'food_try', childId: 'c', date, data: { foodId, foodName: CATALOG.find((f) => f.id === foodId)?.name ?? foodId, reaction, files: [] } }) as unknown as Entry<'food_try'>
const input = (o: Partial<IdeaInput>): IdeaInput => ({ months: 7, day: '2027-05-10', tries: [], dismissed: {}, ...o })

describe('La idea de Hoy (D26)', () => {
  it('antes de los 6 meses, ninguna', () => {
    expect(pickIdea(input({ months: 5 }))).toBeNull()
  })

  it('primero los alérgenos que no ha probado, empezando por el huevo, con el alimento más fácil', () => {
    expect(pickIdea(input({}))!.food.id).toBe('huevo')
    const sinHuevo = pickIdea(input({ tries: [tryOf('huevo', '2027-05-01')] }))!
    expect(sinHuevo.reason).toBe('alergeno')
    expect(sinHuevo.food.id).toBe('crema-cacahuete')
  })

  it('nunca lo que ya ha probado, lo que todavía no puede, lo «con moderación» ni lo de «otros»', () => {
    const ids = ideaCandidates(input({ tries: [tryOf('lentejas', '2027-05-01')] })).map((i) => i.food.id)
    expect(ids).not.toContain('lentejas')
    expect(ids).not.toContain('miel')
    expect(ids).not.toContain('arroz')
    expect(ids).not.toContain('jamon-cocido')
    expect(ids).not.toContain('agua')
  })

  it('si notasteis algo con un alimento, no sugiere otros con el mismo alérgeno', () => {
    const ids = ideaCandidates(input({ tries: [tryOf('yogur-natural', '2027-05-01', 'algo')] })).map((i) => i.food.id)
    expect(ids).not.toContain('queso-fresco')
    expect(ids).not.toContain('kefir')
  })

  it('con un alérgeno nuevo sin anotar de estos días, primero lo que no es alérgeno (de uno en uno), sin bloquear nada', () => {
    const c = ideaCandidates(input({ tries: [tryOf('huevo', '2027-05-09', null)] }))
    expect(c[0].reason).not.toBe('alergeno')
    expect(c.some((i) => i.reason === 'alergeno')).toBe(true)
  })

  it('«Otra idea» aparta la idea hasta su fecha', () => {
    expect(pickIdea(input({ dismissed: { huevo: '2027-05-17' } }))!.food.id).not.toBe('huevo')
    expect(pickIdea(input({ dismissed: { huevo: '2027-05-09' } }))!.food.id).toBe('huevo')
  })

  it('«Otra idea» sobre un alérgeno aparta el alérgeno entero, no solo ese alimento', () => {
    const tried = [tryOf('huevo', '2027-04-01'), tryOf('crema-cacahuete', '2027-04-02')]
    const first = pickIdea(input({ tries: tried }))!
    expect(first.allergen?.id).toBe('frutos-cascara')
    const next = pickIdea(input({ tries: tried, dismissed: Object.fromEntries(dismissKeys(first).map((k) => [k, '2027-05-17'])) }))!
    expect(next.allergen?.id).not.toBe('frutos-cascara')
  })

  it('ritmo de partida por etapa, y el suyo cuando hay datos', () => {
    expect(ideaRhythm(input({ months: 7 })).days).toBe(3)
    expect(ideaRhythm(input({ months: 15 })).days).toBe(7)
    const tries = ['2027-04-01', '2027-04-06', '2027-04-11', '2027-04-16'].map((d, i) => tryOf(['calabacin', 'calabaza', 'platano', 'pera'][i], d))
    const r = ideaRhythm(input({ tries }))
    expect(r).toMatchObject({ days: 5, personal: true, nextDay: '2027-04-21' })
  })

  it('no hay idea hasta que pasa su ritmo desde el último alimento nuevo; repetir uno ya probado no cuenta', () => {
    const tries = [tryOf('calabacin', '2027-05-09')]
    expect(ideaFor(input({ tries }))).toBeNull()
    expect(ideaFor(input({ tries, day: '2027-05-12' }))).not.toBeNull()
    const again = [...tries, tryOf('calabacin', '2027-05-12')]
    expect(ideaFor(input({ tries: again, day: '2027-05-12' }))).not.toBeNull()
  })
})
