// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { activate, setTurtle } from '../../assistant/settings'
import { to } from '../../domain/paths'
import { classifySleep, sleepPlacement } from '../../domain/sleep'
import { AssistantProvider, forceBubble, forceTurtle, notifyAssistantChanged, useAssistant } from './AssistantContext'
import { BUBBLE_STORAGE, type BubbleFacts } from './bubbleRules'
import { TurtlePerch } from './TurtlePerch'
import type { TurtleScreen } from './turtleRules'

// La burbuja lee sus datos con `useBubbleFacts`; aquí llegan fijos y al momento, para probar solo cuándo sale y se va.
const facts = vi.hoisted(() => ({ current: null as BubbleFacts | null }))
vi.mock('./useBubbleFacts', () => ({ useBubbleFacts: () => facts.current }))
const FACTS: BubbleFacts = { resting: false, sleepEndedMinAgo: null, upcomingToday: true, monthsBirthdayToday: null, entriesToday: 0, photoAnniversary: null, hasMeasurements: true, name: 'Lucía' }

beforeEach(() => {
  facts.current = FACTS
  localStorage.clear()
})
afterEach(() => {
  forceTurtle(null)
  forceBubble(null)
  vi.useRealTimers()
})

/** Lo que la burbuja deja escrito para la conversación (el campo que lo lee llega en P6). */
function Draft() {
  return <output data-testid="draft">{useAssistant().draft}</output>
}

async function mount(opts: { enabled?: boolean; hidden?: boolean; sleeping?: boolean; screen?: TurtleScreen } = {}) {
  const ctx = await testServices({ name: 'Lucía', ageDays: 20 })
  const { store } = ctx.services
  if (opts.enabled) await activate(store, 'fake')
  if (opts.hidden) await setTurtle(store, false)
  if (opts.sleeping) {
    const t = new Date(Date.now() - 30 * 60_000)
    await store.create({ type: 'sleep', childId: ctx.child.id, ...sleepPlacement(t), data: { start: t.toISOString(), end: null, kind: classifySleep(t), wakes: [] } })
  }
  const r = renderScreen(
    <AssistantProvider>
      <TurtlePerch screen={opts.screen ?? 'hoy'}>
        <div className="glass" data-testid="block">
          <p>Lo de hoy</p>
          <button>Apuntar</button>
        </div>
      </TurtlePerch>
    </AssistantProvider>,
    ctx,
  )
  return { ...r, ctx }
}

const perch = () => screen.getByTestId('block').parentElement!

