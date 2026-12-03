// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { activate } from '../../assistant/settings'
import { MONTH_INSTRUCTIONS } from '../../assistant/draftSummary'
import { CAPTION_SCRIPTS, fakeProvider, MONTH_SCRIPTS, type FakeScript } from '../../assistant/providers/fake'
import { renderScreen, testServices } from '../../test/render'
import { AssistantProvider } from '../assistant/AssistantContext'
import { setDraftProvider } from '../assistant/useDraftRun'
import { MemoryDraft } from './MemoryDraft'

/**
 * 007 P1 (H3, H8, H9, H10, H11): el bloque «Proponer un pie» solo, sobre un campo de mentira. Sin nada que contar, el botón
 * en `aria-disabled` y su línea; pensando, la línea de estado, los esqueletos y «Parar»; con propuesta, el texto (no un
 * campo), la marca, «Usar», «Otra vez» y «Descartar»; y los fallos, cada uno con su salida y el campo como estaba.
 */

const WAIT = { timeout: 5000 }
const TEXT = 'Tipo de recuerdo: momento\nFecha: 15 de junio de 2026\nEdad ese día: 3 meses y 12 días\nTítulo: En la playa'

function Host({ text = TEXT as string | null, initial = '', kind = 'caption', chips }: { text?: string | null; initial?: string; kind?: 'caption' | 'month'; chips?: string[] }) {
  const [value, setValue] = useState(initial)
  const [open, setOpen] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={field} aria-label="Campo" value={value} onChange={(e) => setValue(e.target.value)} />
      <MemoryDraft
        kind={kind}
        text={text}
        chips={chips}
        value={value}
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        onUse={(t) => {
          setValue(t)
          field.current?.focus()
        }}
      />
    </>
  )
}

async function mount(script: FakeScript | null, opts: { enabled?: boolean; text?: string | null; initial?: string; kind?: 'caption' | 'month'; chips?: string[] } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: 250 })
  if (opts.enabled !== false) await activate(ctx.services.store, 'fake')
  const provider = script ? fakeProvider(script) : null
  setDraftProvider(provider ? () => provider : null)
  const r = renderScreen(
    <AssistantProvider>
      <Host text={opts.text === undefined ? TEXT : opts.text} initial={opts.initial} kind={opts.kind} chips={opts.chips} />
    </AssistantProvider>,
    ctx,
  )
  await act(() => new Promise((res) => setTimeout(res, 30)))
  return { ...r, provider }
}

const ask = () => fireEvent.click(screen.getByRole('button', { name: 'Proponer un pie' }))
const field = () => screen.getByLabelText('Campo') as HTMLInputElement

afterEach(() => {
  setDraftProvider(null)
  vi.restoreAllMocks()
})

