// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MONTH_INSTRUCTIONS } from '../../../assistant/draftSummary'
import { activate } from '../../../assistant/settings'
import { fakeProvider, MONTH_SCRIPTS, type FakeScript } from '../../../assistant/providers/fake'
import { addDays } from '../../../domain/dates'
import type { Draft } from '../../../domain/draft'
import { monthRange } from '../../../domain/memories'
import type { RecordType } from '../../../domain/types'
import { renderScreen, testServices } from '../../../test/render'
import { AssistantProvider } from '../../assistant/AssistantContext'
import { setDraftProvider } from '../../assistant/useDraftRun'
import { monthlyModule } from './index'

/**
 * 007 P2 (H5, H7, H8, H9): «Redactar el mes» en la foto del mes. Con el asistente encendido y el mes no privado, el botón
 * bajo el texto con los chips de lo que entra; apagado o `private`, nada y ningún `fetch`; un mes vacío no llama al
 * proveedor; «Usar» con texto pide confirmar; la marca se va al editar y no va a `draft.data`; «Descartar» y salir sin
 * «Guardar» no tocan el texto ni escriben; cambiar de mes con un bloque abierto lo quita.
 */

const WAIT = { timeout: 5000 }
type AnyDraft = Draft<RecordType>

function Host({ initial, onData }: { initial: Record<string, unknown>; onData?: (d: Record<string, unknown>) => void }) {
  const [draft, setDraft] = useState({ type: 'monthly', date: '2026-06-30', time: '', data: { month: 3, files: [], text: '', ...initial } } as unknown as AnyDraft)
  const Form = monthlyModule.editor!.Form as unknown as (p: Record<string, unknown>) => React.ReactNode
  onData?.(draft.data as Record<string, unknown>)
  return (
    <>
      <Form
        draft={draft}
        setData={(p: Record<string, unknown>) => setDraft((d) => ({ ...d, data: { ...d.data, ...p } }) as AnyDraft)}
        setDraft={(p: Record<string, unknown>) => setDraft((d) => ({ ...d, ...p }) as AnyDraft)}
        child={child()}
      />
      <div data-testid="data">{JSON.stringify(draft.data)}</div>
    </>
  )
}

let currentChild: ReturnType<typeof Object> | null = null
const child = () => currentChild as never

/** Un cuaderno con un hito, una nota con texto y una medida en el mes 3 de la niña (sus fechas salen de su nacimiento). */
async function mount(script: FakeScript | null, opts: { enabled?: boolean; empty?: boolean; data?: Record<string, unknown> } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: 250 })
  currentChild = ctx.child
  const birth = ctx.child.data.birthDate
  const { from } = monthRange(birth, 3)
  if (!opts.empty) {
    const childId = ctx.child.id
    await ctx.services.store.create({ type: 'milestone', childId, date: addDays(from, 5), data: { title: 'Primera risa', files: [] } })
    await ctx.services.store.create({ type: 'note', childId, date: addDays(from, 8), data: { title: 'En la playa', text: 'Su primera vez en la playa', files: [] } })
    await ctx.services.store.create({ type: 'measurement', childId, date: addDays(from, 10), data: { weightKg: 6.4 } })
    // Lo que no entra: una carta y lo privado.
    await ctx.services.store.create({ type: 'note', childId, date: addDays(from, 9), data: { title: 'Carta', text: 'Texto de CARTA', letter: true, files: [] } })
    await ctx.services.store.create({ type: 'note', childId, date: addDays(from, 11), data: { title: 'Solo nuestro', text: 'Cosa PRIVADA', private: true, files: [] } })
  }
  if (opts.enabled !== false) await activate(ctx.services.store, 'fake')
  const provider = script ? fakeProvider(script) : null
  setDraftProvider(provider ? () => provider : null)
  const spies = { create: vi.spyOn(ctx.services.store, 'create'), update: vi.spyOn(ctx.services.store, 'update') }
  const seen: { data: Record<string, unknown> | null } = { data: null }
  const r = renderScreen(
    <AssistantProvider>
      <Host initial={{ ...opts.data }} onData={(d) => (seen.data = d)} />
    </AssistantProvider>,
    ctx,
  )
  await act(() => new Promise((res) => setTimeout(res, 30)))
  return { ...r, provider, ctx, spies, seen }
}

