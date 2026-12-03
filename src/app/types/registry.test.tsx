// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import type { IconName } from '../../ui/icons/names'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { seedFixtures } from './fixtures'
import { draftFromEntry, newDraft, type Draft } from '../editor/drafts'
import { saveDraft, validate } from '../editor/save'
import { EditorScreen } from '../editor/EditorScreen'
import { EntryScreen, CHILD_TYPES } from '../screens/EntryScreen'
import { SearchScreen } from '../screens/SearchScreen'
import { DiarioScreen } from '../screens/DiarioScreen'
import { summarize, TIMELINE_TYPES, TYPE_CATEGORY, TYPE_LABEL } from '../../domain/kinds'
import { captureRows, TILE_OF_TYPE, type CaptureKind } from '../../domain/capture'
import { iconFor, TYPE_ICON } from '../../ui/icons'
import { TOTAL_TYPES } from '../hoy/useTodayFacts'
import { addDays, today } from '../../domain/dates'
import { emptyMedication } from '../../domain/medication'
import type { AnyEntry, Entry, RecordType } from '../../domain/types'
import type { Store } from '../../store/records'
import { visitFollowUps } from '../../domain/upcoming'
import { aidById } from '../../content/aids'
import { buildTimeline } from '../timeline/buildTimeline'
import { TimelineItemView } from '../timeline/TimelineItemView'
import { CAPTURE_ACTIONS, captureSub, type CaptureCtx } from '../capture/actions'
import { moduleOf } from './registry'
import { ALL_SPECS } from '../../domain/types/registry'
import { MEMORY_TYPES } from '../../domain/memories'
import { plannedItems } from '../../domain/calendar'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { SRC } from '../../test/imports'

// El cuaderno de ejemplo y el detalle del sueño usan la hora local: la zona, fija antes de cargar nada.
vi.hoisted(() => {
  process.env.TZ = 'Europe/Madrid'
})

/**
 * Los dorados del registro de tipos (C1, punto de revisión 4): lo que los registros dicen, sus borradores, lo
 * que se valida, lo que se guarda y los campos de cada formulario, sobre el cuaderno de ejemplo y los datos de
 * prueba. Se escribieron sobre el código de antes del registro; repartir los tipos no puede cambiar ni un texto
 * ni un dato. Las claves no llevan ids (cada siembra da otros): tipo, fecha, hora y, si se repiten, su orden.
 */

const NOW = new Date('2026-11-10T10:30:00')
const AGE_DAYS = 460
const EDITABLE: RecordType[] = ['note', 'milestone', 'monthly', 'daily', 'health', 'medication', 'measurement', 'vaccine', 'health_fact', 'food_try', 'sleep', 'procedure', 'document', 'contact', 'interview', 'word']
const NOT_EDITABLE: string[] = ['child', 'food', 'album', 'reminder', 'dose', 'question', 'family_fact', 'futuro']

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

const json = (v: unknown) => JSON.stringify(v, null, 1) + '\n'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** El nombre accesible de un campo, por las vías que usan los formularios: aria, su etiqueta o su texto. */
function accessibleName(el: HTMLElement): string {
  const text = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const by = el.getAttribute('aria-labelledby')
  if (by) return by.split(' ').map((id) => text(document.getElementById(id))).join(' ')
  const aria = el.getAttribute('aria-label')
  if (aria) return aria
  const labels = (el as HTMLInputElement).labels
  if (labels?.length) return [...labels].map(text).join(' ')
  if (el.tagName === 'BUTTON' || el.getAttribute('role')) return text(el)
  return el.getAttribute('title') ?? el.getAttribute('placeholder') ?? ''
}

/** Una clave legible por registro: «tipo fecha hora», con «#2», «#3»… si se repite. */
function keysOf(entries: AnyEntry[]): Map<string, string> {
  const seen = new Map<string, number>()
  const keys = new Map<string, string>()
  for (const e of entries) {
    const base = `${e.type} ${e.date ?? '-'} ${e.time ?? '-'}`
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    keys.set(e.id, n > 1 ? `${base} #${n}` : base)
  }
  return keys
}

/** Cambia cada id por la clave de su registro (o «@?» si no es de ninguno). */
function scrub(value: unknown, keys: Map<string, string>): unknown {
  if (typeof value === 'string') return keys.has(value) ? `@${keys.get(value)}` : UUID.test(value) ? '@?' : value
  if (Array.isArray(value)) return value.map((v) => scrub(v, keys))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v, keys)]))
  return value
}

async function notebook() {
  const ctx = await testServices({ demo: true, ageDays: AGE_DAYS })
  await seedFixtures(ctx.services.store, ctx.child)
  const all = (await ctx.services.store.list()) as AnyEntry[]
  return { ...ctx, all, keys: keysOf(all) }
}

const childrenOf = (all: AnyEntry[], e: AnyEntry) => all.filter((c) => c.parentId === e.id)

