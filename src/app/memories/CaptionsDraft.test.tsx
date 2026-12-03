// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { activate } from '../../assistant/settings'
import { CAPTION_SCRIPTS, fakeProvider, type FakeScript } from '../../assistant/providers/fake'
import type { Draft } from '../../domain/draft'
import type { RecordType } from '../../domain/types'
import { renderScreen, testServices } from '../../test/render'
import { AssistantProvider } from '../assistant/AssistantContext'
import { setDraftProvider } from '../assistant/useDraftRun'
import { milestoneModule } from '../types/milestone'
import { noteModule } from '../types/note'

/**
 * 007 P1 (H1, H8, H9): «Proponer un pie» en «Pie de cada foto» de la nota y el hito. Un botón por foto con el asistente
 * encendido y el recuerdo no privado; un solo bloque abierto a la vez; «Usar» pone el texto en su campo y en ninguno más;
 * «Descartar» y salir sin «Guardar» no tocan `draft.data.captions` ni escriben en el almacén.
 */

// Los que esperan al proveedor o escriben: margen de sobra con el PC cargado (CLAUDE.md › Trampas).
const WAIT = { timeout: 5000 }

type AnyDraft = Draft<RecordType>

function Host({ type, initial, onData }: { type: 'note' | 'milestone'; initial: Record<string, unknown>; onData?: (d: Record<string, unknown>) => void }) {
  const [draft, setDraft] = useState({ type, date: '2026-06-15', time: '', data: { files: [], ...initial } } as unknown as AnyDraft)
  const Form = (type === 'note' ? noteModule : milestoneModule).editor!.Form as unknown as (p: Record<string, unknown>) => React.ReactNode
  onData?.(draft.data as Record<string, unknown>)
  return (
    <>
      <Form
        draft={draft}
        setData={(p: Record<string, unknown>) => setDraft((d) => ({ ...d, data: { ...d.data, ...p } }) as AnyDraft)}
        setDraft={(p: Record<string, unknown>) => setDraft((d) => ({ ...d, ...p }) as AnyDraft)}
        child={child()}
      />
      <button type="button" onClick={() => setDraft((d) => ({ ...d, data: { ...d.data, private: true } }) as AnyDraft)}>
        Hacer privado
      </button>
      <div data-testid="data">{JSON.stringify(draft.data)}</div>
    </>
  )
}

let currentChild: ReturnType<typeof Object> | null = null
const child = () => currentChild as never

async function mount(type: 'note' | 'milestone', script: FakeScript | null, opts: { enabled?: boolean; data?: Record<string, unknown>; photos?: number } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: 250 })
  currentChild = ctx.child
  const ids = Array.from({ length: opts.photos ?? 2 }, (_, i) => `f-${i + 1}`)
  for (const id of ids) await ctx.services.store.addFile({ id, mime: 'image/jpeg', name: `${id}.jpg`, ext: 'jpg', size: 10, width: 32, height: 32, hasThumb: true, takenAt: null })
  if (opts.enabled !== false) await activate(ctx.services.store, 'fake')
  const provider = script ? fakeProvider(script) : null
  setDraftProvider(provider ? () => provider : null)
  const spies = { create: vi.spyOn(ctx.services.store, 'create'), update: vi.spyOn(ctx.services.store, 'update') }
  const seen: { data: Record<string, unknown> | null } = { data: null }
  const r = renderScreen(
    <AssistantProvider>
      <Host type={type} initial={{ title: 'En la playa', text: 'Su primera vez', files: ids, ...opts.data }} onData={(d) => (seen.data = d)} />
    </AssistantProvider>,
    ctx,
  )
  await act(() => new Promise((res) => setTimeout(res, 30)))
  // «Pie de cada foto» es un pliegue: se abre.
  const fold = screen.queryByText('Pie de cada foto')
  if (fold) fireEvent.click(fold)
  return { ...r, provider, ctx, spies, seen }
}

const buttons = () => screen.queryAllByRole('button', { name: 'Proponer un pie' })

afterEach(() => {
  setDraftProvider(null)
  vi.restoreAllMocks()
})