const ask = () => screen.queryByRole('button', { name: 'Redactar el mes' })
const textArea = () => screen.getByLabelText(/Cómo está este mes/) as HTMLTextAreaElement

afterEach(() => {
  setDraftProvider(null)
  vi.restoreAllMocks()
})

describe('«Redactar el mes» en la foto del mes (H5)', () => {
  it('con el asistente encendido, el botón bajo el texto y los chips de lo que entra', async () => {
    await mount(MONTH_SCRIPTS.lleno)
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    // Bajo el campo de texto, no antes.
    expect(textArea().compareDocumentPosition(ask()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(ask()).not.toHaveAttribute('aria-disabled')
    await waitFor(() => expect(screen.getByText('1 hito · 1 medida · 1 recuerdo')).toBeInTheDocument(), WAIT)
    expect(screen.getByText(/Envía a El asistente de prueba lo apuntado este mes y la edad de Vera; nunca las fotos\./)).toBeInTheDocument()
  })

  it('con el asistente apagado no hay botón y ningún fetch', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    await mount(MONTH_SCRIPTS.lleno, { enabled: false })
    await screen.findByLabelText(/Cómo está este mes/, undefined, WAIT)
    expect(ask()).toBeNull()
    expect(document.querySelector('.mem-draft')).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it('una foto del mes «Solo para nosotros» (private) no tiene botón', async () => {
    await mount(MONTH_SCRIPTS.lleno, { data: { private: true } })
    await screen.findByLabelText(/Cómo está este mes/, undefined, WAIT)
    expect(ask()).toBeNull()
  })

  it('lo que se envía es lo del mes: el hito, la nota, la medida; no la carta, lo privado ni el texto de la propia foto', async () => {
    const { provider } = await mount(MONTH_SCRIPTS.lleno, { data: { text: '' } })
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    fireEvent.click(ask()!)
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    expect(provider!.requests).toHaveLength(1)
    expect(provider!.requests[0].system).toBe(MONTH_INSTRUCTIONS)
    const sent = JSON.stringify(provider!.requests[0].messages)
    for (const x of ['Primera risa', 'En la playa', 'Su primera vez en la playa', '6,40 kg']) expect(sent).toContain(x)
    for (const x of ['CARTA', 'PRIVADA']) expect(sent).not.toContain(x)
  })

  it('el texto que ya está en la foto del mes no sale hacia el modelo', async () => {
    const { provider } = await mount(MONTH_SCRIPTS.lleno, { data: { text: 'Esto lo escribimos NOSOTROS en la foto del mes' } })
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    fireEvent.click(ask()!)
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    expect(JSON.stringify(provider!.requests[0].messages)).not.toContain('NOSOTROS')
  })
})

describe('Un mes vacío (H7)', () => {
  it('aria-disabled con «Este mes aún no tiene nada apuntado…» y el proveedor sin llamar', async () => {
    const { provider } = await mount(MONTH_SCRIPTS.lleno, { empty: true })
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    expect(ask()).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText(/Este mes aún no tiene nada apuntado/)).toBeInTheDocument()
    fireEvent.click(ask()!)
    expect(document.querySelector('.mem-draft__block')).toBeNull()
    expect(provider!.requests).toHaveLength(0)
  })

  it('cambiar de mes a uno vacío lo deja sin nada que contar', async () => {
    await mount(MONTH_SCRIPTS.lleno)
    await waitFor(() => expect(ask()).not.toHaveAttribute('aria-disabled'), WAIT)
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    await waitFor(() => expect(ask()).toHaveAttribute('aria-disabled', 'true'), WAIT)
  })
})

describe('«Usar», «Descartar» y la marca (H8, H9)', () => {
  it('«Usar» con el campo vacío pone el texto, lleva el foco y enseña la marca; no se guarda nada', async () => {
    const { spies } = await mount(MONTH_SCRIPTS.lleno)
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    fireEvent.click(ask()!)
    fireEvent.click(await screen.findByRole('button', { name: 'Usar' }, WAIT))
    await waitFor(() => expect(textArea().value).toMatch(/^Este mes ha sido de muchas primeras veces/), WAIT)
    expect(document.activeElement).toBe(textArea())
    expect(screen.getByText('Redactado por IA, revisadlo')).toBeInTheDocument()
    expect(document.querySelector('.mem-draft__block')).toBeNull()
    // La marca no va al registro.
    expect(screen.getByTestId('data').textContent).not.toMatch(/IA|Redactado/)
    expect(spies.create).not.toHaveBeenCalled()
    expect(spies.update).not.toHaveBeenCalled()
  })

  it('«Usar» con texto pide confirmar; «Mejor no» deja el bloque y el texto; «Sustituir» lo cambia', async () => {
    await mount(MONTH_SCRIPTS.lleno, { data: { text: 'Nuestro texto' } })
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    fireEvent.click(ask()!)
    fireEvent.click(await screen.findByRole('button', { name: 'Usar' }, WAIT))
    expect(await screen.findByText('¿Sustituir lo que habéis escrito?', undefined, WAIT)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mejor no' }))
    await waitFor(() => expect(screen.queryByText('¿Sustituir lo que habéis escrito?')).toBeNull(), WAIT)
    expect(textArea().value).toBe('Nuestro texto')
    expect(screen.getByRole('button', { name: 'Usar' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Usar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Sustituir' }, WAIT))
    await waitFor(() => expect(textArea().value).toMatch(/^Este mes ha sido de muchas primeras veces/), WAIT)
  })

  it('la marca se va al editar el texto', async () => {
    await mount(MONTH_SCRIPTS.lleno)
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    fireEvent.click(ask()!)
    fireEvent.click(await screen.findByRole('button', { name: 'Usar' }, WAIT))
    await waitFor(() => expect(screen.getByText('Redactado por IA, revisadlo')).toBeInTheDocument(), WAIT)
    fireEvent.change(textArea(), { target: { value: `${textArea().value} Y mucho más.` } })
    await waitFor(() => expect(screen.queryByText('Redactado por IA, revisadlo')).toBeNull(), WAIT)
  })

  it('«Descartar» deja `draft.data.text` como estaba y no escribe en el almacén', async () => {
    const { spies } = await mount(MONTH_SCRIPTS.lleno, { data: { text: 'Mi texto' } })
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    const before = screen.getByTestId('data').textContent
    fireEvent.click(ask()!)
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }, WAIT))
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).toBeNull(), WAIT)
    expect(screen.getByTestId('data').textContent).toBe(before)
    expect(spies.create).not.toHaveBeenCalled()
    expect(spies.update).not.toHaveBeenCalled()
  })

  it('salir sin «Guardar» con una propuesta a la vista deja el texto como estaba', async () => {
    const { unmount, spies } = await mount(MONTH_SCRIPTS.lleno, { data: { text: 'Mi texto' } })
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    fireEvent.click(ask()!)
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    expect(JSON.parse(screen.getByTestId('data').textContent!).text).toBe('Mi texto')
    unmount()
    expect(spies.create).not.toHaveBeenCalled()
    expect(spies.update).not.toHaveBeenCalled()
  })
})

describe('Cambiar de mes con un bloque abierto (H8)', () => {
  it('lo quita: el texto ya no es el de ahora', async () => {
    await mount(MONTH_SCRIPTS.lento)
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    fireEvent.click(ask()!)
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).not.toBeNull(), WAIT)
    fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).toBeNull(), WAIT)
  })

  it('también con una propuesta ya hecha', async () => {
    await mount(MONTH_SCRIPTS.lleno)
    await waitFor(() => expect(ask()).not.toBeNull(), WAIT)
    fireEvent.click(ask()!)
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Usar' })).toBeNull(), WAIT)
  })
})
