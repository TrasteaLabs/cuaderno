// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { activate } from '../../assistant/settings'
import type { QuestionData } from '../../domain/types'
import { forceState, LiveForcing } from '../services'
import { AssistantProvider } from '../assistant/AssistantContext'
import { EntryScreen } from '../screens/EntryScreen'
import { DoubtsScreen } from './DoubtsScreen'

/**
 * 005 P7 (H23): la pantalla de Dudas. De la más nueva a la más vieja, se busca, se filtra por «para el pediatra», se
 * marca y se desmarca en su hoja y se elimina con «Deshacer»; los cinco estados; y la tortuga apoyada en su primer
 * bloque, sin burbuja (H6, H7).
 */
const DOUBTS: [string, string, string, boolean][] = [
  ['2026-10-15', '¿Puede dormir boca abajo si se gira sola?', 'Preguntádselo a su pediatra en la revisión.', true],
  ['2026-11-10', '¿Es normal que se despierte tanto por la noche?', 'Muchos bebés se despiertan a esta edad.', false],
  ['2026-11-06', '¿Cuándo puede empezar a beber agua?', 'Desde que empieza con los alimentos, en vaso.', false],
]

async function mount(opts: { enabled?: boolean; doubts?: typeof DOUBTS; settle?: boolean } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: 200 })
  const { store } = ctx.services
  if (opts.enabled) await activate(store, 'fake')
  const ids: string[] = []
  for (const [date, question, answer, ped] of opts.doubts ?? DOUBTS) {
    const data: QuestionData = { question, answer, origin: [{ kind: 'ai' }], forPediatrician: ped, author: 'Papá', provider: 'fake', model: 'fake-fast' }
    ids.push((await store.create({ type: 'question', childId: ctx.child.id, date, time: '10:00', data })).id)
  }
  const r = renderScreen(
    <AssistantProvider>
      <LiveForcing>
        <DoubtsScreen />
      </LiveForcing>
    </AssistantProvider>,
    ctx,
  )
  await act(() => new Promise((res) => setTimeout(res, 30)))
  // Con carga en el PC, la lista puede tardar más que esos 30 ms: se espera a que salga (si hay dudas).
  if (ids.length && opts.settle !== false) await waitFor(() => expect(document.querySelectorAll('.doubts__list .row__title').length).toBeGreaterThan(0), { timeout: 5000 })
  return { ...r, ctx, store, ids }
}

const rows = () => [...document.querySelectorAll('.doubts__list .row__title')].map((n) => n.textContent)

afterEach(() => {
  forceState(null)
  vi.useRealTimers()
})

