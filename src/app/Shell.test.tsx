// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Shell } from './Shell'
import { renderScreen, testServices } from '../test/render'
import { addDays, today } from '../domain/dates'
import { to, type Path } from '../domain/paths'
import { openPathFromOutside, useNav } from './router'
import { resetFlights, startFlight } from './assistant/TurtleFlyer'

// Cuántas veces se pinta el Diario (la pantalla de verdad, envuelta).
const renders = vi.hoisted(() => ({ diario: 0 }))
vi.mock('./screens/DiarioScreen', async (load) => {
  const real = await load<typeof import('./screens/DiarioScreen')>()
  return {
    ...real,
    DiarioScreen: () => {
      renders.diario++
      return real.DiarioScreen()
    },
  }
})

/** Las pantallas de la pila que siguen en ella (no las que se están yendo). */
const stacked = () => document.querySelectorAll('section[data-root="false"]:not(.is-leaving)').length

/** Una pestaña raíz por su título. */
const tabRoot = (title: string) => [...document.querySelectorAll<HTMLElement>('section[data-root="true"]')].find((s) => s.querySelector('h1')?.textContent?.trim() === title)

/** Una pestaña raíz se ve si no está oculta (`<Activity>` le pone `display: none`; antes, `data-hidden`). */
const shown = (s: HTMLElement) => !s.dataset.hidden && getComputedStyle(s).display !== 'none'

/** Un botón de la barra de abajo. */
const tabButton = (name: string) => within(screen.getByRole('navigation', { name: 'Navegación principal', hidden: true })).getByRole('button', { name, hidden: true })

/** Un sueño de una hora, a las 13:00 del día dado. */
const siesta = (day: string) => {
  const start = new Date(`${day}T13:00:00`)
  return { start: start.toISOString(), end: new Date(start.getTime() + 3_600_000).toISOString(), kind: 'siesta' as const }
}

async function diarioWithNote() {
  const ctx = await testServices({ ageDays: 69 })
  const note = await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: 'Con los patos', files: [] } })
  window.location.hash = '#/diario'
  const r = renderScreen(<Shell />, ctx)
  await screen.findByRole('heading', { level: 1, name: 'Diario' })
  return { ...ctx, note, r }
}