/** Lo que se pide al abrir «nuevo» de cada tipo, con los parámetros de las rutas que lo abren. */
function newCases(birth: string): [RecordType, Record<string, string>][] {
  return [
    ['note', {}],
    ['note', { letter: '1' }],
    ['note', { audio: '1' }],
    ['note', { birthday: '1' }],
    ['note', { birthday: '3', letter: '1' }],
    ['note', { title: 'En la playa', date: '2026-08-01' }],
    ['interview', {}],
    ['interview', { age: '2' }],
    ['milestone', {}],
    ['milestone', { title: 'Primer diente', suggestion: 'diente-1' }],
    ['daily', {}],
    ['daily', { day: '12' }],
    ['daily', { date: addDays(birth, 3), file: 'f1' }],
    ['monthly', {}],
    ['monthly', { month: '4', file: 'f1' }],
    ['health', {}],
    ['health', { kind: 'revision', cita: '1', date: addDays(today(), 1) }],
    ['health', { contact: 'contacto-1' }],
    ['medication', {}],
    ['medication', { name: 'Dalsy', date: '2026-11-12' }],
    ['measurement', {}],
    ['vaccine', {}],
    ['vaccine', { name: 'Hexavalente', dose: 'hexa-2m' }],
    ['health_fact', {}],
    ['food_try', {}],
    ['food_try', { food: 'huevo', foodName: 'Huevo' }],
    ['sleep', {}],
    ['sleep', { sigue: '1' }],
    ['procedure', {}],
    ['procedure', { title: 'DNI', category: 'identidad', template: 'dni' }],
    ['document', {}],
    ['document', { title: 'Pasaporte', category: 'identidad' }],
    ['contact', {}],
    ['contact', { role: 'Hospital' }],
    ['word', {}],
    ['word', { word: 'aba', date: addDays(birth, 400) }],
  ]
}
const caseKey = ([type, params]: [string, Record<string, string>]) => `${type} ${JSON.stringify(params)}`

/** Lo que cambió entre dos fotos de un registro. */
function diff(before: unknown, after: unknown, path = ''): string[] {
  if (JSON.stringify(before) === JSON.stringify(after)) return []
  const isObj = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v)
  if (isObj(before) && isObj(after)) {
    const a = before as Record<string, unknown>
    const b = after as Record<string, unknown>
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diff(a[k], b[k], path ? `${path}.${k}` : k))
  }
  return [`${path}: ${JSON.stringify(before)} → ${JSON.stringify(after)}`]
}

/** Un registro y sus hijos (también los borrados), sin lo que cambia siempre al guardar. */
async function snapshotOf(store: Store, id: string, keys: Map<string, string>) {
  const strip = ({ updatedAt: _u, hlc: _h, device: _d, ...rest }: Entry) => rest
  const e = (await store.get(id))!
  const kids = await store.list({ parentId: id, includeDeleted: true })
  return { e: strip(e), kids: Object.fromEntries(kids.map((k) => [keys.get(k.id) ?? '@?', strip(k)])) }
}

