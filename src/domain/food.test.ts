import { describe, expect, it } from 'vitest'
import { CATALOG, foodAvailability, foodHistories, historyLine, isIronRich, likedLine, searchFoods } from './food'
import type { Entry, Reaction } from './types'
import { AVOID_LINKS, FOOD_RULES } from '../content/foodRules'
import feeding from '../content/feeding.json'
import prep from '../content/feedingPrep.json'

describe('Mapa de alimentos', () => {
  it('cada regla corresponde a un alimento del catálogo con una cautela verificada (la suya o una de A1)', () => {
    for (const id of Object.keys(FOOD_RULES)) {
      const food = CATALOG.find((f) => f.id === id)
      expect(food, id).toBeDefined()
      expect(Boolean(food!.caution) || id in prep.foodSafety, id).toBe(true)
    }
  })

  it('cada enlace a «qué evitar» existe en el contenido verificado', () => {
    const names = new Set(feeding.avoid.map((a) => a.food))
    for (const [id, links] of Object.entries(AVOID_LINKS)) {
      expect(CATALOG.find((f) => f.id === id), id).toBeDefined()
      for (const l of links) expect(names.has(l), l).toBe(true)
    }
  })

  it('a los 7 meses: calabacín sí, huevo con cuidado, sal todavía no (desde los 12)', () => {
    expect(foodAvailability({ id: 'calabacin' }, 7).status).toBe('puede')
    expect(foodAvailability({ id: 'huevo' }, 7).status).toBe('cuidado')
    expect(foodAvailability({ id: 'sal' }, 7)).toEqual({ status: 'todavia', from: 12 })
  })

  it('miel y zumo: azúcares libres, todavía no hasta los 2 años como dice la guía de 12-23 meses', () => {
    expect(foodAvailability({ id: 'miel' }, 15)).toEqual({ status: 'todavia', from: 24 })
    expect(foodAvailability({ id: 'zumo' }, 15)).toEqual({ status: 'todavia', from: 24 })
    expect(foodAvailability({ id: 'miel' }, 24).status).toBe('moderacion')
  })

  it('al cumplir la edad, la restricción pasa a su nivel siguiente', () => {
    expect(foodAvailability({ id: 'sal' }, 12).status).toBe('moderacion')
    expect(foodAvailability({ id: 'pez-espada' }, 60)).toEqual({ status: 'todavia', from: 120 })
  })

  it('antes de los 6 meses nada está disponible todavía', () => {
    expect(foodAvailability({ id: 'calabacin' }, 4)).toEqual({ status: 'todavia', from: 6 })
  })

  it('marca los ricos en hierro', () => {
    expect(isIronRich({ id: 'ternera', group: 'carne' })).toBe(true)
    expect(isIronRich({ id: 'pera', group: 'fruta' })).toBe(false)
  })

  it('la búsqueda pone primero el nombre exacto y lo que empieza así', () => {
    expect(searchFoods(CATALOG, 'miel')[0].id).toBe('miel')
    expect(searchFoods(CATALOG, 'pan')[0].id).toBe('pan')
    expect(searchFoods(CATALOG, 'Cacahuete').map((f) => f.id).slice(0, 2)).toEqual(['cacahuete', 'crema-cacahuete'])
  })

  it('el historial se cuenta como hechos, sin diagnóstico (D23)', () => {
    let n = 0
    const t = (date: string, reaction: Reaction | null, liked: -1 | 0 | 1 | null = null) =>
      ({ id: `t${n++}`, type: 'food_try', childId: 'c', date, data: { foodId: 'pera', foodName: 'Pera', reaction, liked, files: [] } }) as unknown as Entry<'food_try'>
    const fmt = (d: string) => d.slice(5)
    const h = (xs: Entry<'food_try'>[]) => foodHistories(xs).get('pera')!
    expect(historyLine(h([t('2026-01-20', 'ninguna')]), fmt)).toBe('Sin reacción · el 01-20')
    expect(historyLine(h([t('2026-01-20', 'algo'), t('2026-02-01', 'ninguna')]), fmt)).toBe('El 01-20 notasteis algo · después, 1 vez sin reacción')
    // Los registros antiguos con «leve» cuentan como «notasteis algo».
    expect(h([t('2026-01-20', 'leve')]).status).toBe('reaccion')
    expect(h([t('2026-01-20', 'ninguna'), t('2026-03-01', 'diagnosticada')]).status).toBe('diagnosticada')
    expect(historyLine(h([t('2026-01-20', null)]), fmt)).toBe('Probado el 01-20 · falta apuntar cómo fue')
    expect(likedLine(h([t('2026-01-20', 'ninguna', 1), t('2026-02-01', 'ninguna', 0), t('2026-03-01', 'ninguna', 1)]))).toBe('Le gustó 2 veces · indiferente 1 vez')
    expect(likedLine(h([t('2026-01-20', 'ninguna')]))).toBeNull()
    // La fecha es la de la última sin reacción, no la de una prueba sin anotar.
    expect(historyLine(h([t('2026-03-01', 'ninguna'), t('2026-03-05', null)]), fmt)).toBe('1 vez sin reacción · la última, el 03-01')
  })

  it('dos veces el mismo día van por su hora, venga la lista como venga', () => {
    const t = (id: string, time: string | null, reaction: Reaction, createdAt = '2026-01-20T21:00:00Z') =>
      ({ id, type: 'food_try', childId: 'c', date: '2026-01-20', time, createdAt, data: { foodId: 'huevo', foodName: 'Huevo', reaction, files: [] } }) as unknown as Entry<'food_try'>
    const line = (xs: Entry<'food_try'>[]) => historyLine(foodHistories(xs).get('huevo')!, (d) => d.slice(5))
    const lunch = t('comida', '13:00', 'ninguna')
    const dinner = t('cena', '20:00', 'algo')
    // La pantalla los pide de más nuevo a más viejo; el asistente, al revés.
    for (const list of [[dinner, lunch], [lunch, dinner]]) {
      expect(foodHistories(list).get('huevo')!.tries.map((x) => x.id)).toEqual(['comida', 'cena'])
      expect(line(list)).toBe('El 01-20 notasteis algo')
    }
    // Sin hora, por el orden en que se apuntaron.
    expect(line([t('b', null, 'ninguna', '2026-01-20T20:00:00Z'), t('a', null, 'algo', '2026-01-20T13:00:00Z')])).toBe('El 01-20 notasteis algo · después, 1 vez sin reacción')
  })
})