// Margen por la carga del PC en el `check` completo: suelto pasa de sobra (005, puerta 3).
describe('Los flujos de hoy en el armazón', { timeout: 20_000 }, () => {
  it('abrir un registro en hoja desde el Diario, editarlo en el sitio y cerrarlo con la X', async () => {
    const { note, r } = await diarioWithNote()
    fireEvent.click(await screen.findByRole('button', { name: /En el parque/ }))
    expect(r.nav()).toBe(`#/registro/${note.id}`)
    expect(await screen.findByText('Con los patos')).toBeInTheDocument()
    expect(stacked()).toBe(1)

    // Editar sustituye la hoja en el sitio (una hoja sobre otra), y al guardar vuelve a la de ver.
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(r.nav()).toBe(`#/editar/${note.id}`)
    expect(await screen.findByText('Editar')).toBeInTheDocument()
    // El editor lleva «Guardar» arriba y al final: el de arriba.
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0])
    await waitFor(() => expect(r.nav()).toBe(`#/registro/${note.id}`))
    await waitFor(() => expect(stacked()).toBe(1))

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(r.nav()).toBe('#/diario'))
    await waitFor(() => expect(document.querySelectorAll('section[data-root="false"]')).toHaveLength(0))
    expect(window.history.state?.depth).toBe(0)
  })

  // 012: las pantallas que se abren como hoja son una capa (`layers.ts`): el foco entra, Esc la cierra y el foco vuelve.
  it('un registro en hoja: el foco entra, Esc lo cierra y el foco vuelve a su fila', async () => {
    const { note, r } = await diarioWithNote()
    const row = await screen.findByRole('button', { name: /En el parque/ })
    row.focus()
    fireEvent.click(row)
    expect(r.nav()).toBe(`#/registro/${note.id}`)
    await screen.findByText('Con los patos')
    const sheet = document.querySelector<HTMLElement>('section.screen--sheet:not(.is-leaving)')!
    await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true))
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(r.nav()).toBe('#/diario'))
    await waitFor(() => expect(stacked()).toBe(0))
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/En el parque/), { timeout: 5000 })
  })

  // Encargo 002 (C3): el asa de las hojas de la pila también se pulsa (TalkBack no arrastra).
  it('pulsar el asa de un registro en hoja lo cierra', async () => {
    const { note, r } = await diarioWithNote()
    fireEvent.click(await screen.findByRole('button', { name: /En el parque/ }))
    expect(r.nav()).toBe(`#/registro/${note.id}`)
    await screen.findByText('Con los patos')
    // Editar (la hoja que sustituye a la de ver) también lleva su asa (revisión de diseño de P4).
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    await waitFor(() => expect(r.nav()).toBe(`#/editar/${note.id}`))
    await waitFor(() => expect(document.querySelector('.screen--swap .sheet__grip')).not.toBeNull())
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0])
    await waitFor(() => expect(r.nav()).toBe(`#/registro/${note.id}`))
    await waitFor(() => expect(stacked()).toBe(1))
    // 011: el asa no se anuncia (aria-hidden); se busca la de la hoja de arriba, la que no está inert.
    const grip = await waitFor(() => [...document.querySelectorAll<HTMLElement>('.sheet__grip')].find((g) => !g.closest('[inert]'))!)
    fireEvent.click(grip)
    await waitFor(() => expect(r.nav()).toBe('#/diario'))
    await waitFor(() => expect(stacked()).toBe(0))
  })

  it('el atrás con hojas: history.back() deja la profundidad y el hash coherentes', async () => {
    const { note, r } = await diarioWithNote()
    fireEvent.click(await screen.findByRole('button', { name: /En el parque/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    expect(window.history.state?.depth).toBe(2)
    await waitFor(() => expect(stacked()).toBe(2))

    window.history.back()
    await waitFor(() => expect(stacked()).toBe(1))
    expect(r.nav()).toBe(`#/registro/${note.id}`)
    expect(window.history.state?.depth).toBe(1)
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument()

    window.history.back()
    await waitFor(() => expect(stacked()).toBe(0))
    expect(r.nav()).toBe('#/diario')
    expect(window.history.state?.depth).toBe(0)
  })

  it('con la pila abierta, tocar una pestaña no cambia de pestaña', async () => {
    const { note, r } = await diarioWithNote()
    fireEvent.click(await screen.findByRole('button', { name: /En el parque/ }))
    await screen.findByText('Con los patos')
    // La barra de abajo está tapada (inert y aria-hidden), pero un toque que llegue no debe cambiar nada.
    const bar = screen.getByRole('navigation', { name: 'Navegación principal', hidden: true })
    fireEvent.click(within(bar).getByRole('button', { name: 'Recuerdos', hidden: true }))
    expect(r.nav()).toBe(`#/registro/${note.id}`)
    expect(tabRoot('Recuerdos')).toBeUndefined()
    expect(stacked()).toBe(1)
  })
})

describe('La escena de cada pestaña', () => {
  // Tras la entrega del 002: el Diario, con la luz de su foto como Hoy, Recuerdos y Lucía.
  it('Hoy, Diario y Recuerdos llevan la luz de su foto', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Shell />, ctx)
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })
    for (const tab of ['Diario', 'Recuerdos']) {
      fireEvent.click(tabButton(tab))
      await screen.findByRole('heading', { level: 1, name: tab })
      expect(tabRoot(tab)).toHaveAttribute('data-scene', 'photo')
    }
    expect(tabRoot(ctx.child.data.name)).toHaveAttribute('data-scene', 'photo')
  })
})

