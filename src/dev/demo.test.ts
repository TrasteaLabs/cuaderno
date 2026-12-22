// @vitest-environment jsdom
/**
 * `window.__demo` (encargo 001, P2): las herramientas para pintar cualquier estado en «Cuaderno dev» sin esperar a
 * datos reales.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDemo, DICTATION_CASES, DRAFT_CASES, MEMORY_DRAFT_CASES, PROPOSAL_CASES, proposalScript } from './demo'
import { readSettings } from '../assistant/settings'
import { setDraftProvider } from '../app/pediatrician/DraftBlock'
import { overrideRecognizer, recognizer } from '../native/voice'
import type { AskEvent } from '../assistant/ask'
import { forceState, LiveForcing, ServicesProvider, useLive, type Services } from '../app/services'
import { emptyNotebook } from '../app/App'
import { DEMO, type DemoStage } from '../app/notebook'
import { seedDemo } from '../app/demo/demoData'
import { testServices } from '../test/render'

const PANTALLAS = readFileSync(join(process.cwd(), 'docs/pantallas.md'), 'utf8')
const idsInList = new Set([...PANTALLAS.matchAll(/^\| (\d+) \|/gm)].map((m) => m[1]))

afterEach(() => forceState(null))

// Margen por la carga del PC en el `check` completo: pintar cada caso llegó a 30 s (012).
describe('__demo', { timeout: 90_000 }, () => {
  it('cada id de screens() está en pantallas.md, con su nombre', () => {
    const demo = createDemo({ services: () => null, resetDemo: async () => undefined, nav: () => null })
    const screens = demo.screens()
    expect(screens.length).toBe(idsInList.size)
    for (const s of screens) {
      expect(idsInList.has(s.id), s.id).toBe(true)
      expect(PANTALLAS).toContain(`| ${s.id} | ${s.name} |`)
    }
  })

  it("state('cargando') deja useLive sin datos, y state(null) los devuelve", async () => {
    const { services } = await testServices()
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => null })
    const wrapper = ({ children }: { children: ReactNode }) => createElement(ServicesProvider, { value: services, children: createElement(LiveForcing, { children }) })
    const { result } = renderHook(() => useLive(async ({ store }) => store.count({ types: ['child'] }), [], ['child']), { wrapper })
    await waitFor(() => expect(result.current.data).toBe(1))

    act(() => demo.state('cargando'))
    expect(result.current).toEqual({ data: undefined, loading: true, error: null })

    act(() => demo.state('error'))
    expect(result.current.data).toBeUndefined()
    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBeTruthy()

    act(() => demo.state(null))
    await waitFor(() => expect(result.current).toEqual({ data: 1, loading: false, error: null }))
  })

  it('fuera de LiveForcing (la lectura de la niña en App) no se fuerza nada', async () => {
    const { services } = await testServices()
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => null })
    const wrapper = ({ children }: { children: ReactNode }) => createElement(ServicesProvider, { value: services, children })
    const { result } = renderHook(() => useLive(async ({ store }) => store.count({ types: ['child'] }), [], ['child']), { wrapper })
    await waitFor(() => expect(result.current.data).toBe(1))
    act(() => demo.state('cargando'))
    expect(result.current).toEqual({ data: 1, loading: false, error: null })
  })

  it("state('sin-conexion') hace que la sincronización diga que no hay red", async () => {
    const { services } = await testServices()
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => null })
    const wrapper = ({ children }: { children: ReactNode }) => createElement(ServicesProvider, { value: services, children })
    const { result } = renderHook(() => useLive(async (s) => s.sync?.getStatus().error?.code ?? null, [], ['child']), { wrapper })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.data).toBeNull()
    act(() => demo.state('sin-conexion'))
    await waitFor(() => expect(result.current.data).toBe('red'))
  })

  it('empty(true) da un cuaderno sin registros (solo la niña, recién creado)', async () => {
    const { services } = await testServices({ demo: true, ageDays: 200 })
    expect(await services.store.count({})).toBeGreaterThan(20)
    // En Android, de varias sentencias en la misma línea solo se hace la primera: los archivos se quedaban sin quitar.
    const exec = vi.spyOn(services.store.db, 'exec')
    const stages: DemoStage[] = []
    const resetDemo = async (stage: DemoStage) => {
      stages.push(stage)
      await emptyNotebook(services)
      await seedDemo(services.store, { ...DEMO, stage })
    }
    const demo = createDemo({ services: () => services, resetDemo, nav: () => null })
    await demo.empty(true)
    expect(stages).toEqual(['vacia'])
    expect(await services.store.count({ types: ['child'] })).toBe(1)
    expect(await services.store.count({})).toBe(1)
    const lines = exec.mock.calls.flatMap(([sql]) => sql.split('\n'))
    expect(lines).toHaveLength(2)
    for (const line of lines) expect(line.match(/;/g)).toHaveLength(1)
  })

  it('pediatrician({ state }) abre «Para el pediatra» en cada estado (006 P6)', async () => {
    const { services } = await testServices({ demo: true, ageDays: 200 })
    const pushed: string[] = []
    const nav = { push: (p: string) => pushed.push(p), back: () => undefined, setTab: () => undefined, stack: [] as unknown[], tab: 'hoy' }
    const stages: DemoStage[] = []
    const demo = createDemo({ services: () => services, resetDemo: async (s) => void stages.push(s), nav: () => nav as never })
    await demo.pediatrician({ state: 'cargando' })
    expect(pushed.at(-1)).toBe('/pediatra')
    // Con la cita: la primera visita futura del cuaderno de prueba, si la hay.
    await demo.pediatrician({ state: 'datos', cita: true })
    expect(pushed.at(-1)).toMatch(/^\/pediatra(\?cita=.+)?$/)
    await demo.pediatrician({ state: 'vacio' })
    expect(stages).toEqual(['vacia'])
    await expect(demo.pediatrician({ state: 'otro' as never })).rejects.toThrow(/cargando/)
    expect(demo.screens().find((s) => s.id === '80')?.name).toBe('Para el pediatra')
  })

  it('pediatrician({ draft }) enciende el asistente de prueba y pone el guion de «Redactar» (006 P7)', async () => {
    const { services } = await testServices({ demo: true, ageDays: 200 })
    const pushed: string[] = []
    const nav = { push: (p: string) => pushed.push(p), back: () => undefined, setTab: () => undefined, stack: [] as unknown[], tab: 'hoy' }
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => nav as never })
    expect([...DRAFT_CASES]).toEqual(['redactando', 'redactado', 'cifra', 'sin-conexion', 'error'])
    try {
      // Aquí no hay pantalla: abre «Para el pediatra», espera el botón de redactar y avisa de que no aparece.
      await expect(demo.pediatrician({ state: 'datos', draft: 'cifra' })).rejects.toThrow(/no ha aparecido/)
      expect(pushed.at(-1)).toBe('/pediatra')
      expect((await readSettings(services.store)).provider).toBe('fake')
      await expect(demo.pediatrician({ state: 'datos', draft: 'otro' as never })).rejects.toThrow(/redactando/)
    } finally {
      setDraftProvider(null)
    }
  }, 15_000)

  it('memoryDraft({ where: «pie» }) enciende el asistente de prueba, abre una nota con fotos y rechaza lo que no hay (007 P1)', async () => {
    const { services } = await testServices({ demo: true, ageDays: 200 })
    const pushed: string[] = []
    const nav = { push: (p: string) => pushed.push(p), back: () => undefined, setTab: () => undefined, stack: [] as unknown[], tab: 'hoy' }
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => nav as never })
    expect([...MEMORY_DRAFT_CASES]).toEqual(['boton', 'nada', 'pensando', 'propuesta', 'usado', 'sustituir', 'cifra', 'sin-conexion', 'clave', 'cortado'])
    try {
      await expect(demo.memoryDraft({ where: 'pie', state: 'otro' as never })).rejects.toThrow(/boton/)
      await expect(demo.memoryDraft({ where: 'dia' as never, state: 'boton' })).rejects.toThrow(/pie, mes/)
      // Aquí no hay pantalla: abre el formulario de una nota con fotos y avisa de que no aparece el pliegue.
      await expect(demo.memoryDraft({ where: 'pie', state: 'propuesta' })).rejects.toThrow(/no ha aparecido|no tiene un momento con fotos/)
      expect((await readSettings(services.store)).provider).toBe('fake')
    } finally {
      setDraftProvider(null)
    }
  }, 15_000)

  it('memoryDraft({ where: «mes» }) abre la foto del mes nueva del mes 3, con el asistente de prueba (007 P2)', async () => {
    const { services } = await testServices({ demo: true, ageDays: 200 })
    const pushed: string[] = []
    const nav = { push: (p: string) => pushed.push(p), back: () => undefined, setTab: () => undefined, stack: [] as unknown[], tab: 'hoy' }
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => nav as never })
    try {
      // Aquí no hay pantalla: el formulario se pide y el botón no aparece.
      await expect(demo.memoryDraft({ where: 'mes', state: 'propuesta' })).rejects.toThrow(/no ha aparecido/)
      expect(pushed.at(-1)).toBe('/nuevo/monthly?month=3')
      await expect(demo.memoryDraft({ where: 'mes', state: 'nada' })).rejects.toThrow(/no ha aparecido/)
      expect(pushed.at(-1)).toBe('/nuevo/monthly?month=3')
      expect((await readSettings(services.store)).provider).toBe('fake')
    } finally {
      setDraftProvider(null)
    }
  }, 30_000)

  it('dictation(caso) pone el reconocedor de mentira de cada caso y abre su pantalla; null lo quita (006 P5)', async () => {
    const { services } = await testServices({ demo: true, ageDays: 200 })
    const pushed: string[] = []
    const nav = { push: (p: string) => pushed.push(p), back: () => undefined, setTab: () => undefined, stack: [] as unknown[], tab: 'hoy' }
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => nav as never })
    expect([...DICTATION_CASES]).toEqual(['escuchando', 'sinpermiso', 'sinidioma'])
    try {
      await demo.dictation('sinidioma')
      expect(pushed.at(-1)).toBe('/ajustes/asistente')
      expect(await recognizer().availability()).toEqual({ state: 'no_language', canDownload: true })
      // `escuchando` abre la conversación y toca el micrófono (aquí no hay pantalla: espera y avisa).
      await expect(demo.dictation('escuchando')).rejects.toThrow(/no ha aparecido/)
      expect(pushed.at(-1)).toBe('/asistente')
      expect(await recognizer().availability()).toEqual({ state: 'ready' })
      await demo.dictation(null)
      expect(await recognizer().availability()).toEqual({ state: 'unsupported' })
      await expect(demo.dictation('otro' as never)).rejects.toThrow(/escuchando/)
    } finally {
      overrideRecognizer(null)
    }
  }, 15_000)

  it('proposal(caso) pinta la tarjeta de apuntar en cada caso, con la propuesta que hace la app (006 P3)', async () => {
    const { services } = await testServices({ demo: true, ageDays: 200 })
    const events = async (caso: (typeof PROPOSAL_CASES)[number]) => {
      const { run } = await proposalScript(caso, services)
      const out: AskEvent[] = []
      for await (const e of run('', 'fast', new AbortController().signal)) out.push(e)
      return out
    }
    const proposalOf = (ev: AskEvent[]) => ev.flatMap((e) => (e.type === 'proposal' ? [e.proposal] : []))[0]
    const propuesta = proposalOf(await events('propuesta'))
    expect(propuesta.rows.map((r) => r.type)).toEqual(['sleep', 'food_try', 'measurement', 'word'])
    expect(proposalOf(await events('vacia')).rows.every((r) => !r.checked)).toBe(true)
    expect(proposalOf(await events('avisos')).rows.filter((r) => r.problem).length).toBeGreaterThanOrEqual(2)
    const nolo = proposalOf(await events('nolo'))
    expect(nolo.rows).toEqual([])
    expect(nolo.redirects.map((r) => r.what)).toEqual(['vaccine', 'appointment', 'dose', 'allergy', 'paper', 'sleep_start'])
    // «corregido» (P4) es la misma propuesta que «propuesta»: lo corrige la pantalla, en su formulario.
    expect(proposalOf(await events('corregido')).rows.map((r) => r.type)).toEqual(['sleep', 'food_try', 'measurement', 'word'])
    for (const caso of ['error', 'sin-conexion'] as const) {
      const ev = await events(caso)
      expect(ev.at(-1)?.type).toBe('error')
      expect(proposalOf(ev)).toBeUndefined()
    }
    // Una propuesta no se guarda como duda.
    const done = (await events('propuesta')).find((e) => e.type === 'done')
    expect(done?.type === 'done' && done.answer.saveAsQuestion).toBe(false)
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => null })
    await expect(demo.proposal('otro' as never)).rejects.toThrow(/propuesta/)
    expect(demo.screens().find((s) => s.id === '79')?.name).toBe('Apuntar')
    // Los guiones esperan como la conversación de verdad (medio segundo y las palabras de una en una).
  }, 30_000)

  it('sex() pinta el bebé de prueba como niño, sin sexo o niña, con su nombre (016)', async () => {
    const { services } = await testServices()
    const demo = createDemo({ services: () => services, resetDemo: async () => undefined, nav: () => null })
    const child = async () => (await services.store.list<'child'>({ types: ['child'] }))[0].data
    await demo.sex('m')
    expect(await child()).toMatchObject({ sex: 'm', name: 'Hugo' })
    await demo.sex(null)
    expect(await child()).toMatchObject({ sex: null, name: 'Alex' })
    await demo.sex('f', false)
    expect(await child()).toMatchObject({ sex: 'f', name: 'Alex' })
  })

  it('no toca el cuaderno real', async () => {
    const { services } = await testServices()
    const real: Services = { ...services, notebook: 'real' }
    const demo = createDemo({ services: () => real, resetDemo: async () => undefined, nav: () => null })
    await expect(demo.empty(true)).rejects.toThrow(/prueba/)
    await expect(demo.sleep('dormida')).rejects.toThrow(/prueba/)
    await expect(demo.sex('m')).rejects.toThrow(/prueba/)
    expect((await services.store.list<'child'>({ types: ['child'] }))[0].data.sex).toBe('f')
    await expect(demo.proposal('apuntado')).rejects.toThrow(/prueba/)
    await expect(demo.proposal('corregido')).rejects.toThrow(/prueba/)
  })
})
