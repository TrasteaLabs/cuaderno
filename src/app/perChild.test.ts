// @vitest-environment jsdom
/**
 * Lo de cada niño (017): sus ajustes de `meta` y de `localStorage`, con la clave vieja leída solo para el primero y sin
 * borrarla; dónde se estaba, de su niño; su archivo; y la medida al nacer de cada gemelo.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { twoSiblings } from '../test/siblings'
import { childMetaKey, readChildMeta, writeChildMeta } from './childMeta'
import { childItemKey, readChildItem, writeChildItem } from './childStorage'
import { readPrefs, writePrefs, DEFAULT_PREFS, META_SLEEP_REMINDERS } from './sleep/reminders'
import { readCalendarPrefs, META_CALENDAR_REMINDERS } from './reminders/prefs'
import { readFoodPrefs, readDismissed, dismissIdea, META_FOOD_REMINDERS, META_IDEA_DISMISSED } from './food/foodReminders'
import { readWidgetNotify } from './sleep/widgetPrefs'
import { META_SLEEP_WIDGET } from '../domain/sleepWidget'
import { readPlace, savePlace } from './resume'
import { ROUTES } from './routes'
import { to } from '../domain/paths'
import { buildArchive } from './memories/archive'
import { isBirthMeasurement } from './timeline/buildTimeline'
import { ofChild } from '../domain/household'
import type { AnyEntry, Entry } from '../domain/types'

afterEach(() => localStorage.clear())

describe('Ajustes de meta por niño', () => {
  it('el primero lee la clave de antes; el segundo empieza de cero; escribir no borra la vieja', async () => {
    const { services, a, b } = await twoSiblings()
    const store = services.store
    await store.setMeta(META_SLEEP_REMINDERS, JSON.stringify({ forgotten: false, noLogHours: 4 }))
    expect(await readPrefs(store, a.id)).toMatchObject({ forgotten: false, noLogHours: 4 })
    expect(await readPrefs(store, b.id)).toEqual(DEFAULT_PREFS)

    await writePrefs(store, b.id, { ...DEFAULT_PREFS, longSleepHours: 3 })
    expect(await readPrefs(store, b.id)).toMatchObject({ longSleepHours: 3 })
    expect(await readPrefs(store, a.id)).toMatchObject({ forgotten: false, noLogHours: 4, longSleepHours: null })

    await writePrefs(store, a.id, { ...DEFAULT_PREFS, forgotten: true })
    expect(await readPrefs(store, a.id)).toMatchObject({ forgotten: true, noLogHours: null })
    // La vieja sigue ahí, tal cual.
    expect(JSON.parse((await store.getMeta(META_SLEEP_REMINDERS))!)).toEqual({ forgotten: false, noLogHours: 4 })
    expect(await store.getMeta(childMetaKey(META_SLEEP_REMINDERS, a.id))).not.toBeNull()
  })

  it('lo mismo con los avisos de la comida, del calendario, la notificación del sueño y las ideas apartadas', async () => {
    const { services, a, b } = await twoSiblings()
    const store = services.store
    await store.setMeta(META_FOOD_REMINDERS, JSON.stringify({ weekly: true }))
    await store.setMeta(META_CALENDAR_REMINDERS, JSON.stringify({ medication: false }))
    await store.setMeta(META_SLEEP_WIDGET, JSON.stringify({ notify: 'never' }))
    await store.setMeta(META_IDEA_DISMISSED, JSON.stringify({ kiwi: '2999-01-01' }))
    expect((await readFoodPrefs(store, a.id)).weekly).toBe(true)
    expect((await readFoodPrefs(store, b.id)).weekly).toBe(false)
    expect((await readCalendarPrefs(store, a.id)).medication).toBe(false)
    expect((await readCalendarPrefs(store, b.id)).medication).toBe(true)
    expect(await readWidgetNotify(store, a.id)).toBe('never')
    expect(await readWidgetNotify(store, b.id)).not.toBe('never')
    expect(await readDismissed(store, a.id)).toEqual({ kiwi: '2999-01-01' })
    expect(await readDismissed(store, b.id)).toEqual({})
    await dismissIdea(store, b.id, ['pera'], 'otra', '2026-11-30')
    expect(Object.keys(await readDismissed(store, b.id))).toEqual(['pera'])
    expect(await readDismissed(store, a.id)).toEqual({ kiwi: '2999-01-01' })
  })

  it('readChildMeta y writeChildMeta, sueltos', async () => {
    const { services, a, b } = await twoSiblings()
    const store = services.store
    await store.setMeta('k', 'viejo')
    expect(await readChildMeta(store, 'k', a.id)).toBe('viejo')
    expect(await readChildMeta(store, 'k', b.id)).toBeNull()
    await writeChildMeta(store, 'k', b.id, 'de Hugo')
    expect(await readChildMeta(store, 'k', b.id)).toBe('de Hugo')
    expect(await readChildMeta(store, 'k', a.id)).toBe('viejo')
  })
})

describe('Lo de localStorage por niño', () => {
  it('el primero hereda la clave vieja y el segundo no; escribir no la borra', () => {
    const a = { id: 'a', first: true }
    const b = { id: 'b', first: false }
    localStorage.setItem('cuaderno.diario', '{"hideSleep":true}')
    expect(readChildItem('cuaderno.diario', a)).toBe('{"hideSleep":true}')
    expect(readChildItem('cuaderno.diario', b)).toBeNull()
    writeChildItem('cuaderno.diario', a, '{}')
    expect(readChildItem('cuaderno.diario', a)).toBe('{}')
    expect(localStorage.getItem('cuaderno.diario')).toBe('{"hideSleep":true}')
    expect(localStorage.getItem(childItemKey('cuaderno.diario', 'a'))).toBe('{}')
  })

  it('dónde se estaba es de su niño; lo guardado antes, sin niño, del primero', () => {
    const now = 1_800_000_000_000
    const a = { id: 'a', first: true }
    const b = { id: 'b', first: false }
    savePlace('real', { tab: 'recuerdos', path: to.months }, now, a)
    expect(readPlace('real', ROUTES, now, a)?.path).toBe(to.months)
    expect(readPlace('real', ROUTES, now, b)).toBeNull()
    savePlace('real', { tab: 'diario', path: null }, now)
    expect(readPlace('real', ROUTES, now, a)?.tab).toBe('diario')
    expect(readPlace('real', ROUTES, now, b)).toBeNull()
  })
})

describe('Su archivo y su medida al nacer', () => {
  it('el archivo de uno no lleva nada del hermano, y sí los contactos de la casa', async () => {
    const { services, a, b } = await twoSiblings()
    const records = await services.store.list({})
    const out = buildArchive(a, records, [], '2.14.0')
    const json = out.entries.find((e) => e.name.endsWith('.json'))
    const text = JSON.stringify(out.entries)
    expect(text).not.toContain('HUGOB')
    expect(text).toContain('LUCIAA')
    expect(json ? JSON.stringify(json) : text).toContain('Pediatra de la casa')
    expect(ofChild(records, b.id).some((r) => r.type === 'contact')).toBe(true)
  })

  it('cada gemelo, su medida al nacer', () => {
    const twin = (id: string) => ({ id, data: { birthDate: '2026-01-01' } }) as Entry<'child'>
    const m = { type: 'measurement', childId: 'x', parentId: null, date: '2026-01-01', data: { note: 'Al nacer' } } as unknown as AnyEntry
    expect(isBirthMeasurement(m, twin('x'))).toBe(true)
    expect(isBirthMeasurement(m, twin('y'))).toBe(false)
  })
})