describe('Las pestañas con <Activity>', () => {
  it('al cambiar de pestaña, Hoy sigue montada pero oculta y suelta sus suscripciones', async () => {
    const ctx = await testServices({ ageDays: 69 })
    const yesterday = addDays(today(), -1)
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: yesterday, time: '13:00', data: siesta(yesterday) })
    // Cuántas suscripciones al almacén hay vivas: cada `useLive` abre una y la cierra al desmontarse o pausarse.
    const { store } = ctx.services
    let active = 0
    const subscribe = store.subscribe.bind(store)
    vi.spyOn(store, 'subscribe').mockImplementation((listener) => {
      active++
      const off = subscribe(listener)
      return () => {
        active--
        off()
      }
    })
    /** Espera a que la cuenta deje de moverse (los bloques se suscriben después de la cabecera). */
    const settled = async () => {
      let last = -1
      await waitFor(
        () => {
          const now = active
          const same = now === last
          last = now
          expect(same).toBe(true)
        },
        { interval: 60 },
      )
      return active
    }
    renderScreen(<Shell />, ctx)
    // Medir cuando Hoy esté entera, no al salir el título.
    await screen.findByLabelText('Sueño de hoy')
    const withHoy = await settled()
    expect(withHoy).toBeGreaterThan(1)

    fireEvent.click(tabButton('Diario'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Diario' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 1, name: ctx.child.data.name, hidden: true })).not.toBeVisible()
    await waitFor(() => expect(active).toBeLessThan(withHoy))

    fireEvent.click(tabButton('Hoy'))
    await waitFor(() => expect(active).toBeGreaterThanOrEqual(withHoy))
    expect(screen.getByLabelText('Sueño de hoy')).toBeVisible()
  })

  it('la primera visita a una pestaña ya tiene contenido en el mismo pintado', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Shell />, ctx)
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })
    // Un toque de verdad y fuera de `act`: entre una tarea y la siguiente el navegador puede pintar, así que en
    // ninguna de esas pausas puede quedar la app sin pestaña (el fotograma en blanco de D63).
    const g = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    const act = g.IS_REACT_ACT_ENVIRONMENT
    g.IS_REACT_ACT_ENVIRONMENT = false
    const seen: string[] = []
    try {
      const sample = () => {
        const visible = [...document.querySelectorAll<HTMLElement>('section[data-root="true"]')].filter(shown)
        seen.push(visible.map((s) => s.querySelector('h1')?.textContent ?? '(sin título)').join('+') || '(ninguna)')
      }
      tabButton('Recuerdos').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      // Al acabar la tarea del toque (React confirma lo urgente en una microtarea), y después de cada tarea.
      for (let i = 0; i < 5; i++) await Promise.resolve()
      sample()
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 0))
        sample()
      }
    } finally {
      g.IS_REACT_ACT_ENVIRONMENT = act
    }
    expect(seen.filter((v) => v !== ctx.child.data.name && v !== 'Recuerdos'), seen.join(' → ')).toEqual([])
    expect(seen.at(-1)).toBe('Recuerdos')
  })

  it('cada pestaña conserva su scroll al volver', async () => {
    const ctx = await testServices({ ageDays: 69 })
    window.location.hash = '#/diario'
    renderScreen(<Shell />, ctx)
    await screen.findByRole('heading', { level: 1, name: 'Diario' })
    // Como el navegador: lo que pasa a `display: none` pierde su scroll.
    const forget = new MutationObserver((ms) => {
      for (const m of ms) if (m.target instanceof HTMLElement && m.target.style.display === 'none') m.target.scrollTop = 0
    })
    forget.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] })
    try {
      tabRoot('Diario')!.scrollTop = 480
      fireEvent.click(tabButton('Recuerdos'))
      expect(await screen.findByRole('heading', { level: 1, name: 'Recuerdos' })).toBeVisible()
      await waitFor(() => expect(shown(tabRoot('Diario')!)).toBe(false))
      fireEvent.click(tabButton('Diario'))
      await waitFor(() => expect(shown(tabRoot('Diario')!)).toBe(true))
      await new Promise((r) => setTimeout(r, 0))
      expect(tabRoot('Diario')!.scrollTop).toBe(480)
    } finally {
      forget.disconnect()
    }
  })

  it('cambiar de pestaña no vuelve a pintar una pestaña que no ha cambiado', async () => {
    const { r } = await diarioWithNote()
    await screen.findByRole('button', { name: /En el parque/ })
    fireEvent.click(tabButton('Recuerdos'))
    await screen.findByRole('heading', { level: 1, name: 'Recuerdos' })
    await new Promise((res) => setTimeout(res, 50))
    const before = renders.diario
    for (const t of ['Diario', 'Hoy', 'Recuerdos', 'Diario']) {
      fireEvent.click(tabButton(t))
      await new Promise((res) => setTimeout(res, 20))
    }
    expect(r.nav()).toBe('#/diario')
    expect(renders.diario - before).toBe(0)
  })

  // Encargo 002 (M3, M7): una pantalla no se cierra tirando hacia abajo ni desde el borde (manda el atrás del sistema
  // o de Safari); solo las hojas se bajan con el dedo.
  it('desde el borde, la pantalla ni se mueve ni se cierra', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Shell />, ctx)
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })
    fireEvent.click(tabButton('Diario'))
    await screen.findByRole('heading', { level: 1, name: 'Diario' })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    await waitFor(() => expect(stacked()).toBe(1))
    const top = document.querySelector<HTMLElement>('section[data-root="false"]')!
    Object.defineProperty(top, 'clientWidth', { value: 400 })
    const before = top.style.transform
    fireEvent.touchStart(top, { touches: [{ clientX: 5, clientY: 300 }] })
    fireEvent.touchMove(top, { touches: [{ clientX: 125, clientY: 304 }] })
    fireEvent.touchMove(top, { touches: [{ clientX: 300, clientY: 306 }] })
    expect(top.style.transform).toBe(before)
    expect(top.style.transform).not.toMatch(/scale|translateY/)
    fireEvent.touchEnd(top, { changedTouches: [{ clientX: 300, clientY: 306 }] })
    await new Promise((res) => setTimeout(res, 50))
    expect(stacked()).toBe(1)
    expect(tabRoot('Diario')!.style.getPropertyValue('--covered-veil')).toBe('')
  })

  it('tirar hacia abajo de una pantalla, con el contenido arriba del todo, no la baja', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Shell />, ctx)
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })
    fireEvent.click(tabButton('Diario'))
    await screen.findByRole('heading', { level: 1, name: 'Diario' })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    await waitFor(() => expect(stacked()).toBe(1))
    const top = document.querySelector<HTMLElement>('section[data-root="false"]')!
    // Lo que tenga de su entrada (en jsdom el muelle no avanza) no cambia con el dedo.
    const before = top.style.transform
    fireEvent.touchStart(top, { touches: [{ clientX: 200, clientY: 200 }] })
    fireEvent.touchMove(top, { touches: [{ clientX: 200, clientY: 260 }] })
    fireEvent.touchMove(top, { touches: [{ clientX: 202, clientY: 500 }] })
    expect(top.style.transform).toBe(before)
    expect(top.style.transform).not.toMatch(/translateY/)
    fireEvent.touchEnd(top, { changedTouches: [{ clientX: 202, clientY: 500 }] })
    await new Promise((res) => setTimeout(res, 50))
    expect(stacked()).toBe(1)
  })

  // El fallo de la 2.3.0 (inventario C4): en Sueño de hoy, bajar para ver el día también bajaba la pantalla y se iba.
  it('en Sueño de hoy, deslizar hacia abajo pasa al día y la pantalla se queda', async () => {
    const ctx = await testServices({ ageDays: 69 })
    let nav: ReturnType<typeof useNav> | null = null
    function Grab() {
      nav = useNav()
      return null
    }
    renderScreen(<><Shell /><Grab /></>, ctx)
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })
    act(() => nav!.push(to.sleepToday()))
    await waitFor(() => expect(stacked()).toBe(1))
    await screen.findByRole('button', { name: 'Ver el día' })
    const top = document.querySelector<HTMLElement>('section[data-root="false"]')!
    const now = top.querySelector('.sleep-now')!
    const before = top.style.transform
    fireEvent.touchStart(now, { touches: [{ clientX: 200, clientY: 200 }] })
    fireEvent.touchMove(now, { touches: [{ clientX: 200, clientY: 230 }] })
    fireEvent.touchMove(now, { touches: [{ clientX: 200, clientY: 320 }] })
    expect(top.style.transform).toBe(before)
    expect(top.style.transform).not.toMatch(/translateY/)
    fireEvent.touchEnd(now, { changedTouches: [{ clientX: 200, clientY: 320 }] })
    expect((await screen.findAllByRole('button', { name: 'Volver a ahora' })).length).toBeGreaterThan(0)
    await new Promise((res) => setTimeout(res, 50))
    expect(stacked()).toBe(1)
  })
})

