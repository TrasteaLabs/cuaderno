// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { activate } from '../../assistant/settings'
import { addDays, today } from '../../domain/dates'
import { forceState, LiveForcing } from '../services'
import { AssistantProvider } from '../assistant/AssistantContext'
import { DRAFT_SCRIPTS, fakeProvider } from '../../assistant/providers/fake'
import { handleBack } from '../../ui/back'
import { setDraftProvider } from './DraftBlock'
import { PediatricianScreen } from './PediatricianScreen'

const keepOn = vi.hoisted(() => vi.fn(async (_on: boolean) => undefined))
vi.mock('../../native/screen', () => ({ Screen: { keepOn } }))

/**
 * 006 P6 (H16, H17, H21): «Para el pediatra». Se abre con el asistente apagado (sin tortuga ni nada que redactar y sin
 * ninguna llamada a la red), con la cita bajo el título si llega `?cita=`, el periodo en su hoja con tres radios y los
 * cinco estados. Las cifras se comprueban contra sus pantallas en `src/domain/pediatrician.test.ts`.
 */

const day = (n: number) => addDays(today(), n)

async function mount(opts: { enabled?: boolean; data?: boolean; params?: Record<string, string> } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: 250 })
  const { store } = ctx.services
  const childId = ctx.child.id
  if (opts.enabled) await activate(store, 'fake')
  const ids: Record<string, string> = {}
  ids.past = (await store.create({ type: 'health', childId, date: day(-60), time: '10:00', data: { kind: 'revision', title: 'Revisión de los 6 meses', files: [] } })).id
  ids.next = (await store.create({ type: 'health', childId, date: day(20), time: '10:30', data: { kind: 'revision', title: 'Revisión de los 9 meses', files: [] } })).id
  if (opts.data !== false) {
    await store.create({ type: 'measurement', childId, date: day(-60), data: { weightKg: 7.3, lengthCm: 66, headCm: 42 } })
    await store.create({ type: 'measurement', childId, date: day(-2), data: { weightKg: 8.14, lengthCm: 70.5, headCm: 44 } })
    await store.create({ type: 'food_try', childId, date: day(-10), data: { foodId: 'lentejas', foodName: 'Lentejas', reaction: 'ninguna', files: [] } })
    ids.doubt = (await store.create({ type: 'question', childId, date: day(-3), data: { question: '¿Cuándo se puede dar el huevo entero?', answer: 'x', origin: [{ kind: 'ai' }], forPediatrician: true, provider: 'fake', model: 'fake' } })).id
  }
  const r = renderScreen(
    <AssistantProvider>
      <LiveForcing>
        <PediatricianScreen />
      </LiveForcing>
    </AssistantProvider>,
    ctx,
    { params: opts.params ?? {} },
  )
  await act(() => new Promise((res) => setTimeout(res, 40)))
  return { ...r, ctx, store, ids }
}

afterEach(() => {
  forceState(null)
  setDraftProvider(null)
  Reflect.deleteProperty(navigator, 'clipboard')
  vi.restoreAllMocks()
})