describe('TurtlePerch', () => {
  it('con el asistente apagado no pinta nada y su banda vale 0 (H1)', async () => {
    await mount()
    await screen.findByTestId('block')
    expect(screen.queryByRole('button', { name: /Preguntar al cuaderno/ })).toBeNull()
    expect(perch().style.getPropertyValue('--turtle-perch')).toBe('0px')
    expect(perch()).not.toHaveAttribute('data-turtle')
  })

  it('con la tortuga escondida, tampoco (H9)', async () => {
    await mount({ enabled: true, hidden: true })
    await screen.findByTestId('block')
    // Espera a que se lean los ajustes: sigue sin tortuga.
    await act(() => new Promise((r) => setTimeout(r, 30)))
    expect(screen.queryByRole('button', { name: /Preguntar al cuaderno/ })).toBeNull()
    expect(perch().style.getPropertyValue('--turtle-perch')).toBe('0px')
  })

  it('escondida desde Ajustes con la burbuja a la vista: ni tortuga ni burbuja ni banda (P7, H9)', async () => {
    const { ctx } = await mount({ enabled: true })
    await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
    await waitFor(() => expect(document.querySelector('.perch__bubble')).not.toBeNull(), { timeout: 2000 })
    // Lo que hace «Tortuga a la vista» en Ajustes › Asistente: escribe el ajuste y avisa.
    await setTurtle(ctx.services.store, false)
    act(() => notifyAssistantChanged())
    await waitFor(() => expect(screen.queryByRole('button', { name: /Preguntar al cuaderno/ })).toBeNull())
    expect(document.querySelector('.perch__bubble')).toBeNull()
    expect(perch().style.getPropertyValue('--turtle-perch')).toBe('0px')
    expect(perch()).not.toHaveAttribute('data-turtle')
  })

  it('a la vista: su nombre, diana de 48 px o más en los dos lados, disponible y antes del bloque (H7, H8)', async () => {
    await mount({ enabled: true })
    const btn = await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
    expect(perch()).toHaveAttribute('data-turtle')
    expect(perch().style.getPropertyValue('--turtle-perch')).toBe('')
    // La diana es el dibujo por encima del borde: 84 × 58.
    expect(parseFloat(btn.style.width)).toBeGreaterThanOrEqual(48)
    expect(parseFloat(btn.style.height)).toBeGreaterThanOrEqual(48)
    expect(btn.style.width).toBe('84px')
    expect(btn.style.height).toBe('58px')
    expect(btn.querySelector('.turtle')).toHaveAttribute('data-state', 'idle')
    // En el orden de lectura, justo antes del bloque.
    expect(btn.compareDocumentPosition(screen.getByText('Lo de hoy')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(perch().firstElementChild).toBe(btn)
  })

  it('con un sueño en curso, descansa y lo dice su nombre (H8)', async () => {
    await mount({ enabled: true, sleeping: true })
    const btn = await screen.findByRole('button', { name: 'Preguntar al cuaderno. Lucía duerme' })
    expect(btn.querySelector('.turtle')).toHaveAttribute('data-state', 'resting')
  })

  it('sin tocarla no dice nada: ni texto suyo, ni región viva (H7)', async () => {
    facts.current = null
    const { container } = await mount({ enabled: true })
    const btn = await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
    expect(btn.textContent).toBe('')
    expect(perch().textContent).toBe('Lo de hoyApuntar')
    expect(container.querySelector('[aria-live]')).toBeNull()
    expect(container.querySelector('[role="status"]')).toBeNull()
  })

  it('tocarla abre la conversación', async () => {
    const r = await mount({ enabled: true })
    fireEvent.click(await screen.findByRole('button', { name: 'Preguntar al cuaderno' }))
    await waitFor(() => expect(r.nav()).toContain(to.assistant()))
  })

  it('en Lucía va a la izquierda, con el dibujo en espejo', async () => {
    await mount({ enabled: true, screen: 'expediente' })
    const btn = await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
    expect(perch()).toHaveAttribute('data-side', 'start')
    expect(btn.querySelector('.turtle')).toHaveAttribute('data-mirror')
  })

  it('__demo.turtle fuerza su estado, y hidden u off la quitan', async () => {
    await mount({ enabled: true })
    await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
    act(() => forceTurtle('thinking'))
    expect(screen.getByRole('button', { name: 'Preguntar al cuaderno' }).querySelector('.turtle')).toHaveAttribute('data-state', 'thinking')
    act(() => forceTurtle('off'))
    expect(screen.queryByRole('button', { name: /Preguntar al cuaderno/ })).toBeNull()
    expect(perch().style.getPropertyValue('--turtle-perch')).toBe('0px')
  })

  // 006 P7: el bloque de redactar de «Para el pediatra» pide que piense mientras redacta.
  it('con `state`, la tortuga está en ese estado (también con un sueño en curso); lo forzado por __demo manda; sin él, como siempre', async () => {
    const ctx = await testServices({ name: 'Lucía', ageDays: 20 })
    const { store } = ctx.services
    await activate(store, 'fake')
    const t = new Date(Date.now() - 30 * 60_000)
    await store.create({ type: 'sleep', childId: ctx.child.id, ...sleepPlacement(t), data: { start: t.toISOString(), end: null, kind: classifySleep(t), wakes: [] } })
    function Host() {
      const [state, setState] = useState<'thinking' | undefined>('thinking')
      return (
        <TurtlePerch screen="pediatra" state={state}>
          <div className="glass" data-testid="block">
            <p>Redactar</p>
            <button type="button" onClick={() => setState(undefined)}>
              Ya está
            </button>
          </div>
        </TurtlePerch>
      )
    }
    renderScreen(
      <AssistantProvider>
        <Host />
      </AssistantProvider>,
      ctx,
    )
    const turtle = () => screen.getByRole('button', { name: /^Preguntar al cuaderno/ }).querySelector('.turtle')
    await waitFor(() => expect(turtle()).toHaveAttribute('data-state', 'thinking'))
    act(() => forceTurtle('listening'))
    expect(turtle()).toHaveAttribute('data-state', 'listening')
    act(() => forceTurtle(null))
    expect(turtle()).toHaveAttribute('data-state', 'thinking')
    fireEvent.click(screen.getByRole('button', { name: 'Ya está' }))
    await waitFor(() => expect(turtle()).toHaveAttribute('data-state', 'resting'))
  })
})


/*
 * La burbuja (P5b, diseno.md › «La burbuja»), con reloj falso. La tortuga se fuerza a la vista con `__demo.turtle`
 * (sin esperar a leer los ajustes) para que el reloj falso cuente desde el montaje.
 */
describe('TurtlePerch: la burbuja (H7)', () => {
  const bubble = () => screen.queryByRole('button', { name: /lo que tenéis hoy|sus medidas|de Lucía\?/ })

  async function mountFake(opts: { screen?: TurtleScreen; state?: Parameters<typeof forceTurtle>[0] } = {}) {
    const ctx = await testServices({ name: 'Lucía', ageDays: 20 })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame'] })
    forceTurtle(opts.state ?? 'idle')
    return renderScreen(
      <AssistantProvider>
        <TurtlePerch screen={opts.screen ?? 'hoy'}>
          <div className="glass" data-testid="block">
            <p>Lo de hoy</p>
          </div>
        </TurtlePerch>
        <Draft />
      </AssistantProvider>,
      ctx,
    )
  }
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

  it('sale a los 700 ms y no antes, con su frase, sin región viva y después de la tortuga', async () => {
    const { container } = await mountFake()
    await wait(690)
    expect(bubble()).toBeNull()
    await wait(20)
    const b = bubble()!
    expect(b).toHaveTextContent('¿Os cuento lo que tenéis hoy?')
    expect(b.closest('.perch')).toHaveAttribute('data-bubble')
    expect(container.querySelector('[aria-live]')).toBeNull()
    expect(container.querySelector('[role="status"]')).toBeNull()
    const turtle = screen.getByRole('button', { name: 'Preguntar al cuaderno' })
    expect(turtle.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(b.compareDocumentPosition(screen.getByText('Lo de hoy')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('no sale si se ha desplazado antes', async () => {
    await mountFake()
    await wait(300)
    act(() => void window.dispatchEvent(new Event('scroll')))
    await wait(2000)
    expect(bubble()).toBeNull()
  })

  it('no sale con una hoja o un diálogo abierto', async () => {
    const sheet = document.createElement('div')
    sheet.setAttribute('aria-modal', 'true')
    document.body.append(sheet)
    try {
      await mountFake()
      await wait(2000)
      expect(bubble()).toBeNull()
    } finally {
      sheet.remove()
    }
  })

  it('se va sola a los 8 s', async () => {
    await mountFake()
    await wait(700)
    expect(bubble()).not.toBeNull()
    await wait(7900)
    expect(bubble()).not.toBeNull()
    await wait(200)
    expect(bubble()).toBeNull()
  })

  it('con el foco en ella (TalkBack, el teclado) no se va sola; al desplazar, sí', async () => {
    await mountFake()
    await wait(700)
    act(() => bubble()!.focus())
    await wait(20_000)
    expect(bubble()).not.toBeNull()
    act(() => void window.dispatchEvent(new Event('scroll')))
    expect(bubble()).toBeNull()
  })

  it('se va al desplazar; tocar la tortuga no la cierra antes', async () => {
    await mountFake()
    await wait(700)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Preguntar al cuaderno' }))
    expect(bubble()).not.toBeNull()
    act(() => void document.getElementById('root')?.dispatchEvent(new Event('scroll')))
    act(() => void screen.getByTestId('block').dispatchEvent(new Event('scroll')))
    expect(bubble()).toBeNull()
  })

  it('se va al tocar fuera', async () => {
    await mountFake()
    await wait(700)
    fireEvent.pointerDown(screen.getByText('Lo de hoy'))
    expect(bubble()).toBeNull()
  })

  it('al desmontar (salir de la pantalla) se va, y volver a montarla es otra visita', async () => {
    const r = await mountFake()
    await wait(700)
    expect(bubble()).toHaveTextContent('¿Os cuento lo que tenéis hoy?')
    r.unmount()
    expect(bubble()).toBeNull()
    // Otra visita: esa frase ya salió hoy, así que sale la siguiente («por defecto»).
    vi.useRealTimers()
    await mountFake()
    await wait(700)
    expect(bubble()).toHaveTextContent('¿Qué queréis saber de Lucía?')
  })

  it('una sola vez por visita: tras irse, no vuelve aunque cambien los datos', async () => {
    await mountFake()
    await wait(700)
    await wait(8000)
    expect(bubble()).toBeNull()
    // Cambian los datos y la tortuga cambia de estado y vuelve: sigue siendo la misma visita.
    facts.current = { ...FACTS, upcomingToday: false }
    act(() => forceTurtle('thinking'))
    act(() => forceTurtle('idle'))
    await wait(10_000)
    expect(bubble()).toBeNull()
  })

  it('si los datos se releen a media burbuja (vuelven null un momento), no sale otra vez en la misma visita', async () => {
    await mountFake()
    await wait(700)
    expect(bubble()).not.toBeNull()
    facts.current = null
    act(() => forceBubble('diario'))
    expect(bubble()).toBeNull()
    facts.current = FACTS
    act(() => forceBubble(null))
    await wait(10_000)
    expect(bubble()).toBeNull()
  })

  it('no sale con la tortuga escondida, descansando ni en una pantalla de consulta', async () => {
    const cases: [Parameters<typeof mountFake>[0], BubbleFacts][] = [
      [{ state: 'hidden' }, FACTS],
      [{ state: 'resting' }, FACTS],
      [{}, { ...FACTS, resting: true }],
      [{ screen: 'vacunas' }, FACTS],
    ]
    for (const [opts, f] of cases) {
      facts.current = f
      const r = await mountFake(opts)
      await wait(2000)
      expect(bubble(), JSON.stringify(opts)).toBeNull()
      r.unmount()
      vi.useRealTimers()
    }
  })

  it('en Lucía, la suya', async () => {
    await mountFake({ screen: 'expediente' })
    await wait(700)
    expect(bubble()).toHaveTextContent('¿Os busco alguna de sus medidas?')
  })

  it('tocarla deja su pregunta en draft y abre la conversación, sin enviar nada', async () => {
    const r = await mountFake()
    await wait(700)
    fireEvent.click(bubble()!)
    expect(screen.getByTestId('draft')).toHaveTextContent('¿Qué tenemos hoy?')
    expect(r.nav()).toContain(to.assistant())
    expect(bubble()).toBeNull()
  })

  it('los id mostrados se guardan en localStorage', async () => {
    await mountFake()
    await wait(700)
    const saved = JSON.parse(localStorage.getItem(BUBBLE_STORAGE)!)
    expect(saved.ids).toEqual(['hoy-proximo'])
    expect(saved.day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('con localStorage que lanza, la app no se rompe y la burbuja sale igual', async () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    try {
      await mountFake()
      await wait(700)
      expect(bubble()).toHaveTextContent('¿Os cuento lo que tenéis hoy?')
    } finally {
      get.mockRestore()
      set.mockRestore()
    }
  })

  it('__demo.turtle(estado, { bubble }) la enseña aunque ya haya salido hoy', async () => {
    const day = new Date()
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    localStorage.setItem(BUBBLE_STORAGE, JSON.stringify({ day: iso, ids: ['expediente-medidas'] }))
    await mountFake({ screen: 'expediente' })
    await wait(2000)
    expect(bubble()).toBeNull()
    act(() => forceBubble('expediente-medidas'))
    await wait(700)
    expect(bubble()).toHaveTextContent('¿Os busco alguna de sus medidas?')
  })
})