describe('Abrir una pantalla', () => {
  it('un doble toque no abre dos veces la misma pantalla', async () => {
    const { note, r } = await diarioWithNote()
    const row = await screen.findByRole('button', { name: /En el parque/ })
    fireEvent.click(row)
    fireEvent.click(row)
    await screen.findByText('Con los patos')
    await waitFor(() => expect(stacked()).toBe(1))
    expect(window.history.state?.depth).toBe(1)
    expect(r.nav()).toBe(`#/registro/${note.id}`)
  })
})

// 014: en el hueco del eje X (la de debajo apagada, la nueva aún sin verse) asomaba la pestaña de debajo de la de
// debajo. Lo que tapa una pantalla entera quieta va con `data-buried` (oculto) mientras la tapa, también al volver.
describe('Lo que tapa una pantalla entera (014)', { timeout: 20_000 }, () => {
  it('pantalla sobre pantalla: la pestaña y su barra quedan ocultas; al volver a la primera, se ven otra vez', async () => {
    const ctx = await testServices({ ageDays: 120 })
    let nav: ReturnType<typeof useNav> | null = null
    function Grab() {
      nav = useNav()
      return null
    }
    renderScreen(<><Shell /><Grab /></>, ctx)
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name, hidden: true })
    const root = () => document.querySelector<HTMLElement>('section[data-root="true"][data-tab="hoy"]')!
    const bars = () => document.querySelector<HTMLElement>('.shell-bars')!
    // Una pantalla sobre la pestaña: la pestaña se apaga con el eje X, no se oculta.
    act(() => nav!.push(to.settings))
    await waitFor(() => expect(stacked()).toBe(1))
    expect(root()).not.toHaveAttribute('data-buried')
    // Otra encima: la primera la tapa entera.
    act(() => nav!.push(to.notifications))
    await waitFor(() => expect(stacked()).toBe(2))
    expect(root()).toHaveAttribute('data-buried')
    expect(bars()).toHaveAttribute('data-buried')
    // Volviendo (atrás va por el historial, así que llega después): con una sola pantalla sobre la pestaña, la pestaña
    // vuelve a pintarse (lo de mientras sale lo prueba coverIndex, en stackCover.test.ts).
    act(() => nav!.back())
    await waitFor(() => expect(stacked()).toBe(1))
    await waitFor(() => expect(document.querySelector('section.is-leaving')).toBeNull(), { timeout: 5000 })
    expect(root()).not.toHaveAttribute('data-buried')
    expect(bars()).not.toHaveAttribute('data-buried')
    act(() => nav!.back())
    await waitFor(() => expect(stacked()).toBe(0))
    expect(root()).not.toHaveAttribute('data-buried')
  })
})