describe('Para el pediatra (H16)', () => {
  it('con el asistente apagado se abre entero, sin tortuga ni «Redactar», y sin llamar a la red', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    await mount()
    expect(screen.getByRole('heading', { level: 1, name: 'Para el pediatra' })).toBeInTheDocument()
    for (const h of ['Medidas', 'Vacunas', 'Sueño', 'Alimentos nuevos', 'Dudas para el pediatra']) expect(screen.getByRole('heading', { level: 2, name: new RegExp(h) })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Preguntar al cuaderno/ })).toBeNull()
    expect(screen.queryByText(/Redactar/)).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  // 006 P7: la tortuga pasa del primer apartado al bloque de redactar (diseño §18).
  it('con el asistente activado, la tortuga se apoya en el bloque de redactar, sin burbuja', async () => {
    await mount({ enabled: true })
    const turtle = await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
    expect(turtle.closest('.perch')!.querySelector('.ped-draft')).not.toBeNull()
    expect(turtle.closest('.perch')!.querySelector('.ped-group')).toBeNull()
    await act(() => new Promise((res) => setTimeout(res, 1200)))
    expect(document.querySelector('.perch__bubble')).toBeNull()
  })

  it('sin cita (o con una que no existe), su edad bajo el título', async () => {
    const plain = await mount()
    expect(document.querySelector('.ped-sub')!.textContent).toMatch(/8 meses/)
    plain.unmount()
    await mount({ params: { cita: 'no-existe' } })
    expect(document.querySelector('.ped-sub')!.textContent).toMatch(/8 meses/)
  })

  it('con `?cita=` de la visita, la cita bajo el título', async () => {
    const ctx = await testServices({ name: 'Vera', ageDays: 250 })
    const v = await ctx.services.store.create({ type: 'health', childId: ctx.child.id, date: day(20), time: '10:30', data: { kind: 'revision', title: 'Revisión de los 9 meses', files: [] } })
    renderScreen(
      <AssistantProvider>
        <PediatricianScreen />
      </AssistantProvider>,
      ctx,
      { params: { cita: v.id } },
    )
    await waitFor(() => expect(document.querySelector('.ped-sub')!.textContent).toMatch(/^Revisión de los 9 meses · \S+ \d{1,2} \S+( \d{4})?, 10:30$/))
  })
})

describe('El periodo (H17)', () => {
  it('con una revisión sin asunto, dice «Revisión»', async () => {
    const { store, ctx } = await mount({ data: false })
    await act(async () => {
      await store.create({ type: 'health', childId: ctx.child.id, date: day(-5), time: '10:00', data: { kind: 'revision', title: '', files: [] } })
    })
    await waitFor(() => expect(screen.getByRole('button', { name: /^Periodo:/ })).toHaveTextContent(/· Revisión$/), { timeout: 5000 })
  })

  it('por defecto, desde la última revisión, dice su inicio y la línea de las cifras', async () => {
    await mount()
    const chip = screen.getByRole('button', { name: /^Periodo:/ })
    expect(chip).toHaveTextContent(/Desde el \d{1,2} \w{3} · Revisión de los 6 meses/)
    expect(screen.getByText('Cifras de lo apuntado hasta hoy, sin valoraciones.')).toBeInTheDocument()
  })

  it('la hoja tiene tres radios; «Desde que nació» cambia el periodo y cierra la hoja', async () => {
    await mount()
    fireEvent.click(screen.getByRole('button', { name: /^Periodo:/ }))
    const group = await screen.findByRole('radiogroup', { name: 'Desde cuándo' })
    const radios = within(group).getAllByRole('radio')
    expect(radios.map((r) => r.querySelector('.picker__label')!.textContent)).toEqual(['Desde la última revisión', 'Desde que nació', 'Desde otra fecha'])
    expect(radios[0]).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(radios[1])
    await waitFor(() => expect(screen.getByRole('button', { name: /^Periodo:/ })).toHaveTextContent(/Desde que nació/))
  })

  it('«Desde otra fecha»: el campo de fecha, entre el nacimiento y hoy', async () => {
    const { ctx } = await mount()
    fireEvent.click(screen.getByRole('button', { name: /^Periodo:/ }))
    const group = await screen.findByRole('radiogroup', { name: 'Desde cuándo' })
    fireEvent.click(within(group).getAllByRole('radio')[2])
    const input = (await screen.findByLabelText('Desde el día')) as HTMLInputElement
    expect(input.min).toBe(ctx.child.data.birthDate)
    expect(input.max).toBe(today())
    fireEvent.change(input, { target: { value: day(-30) } })
    await waitFor(() => expect(screen.getByRole('button', { name: /^Periodo:/ })).toHaveTextContent(/una fecha elegida/))
  })

  it('sin revisión ni consulta pasada, desde que nació (y la opción lo dice)', async () => {
    const ctx = await testServices({ name: 'Vera', ageDays: 100 })
    renderScreen(
      <AssistantProvider>
        <PediatricianScreen />
      </AssistantProvider>,
      ctx,
      { params: {} },
    )
    await waitFor(() => expect(screen.getByRole('button', { name: /^Periodo:/ })).toHaveTextContent(/Desde que nació/))
    fireEvent.click(screen.getByRole('button', { name: /^Periodo:/ }))
    const group = await screen.findByRole('radiogroup', { name: 'Desde cuándo' })
    expect(within(group).getAllByRole('radio')[0]).toBeDisabled()
  })
})