describe('Dudas (H23)', { timeout: 20_000 }, () => {
  it('de la más nueva a la más vieja, con su fecha, su origen y la marca del pediatra con icono', async () => {
    await mount()
    expect(screen.getByRole('heading', { level: 1, name: 'Dudas' })).toBeInTheDocument()
    expect(rows()).toEqual(['¿Es normal que se despierte tanto por la noche?', '¿Cuándo puede empezar a beber agua?', '¿Puede dormir boca abajo si se gira sola?'])
    const last = screen.getByRole('button', { name: /boca abajo/ })
    expect(last).toHaveTextContent(/15 oct/)
    expect(last).toHaveTextContent(/Respuesta de IA, sin revisar/)
    expect(last).toHaveTextContent('Para el pediatra')
    expect(last.querySelector('.doubts__ped .icon')).not.toBeNull()
  })

  it('se busca por texto (sin tildes), y sin resultado lo dice', async () => {
    await mount()
    const search = screen.getByRole('searchbox', { name: 'Buscar en las dudas' })
    fireEvent.change(search, { target: { value: 'AGUA' } })
    expect(rows()).toEqual(['¿Cuándo puede empezar a beber agua?'])
    // También en la respuesta.
    fireEvent.change(search, { target: { value: 'revision' } })
    expect(rows()).toEqual(['¿Puede dormir boca abajo si se gira sola?'])
    fireEvent.change(search, { target: { value: 'cólicos' } })
    expect(rows()).toEqual([])
    expect(screen.getByText('Ninguna duda con «cólicos».')).toBeInTheDocument()
  })

  it('se filtra por la marca; sin ninguna marcada lo dice', async () => {
    await mount()
    const ped = screen.getByRole('button', { name: 'Para el pediatra · 1' })
    expect(screen.getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(ped)
    expect(ped).toHaveAttribute('aria-pressed', 'true')
    expect(rows()).toEqual(['¿Puede dormir boca abajo si se gira sola?'])
    fireEvent.click(screen.getByRole('button', { name: 'Todas' }))
    expect(rows()).toHaveLength(3)
  })

  it('filtro vacío: «No habéis marcado ninguna para el pediatra.»', async () => {
    await mount({ doubts: [DOUBTS[1]] })
    fireEvent.click(screen.getByRole('button', { name: 'Para el pediatra · 0' }))
    expect(screen.getByText('No habéis marcado ninguna para el pediatra.')).toBeInTheDocument()
  })

  it('con el filtro «Para el pediatra», arriba una fila que lleva al resumen (006 P6, H16)', async () => {
    const { nav } = await mount({ doubts: [DOUBTS[0], [DOUBTS[1][0], DOUBTS[1][1], DOUBTS[1][2], true]] })
    expect(screen.queryByRole('button', { name: /Preparar lo del pediatra/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Para el pediatra · 2' }))
    const row = screen.getByRole('button', { name: /Preparar lo del pediatra/ })
    expect(row).toHaveTextContent('Estas 2 dudas, con sus medidas, vacunas, sueño y alimentos')
    // Va encima de la lista.
    expect(row.compareDocumentPosition(document.querySelector('.doubts__list')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(row)
    expect(nav()).toBe('#/pediatra')
  })

  it('con el filtro y sin ninguna marcada, la fila también está (el resumen no depende de las dudas)', async () => {
    const { nav } = await mount({ doubts: [DOUBTS[1]] })
    fireEvent.click(screen.getByRole('button', { name: 'Para el pediatra · 0' }))
    const row = screen.getByRole('button', { name: /Preparar lo del pediatra/ })
    expect(row).toHaveTextContent('Sus medidas, vacunas, sueño y alimentos')
    fireEvent.click(row)
    expect(nav()).toBe('#/pediatra')
  })

  it('una duda se abre en su hoja de registro', async () => {
    const { nav, ids } = await mount()
    fireEvent.click(screen.getByRole('button', { name: /boca abajo/ }))
    expect(nav()).toBe(`#/registro/${ids[0]}`)
  })

  it('en su hoja se marca y se desmarca «Para preguntar al pediatra», y se elimina con «Deshacer»', async () => {
    const ctx = await testServices({ name: 'Vera', ageDays: 200 })
    const { store } = ctx.services
    const data: QuestionData = { question: '¿Cuándo puede empezar a beber agua?', answer: 'En vaso.', origin: [{ kind: 'ai' }], forPediatrician: false, provider: 'fake', model: 'fake-fast' }
    const e = await store.create({ type: 'question', childId: ctx.child.id, date: '2026-11-06', time: '10:00', data })
    renderScreen(<EntryScreen />, ctx, { params: { id: e.id } })
    const sw = await screen.findByRole('switch', { name: 'Para preguntar al pediatra' })
    expect(sw).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(sw)
    await waitFor(async () => expect((await store.get<'question'>(e.id))?.data.forPediatrician).toBe(true))
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Para preguntar al pediatra' })).toHaveAttribute('aria-checked', 'true'))
    fireEvent.click(screen.getByRole('switch', { name: 'Para preguntar al pediatra' }))
    await waitFor(async () => expect((await store.get<'question'>(e.id))?.data.forPediatrician).toBe(false))

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    expect(await screen.findByText('Duda eliminada')).toBeInTheDocument()
    await waitFor(async () => expect(await store.list({ types: ['question'] })).toEqual([]))
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    await waitFor(async () => expect(await store.list({ types: ['question'] })).toHaveLength(1))
  })

  it('la lista se actualiza sola al eliminar una (y al deshacerlo)', async () => {
    const { store, ids } = await mount()
    await act(() => store.remove(ids[2]))
    await waitFor(() => expect(rows()).toHaveLength(2))
    await act(() => store.restore(ids[2]))
    await waitFor(() => expect(rows()).toHaveLength(3))
  })

  describe('los cinco estados', () => {
    it('cargando: cuatro filas de esqueleto, con el buscador ya puesto', async () => {
      forceState('cargando')
      const { container } = await mount({ settle: false })
      expect(screen.getByRole('searchbox', { name: 'Buscar en las dudas' })).toBeInTheDocument()
      expect(container.querySelectorAll('.doubts__skeleton .skeleton').length).toBeGreaterThanOrEqual(4)
      expect(container.querySelectorAll('.doubts__skeleton > li')).toHaveLength(4)
      // Mientras carga, el chip no enseña una cuenta que aún no se sabe.
      expect(screen.getByRole('button', { name: 'Para el pediatra' })).toBeInTheDocument()
    })

    it('vacío: lo dice, por qué se guardan solas y «Hacer una pregunta» si está activado', async () => {
      const { nav } = await mount({ enabled: true, doubts: [] })
      expect(screen.getByText('Aún no hay dudas guardadas.')).toBeInTheDocument()
      expect(screen.queryByText(/se guarda aquí solo/)).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Hacer una pregunta' }))
      expect(nav()).toBe('#/asistente')
    })

    it('vacío y apagado: sin botón, y dice dónde se activa', async () => {
      const { nav } = await mount({ doubts: [] })
      expect(screen.queryByRole('button', { name: 'Hacer una pregunta' })).toBeNull()
      expect(screen.getByText('El asistente está apagado en este móvil.')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Ir a Ajustes › Asistente' }))
      expect(nav()).toBe('#/ajustes/asistente')
    })

    it('error: la tarjeta de siempre', async () => {
      forceState('error')
      await mount({ settle: false })
      expect(screen.getByRole('alert')).toHaveTextContent(/No se han podido leer las dudas.*Vuestros datos no se han tocado/)
    })

    it('con datos y activado: «Hacer una pregunta» abajo, que abre la conversación', async () => {
      const { nav } = await mount({ enabled: true })
      fireEvent.click(screen.getByRole('button', { name: 'Hacer una pregunta' }))
      expect(nav()).toBe('#/asistente')
    })
  })

  describe('la tortuga (H6, H7)', () => {
    it('se apoya en su lista, por debajo del buscador y los chips, y no tiene burbuja', async () => {
      await mount({ enabled: true })
      const turtle = await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
      const perch = turtle.closest('.perch')!
      expect(perch.querySelector('.doubts__list')).not.toBeNull()
      expect(perch.querySelector('.search-field')).toBeNull()
      expect(perch.querySelector('.chips')).toBeNull()
      // La burbuja de las pestañas sale a los 700 ms; aquí, nunca.
      await act(() => new Promise((res) => setTimeout(res, 1200)))
      expect(document.querySelector('.perch__bubble')).toBeNull()
      expect(within(perch as HTMLElement).queryAllByRole('button').filter((b) => b.classList.contains('perch__bubble'))).toEqual([])
    })

    it('apagado no hay tortuga y su banda vale 0', async () => {
      const { container } = await mount()
      expect(screen.queryByRole('button', { name: /Preguntar al cuaderno/ })).toBeNull()
      expect((container.querySelector('.perch') as HTMLElement).style.getPropertyValue('--turtle-perch')).toBe('0px')
    })
  })
})
