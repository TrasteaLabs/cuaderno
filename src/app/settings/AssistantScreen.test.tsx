// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { fakeRecognizer, fakeSpeaker, overrideRecognizer, overrideSpeaker, type DictationAvailability } from '../../native/voice'
import { renderScreen, testServices } from '../../test/render'
import { activate, readKey, readSettings, saveKey, setTurtle } from '../../assistant/settings'
import type { ProviderId } from '../../assistant/provider'
import type { ReactNode } from 'react'
import { AssistantProvider, useAssistant } from '../assistant/AssistantContext'
import { useServices } from '../services'
import { TurtlePerch } from '../assistant/TurtlePerch'
import { AssistantScreen } from './AssistantScreen'

/**
 * 005 P7: Ajustes › Asistente. Apagado, la tortuga como ilustración (sin banda ni `TurtlePerch`); la clave (H4); la
 * tortuga a la vista o escondida (H9); «Lo que sabe de vosotros» (H24); y cambiar de proveedor sin su aviso lleva al aviso.
 */
/** Lo que hace el aviso, desde otra pantalla: activa y avisa al contexto. */
function AcceptElsewhere() {
  const { store } = useServices()
  const { refresh } = useAssistant()
  return <button onClick={() => void activate(store, 'anthropic').then(refresh)}>Aceptar fuera</button>
}

async function mount(opts: { provider?: ProviderId; key?: string; hidden?: boolean; facts?: string[]; extra?: ReactNode } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: 200 })
  const { store } = ctx.services
  if (opts.provider) await activate(store, opts.provider)
  if (opts.provider && opts.key) await saveKey(store, opts.provider, opts.key)
  if (opts.hidden) await setTurtle(store, false)
  for (const text of opts.facts ?? []) await store.create({ type: 'family_fact', childId: ctx.child.id, date: '2026-11-01', data: { text } })
  const r = renderScreen(
    <AssistantProvider>
      <AssistantScreen />
      {opts.extra}
      {/* Una pantalla con tortuga, para ver que «Tortuga a la vista» la quita de todas. */}
      <TurtlePerch screen="hoy">
        <div className="glass" data-testid="block">
          <p>Lo de hoy</p>
        </div>
      </TurtlePerch>
    </AssistantProvider>,
    ctx,
  )
  // Que se lean los ajustes.
  await act(() => new Promise((res) => setTimeout(res, 30)))
  return { ...r, ctx, store }
}

const tick = () => act(() => new Promise((res) => setTimeout(res, 30)))
const perchTurtle = () => screen.queryByRole('button', { name: /^Preguntar al cuaderno/ })