describe('Los cinco estados (H21)', () => {
  it('cargando: esqueletos de los apartados', async () => {
    forceState('cargando')
    const { container } = await mount()
    expect(screen.getByRole('heading', { level: 1, name: 'Para el pediatra' })).toBeInTheDocument()
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(container.querySelectorAll('.ped-skeleton .skeleton').length).toBeGreaterThanOrEqual(4)
  })

  it('vacío: lo dice arriba y cada apartado dice que no hay', async () => {
    await mount({ data: false })
    expect(screen.getByText(/^Aún no hay nada apuntado desde el .*\.$/)).toBeInTheDocument()
    expect(screen.getByText(/^No hay medidas apuntadas desde el /)).toBeInTheDocument()
    expect(screen.getByText(/^Ninguna puesta desde el /)).toBeInTheDocument()
    expect(screen.getByText(/^No hay sueño apuntado desde el /)).toBeInTheDocument()
    expect(screen.getByText(/^Ningún alimento nuevo apuntado desde el /)).toBeInTheDocument()
    expect(screen.getByText('No habéis marcado ninguna duda «para preguntar al pediatra».')).toBeInTheDocument()
  })

  it('error de lectura: el aviso de siempre, sin apartados', async () => {
    forceState('error')
    await mount()
    expect(screen.getByRole('alert')).toHaveTextContent(/No se ha podido leer el cuaderno.*Vuestros datos no se han tocado/)
    expect(screen.queryByRole('heading', { level: 2, name: 'Medidas' })).toBeNull()
  })

  it('con datos: las filas de cada apartado, con su referencia', async () => {
    const { nav, ids } = await mount()
    const growth = screen.getByRole('list', { name: 'Medidas' })
    expect(within(growth).getByText('Peso · 8,14 kg')).toBeInTheDocument()
    expect(growth).toHaveTextContent(/P\d+/)
    expect(growth).toHaveTextContent(/\+0,84 kg desde el /)
    expect(screen.getByText(/^Percentiles: OMS · Patrones de crecimiento infantil/)).toBeInTheDocument()
    expect(screen.getByText(/Calendario de Andalucía 2026/)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Alimentos nuevos' })).toHaveTextContent(/Lentejas.*Sin reacción/)
    fireEvent.click(screen.getByRole('button', { name: /huevo entero/ }))
    expect(nav()).toBe(`#/registro/${ids.doubt}`)
  })

  it('abrirla no escribe nada: el resumen no se guarda como registro (H20)', async () => {
    const ctx = await testServices({ name: 'Vera', ageDays: 250 })
    const { store } = ctx.services
    await store.create({ type: 'measurement', childId: ctx.child.id, date: day(-2), data: { weightKg: 8.14 } })
    const before = await store.count({})
    const writes = (['create', 'update', 'remove', 'batch', 'markDeleted', 'setMeta'] as const).map((m) => vi.spyOn(store, m))
    renderScreen(
      <AssistantProvider>
        <PediatricianScreen />
      </AssistantProvider>,
      ctx,
      { params: {} },
    )
    await screen.findByRole('list', { name: 'Medidas' })
    for (const w of writes) expect(w).not.toHaveBeenCalled()
    expect(await store.count({})).toBe(before)
  })

  it('sin conexión: el resumen entero (no necesita la red)', async () => {
    forceState('sin-conexion')
    await mount()
    expect(screen.getByRole('list', { name: 'Medidas' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Enseñar, compartir y redactar (006 P7, H19, H20)', () => {
  it('abajo, «Enseñar» y «Compartir» también con el asistente apagado; sin nada en el periodo o con error, no', async () => {
    const off = await mount()
    expect(screen.getByRole('button', { name: 'Enseñar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Compartir' })).toBeInTheDocument()
    off.unmount()
    const empty = await mount({ data: false })
    expect(screen.queryByRole('button', { name: 'Enseñar' })).toBeNull()
    expect(screen.queryByText(/Redactar/)).toBeNull()
    empty.unmount()
    forceState('error')
    await mount()
    expect(screen.queryByRole('button', { name: 'Enseñar' })).toBeNull()
  })

  it('«Enseñar» abre la cubierta con la pantalla encendida, y atrás la cierra', async () => {
    keepOn.mockClear()
    await mount()
    fireEvent.click(screen.getByRole('button', { name: 'Enseñar' }))
    const cover = await screen.findByRole('dialog', { name: 'Para el pediatra, a pantalla completa' }, { timeout: 5000 })
    expect(within(cover).getByRole('heading', { level: 2 })).toHaveTextContent(/^Vera · 8 meses/)
    expect(within(cover).getByText('¿Cuándo se puede dar el huevo entero?')).toBeInTheDocument()
    expect(keepOn).toHaveBeenCalledWith(true)
    act(() => {
      handleBack()
    })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /a pantalla completa/ })).toBeNull(), { timeout: 5000 })
    // La pantalla se apaga al limpiar el efecto, que con el PC cargado puede llegar un poco después.
    await waitFor(() => expect(keepOn).toHaveBeenLastCalledWith(false), { timeout: 5000 })
  })

  it('el párrafo redactado y corregido va en lo que se enseña y en lo que se comparte; el resumen no se guarda', async () => {
    const write = vi.fn(async (_t: string) => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true })
    setDraftProvider(() => fakeProvider(DRAFT_SCRIPTS.sinCifras))
    const { store } = await mount({ enabled: true })
    const before = await store.count({})
    fireEvent.click(screen.getByRole('button', { name: 'Redactar con la tortuga' }))
    const area = await screen.findByRole('textbox', { name: 'Para leerlo de un vistazo' })
    fireEvent.change(area, { target: { value: 'Nuestro párrafo, revisado.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enseñar' }))
    const cover = await screen.findByRole('dialog', { name: /a pantalla completa/ })
    expect(within(cover).getByText('Nuestro párrafo, revisado.')).toBeInTheDocument()
    expect(within(cover).getByText('Redactado por IA y revisado por nosotros')).toBeInTheDocument()
    fireEvent.click(within(cover).getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /a pantalla completa/ })).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    const dlg = await screen.findByRole('alertdialog', { name: 'Compartir como texto' })
    fireEvent.click(dlg.querySelector('.btn--primary')!)
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1))
    const shared = write.mock.calls[0][0]
    expect(shared).toMatch(/^Vera · 8 meses .*\nPara el pediatra · desde el /)
    expect(shared).toContain('\n\nNuestro párrafo, revisado.\n(Redactado por IA y revisado por nosotros)\n')
    expect(shared).toContain('- Peso: 8,14 kg')
    expect(shared.endsWith('Hecho con Cuaderno desde el móvil de la familia.')).toBe(true)
    expect(await store.count({})).toBe(before)
  })

  it('mientras redacta, la tortuga apoyada piensa; al acabar, vuelve a estar quieta', async () => {
    setDraftProvider(() => fakeProvider([[{ delayMs: 150 }, ...DRAFT_SCRIPTS.sinCifras[0]]]))
    await mount({ enabled: true })
    const turtle = () => screen.getByRole('button', { name: /^Preguntar al cuaderno/ }).querySelector('.turtle')
    expect(turtle()).toHaveAttribute('data-state', 'idle')
    fireEvent.click(screen.getByRole('button', { name: 'Redactar con la tortuga' }))
    await waitFor(() => expect(turtle()).toHaveAttribute('data-state', 'thinking'))
    await screen.findByRole('textbox', { name: 'Para leerlo de un vistazo' })
    // El campo llega un instante antes de que la tortuga vuelva a estar quieta: se espera.
    await waitFor(() => expect(turtle()).toHaveAttribute('data-state', 'idle'))
  })

  it('cargando, con el asistente activado, también el esqueleto del bloque de redactar', async () => {
    forceState('cargando')
    const { container } = await mount({ enabled: true })
    expect(container.querySelector('.ped-skeleton .ped-skeleton__draft')).not.toBeNull()
  })

  it('si se apunta algo del periodo con el párrafo puesto, el párrafo se quita: sus cifras ya no son las de abajo', async () => {
    setDraftProvider(() => fakeProvider(DRAFT_SCRIPTS.sinCifras))
    const { store, ctx } = await mount({ enabled: true })
    fireEvent.click(screen.getByRole('button', { name: 'Redactar con la tortuga' }))
    await screen.findByRole('textbox', { name: 'Para leerlo de un vistazo' })
    await act(async () => {
      await store.create({ type: 'measurement', childId: ctx.child.id, date: day(-1), data: { weightKg: 8.2 } })
    })
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Para leerlo de un vistazo' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Redactar con la tortuga' })).toBeInTheDocument()
  })

  it('cambiar el periodo quita el párrafo: sus cifras eran las de otro periodo', async () => {
    setDraftProvider(() => fakeProvider(DRAFT_SCRIPTS.sinCifras))
    await mount({ enabled: true })
    fireEvent.click(screen.getByRole('button', { name: 'Redactar con la tortuga' }))
    await screen.findByRole('textbox', { name: 'Para leerlo de un vistazo' })
    fireEvent.click(screen.getByRole('button', { name: /^Periodo:/ }))
    const group = await screen.findByRole('radiogroup', { name: 'Desde cuándo' })
    fireEvent.click(within(group).getAllByRole('radio')[1])
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Para leerlo de un vistazo' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Redactar con la tortuga' })).toBeInTheDocument()
  })

  it('una duda con el NUHSA escrito no lo lleva al texto que se redacta ni al que se comparte', async () => {
    const write = vi.fn(async (_t: string) => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true })
    const provider = fakeProvider(DRAFT_SCRIPTS.sinCifras)
    setDraftProvider(() => provider)
    const ctx = await testServices({ name: 'Vera', ageDays: 250 })
    const { store } = ctx.services
    await store.update(ctx.child.id, { data: { ...ctx.child.data, ids: [{ label: 'NUHSA', value: 'AN0123456789' }] } })
    await activate(store, 'fake')
    await store.create({ type: 'measurement', childId: ctx.child.id, date: day(-2), data: { weightKg: 8.14 } })
    await store.create({ type: 'question', childId: ctx.child.id, date: day(-3), data: { question: '¿Le vale la tarjeta AN0123456789 en otra provincia?', answer: 'x', origin: [{ kind: 'ai' }], forPediatrician: true, provider: 'fake', model: 'fake' } })
    renderScreen(
      <AssistantProvider>
        <PediatricianScreen />
      </AssistantProvider>,
      ctx,
      { params: {} },
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Redactar con la tortuga' }))
    await screen.findByRole('textbox', { name: 'Para leerlo de un vistazo' })
    expect(JSON.stringify(provider.requests)).not.toContain('AN0123456789')
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    fireEvent.click((await screen.findByRole('alertdialog')).querySelector('.btn--primary')!)
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1))
    expect(write.mock.calls[0][0]).not.toContain('AN0123456789')
    expect(write.mock.calls[0][0]).toContain('[dato de la Ficha]')
  })
})