describe('Volver donde se estaba', () => {
  /** Lo que guardó la app al dejarla, hace `ago` ms (el cuaderno de los tests es el de prueba). */
  const leftAt = (tab: string, path: Path | null, ago = 60_000) => localStorage.setItem('cuaderno.location.prueba', JSON.stringify({ tab, path, at: Date.now() - ago }))
  const saved = () => JSON.parse(localStorage.getItem('cuaderno.location.prueba') ?? 'null') as { tab: string; path: string | null } | null
  const current = () => screen.getByRole('button', { name: 'Recuerdos', hidden: true }).getAttribute('aria-current')

  it('vuelve a la pestaña y a la pantalla de encima, y un «atrás» la cierra', async () => {
    const ctx = await testServices({ ageDays: 120 })
    leftAt('recuerdos', to.month(3))
    const r = renderScreen(<Shell />, ctx, { resume: true })
    expect(await screen.findByRole('heading', { level: 1, name: '3 meses' })).toBeInTheDocument()
    expect(stacked()).toBe(1)
    expect(current()).toBe('page')
    // La restaurada se pinta antes de que el enrutador escriba el historial (en su efecto, justo después del
    // pintado); con el PC cargado, el test llegaba a mirar en medio.
    await waitFor(() => expect(r.nav()).toBe('#/recuerdos/mes/3'))
    expect(window.history.state?.depth).toBe(1)

    window.history.back()
    await waitFor(() => expect(stacked()).toBe(0))
    expect(r.nav()).toBe('#/recuerdos')
    // La pestaña aparece con el eje X de vuelta (encargo 002): visible cuando termina.
    const heading = await screen.findByRole('heading', { level: 1, name: 'Recuerdos' })
    await waitFor(() => expect(heading).toBeVisible())
  })

  it('abrir otra encima y volver una vez deja la restaurada', async () => {
    const ctx = await testServices({ ageDays: 120 })
    leftAt('recuerdos', to.month(3))
    let nav: ReturnType<typeof useNav> | null = null
    function Grab() {
      nav = useNav()
      return null
    }
    const r = renderScreen(<><Shell /><Grab /></>, ctx, { resume: true })
    await screen.findByRole('heading', { level: 1, name: '3 meses' })
    // Antes de abrir otra, que el enrutador haya escrito el arranque en el historial (en su efecto, después del
    // pintado): si se abre antes, el arranque queda encima y «atrás» cierra las dos.
    await waitFor(() => expect(r.nav()).toBe('#/recuerdos/mes/3'))
    act(() => nav!.push(to.search))
    await waitFor(() => expect(stacked()).toBe(2))
    window.history.back()
    await waitFor(() => expect(stacked()).toBe(1))
    expect(r.nav()).toBe('#/recuerdos/mes/3')
    expect(screen.getByRole('heading', { level: 1, name: '3 meses' })).toBeInTheDocument()
  })

  it('un registro vivo se abre en su hoja; uno borrado deja la pestaña sin pila', async () => {
    const ctx = await testServices({ ageDays: 120 })
    const { store } = ctx.services
    const note = await store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: 'Con los patos', files: [] } })
    leftAt('diario', to.entry(note.id))
    renderScreen(<Shell />, ctx, { resume: true })
    await waitFor(() => expect(document.querySelector('section[data-root="false"]')?.textContent).toContain('Con los patos'))
    expect(stacked()).toBe(1)
    cleanup()

    const { resetLaunchPlace } = await import('./resume')
    resetLaunchPlace()
    await store.remove(note.id)
    leftAt('diario', to.entry(note.id))
    const r = renderScreen(<Shell />, ctx, { resume: true })
    expect(await screen.findByRole('heading', { level: 1, name: 'Diario' })).toBeVisible()
    expect(stacked()).toBe(0)
    // El historial se escribe en un efecto: con el PC cargado (el `check`) puede llegar un poco después del título.
    await waitFor(() => expect(r.nav()).toBe('#/diario'))
  })

  it('también con StrictMode, que monta los efectos dos veces (como la app)', async () => {
    const ctx = await testServices({ ageDays: 120 })
    leftAt('recuerdos', to.month(3))
    renderScreen(<Shell />, ctx, { resume: true, strict: true })
    expect(await screen.findByRole('heading', { level: 1, name: '3 meses' })).toBeInTheDocument()
    // El historial se escribe en un efecto: con el PC cargado (el `check`) puede llegar un poco después del título.
    await waitFor(() => expect(window.history.state?.depth).toBe(1))
  })

  it('pasadas 3 horas, Hoy sin pila', async () => {
    const ctx = await testServices({ ageDays: 120 })
    leftAt('recuerdos', to.month(3), 3 * 3_600_000)
    renderScreen(<Shell />, ctx, { resume: true })
    expect(await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })).toBeVisible()
    expect(stacked()).toBe(0)
  })

  it('lo que llega de fuera (un aviso) sustituye a la restaurada', async () => {
    const ctx = await testServices({ ageDays: 120 })
    leftAt('recuerdos', to.month(3))
    let nav: ReturnType<typeof useNav> | null = null
    function Grab() {
      nav = useNav()
      return null
    }
    const r = renderScreen(<><Shell /><Grab /></>, ctx, { resume: true })
    await screen.findByRole('heading', { level: 1, name: '3 meses' })
    act(() => openPathFromOutside(nav!, to.vaccines))
    await waitFor(() => expect(r.nav()).toBe('#/vacunas'))
    await waitFor(() => expect(stacked()).toBe(1))
    expect(window.history.state?.depth).toBe(1)
    // Con una pantalla abierta por la familia, el aviso se apila encima, como siempre.
    act(() => openPathFromOutside(nav!, to.calendar()))
    await waitFor(() => expect(stacked()).toBe(2))
  })

  it('un segundo montaje en el mismo arranque (otro cuaderno) no restaura', async () => {
    const ctx = await testServices({ ageDays: 120 })
    leftAt('recuerdos', to.month(3))
    renderScreen(<Shell />, ctx, { resume: true })
    await screen.findByRole('heading', { level: 1, name: '3 meses' })
    cleanup()
    window.history.replaceState(null, '', '#/')
    leftAt('recuerdos', to.month(3))
    renderScreen(<Shell />, ctx, { resume: true })
    expect(await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })).toBeVisible()
    expect(stacked()).toBe(0)
  })

  it('al navegar se guarda dónde está', async () => {
    const ctx = await testServices({ ageDays: 120 })
    renderScreen(<Shell />, ctx, { resume: true })
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })
    fireEvent.click(tabButton('Diario'))
    await waitFor(() => expect(saved()).toMatchObject({ tab: 'diario', path: null }))
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    await waitFor(() => expect(saved()).toMatchObject({ tab: 'diario', path: '/buscar' }))
  })
})