describe('«Proponer un pie» en la nota y el hito (H1)', () => {
  for (const type of ['note', 'milestone'] as const) {
    it(`${type}: con dos fotos hay un «Proponer un pie» por foto`, async () => {
      await mount(type, CAPTION_SCRIPTS.conTexto)
      await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    })
  }

  it('con el asistente apagado no hay botones y ningún fetch', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    await mount('note', CAPTION_SCRIPTS.conTexto, { enabled: false })
    await screen.findByLabelText('Pie de la foto 1', undefined, WAIT)
    expect(buttons()).toHaveLength(0)
    expect(spy).not.toHaveBeenCalled()
  })

  it('un recuerdo «Solo para nosotros» (private) no tiene botones', async () => {
    await mount('note', CAPTION_SCRIPTS.conTexto, { data: { private: true } })
    await screen.findByLabelText('Pie de la foto 1', undefined, WAIT)
    expect(buttons()).toHaveLength(0)
  })

  it('la carta no tiene «Pie de cada foto» ni botón', async () => {
    await mount('note', CAPTION_SCRIPTS.conTexto, { data: { letter: true } })
    expect(screen.queryByText('Pie de cada foto')).toBeNull()
    expect(buttons()).toHaveLength(0)
  })

  it('si el recuerdo pasa a privado con un bloque abierto, el bloque se va', async () => {
    await mount('note', CAPTION_SCRIPTS.lento)
    await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    fireEvent.click(buttons()[0])
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).not.toBeNull(), WAIT)
    fireEvent.click(screen.getByRole('button', { name: 'Hacer privado' }))
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).toBeNull(), WAIT)
    expect(buttons()).toHaveLength(0)
  })

  it('un recuerdo sin guardar usa lo escrito en el formulario (y la edad de ese día)', async () => {
    const { provider } = await mount('note', CAPTION_SCRIPTS.conTexto, { data: { title: 'Tarde de piscina', text: 'Con la tía Marta', people: ['Tía Marta'] } })
    await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    fireEvent.click(buttons()[0])
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    const sent = JSON.stringify(provider!.requests[0].messages)
    expect(sent).toContain('Tarde de piscina')
    expect(sent).toContain('Con la tía Marta')
    expect(sent).toContain('Tía Marta')
    expect(sent).toContain('Edad ese día')
  })
})

describe('Un bloque abierto a la vez, «Usar» y «Descartar» (H8, H9)', () => {
  it('abrir el de la segunda foto cierra el de la primera', async () => {
    await mount('note', [[{ delayMs: 20 }, ...CAPTION_SCRIPTS.conTexto[0]]])
    await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    fireEvent.click(buttons()[0])
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    expect(document.querySelectorAll('.mem-draft__block')).toHaveLength(1)
    fireEvent.click(buttons()[0]) // la segunda, ya sola con botón
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    expect(document.querySelectorAll('.mem-draft__block')).toHaveLength(1)
    expect(buttons()).toHaveLength(1)
  })

  it('«Usar» pone el texto en su campo y en ninguno más, con la marca; no se guarda nada', async () => {
    const { spies } = await mount('note', CAPTION_SCRIPTS.conTexto)
    await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    fireEvent.click(buttons()[1])
    fireEvent.click(await screen.findByRole('button', { name: 'Usar' }, WAIT))
    const second = screen.getByLabelText('Pie de la foto 2') as HTMLInputElement
    const first = screen.getByLabelText('Pie de la foto 1') as HTMLInputElement
    await waitFor(() => expect(second.value).toBe('Nuestra primera tarde juntos en la playa.'), WAIT)
    expect(first.value).toBe('')
    expect(document.activeElement).toBe(second)
    expect(screen.getByText('Redactado por IA, revisadlo')).toBeInTheDocument()
    expect(spies.create).not.toHaveBeenCalled()
    expect(spies.update).not.toHaveBeenCalled()
    // La marca no va al registro.
    expect(screen.getByTestId('data').textContent).not.toMatch(/IA|Redactado/)
  })

  it('la marca bajo el campo se va al escribir en él (H9)', async () => {
    await mount('note', CAPTION_SCRIPTS.conTexto)
    await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    fireEvent.click(buttons()[0])
    fireEvent.click(await screen.findByRole('button', { name: 'Usar' }, WAIT))
    await waitFor(() => expect(screen.getByText('Redactado por IA, revisadlo')).toBeInTheDocument(), WAIT)
    fireEvent.change(screen.getByLabelText('Pie de la foto 1'), { target: { value: 'Nuestra primera tarde juntos en la playa. ¡Qué día!' } })
    await waitFor(() => expect(screen.queryByText('Redactado por IA, revisadlo')).toBeNull(), WAIT)
  })

  it('«Descartar» deja `captions` como estaba y no escribe en el almacén', async () => {
    const { spies } = await mount('note', CAPTION_SCRIPTS.conTexto, { data: { captions: { 'f-1': 'Mi pie' } } })
    await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    const before = screen.getByTestId('data').textContent
    fireEvent.click(buttons()[1])
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }, WAIT))
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).toBeNull(), WAIT)
    expect(screen.getByTestId('data').textContent).toBe(before)
    expect(spies.create).not.toHaveBeenCalled()
    expect(spies.update).not.toHaveBeenCalled()
  })

  it('salir sin «Guardar» con una propuesta a la vista deja los pies como estaban', async () => {
    const { unmount, spies } = await mount('milestone', CAPTION_SCRIPTS.conTexto)
    await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    fireEvent.click(buttons()[0])
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    const data = screen.getByTestId('data').textContent
    expect(JSON.parse(data!).captions).toBeUndefined()
    unmount()
    expect(spies.create).not.toHaveBeenCalled()
    expect(spies.update).not.toHaveBeenCalled()
  })

  it('el botón de una foto sin nada escrito en el recuerdo está en aria-disabled y no llama al proveedor', async () => {
    const { provider } = await mount('note', CAPTION_SCRIPTS.conTexto, { data: { title: '', text: '' } })
    await waitFor(() => expect(buttons()).toHaveLength(2), WAIT)
    const b = buttons()[0]
    expect(b).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(b)
    expect(document.querySelector('.mem-draft__block')).toBeNull()
    expect(provider!.requests).toHaveLength(0)
  })
})