describe('Los dorados del registro de tipos', { timeout: 20_000 }, () => {
  it('lo que dice cada registro (summarize), y las tablas que salen de los tipos', async () => {
    const { all, keys } = await notebook()
    const summaries = Object.fromEntries(all.map((e) => [keys.get(e.id)!, summarize(e)]))
    const iconName = (icon: IconName) => icon
    const tiles: CaptureKind[][] = [
      ['photo', 'milestone', 'sleep'],
      ['photo', 'food', 'visit'],
      ['photo', 'milestone', 'letter'],
    ]
    const rows = Object.fromEntries(
      [...[-2, 0].map((m) => [m, false] as const), ...[0, 1, 4, 5, 6, 12, 24, 36, 37, 48].map((m) => [m, true] as const)].flatMap(([months, born]) =>
        tiles.map((t) => [`${months} meses ${born ? 'nacida' : 'sin nacer'} · ${t.join(',')}`, captureRows(months, born, t).map((g) => `${g.label}: ${g.kinds.join(', ')}`)]),
      ),
    )
    const sample = (type: RecordType) => all.find((e) => e.type === type)!
    const letter = all.find((e) => e.type === 'note' && e.data.letter)!
    // Las tablas, por orden alfabético: lo que vale es qué dicen, no en qué orden se escribieron.
    const sorted = <V,>(table: Partial<Record<string, V>>) => Object.fromEntries(Object.entries(table).sort(([a], [b]) => a.localeCompare(b)))
    const derived = {
      TYPE_LABEL: sorted(TYPE_LABEL),
      TYPE_CATEGORY: sorted(TYPE_CATEGORY),
      TIMELINE_TYPES: [...TIMELINE_TYPES].sort(),
      CHILD_TYPES: sorted(CHILD_TYPES),
      TILE_OF_TYPE: sorted(TILE_OF_TYPE),
      TYPE_ICON: sorted(Object.fromEntries(Object.entries(TYPE_ICON).map(([t, icon]) => [t, iconName(icon)]))),
      iconFor: {
        carta: iconName(iconFor(letter)),
        nota: iconName(iconFor(sample('note'))),
        notaConFoto: iconName(iconFor({ ...sample('note'), data: { ...(sample('note') as Entry<'note'>).data, letter: false, files: ['f1'] } } as AnyEntry)),
        hito: iconName(iconFor(sample('milestone'))),
      },
      captureRows: rows,
    }
    await expect(json({ summaries: scrub(summaries, keys), derived })).toMatchFileSnapshot('./golden/summaries.json')
  })

  it('los borradores: nuevos con sus parámetros y desde cada registro', async () => {
    const { all, keys, child } = await notebook()
    const fresh = Object.fromEntries(
      [...newCases(child.data.birthDate), ...NOT_EDITABLE.map((t) => [t, {}] as [RecordType, Record<string, string>])].map((c) => {
        try {
          return [caseKey(c), newDraft(c[0], c[1], child)]
        } catch (err) {
          return [caseKey(c), { error: (err as Error).message }]
        }
      }),
    )
    // De los sueños, unos pocos: son cientos y todos iguales; los demás, todos.
    const sleeps = all.filter((e) => e.type === 'sleep')
    const some = new Set([...sleeps.slice(0, 15), ...sleeps.slice(-15)].map((e) => e.id))
    const fromEntries = Object.fromEntries(all.filter((e) => e.type !== 'sleep' || some.has(e.id)).map((e) => [keys.get(e.id)!, draftFromEntry(e, childrenOf(all, e))]))
    await expect(json(scrub({ fresh, fromEntries }, keys))).toMatchFileSnapshot('./golden/drafts.json')
  })

  it('lo que se valida', async () => {
    const { all, keys, child } = await notebook()
    const fresh = Object.fromEntries(newCases(child.data.birthDate).map((c) => [caseKey(c), validate(newDraft(c[0], c[1], child))]))
    const fromEntries = Object.fromEntries(all.filter((e) => EDITABLE.includes(e.type)).map((e) => [keys.get(e.id)!, validate(draftFromEntry(e, childrenOf(all, e)))]))
    const d = <K extends RecordType>(type: K, patch: Partial<Draft<K>> = {}, data: Partial<Draft<K>['data']> = {}): Draft<K> => {
      const base = newDraft(type, {}, child)
      return { ...base, ...patch, data: { ...base.data, ...data } }
    }
    const day = today()
    const at = (h: string) => new Date(`${day}T${h}:00`).toISOString()
    const measure = (weight: string, length = '', head = '') => ({ measurement: { weight, length, head } })
    const edge: Record<string, Draft> = {
      'sin fecha': d('note', { date: '' }, { text: 'Hola' }),
      'fecha mal escrita': d('note', { date: '10/11/2026' }, { text: 'Hola' }),
      'nota solo con título': d('note', {}, { title: 'Hola' }),
      'nota solo con foto': d('note', {}, { files: ['f1'] }),
      'nota con espacios': d('note', {}, { text: '   ', title: ' ' }),
      'hito con título': d('milestone', {}, { title: 'Se sienta sin apoyo' }),
      'foto del mes con foto': d('monthly', {}, { files: ['f1'] }),
      'foto del día con foto': d('daily', {}, { files: ['f1'] }),
      'entrevista con audio': d('interview', {}, { answers: [{ questionId: 'amigo', audioFileId: 'a1' }] }),
      'entrevista con texto vacío': d('interview', {}, { answers: [{ questionId: 'amigo', text: '  ' }] }),
      'medida en gramos': d('measurement', measure('3250')),
      'medida de 200': d('measurement', measure('200')),
      'medida, longitud corta': d('measurement', measure('', '20')),
      'medida, cabeza grande': d('measurement', measure('', '', '70')),
      'medida, peso 41': d('measurement', measure('41')),
      'visita con medida rara': d('health', measure('0,2')),
      'visita con medicina sin hora': d('health', { medications: [{ date: day, time: '', data: { ...emptyMedication(), name: ' Dalsy ', everyHours: 8 } }] }),
      'visita con medicina sin nombre': d('health', { medications: [{ date: day, time: '', data: { ...emptyMedication(), name: '  ', everyHours: 8 } }] }),
      'visita con medicina que acaba antes': d('health', { medications: [{ date: day, time: '09:00', data: { ...emptyMedication(), name: 'Dalsy', everyHours: 8, endDate: addDays(day, -1) } }] }),
      'visita con medicina sin día': d('health', { medications: [{ date: '', time: '09:00', data: { ...emptyMedication(), name: 'Dalsy', everyHours: 8 } }] }),
      'medicina sin nombre': d('medication'),
      'medicina con pauta sin hora': d('medication', { time: '' }, { name: 'Dalsy', everyHours: 8 }),
      'medicina si hace falta sin hora': d('medication', { time: '' }, { name: 'Dalsy', everyHours: null }),
      'medicina que acaba antes': d('medication', { time: '09:00' }, { name: 'Dalsy', everyHours: 8, endDate: addDays(day, -1) }),
      'vacuna con nombre': d('vaccine', {}, { name: 'Hexavalente' }),
      'alergia con nombre': d('health_fact', {}, { title: 'Huevo' }),
      'alimento elegido': d('food_try', {}, { foodName: 'Huevo', foodId: 'huevo' }),
      'sueño sin inicio': d('sleep', {}, { start: '' }),
      'sueño al revés': d('sleep', {}, { start: at('10:00'), end: at('09:00') }),
      'sueño de 17 horas': d('sleep', {}, { start: new Date(NOW.getTime() - 17 * 3600_000).toISOString(), end: NOW.toISOString() }),
      'sueño con un despertar fuera': d('sleep', {}, { start: at('08:00'), end: at('09:00'), wakes: [{ start: at('09:10'), end: at('09:20') }] }),
      'sueño en marcha con un despertar': d('sleep', {}, { start: at('08:00'), end: null, wakes: [{ start: at('09:10'), end: null }] }),
      'trámite con nombre': d('procedure', {}, { title: 'DNI' }),
      'documento con nombre': d('document', {}, { title: 'DNI' }),
      'contacto sin nombre': d('contact', {}, { name: ' ' }),
      'contacto sin qué es': d('contact', {}, { name: 'Marta', role: ' ' }),
      'contacto completo': d('contact', {}, { name: 'Marta', role: 'Pediatra' }),
    }
    const edges = Object.fromEntries(Object.entries(edge).map(([k, v]) => [k, validate(v)]))
    await expect(json(scrub({ fresh, fromEntries, edges }, keys))).toMatchFileSnapshot('./golden/validate.json')
  })

  it('la ida y vuelta del guardado: abrir cada registro y guardar sin tocar nada', async () => {
    const { all, keys, child, services } = await notebook()
    const { store } = services
    const changed: Record<string, string[]> = {}
    let checked = 0
    const total = async () => (await store.list({ includeDeleted: true })).length
    const count = await total()
    for (const original of all.filter((e) => EDITABLE.includes(e.type))) {
      const before = await snapshotOf(store, original.id, keys)
      const e = (await store.get(original.id)) as AnyEntry
      const kids = (await store.list({ parentId: e.id })) as AnyEntry[]
      await saveDraft(store, child, draftFromEntry(e, kids), e, kids)
      const after = await snapshotOf(store, original.id, keys)
      const d = diff(before, after)
      checked++
      if (d.length) changed[keys.get(original.id)!] = scrub(d, keys) as string[]
    }
    const created = (await total()) - count
    await expect(json({ checked, created, changed })).toMatchFileSnapshot('./golden/roundtrip.json')
  })

  it('lo que se guarda al apuntar uno nuevo de cada tipo', async () => {
    const ctx = await testServices({ ageDays: AGE_DAYS })
    const { store } = ctx.services
    const { child } = ctx
    const day = today()
    const filled: [string, Draft][] = newCases(child.data.birthDate).map((c) => [caseKey(c), newDraft(c[0], c[1], child)])
    const d = <K extends RecordType>(type: K, patch: Partial<Draft<K>> = {}, data: Partial<Draft<K>['data']> = {}): Draft<K> => {
      const base = newDraft(type, {}, child)
      return { ...base, ...patch, data: { ...base.data, ...data } }
    }
    filled.push(
      [
        'visita completa',
        d(
          'health',
          {
            measurement: { weight: '7,5', length: '68', head: '43,2' },
            vaccines: [
              { name: ' Hexavalente ', doseIds: ['hexa-2m'], lot: ' AB12 ' },
              { name: '  ', doseIds: [], lot: '' },
            ],
            medications: [
              { date: day, time: '20:00', data: { ...emptyMedication(), name: 'Dalsy', dose: '2 ml', everyHours: 8, days: 3 } },
              { date: day, time: '20:00', data: { ...emptyMedication(), name: 'Apiretal', dose: '3 ml', everyHours: null, minHours: 6 } },
              { date: day, time: '', data: { ...emptyMedication(), name: ' ' } },
            ],
          },
          { kind: 'revision', title: ' Revisión de los 15 meses ', place: 'Centro de salud', text: '' },
        ),
      ],
      ['medida en gramos', d('measurement', { measurement: { weight: '9850', length: '', head: '45,5' } }, { note: ' en casa ' })],
      ['medicina si hace falta con hora', d('medication', { time: '11:00' }, { name: 'Apiretal', everyHours: null })],
      ['trámite hecho', d('procedure', {}, { title: 'Empadronamiento', status: 'hecho' })],
      ['nota con espacios', d('note', {}, { text: '  hola  ', title: '' })],
      ['sueño de noche', d('sleep', {}, { start: new Date(`${addDays(day, -1)}T21:15:00`).toISOString(), end: new Date(`${day}T07:00:00`).toISOString() })],
    )
    const saved: Record<string, unknown> = {}
    for (const [label, draft] of filled) {
      const id = await saveDraft(store, child, draft, null, [])
      const e = (await store.get(id))!
      const kids = await store.list({ parentId: id })
      const strip = ({ id: _id, createdAt: _c, updatedAt: _u, hlc: _h, device: _d, ...rest }: Entry) => rest
      const keys = new Map<string, string>([[child.id, 'niña'], [id, 'este']])
      saved[label] = scrub({ entry: strip(e), children: kids.map((k) => strip(k)) }, keys)
    }
    await expect(json(saved)).toMatchFileSnapshot('./golden/save-new.json')
  })

  it('los campos de cada formulario, al apuntar y al editar', async () => {
    const ctx = await notebook()
    const { all, keys, child } = ctx
    const read = (container: HTMLElement) =>
      [
        `título: ${container.querySelector('.topbar__title')?.textContent ?? ''}`,
        ...[...container.querySelectorAll<HTMLElement>('input, select, textarea, button, [role="radio"], [role="checkbox"], [role="switch"], [role="combobox"]')].map((el) => {
          const tag = el.tagName.toLowerCase()
          const type = el instanceof HTMLInputElement ? `:${el.type}` : ''
          const role = el.getAttribute('role') ? `[${el.getAttribute('role')}]` : ''
          const state = [el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-checked') === 'true' || (el instanceof HTMLInputElement && el.checked) ? 'marcado' : '', (el as HTMLButtonElement).disabled ? 'desactivado' : ''].filter(Boolean)
          const value = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement ? ` = ${JSON.stringify(el.value)}` : ''
          return `${tag}${type}${role}: ${accessibleName(el)}${value}${state.length ? ` (${state.join(', ')})` : ''}`
        }),
      ]
    /** Hasta que deja de cambiar: los selectores de alimento, médico y vacunas leen aparte. */
    async function settle(container: HTMLElement): Promise<string[]> {
      let prev = ''
      for (let i = 0; i < 50; i++) {
        await act(() => new Promise<void>((r) => setTimeout(r, 15)))
        const now = read(container)
        if (JSON.stringify(now) === prev && now.length > 1) return now
        prev = JSON.stringify(now)
      }
      return JSON.parse(prev)
    }
    const forms: Record<string, string[]> = {}
    for (const c of newCases(child.data.birthDate)) {
      const r = renderScreen(<EditorScreen />, ctx, { params: { type: c[0], ...c[1] } })
      forms[`nuevo ${caseKey(c)}`] = await settle(r.container)
      r.unmount()
    }
    const pick = (label: string, e: AnyEntry | undefined) => (e ? ([[label, e]] as [string, AnyEntry][]) : [])
    const editing: [string, AnyEntry][] = [
      ...EDITABLE.flatMap((t) => pick(`editar ${t}`, all.find((e) => e.type === t && !e.parentId))),
      ...pick('editar carta', all.find((e) => e.type === 'note' && e.data.letter)),
      ...pick('editar cita', all.find((e) => e.type === 'health' && e.date! > today())),
      ...pick('editar visita con hijos', all.find((e) => e.type === 'health' && all.some((c) => c.parentId === e.id && c.type === 'measurement'))),
      ...pick('editar está mala', all.find((e) => e.type === 'health' && e.data.kind === 'enfermedad')),
      ...pick('editar medicina antigua', all.find((e) => e.type === 'health' && e.data.kind === 'medicacion')),
      ...pick('editar medicina de una visita', all.find((e) => e.type === 'medication' && !!e.parentId)),
      ...pick('editar sueño con despertares', all.find((e) => e.type === 'sleep' && !!e.data.wakes?.length)),
      ...pick('editar contacto centro', all.find((e) => e.type === 'contact' && e.data.kind === 'centro')),
    ]
    for (const [label, e] of editing) {
      const r = renderScreen(<EditorScreen />, ctx, { params: { id: e.id } })
      forms[`${label} (${keys.get(e.id)})`] = await settle(r.container)
      r.unmount()
    }
    await expect(json(scrub(forms, keys))).toMatchFileSnapshot('./golden/forms.json')
  }, 60_000)

  it('el detalle de cada registro: su clase, sus botones y su texto', async () => {
    const ctx = await notebook()
    const { keys, child } = ctx
    const { store } = ctx.services
    const future = await store.create({ type: 'futuro' as RecordType, childId: child.id, date: addDays(today(), -1), time: '12:00', data: { texto: 'una palabra nueva', files: [] } as never })
    // Una cita apuntada antes y ya pasada, sin completar: «Apuntar lo que os dijeron».
    vi.setSystemTime(new Date(NOW.getTime() - 3 * 86_400_000))
    const past = await store.create({ type: 'health', childId: child.id, date: addDays(today(NOW), -1), time: '09:30', data: { kind: 'revision', title: 'Revisión de los dientes', files: [] } })
    vi.setSystemTime(NOW)
    const everything = (await store.list()) as AnyEntry[]
    keys.set(future.id, 'futuro')
    keys.set(past.id, 'cita pasada')
    const read = (container: HTMLElement) => ({
      clase: container.querySelector('article')?.className ?? null,
      botones: [...container.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? (b.textContent ?? '').replace(/\s+/g, ' ').trim()),
      texto: (container.textContent ?? '').replace(/\s+/g, ' ').trim(),
    })
    /** Hasta dos lecturas iguales: los percentiles, los documentos enlazados, las visitas de un contacto y los vecinos leen aparte. */
    async function settle(container: HTMLElement) {
      let prev = ''
      for (let i = 0; i < 50; i++) {
        await act(() => new Promise<void>((r) => setTimeout(r, 15)))
        const now = JSON.stringify(read(container))
        if (now === prev && read(container).texto) return JSON.parse(now)
        prev = now
      }
      return JSON.parse(prev)
    }
    // De cada tipo, los tres primeros (de los que cuelgan de otro, aparte) y los casos que pintan algo propio.
    const types = [...new Set(everything.map((e) => e.type))]
    const firsts = types.flatMap((t) => [...everything.filter((e) => e.type === t && !e.parentId).slice(0, 3), ...everything.filter((e) => e.type === t && e.parentId).slice(0, 2)])
    const special = [
      everything.find((e) => e.type === 'note' && e.data.letter),
      everything.find((e) => e.type === 'health' && e.date! > today()),
      everything.find((e) => e.type === 'health' && visitFollowUps([e], new Date()).length > 0),
      everything.find((e) => e.type === 'health' && everything.some((c) => c.parentId === e.id && c.type === 'measurement')),
      everything.find((e) => e.type === 'health' && everything.some((c) => c.parentId === e.id && c.type === 'vaccine')),
      everything.find((e) => e.type === 'health' && e.data.kind === 'enfermedad'),
      everything.find((e) => e.type === 'health' && e.data.kind === 'medicacion'),
      everything.find((e) => e.type === 'procedure' && aidById(e.data.templateId)),
      everything.find((e) => e.type === 'procedure' && e.data.history.length > 1),
      everything.find((e) => e.type === 'food_try' && e.data.reaction === 'leve'),
      everything.find((e) => e.type === 'sleep' && !!e.data.wakes?.length),
      everything.find((e) => e.type === 'sleep' && !e.data.end),
      everything.find((e) => e.type === 'contact' && e.data.kind === 'centro'),
      everything.find((e) => e.type === 'health_fact' && e.data.status !== 'activa'),
    ].filter((e): e is AnyEntry => !!e)
    const cases = [...new Map([...firsts, ...special].map((e) => [e.id, e])).values()]
    const details: Record<string, unknown> = {}
    for (const e of cases) {
      const r = renderScreen(<EntryScreen />, ctx, { params: { id: e.id } })
      details[keys.get(e.id)!] = await settle(r.container)
      r.unmount()
    }
    await expect(json(scrub(details, keys))).toMatchFileSnapshot('./golden/entry.json')
  }, 60_000)

  it('las filas del Diario y las acciones de «+»', async () => {
    const ctx = await notebook()
    const { all, keys, child } = ctx
    const sleeps = all.filter((e): e is Entry<'sleep'> => e.type === 'sleep')
    const items = buildTimeline(all, sleeps, child, null).flatMap((m) => m.days.flatMap((d) => d.items))
    const r = renderScreen(
      <>
        {items.map((item) => (
          <TimelineItemView key={item.key} item={item} />
        ))}
      </>,
      ctx,
    )
    await act(() => new Promise<void>((done) => setTimeout(done, 50)))
    const buttons = [...r.container.querySelectorAll<HTMLElement>(':scope > button')]
    expect(buttons).toHaveLength(items.length)
    const rows = Object.fromEntries(
      items.map((item, i) => {
        const b = buttons[i]
        const key = item.kind === 'entry' ? keys.get(item.entry.id)! : item.kind === 'birth' ? 'nacimiento' : `sueño ${item.date}`
        return [key, { clase: b.className, etiqueta: b.getAttribute('aria-label'), texto: (b.textContent ?? '').replace(/\s+/g, ' ').trim(), icono: ((i) => (i ? `${i.getAttribute('data-icon')}${i.classList.contains('icon--filled') ? ' (relleno)' : ''}` : null))(b.querySelector('[data-icon]')), partes: [...b.querySelectorAll('span')].map((s) => s.className).join(' ') }]
      }),
    )
    r.unmount()

    const iconName = (icon: IconName) => icon
    const contexts: CaptureCtx[] = [
      { born: false, ageMonths: -2, day: '2026-11-10' },
      { born: true, ageMonths: 0, day: '2026-11-10' },
      { born: true, ageMonths: 1, day: '2026-11-10' },
      { born: true, ageMonths: 8, day: '2026-11-10' },
      { born: true, ageMonths: 30, day: '2026-12-31' },
    ]
    const actions = Object.fromEntries(
      Object.entries(CAPTURE_ACTIONS)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([kind, a]) => [
          kind,
          { icon: iconName(a.icon), label: a.label, tileLabel: a.tileLabel ?? null, cat: a.cat, porEdad: contexts.map((c) => `${c.born ? `${c.ageMonths} meses` : 'sin nacer'}: ${captureSub(a, c) ?? '-'} → ${JSON.stringify(a.target(c))}`) },
        ]),
    )
    await expect(json(scrub({ rows, actions }, keys))).toMatchFileSnapshot('./golden/timeline-capture.json')
  }, 60_000)
})