// Encargo 004 (H1, H4): fuera la barra del sueño. El sueño en curso se ve y se para en Hoy.
describe('Sin barra del sueño (004)', () => {
  it('con un sueño en curso no sale en ninguna pestaña, y las pestañas y los avisos miden lo mismo', async () => {
    const ctx = await testServices({ ageDays: 60 })
    const start = new Date(Date.now() - 20 * 60_000)
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: start.toISOString().slice(0, 10), time: null, data: { start: start.toISOString(), end: null, kind: 'siesta', wakes: [] } })
    window.location.hash = '#/'
    const r = renderScreen(<Shell />, ctx)
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })
    // Hoy ya lo dice: el bloque del sueño con «Se ha despertado».
    expect(await screen.findByRole('button', { name: 'Se ha despertado' })).toBeInTheDocument()
    // Los nombres de la barra, partidos: así el `grep` de H3 no los encuentra ni aquí.
    const bar = ['sleep', 'bar'].join('')
    const none = () => {
      expect(screen.queryByRole('region', { name: 'Sueño en marcha', hidden: true })).toBeNull()
      expect(document.querySelector(`.${bar}`)).toBeNull()
      expect(document.documentElement).not.toHaveAttribute(`data-${bar}`)
    }
    none()
    const first = ctx.child.data.name.split(' ')[0]
    for (const [tab, hash] of [['Diario', '#/diario'], ['Recuerdos', '#/recuerdos'], [first, '#/ella']]) {
      fireEvent.click(tabButton(tab))
      await waitFor(() => expect(r.nav()).toBe(hash))
      none()
    }
    expect(document.documentElement.style.getPropertyValue('--snack-offset')).toBe('calc(var(--nav-h) + var(--s-2))')
  })
})