describe('MemoryDraft · antes de pedir (H3)', () => {
  it('con el asistente apagado no existe, ni hueco', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    await mount(CAPTION_SCRIPTS.conTexto, { enabled: false })
    expect(screen.queryByRole('button', { name: 'Proponer un pie' })).toBeNull()
    expect(document.querySelector('.mem-draft')).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it('con algo que contar: el botón y qué envía (y que nunca la foto)', async () => {
    await mount(CAPTION_SCRIPTS.conTexto)
    expect(screen.getByRole('button', { name: 'Proponer un pie' })).not.toHaveAttribute('aria-disabled')
    expect(screen.getByText(/Envía a El asistente de prueba lo escrito y la edad de Vera ese día; nunca la foto\./)).toBeInTheDocument()
  })

  it('sin nada que contar: aria-disabled, su línea, y el proveedor no recibe nada', async () => {
    const { provider } = await mount(CAPTION_SCRIPTS.conTexto, { text: null })
    const b = screen.getByRole('button', { name: 'Proponer un pie' })
    expect(b).toHaveAttribute('aria-disabled', 'true')
    expect(b).not.toBeDisabled()
    expect(screen.getByText(/Escribid antes algo del recuerdo \(título, texto, con quién o dónde\)/)).toBeInTheDocument()
    fireEvent.click(b)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(provider!.requests).toHaveLength(0)
  })
})

describe('MemoryDraft · pensando y propuesta (H8, H9)', () => {
  it('pensando: la línea de estado, dos esqueletos y «Parar», que deja el campo como estaba', async () => {
    await mount(CAPTION_SCRIPTS.lento, { initial: 'Mi pie' })
    ask()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Redactando el pie con lo escrito'), WAIT)
    expect(document.querySelectorAll('.mem-draft .skeleton')).toHaveLength(2)
    expect(document.querySelector('.perch')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }))
    await waitFor(() => expect(screen.getByRole('status')).toBeEmptyDOMElement(), WAIT)
    expect(field().value).toBe('Mi pie')
    // El foco vuelve al botón de pedir, no se pierde al desmontarse «Parar».
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Proponer un pie' }))
  })

  it('la propuesta es texto, no un campo, con la marca y sus tres botones; la petición lleva un solo mensaje', async () => {
    const { provider } = await mount(CAPTION_SCRIPTS.conTexto)
    ask()
    expect(await screen.findByText('Nuestra primera tarde juntos en la playa.', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Propuesta de pie' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /propuesta/i })).toBeNull()
    expect(screen.getAllByRole('textbox')).toHaveLength(1) // solo el campo de mentira
    expect(screen.getByText('Redactado por IA, revisadlo')).toBeInTheDocument()
    for (const n of ['Usar', 'Otra vez', 'Descartar']) expect(screen.getByRole('button', { name: n })).toBeInTheDocument()
    expect(provider!.requests).toHaveLength(1)
    expect(provider!.requests[0].messages).toEqual([{ role: 'user', text: TEXT }])
    expect(field().value).toBe('')
  })

  it('«Otra vez» vuelve a pedir', async () => {
    const { provider } = await mount([...CAPTION_SCRIPTS.conTexto, [{ text: 'Otra propuesta.' }]])
    ask()
    fireEvent.click(await screen.findByRole('button', { name: 'Otra vez' }, WAIT))
    expect(await screen.findByText('Otra propuesta.', undefined, WAIT)).toBeInTheDocument()
    expect(provider!.requests).toHaveLength(2)
  })

  it('el botón en aria-disabled lleva su motivo como descripción', async () => {
    await mount(CAPTION_SCRIPTS.conTexto, { text: null })
    const b = screen.getByRole('button', { name: 'Proponer un pie' })
    expect(b).toHaveAccessibleDescription(/Escribid antes algo del recuerdo/)
  })

  it('si lo escrito cambia con una propuesta a la vista, la propuesta se va', async () => {
    const ctx = await testServices({ name: 'Vera', ageDays: 250 })
    await activate(ctx.services.store, 'fake')
    const provider = fakeProvider(CAPTION_SCRIPTS.conTexto)
    setDraftProvider(() => provider)
    function Changing() {
      const [t, setT] = useState(TEXT)
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type="button" onClick={() => setT(`${TEXT}\nDónde: Casa`)}>
            Cambiar lo escrito
          </button>
          <MemoryDraft kind="caption" text={t} value="" open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} onUse={() => undefined} />
        </>
      )
    }
    renderScreen(
      <AssistantProvider>
        <Changing />
      </AssistantProvider>,
      ctx,
    )
    await act(() => new Promise((res) => setTimeout(res, 30)))
    ask()
    await screen.findByRole('button', { name: 'Usar' }, WAIT)
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar lo escrito' }))
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).toBeNull(), WAIT)
  })

  it('«Usar» con el campo vacío lo pone, le lleva el foco y el bloque se va', async () => {
    await mount(CAPTION_SCRIPTS.conTexto)
    ask()
    fireEvent.click(await screen.findByRole('button', { name: 'Usar' }, WAIT))
    await waitFor(() => expect(field().value).toBe('Nuestra primera tarde juntos en la playa.'), WAIT)
    expect(document.activeElement).toBe(field())
    expect(document.querySelector('.mem-draft__block')).toBeNull()
  })

  it('«Usar» con texto pide confirmar: «Mejor no» deja el bloque y el campo; «Sustituir» lo cambia', async () => {
    await mount(CAPTION_SCRIPTS.conTexto, { initial: 'Mi pie' })
    ask()
    fireEvent.click(await screen.findByRole('button', { name: 'Usar' }, WAIT))
    expect(await screen.findByText('¿Sustituir lo que habéis escrito?', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByText(/Vuestro texto se cambiará por la propuesta\./)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mejor no' }))
    await waitFor(() => expect(screen.queryByText('¿Sustituir lo que habéis escrito?')).toBeNull(), WAIT)
    expect(field().value).toBe('Mi pie')
    expect(screen.getByRole('button', { name: 'Usar' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Usar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Sustituir' }, WAIT))
    await waitFor(() => expect(field().value).toBe('Nuestra primera tarde juntos en la playa.'), WAIT)
  })

  it('«Descartar» cierra el bloque y deja el campo como estaba', async () => {
    await mount(CAPTION_SCRIPTS.conTexto, { initial: 'Mi pie' })
    ask()
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }, WAIT))
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).toBeNull(), WAIT)
    expect(field().value).toBe('Mi pie')
  })
})