describe('«+» por tipos', () => {
  it('cada fila de «+» de un tipo tiene su acción en el módulo de ese tipo, y ninguno trae acciones de otro', () => {
    for (const spec of ALL_SPECS) {
      const own = Object.keys(moduleOf(spec.type).capture ?? {}).sort()
      // La foto solo es loseta: no tiene fila, pero es de la nota.
      const rows = [...(spec.capture ?? []).map((c) => c.kind), ...(spec.type === 'note' ? ['photo'] : [])].sort()
      expect([spec.type, own]).toEqual([spec.type, rows])
    }
  })
})

describe('El guardado por tipos', () => {
  it('avisa de su tipo y de los de sus hijos, y de nada más', async () => {
    const ctx = await testServices({ ageDays: AGE_DAYS })
    const { store } = ctx.services
    const heard: string[][] = []
    store.subscribe((types) => heard.push([...types].sort()))
    for (const type of ['health', 'medication', 'note', 'contact', 'sleep'] as RecordType[]) await saveDraft(store, ctx.child, newDraft(type, {}, ctx.child), null, [])
    expect(heard).toEqual([['health', 'measurement', 'medication', 'vaccine'], ['dose', 'medication'], ['note'], ['contact'], ['sleep']])
  })

  it('lo que se guarda desde el editor recuenta los registros de Hoy (el aviso de la copia)', () => {
    expect(EDITABLE.filter((t) => !TOTAL_TYPES.includes(t))).toEqual([])
  })

  it('un tipo que este móvil no conoce no se guarda', async () => {
    const ctx = await testServices({ ageDays: AGE_DAYS })
    const { store } = ctx.services
    const before = await store.count()
    const draft = { type: 'futuro' as RecordType, date: today(), time: '', data: { texto: 'algo' } } as unknown as Draft
    await expect(saveDraft(store, ctx.child, draft, null, [])).rejects.toThrow('Tipo no editable: futuro')
    expect(await store.count()).toBe(before)
  })
})