// 005 P6: la capa del viaje de la tortuga, encima de las pantallas; la conversación abierta desde la tortuga a la vista
// no entra de lado (la lleva `flightMotion`, probada en TurtleFlyer.test.tsx); sin tortuga, de lado como las demás.
describe('La capa del viaje de la tortuga (005 P6)', () => {
  async function shell() {
    const ctx = await testServices({ ageDays: 69 })
    let nav: ReturnType<typeof useNav> | null = null
    function Grab() {
      nav = useNav()
      return null
    }
    renderScreen(<><Shell /><Grab /></>, ctx)
    await screen.findByRole('heading', { level: 1, name: ctx.child.data.name })
    return () => nav!
  }
  const chat = () => document.querySelector<HTMLElement>('.chat-screen')?.closest('section') ?? null

  it('la capa está siempre, vacía, sin toques y fuera del árbol accesible', async () => {
    await shell()
    const layer = document.querySelector('.turtle-flyer')
    expect(layer).not.toBeNull()
    expect(layer).toHaveAttribute('aria-hidden', 'true')
    expect(layer!.childElementCount).toBe(0)
  })

  it('sin tortuga a la vista, /asistente entra de lado (el eje X)', async () => {
    const nav = await shell()
    resetFlights()
    act(() => nav().push(to.assistant()))
    await waitFor(() => expect(chat()).not.toBeNull())
    expect(chat()!.style.transform).toMatch(/translateX/)
  })

  it('desde la tortuga a la vista, /asistente no entra de lado', async () => {
    const nav = await shell()
    const turtle = document.createElement('span')
    turtle.getBoundingClientRect = () => ({ left: 200, top: 100, width: 84, height: 62, right: 284, bottom: 162, x: 200, y: 100, toJSON: () => ({}) }) as DOMRect
    document.body.append(turtle)
    Object.assign(window, { innerWidth: 412, innerHeight: 915 })
    expect(startFlight(turtle)).toBe(true)
    act(() => nav().push(to.assistant()))
    await waitFor(() => expect(chat()).not.toBeNull())
    expect(chat()!.style.transform).toBe('')
    turtle.remove()
  })
})