describe('Ajustes › Asistente', () => {
  it('apagado: la tortuga es `Turtle` disponible, sin `TurtlePerch` ni banda, y «Ver qué sale y activar» abre el aviso', async () => {
    const { container, nav } = await mount()
    expect(screen.getByRole('heading', { name: 'Asistente' })).toBeInTheDocument()
    const art = container.querySelector('.assistant-off .turtle')
    expect(art).not.toBeNull()
    expect(art).toHaveAttribute('data-state', 'idle')
    expect(container.querySelector('.assistant-off .perch')).toBeNull()
    expect(container.querySelector('.assistant-off [style*="--turtle-perch"]')).toBeNull()
    expect(screen.getByText(/cada pregunta se envía a una empresa de inteligencia artificial, con una cuenta vuestra/)).toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: 'Activado en este móvil' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ver qué sale y activar' }))
    expect(nav()).toBe('#/ajustes/asistente/aviso/anthropic')
  })

  it('al activarlo desde el aviso (otra pantalla) y volver, ya sale activado', async () => {
    // Visto en la web: la pantalla se quedaba en «apagado» hasta salir y volver a entrar.
    await mount({ extra: <AcceptElsewhere /> })
    expect(screen.getByRole('button', { name: 'Ver qué sale y activar' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar fuera' }))
    expect(await screen.findByRole('switch', { name: 'Activado en este móvil' })).toHaveAttribute('aria-checked', 'true')
  })

  it('la clave: campo de contraseña; se guarda, se ve solo ····y los 4 últimos, se cambia y se quita (H4)', async () => {
    const { store } = await mount({ provider: 'anthropic' })
    const field = screen.getByLabelText('Clave de Claude')
    expect(field).toHaveAttribute('type', 'password')
    expect(field).toHaveAttribute('autocomplete', 'off')
    fireEvent.change(field, { target: { value: 'sk-inventada-0000-7Q2f' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar la clave' }))
    await tick()
    expect(await readKey(store, 'anthropic')).toBe('sk-inventada-0000-7Q2f')
    expect(screen.getByText(/termina en ····7Q2f/)).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('sk-inventada')
    expect(screen.queryByLabelText('Clave de Claude')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar la clave' }))
    fireEvent.change(screen.getByLabelText('Clave de Claude'), { target: { value: 'sk-otra-inventada-9Z9z' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar la clave' }))
    await tick()
    expect(await readKey(store, 'anthropic')).toBe('sk-otra-inventada-9Z9z')
    expect(screen.getByText(/termina en ····9Z9z/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Quitar la clave' }))
    await tick()
    expect(await readKey(store, 'anthropic')).toBeNull()
    expect(await screen.findByText('Clave quitada de este móvil')).toBeInTheDocument()
    expect(screen.getByLabelText('Clave de Claude')).toHaveValue('')
  })

  it('«Tortuga a la vista» apagado la esconde en todas las pantallas, sin burbuja, y «Abrir la conversación» sigue (H9)', async () => {
    const { store, nav } = await mount({ provider: 'anthropic' })
    expect(perchTurtle()).not.toBeNull()
    const sw = screen.getByRole('switch', { name: 'Tortuga a la vista' })
    expect(sw).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(sw)
    await tick()
    expect((await readSettings(store)).turtle).toBe(false)
    expect(screen.getByRole('switch', { name: 'Tortuga a la vista' })).toHaveAttribute('aria-checked', 'false')
    expect(perchTurtle()).toBeNull()
    expect(document.querySelector('.perch__bubble')).toBeNull()
    expect(screen.getByTestId('block').parentElement!.style.getPropertyValue('--turtle-perch')).toBe('0px')
    fireEvent.click(screen.getByRole('button', { name: /^Abrir la conversación/ }))
    expect(nav()).toBe('#/asistente')
  })

  it('«Activado en este móvil» apagado no borra la clave y vuelve a la pantalla de apagado', async () => {
    const { store } = await mount({ provider: 'anthropic', key: 'sk-inventada-1234' })
    fireEvent.click(screen.getByRole('switch', { name: 'Activado en este móvil' }))
    await tick()
    expect((await readSettings(store)).enabled).toBe(false)
    expect(await readKey(store, 'anthropic')).toBe('sk-inventada-1234')
    expect(screen.getByRole('button', { name: 'Ver qué sale y activar' })).toBeInTheDocument()
    expect(perchTurtle()).toBeNull()
  })

  it('cambiar a un proveedor sin su aviso lleva a su aviso y no cambia nada; con el aviso aceptado, cambia', async () => {
    const { store, nav } = await mount({ provider: 'anthropic' })
    fireEvent.click(screen.getByRole('button', { name: /^Proveedor/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Proveedor' })
    expect(within(sheet).getByRole('radio', { name: /^Gemini/ })).toHaveAccessibleName(/No recomendado/)
    fireEvent.click(within(sheet).getByRole('radio', { name: /^ChatGPT/ }))
    await tick()
    expect(nav()).toBe('#/ajustes/asistente/aviso/openai')
    expect((await readSettings(store)).provider).toBe('anthropic')

    await activate(store, 'openai')
    await activate(store, 'anthropic')
    fireEvent.click(screen.getByRole('button', { name: /^Proveedor/ }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Proveedor' })).getByRole('radio', { name: /^ChatGPT/ }))
    await tick()
    expect((await readSettings(store)).provider).toBe('openai')
  })

  it('«Lo que sabe de vosotros»: sin hechos lo dice; se añaden, se editan y se eliminan con «Deshacer» (H24)', async () => {
    const { store } = await mount({ provider: 'anthropic' })
    expect(await screen.findByText(/Aún no sabe nada/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }))
    const add = await screen.findByRole('dialog', { name: 'Añadir a lo que sabe' })
    fireEvent.change(within(add).getByLabelText('Un hecho, en una frase'), { target: { value: 'La cuida su abuela por las mañanas' } })
    fireEvent.click(within(add).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('button', { name: /La cuida su abuela por las mañanas/ })).toBeInTheDocument()
    expect((await store.list<'family_fact'>({ types: ['family_fact'] })).map((e) => e.data.text)).toEqual(['La cuida su abuela por las mañanas'])

    fireEvent.click(screen.getByRole('button', { name: /La cuida su abuela/ }))
    const edit = await screen.findByRole('dialog', { name: 'Lo que sabe de vosotros' })
    fireEvent.change(within(edit).getByLabelText('Un hecho, en una frase'), { target: { value: 'La cuida su abuela Carmen por las mañanas' } })
    fireEvent.click(within(edit).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('button', { name: /abuela Carmen/ })).toBeInTheDocument()
    const [fact] = await store.list<'family_fact'>({ types: ['family_fact'] })
    expect(fact.data.text).toBe('La cuida su abuela Carmen por las mañanas')

    fireEvent.click(screen.getByRole('button', { name: /abuela Carmen/ }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Lo que sabe de vosotros' })).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /abuela Carmen/ })).toBeNull())
    expect(await store.list({ types: ['family_fact'] })).toEqual([])
    fireEvent.click(await screen.findByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByRole('button', { name: /abuela Carmen/ })).toBeInTheDocument()
    expect(await store.list({ types: ['family_fact'] })).toHaveLength(1)
  })

  it('editar un hecho para dejarlo igual que otro no lo duplica', async () => {
    const { store } = await mount({ provider: 'anthropic', facts: ['La cuida su abuela', 'Su pediatra es la doctora Ruiz'] })
    fireEvent.click(screen.getByRole('button', { name: /Su pediatra es la doctora Ruiz/ }))
    const edit = await screen.findByRole('dialog', { name: 'Lo que sabe de vosotros' })
    fireEvent.change(within(edit).getByLabelText('Un hecho, en una frase'), { target: { value: 'la cuida su ABUELA' } })
    fireEvent.click(within(edit).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Eso ya está apuntado')).toBeInTheDocument()
    expect((await store.list<'family_fact'>({ types: ['family_fact'] })).map((f) => f.data.text).sort()).toEqual(['La cuida su abuela', 'Su pediatra es la doctora Ruiz'])
  })

  it('«Dudas guardadas» y «Qué sale de este móvil» llevan a lo suyo', async () => {
    const { nav } = await mount({ provider: 'anthropic', facts: ['Su pediatra es la doctora Ruiz'] })
    expect(screen.getByRole('button', { name: /Su pediatra es la doctora Ruiz/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Dudas guardadas/ })).toHaveTextContent('Ninguna todavía')
    fireEvent.click(screen.getByRole('button', { name: /^Dudas guardadas/ }))
    expect(nav()).toBe('#/dudas')
    fireEvent.click(screen.getByRole('button', { name: 'Qué sale de este móvil' }))
    expect(nav()).toBe('#/ajustes/asistente/aviso/anthropic')
  })

  it('con el asistente de prueba no hace falta clave', async () => {
    await mount({ provider: 'fake' })
    expect(screen.queryByLabelText(/^Clave de/)).toBeNull()
    expect(screen.getByText(/no necesita clave/)).toBeInTheDocument()
  })

  // 006 P5: el apartado «Dictar» (diseno.md §12–§13), con el reconocedor de mentira.
  describe('«Dictar»', () => {
    afterEach(() => overrideRecognizer(null))
    async function withVoice(availability: DictationAvailability) {
      const fake = fakeRecognizer({ availability })
      overrideRecognizer(fake)
      const r = await mount({ provider: 'fake' })
      await tick()
      return { ...r, fake }
    }

    it('con idioma: «Dictar en este móvil», en español y dentro del móvil, y la línea del permiso', async () => {
      await withVoice({ state: 'ready' })
      expect(screen.getByText('Dictar en este móvil')).toBeInTheDocument()
      expect(screen.getByText(/Dentro del móvil: el audio no sale ni se guarda/)).toBeInTheDocument()
      expect(screen.queryByText(/El permiso del micrófono/)).toBeNull()
      expect(screen.queryByRole('button', { name: /Abrir los ajustes del sistema/ })).toBeNull()
    })

    it('sin idioma: la explicación y «Abrir los ajustes del sistema»; con canDownload, bajar el idioma', async () => {
      const { fake } = await withVoice({ state: 'no_language', canDownload: false })
      expect(screen.getByText(/Falta el español sin red/)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Bajar el español/ })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: /Abrir los ajustes del sistema/ }))
      await tick()
      expect(fake.calls).toContain('openSettings:language')
      overrideRecognizer(null)
    })

    it('sin idioma y se puede bajar: «Bajar el español» se lo pide al móvil', async () => {
      const { fake } = await withVoice({ state: 'no_language', canDownload: true })
      fireEvent.click(screen.getByRole('button', { name: /Bajar el español/ }))
      await tick()
      expect(fake.calls).toContain('downloadLanguage')
    })

    it('donde la app no dicta (la web, el iPhone), lo dice y remite al teclado', async () => {
      await withVoice({ state: 'unsupported' })
      expect(screen.getByText(/micrófono del teclado/)).toBeInTheDocument()
      expect(screen.queryByText('Dictar en este móvil')).toBeNull()
    })

    it('sin la aprobación previa (H14), no hay interruptor del dictado con servidor', async () => {
      await withVoice({ state: 'no_language', canDownload: false })
      expect(screen.queryByRole('switch', { name: /Dictar aunque|servidor/ })).toBeNull()
      expect(screen.queryByText(/Dictar aunque el móvil no tenga el idioma/)).toBeNull()
    })
  })

  // 006 P8 (H15): la línea «Leer en voz alta» del mismo apartado, con el lector de mentira.
  describe('«Leer en voz alta»', () => {
    afterEach(() => {
      overrideSpeaker(null)
      overrideRecognizer(null)
    })
    async function withSpeaker(available: boolean, opts: { off?: boolean } = {}) {
      overrideRecognizer(fakeRecognizer({ availability: { state: 'ready' } }))
      overrideSpeaker(fakeSpeaker({ available }))
      const r = await mount({ provider: 'fake' })
      if (opts.off) await r.store.setMeta('assistant_speak', '0')
      await tick()
      return r
    }

    it('con voz local en el móvil: un interruptor encendido que dice qué hace', async () => {
      await withSpeaker(true)
      const sw = screen.getByRole('switch', { name: 'Leer en voz alta' })
      expect(sw).toHaveAttribute('aria-checked', 'true')
      expect(screen.getByText('Con la voz del móvil, sin red.')).toBeInTheDocument()
    })

    it('apagarlo escribe assistant_speak = 0 en este móvil, y encenderlo lo quita', async () => {
      const { store } = await withSpeaker(true)
      fireEvent.click(screen.getByRole('switch', { name: 'Leer en voz alta' }))
      await waitFor(() => expect(screen.getByRole('switch', { name: 'Leer en voz alta' })).toHaveAttribute('aria-checked', 'false'))
      expect(await store.getMeta('assistant_speak')).toBe('0')
      expect((await readSettings(store)).speak).toBe(false)
      fireEvent.click(screen.getByRole('switch', { name: 'Leer en voz alta' }))
      await waitFor(() => expect(screen.getByRole('switch', { name: 'Leer en voz alta' })).toHaveAttribute('aria-checked', 'true'))
      expect(await store.getMeta('assistant_speak')).toBeNull()
    })

    it('ya apagado desde antes, sale apagado', async () => {
      await withSpeaker(true, { off: true })
      // Que Ajustes relea lo guardado.
      await act(async () => {
        window.dispatchEvent(new Event('cuaderno:assistant-settings'))
      })
      await waitFor(() => expect(screen.getByRole('switch', { name: 'Leer en voz alta' })).toHaveAttribute('aria-checked', 'false'))
    })

    it('sin voz local en español que lea sin red: lo dice y no hay interruptor', async () => {
      await withSpeaker(false)
      expect(screen.queryByRole('switch', { name: 'Leer en voz alta' })).toBeNull()
      expect(screen.getByText('Leer en voz alta')).toBeInTheDocument()
      expect(screen.getByText(/no tiene voz en español sin red/)).toBeInTheDocument()
    })
  })
})