describe('Lo retirado en la 2.2.1 (D79): las temperaturas y los dientes ya guardados', () => {
  it('se conservan tal cual y se leen como «Registro», en Otros, sin poder guardarse encima', async () => {
    const ctx = await testServices({ ageDays: AGE_DAYS })
    const { store } = ctx.services
    const temp = await store.create({ type: 'temperature' as RecordType, childId: ctx.child.id, date: today(), time: '07:40', data: { celsius: 38.2, method: 'axilar' } as never })
    const tooth = await store.create({ type: 'tooth' as RecordType, childId: ctx.child.id, date: today(), time: null, data: { tooth: 81 } as never })
    for (const [e, data] of [[temp, { celsius: 38.2, method: 'axilar' }], [tooth, { tooth: 81 }]] as const) {
      const kept = await store.get(e.id)
      expect(kept?.deletedAt ?? null).toBeNull()
      expect(kept?.data).toEqual(data)
      expect(summarize(kept as AnyEntry).title).toBe('Registro')
      expect(TYPE_CATEGORY[kept!.type]).toBe('other')
      await expect(saveDraft(store, ctx.child, { type: kept!.type, date: today(), time: '', data: {} } as unknown as Draft, kept, [])).rejects.toThrow('Tipo no editable')
    }
  })
})