describe('MemoryDraft · fallos (H10, H11): en todos, el campo como estaba', () => {
  it('cifra de más: «No os lo enseño…» con la cifra, «Otra vez» y «Descartar»', async () => {
    await mount(CAPTION_SCRIPTS.cifra, { initial: 'Mi pie' })
    ask()
    await waitFor(() => expect(document.querySelector('.draft-warn')).toHaveTextContent('No os lo enseño: el borrador traía una cifra que no está en lo apuntado (9,2 kg). Lo que ya escribisteis sigue igual.'), WAIT)
    expect(screen.getByRole('button', { name: 'Otra vez' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descartar' })).toBeInTheDocument()
    expect(field().value).toBe('Mi pie')
  })

  it('el razonamiento del modelo en el texto (H12, desliz 1): su propio aviso, sin cifra, «Otra vez», y el campo como estaba', async () => {
    await mount(CAPTION_SCRIPTS.razona, { initial: 'Mi pie' })
    ask()
    await waitFor(() => expect(document.querySelector('.draft-warn')).toHaveTextContent('La propuesta salió revuelta y no os la enseño; pedid otra. Lo que ya escribisteis sigue igual.'), WAIT)
    expect(document.querySelector('.draft-warn')).not.toHaveTextContent(/cifra/)
    expect(screen.queryByText(/Hmm|Wait|Let me/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Otra vez' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descartar' })).toBeInTheDocument()
    expect(field().value).toBe('Mi pie')
  })

  it('sin conexión: su texto y «Reintentar», que vuelve a pedirlo', async () => {
    const { provider } = await mount([[{ error: 'offline' }], ...CAPTION_SCRIPTS.conTexto], { initial: 'Mi pie' })
    ask()
    await waitFor(() => expect(document.querySelector('.draft-warn')).toHaveTextContent('Sin conexión: para redactar hace falta internet. Lo que ya escribisteis sigue igual.'), WAIT)
    expect(field().value).toBe('Mi pie')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('button', { name: 'Usar' }, WAIT)).toBeInTheDocument()
    expect(provider!.requests).toHaveLength(2)
  })

  it('clave mala: el título del 005 y «Ajustes del asistente»', async () => {
    await mount(CAPTION_SCRIPTS.claveMala, { initial: 'Mi pie' })
    ask()
    await waitFor(() => expect(document.querySelector('.draft-warn')).toHaveTextContent('El asistente de prueba no acepta la clave'), WAIT)
    expect(screen.getByRole('button', { name: 'Ajustes del asistente' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
    expect(field().value).toBe('Mi pie')
  })

  it('cortado: su aviso (no «No entiendo…»), «Reintentar» y «Descartar»', async () => {
    await mount(CAPTION_SCRIPTS.cortado, { initial: 'Mi pie' })
    ask()
    await waitFor(() => expect(document.querySelector('.draft-warn')).toHaveTextContent('Se ha cortado antes de acabar el pie. Probad otra vez: lo que ya escribisteis sigue igual.'), WAIT)
    expect(screen.queryByText(/No entiendo/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descartar' })).toBeInTheDocument()
    expect(field().value).toBe('Mi pie')
  })
})

describe('MemoryDraft del mes (007 P2: H5, H7, H10)', () => {
  const MONTH_TEXT = 'Vera · 3 meses (del 3 jun al 2 jul de 2026)\n\nHitos\n- 14 jun: Primera risa'
  const askMonth = () => fireEvent.click(screen.getByRole('button', { name: 'Redactar el mes' }))

  it('con algo apuntado: «Redactar el mes», qué envía (nunca las fotos) y los chips de lo que entra', async () => {
    await mount(MONTH_SCRIPTS.lleno, { kind: 'month', text: MONTH_TEXT, chips: ['1 hito', '2 palabras'] })
    expect(screen.getByRole('button', { name: 'Redactar el mes' })).not.toHaveAttribute('aria-disabled')
    expect(screen.getByText(/Envía a El asistente de prueba lo apuntado este mes y la edad de Vera; nunca las fotos\./)).toBeInTheDocument()
    expect(screen.getByText('1 hito · 2 palabras')).toBeInTheDocument()
  })

  it('sin chips (un mes sin nada) no hay línea de chips', async () => {
    await mount(MONTH_SCRIPTS.lleno, { kind: 'month', text: MONTH_TEXT, chips: [] })
    expect(document.querySelector('.mem-draft__chips')).toBeNull()
  })

  it('sin nada apuntado: aria-disabled, su línea, y el proveedor no recibe nada', async () => {
    const { provider } = await mount(MONTH_SCRIPTS.lleno, { kind: 'month', text: null })
    const b = screen.getByRole('button', { name: 'Redactar el mes' })
    expect(b).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText(/Este mes aún no tiene nada apuntado/)).toBeInTheDocument()
    fireEvent.click(b)
    expect(document.querySelector('.mem-draft__block')).toBeNull()
    expect(provider!.requests).toHaveLength(0)
  })

  it('pide con las instrucciones del mes y enseña la propuesta del mes', async () => {
    const { provider } = await mount(MONTH_SCRIPTS.lleno, { kind: 'month', text: MONTH_TEXT, chips: ['1 hito'] })
    askMonth()
    expect(await screen.findByText('Propuesta para el mes', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByText(/Este mes ha sido de muchas primeras veces/)).toBeInTheDocument()
    expect(screen.getByText('Redactado por IA, revisadlo')).toBeInTheDocument()
    expect(provider!.requests).toHaveLength(1)
    expect(provider!.requests[0].system).toBe(MONTH_INSTRUCTIONS)
    expect(provider!.requests[0].messages).toEqual([{ role: 'user', text: MONTH_TEXT }])
  })

  it('pensando, «Parar» deja el campo como estaba', async () => {
    await mount(MONTH_SCRIPTS.lento, { kind: 'month', text: MONTH_TEXT, initial: 'Lo nuestro' })
    askMonth()
    expect(await screen.findByRole('button', { name: 'Parar' }, WAIT)).toBeInTheDocument()
    expect(document.querySelectorAll('.mem-draft__line')).toHaveLength(4)
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }))
    await waitFor(() => expect(document.querySelector('.mem-draft__block')).toBeNull(), WAIT)
    expect(field().value).toBe('Lo nuestro')
  })

  for (const [name, script, text] of [
    ['cifra de más', MONTH_SCRIPTS.cifra, /No os lo enseño[^]*9,2 kg/],
    ['cortado', MONTH_SCRIPTS.cortado, /Se ha cortado/],
    ['sin conexión', MONTH_SCRIPTS.sinConexion, /conexión/i],
  ] as const) {
    it(`${name}: su salida y el campo como estaba`, async () => {
      await mount(script, { kind: 'month', text: MONTH_TEXT, initial: 'Lo nuestro' })
      askMonth()
      await waitFor(() => expect(document.querySelector('.draft-warn')?.textContent ?? '').toMatch(text), WAIT)
      expect(document.querySelector('.draft-warn')?.textContent).toMatch(/[Ll]o que ya escribisteis sigue igual/)
      expect(field().value).toBe('Lo nuestro')
    })
  }
})