describe('Un tipo que este móvil no conoce (llegado por Drive desde una versión más nueva)', { timeout: 20_000 }, () => {
  async function withFuture() {
    const ctx = await testServices({ demo: true, ageDays: AGE_DAYS })
    const future = await ctx.services.store.create({ type: 'futuro' as RecordType, childId: ctx.child.id, date: addDays(today(), -1), time: '12:00', data: { texto: 'una palabra nueva', files: [] } as never })
    return { ctx, future }
  }

  it('sus tablas no dan undefined: «Registro», en Otros, con un icono', () => {
    const e = { type: 'futuro', data: {}, date: '2026-11-09' } as unknown as AnyEntry
    expect(TYPE_LABEL['futuro' as RecordType]).toBe('Registro')
    expect(TYPE_CATEGORY['futuro' as RecordType]).toBe('other')
    expect(TYPE_ICON['futuro' as RecordType]).toBeTruthy()
    expect(iconFor(e)).toBeTruthy()
    expect(summarize(e).title).toBe('Registro')
  })

  it('Buscar lo encuentra sin romperse', async () => {
    const { ctx } = await withFuture()
    renderScreen(<SearchScreen />, ctx)
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar' }), { target: { value: 'palabra nueva' } })
    expect(await screen.findByText('Registro')).toBeInTheDocument()
  })

  it('el Diario se pinta igual', async () => {
    const { ctx } = await withFuture()
    renderScreen(<DiarioScreen />, ctx)
    expect((await screen.findAllByRole('button', { name: /Tu primer año/ })).length).toBeGreaterThan(0)
  })

  it('su hoja dice «Registro», con su fecha, sin «Editar» ni «Eliminar»', async () => {
    const { ctx, future } = await withFuture()
    const r = renderScreen(<EntryScreen />, ctx, { params: { id: future.id } })
    expect(await screen.findByRole('heading', { level: 1, name: 'Registro' })).toBeInTheDocument()
    expect(r.container.querySelector('.entry__kicker')?.textContent).toContain('Registro')
    expect(r.container.querySelector('.entry__when')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull()
  })

  it('el editor no lo abre', async () => {
    const { ctx, future } = await withFuture()
    renderScreen(<EditorScreen />, ctx, { params: { id: future.id } })
    expect(await screen.findByText('Este tipo de registro no se puede editar aquí.')).toBeInTheDocument()
  })
})


describe('La duda y el hecho del asistente (005 P4, H25)', { timeout: 20_000 }, () => {
  const NEW = ['question', 'family_fact'] as const

  it('están en ALL_SPECS y en TYPE_MODULES, sin filas de «+» ni formulario', () => {
    for (const t of NEW) {
      expect(ALL_SPECS.map((s) => s.type)).toContain(t)
      expect(moduleOf(t).spec.type).toBe(t)
      expect(moduleOf(t).capture ?? {}).toEqual({})
      expect(moduleOf(t).editor).toBeUndefined()
    }
    const kinds = Object.keys(CAPTURE_ACTIONS)
    expect(kinds).not.toContain('question')
    expect(kinds).not.toContain('family_fact')
  })

  it('no salen en el Diario, en Hoy (cuenta y lo próximo), en los recuerdos ni en el calendario', () => {
    for (const t of NEW) {
      expect(TIMELINE_TYPES).not.toContain(t)
      expect(TOTAL_TYPES).not.toContain(t)
      expect(MEMORY_TYPES).not.toContain(t)
    }
    // `UPCOMING_TYPES` no se exporta: se lee de su fichero.
    const upcoming = readFileSync(join(SRC, 'app', 'hoy', 'useUpcoming.tsx'), 'utf8').match(/const UPCOMING_TYPES: RecordType\[\] = \[([^\]]*)\]/)?.[1] ?? ''
    expect(upcoming).toContain("'monthly'")
    for (const t of NEW) expect(upcoming).not.toContain(`'${t}'`)
    // El calendario: lo planeado sale solo de vacunas y trámites (su firma), y lo apuntado, de `TIMELINE_TYPES`.
    expect(plannedItems.length).toBe(6)
    const calendar = readFileSync(join(SRC, 'app', 'screens', 'CalendarScreen.tsx'), 'utf8')
    expect(calendar).toMatch(/store\.list\(\{ types: TIMELINE_TYPES\.filter/)
  })

  it('la duda se abre en la hoja de registro con su vista: pregunta, respuesta, origen con su fuente y la marca', async () => {
    const ctx = await testServices({ ageDays: AGE_DAYS })
    const q = await ctx.services.store.create({
      type: 'question',
      childId: ctx.child.id,
      date: today(),
      time: '10:00',
      data: {
        question: '¿Cuándo puede tomar huevo?',
        answer: 'Desde los 6 meses, bien cocido.\nPoco a poco.',
        origin: [{ kind: 'guide', title: 'Empezar a comer', sourceTitle: 'AEP: Alimentación complementaria', url: 'https://example.org/aep', reviewedAt: '2026-10-19' }, { kind: 'ai' }],
        forPediatrician: true,
        author: 'Mamá',
        provider: 'anthropic',
        model: 'claude-haiku-5-5',
      },
    })
    const r = renderScreen(<EntryScreen />, ctx, { params: { id: q.id } })
    expect(await screen.findByRole('heading', { level: 1, name: '¿Cuándo puede tomar huevo?' })).toBeInTheDocument()
    expect(r.container.querySelector('.entry__kicker')?.textContent).toContain('Duda')
    const text = (r.container.textContent ?? '').replace(/\s+/g, ' ')
    expect(text).toContain('Desde los 6 meses, bien cocido.')
    expect(text).toContain('Poco a poco.')
    expect(text).toContain('Empezar a comer')
    expect(text).toContain('Respuesta de IA, sin revisar')
    expect(screen.getByRole('link', { name: /AEP: Alimentación complementaria/ })).toHaveAttribute('href', 'https://example.org/aep')
    expect(text).toContain('Para preguntar al pediatra')
    expect(text).toContain('Mamá')
    // Se borra (lógico, con «Deshacer»), pero no se edita con el formulario.
    expect(screen.getByRole('button', { name: 'Eliminar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
  })

  it('el hecho se abre con su texto y se puede eliminar', async () => {
    const ctx = await testServices({ ageDays: AGE_DAYS })
    const f = await ctx.services.store.create({ type: 'family_fact', childId: ctx.child.id, date: today(), data: { text: 'Vamos a la guardería desde enero', author: 'Papá' } })
    renderScreen(<EntryScreen />, ctx, { params: { id: f.id } })
    expect(await screen.findByRole('heading', { level: 1, name: 'Vamos a la guardería desde enero' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Eliminar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
  })

  it('el editor no abre ninguno de los dos', async () => {
    const ctx = await testServices({ ageDays: AGE_DAYS })
    const f = await ctx.services.store.create({ type: 'family_fact', childId: ctx.child.id, date: today(), data: { text: 'Duerme en su cuarto' } })
    renderScreen(<EditorScreen />, ctx, { params: { id: f.id } })
    expect(await screen.findByText('Este tipo de registro no se puede editar aquí.')).toBeInTheDocument()
  })

  // Caso límite de la versión anterior (D78): un móvil con la 2.4 no tiene estos tipos en su registro y los lee por el
  // camino de un tipo desconocido. Se simula guardando sus mismos datos bajo un tipo que este móvil no conoce.
  it('un móvil sin ellos los lee como «Registro», en Otros, sin romperse (Buscar, Diario y la hoja)', async () => {
    const ctx = await testServices({ demo: true, ageDays: AGE_DAYS })
    const { store } = ctx.services
    const q = await store.create({ type: 'question_sin_conocer' as RecordType, childId: ctx.child.id, date: addDays(today(), -1), time: '10:00', data: { question: '¿Cuándo puede tomar huevo?', answer: 'Desde los 6 meses', origin: [{ kind: 'ai' }], forPediatrician: false, provider: 'fake', model: 'fake-fast' } as never })
    await store.create({ type: 'family_fact_sin_conocer' as RecordType, childId: ctx.child.id, date: addDays(today(), -1), data: { text: 'Vamos a la guardería desde enero' } as never })
    expect(summarize((await store.get(q.id)) as AnyEntry).title).toBe('Registro')
    expect(TYPE_CATEGORY[q.type]).toBe('other')
    const s = renderScreen(<SearchScreen />, ctx)
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar' }), { target: { value: 'guardería' } })
    expect(await screen.findByText('Registro')).toBeInTheDocument()
    s.unmount()
    const d = renderScreen(<DiarioScreen />, ctx)
    expect((await screen.findAllByRole('button', { name: /Tu primer año/ })).length).toBeGreaterThan(0)
    d.unmount()
    renderScreen(<EntryScreen />, ctx, { params: { id: q.id } })
    expect(await screen.findByRole('heading', { level: 1, name: 'Registro' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull()
  })
})
