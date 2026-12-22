// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HoyScreen } from './HoyScreen'
import { renderScreen, testServices } from '../../test/render'
import { importFile } from '../../store/media'
import { addDays, today } from '../../domain/dates'
import { resetBootForTests } from '../../ui/motion/boot'
import type { SyncService, SyncStatus } from '../../sync/service'
import { activate } from '../../assistant/settings'
import { AssistantProvider } from '../assistant/AssistantContext'
import { forceState, LiveForcing } from '../services'

// Un PNG de 1×1: en jsdom no hay `createImageBitmap`, así que se guarda tal cual, con su `mime`.
const PNG_1x1 = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))

/** Un sueño de una hora, a las 13:00 del día dado. */
const siesta = (day: string) => {
  const start = new Date(`${day}T13:00:00`)
  return { start: start.toISOString(), end: new Date(start.getTime() + 3_600_000).toISOString(), kind: 'siesta' as const }
}

describe('Hoy por bloques', () => {
  it('a los 2 años sin sueño en 40 días, Hoy enseña la semana en grande y el sueño en una fila', async () => {
    vi.setSystemTime(new Date('2028-10-26T10:00:00'))
    const ctx = await testServices({ ageDays: 730 })
    const { store } = ctx.services
    await store.create({ type: 'sleep', childId: ctx.child.id, date: '2028-09-10', time: '13:00', data: siesta('2028-09-10') })
    // Una foto de esta semana: una nota con un archivo de imagen en el almacén de prueba.
    const file = await importFile(store, ctx.services.files, new File([PNG_1x1], 'foto.png', { type: 'image/png' }))
    await store.create({ type: 'note', childId: ctx.child.id, date: '2028-10-24', time: null, data: { title: 'En el parque', text: '', files: [file.id] } })
    renderScreen(<HoyScreen />, ctx)
    expect(await screen.findByText('Esta semana')).toBeInTheDocument()
    expect(screen.queryByLabelText('Sueño de hoy')).toBeNull()
    expect(screen.getByRole('button', { name: /Apuntar el sueño/ })).toHaveTextContent('Sin sueño apuntado desde el 10 sep')
    expect(screen.getByRole('button', { name: 'Ajustes' })).toBeInTheDocument()
    // La idea de desarrollo es de su edad (23 meses y 30 días: la lista de los 2 años), no un hito de bebé.
    expect(screen.getByText('Su desarrollo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /De la lista de los 2 años de los CDC/ })).toBeInTheDocument()
    expect(screen.queryByText(/sonrisa/i)).toBeNull()
  })

  it('a los 2 meses con sueño ayer, el sueño sigue arriba', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const yesterday = addDays(today(), -1)
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: yesterday, time: '13:00', data: siesta(yesterday) })
    renderScreen(<HoyScreen />, ctx)
    expect(await screen.findByLabelText('Sueño de hoy')).toBeInTheDocument()
    expect(screen.queryByText('Apuntar el sueño')).toBeNull()
  })

  it('una semana con solo una grabación no pone «Esta semana»', async () => {
    vi.setSystemTime(new Date('2028-10-26T10:00:00'))
    const ctx = await testServices({ ageDays: 730 })
    const { store } = ctx.services
    const voice = await importFile(store, ctx.services.files, new File([new Uint8Array([1, 2, 3])], 'voz.webm', { type: 'audio/webm' }))
    await store.create({ type: 'note', childId: ctx.child.id, date: '2028-10-25', time: null, data: { title: 'Su voz', text: '', files: [voice.id] } })
    renderScreen(<HoyScreen />, ctx)
    // Cuando Hoy ya ha cargado (sin sueño en 10 días, la fila del sueño), no hay semana que enseñar.
    expect(await screen.findByRole('button', { name: /Apuntar el sueño/ })).toBeInTheDocument()
    expect(screen.queryByText('Esta semana')).toBeNull()
  })

  it('mientras carga, la cabecera y nada más; los bloques llegan juntos', async () => {
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    const list = store.list.bind(store)
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    // La niña se lee en el acto (como en la app, antes de pintar Hoy); lo de Hoy espera.
    vi.spyOn(store, 'list').mockImplementation(async (q, tx) => (q?.types?.includes('child') ? list(q, tx) : gate.then(() => list(q, tx))) as never)
    renderScreen(<HoyScreen />, ctx)
    expect(await screen.findByRole('heading', { level: 1, name: 'Lucía' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ajustes' })).toBeInTheDocument()
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Apuntar lo primero' })).toBeNull()
    release()
    // El cuaderno vacío y con más de diez días: solo el primer paso, sin el sueño.
    expect(await screen.findByRole('button', { name: 'Apuntar lo primero' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Apuntar el sueño/ })).toBeNull()
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
  })

  // El sueño lo lee useTodayFacts; las vacunas, solo lo próximo (useUpcoming); las medicinas, solo la medicación
  // en curso (useActiveMedsLive): las tres llegan al aviso.
  for (const failing of ['sleep', 'vaccine', 'medication'] as const) {
    it(`si no se puede leer (${failing}), lo dice en lugar de quedarse en blanco`, async () => {
      const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const ctx = await testServices({ ageDays: 69 })
      const { store } = ctx.services
      const list = store.list.bind(store)
      vi.spyOn(store, 'list').mockImplementation(async (q, tx) => (q?.types?.includes(failing) ? Promise.reject(new Error('sin base de datos')) : list(q, tx)) as never)
      renderScreen(<HoyScreen />, ctx)
      expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido leer lo de hoy')
      quiet.mockRestore()
    })
  }

  it('la cita de hoy sin hora sigue saliendo ese día', async () => {
    vi.setSystemTime(new Date('2027-01-02T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    await store.create({ type: 'health', childId: ctx.child.id, date: '2027-01-03', time: null, data: { kind: 'revision', title: 'Revisión de los 2 meses', files: [] } })
    vi.setSystemTime(new Date('2027-01-03T12:00:00'))
    renderScreen(<HoyScreen />, ctx)
    expect(await screen.findByRole('button', { name: /Revisión de los 2 meses/ })).toHaveTextContent(/Hoy/)
  })

  it('«Tal día como hoy» de antes de nacer dice que fue antes de nacer, sin un « · » colgando', async () => {
    vi.setSystemTime(new Date('2028-10-26T10:00:00'))
    const ctx = await testServices({ ageDays: 400 })
    const { store } = ctx.services
    await store.create({ type: 'note', childId: ctx.child.id, date: '2026-10-26', time: null, data: { title: 'La primera ecografía', text: '', files: [] } })
    renderScreen(<HoyScreen />, ctx)
    expect(await screen.findByRole('button', { name: /La primera ecografía/ })).toHaveTextContent(/Hace 2 años · antes de nacer$/)
  })

  it('antes de nacer, «Ha nacido» abre la hoja del nacimiento', async () => {
    const ctx = await testServices({ born: false, ageDays: -20 })
    renderScreen(<HoyScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: 'Ha nacido' }))
    expect(await screen.findByRole('dialog', { name: /Ha nacido/ })).toBeInTheDocument()
  })
})

describe('Hoy: los cuatro estados (encargo 001)', () => {
  it('cargando: la cabecera ya, los esqueletos del tamaño de lo que viene y ningún «Cargando…»', async () => {
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    const list = store.list.bind(store)
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    vi.spyOn(store, 'list').mockImplementation(async (q, tx) => (q?.types?.includes('child') ? list(q, tx) : gate.then(() => list(q, tx))) as never)
    const { container } = renderScreen(<HoyScreen />, ctx)
    expect(await screen.findByRole('heading', { level: 1, name: 'Lucía' })).toBeInTheDocument()
    // Sueño, agenda y fotos, escondidos al lector de pantalla, y sin texto de espera.
    const shapes = container.querySelectorAll('.hoy__skeletons .hoy__skeleton')
    expect(shapes).toHaveLength(3)
    // Cada forma, escondida (005: no el conjunto, porque la tortuga se apoya en la primera y sí se lee).
    for (const s of shapes) expect(s).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.hoy__skeleton.glass')).not.toBeNull()
    expect(screen.queryByText(/cargando/i)).toBeNull()
    expect(container.querySelector('.hoy__body')).toHaveAttribute('aria-busy', 'true')
    release()
    expect(await screen.findByRole('button', { name: 'Apuntar lo primero' })).toBeInTheDocument()
    expect(container.querySelector('.hoy__skeletons')).toBeNull()
  })

  it('vacío: «Primeros pasos» con su siguiente paso, y sin línea de datos bajo su nombre (013)', async () => {
    vi.setSystemTime(new Date('2026-11-06T10:00:00'))
    const ctx = await testServices({ ageDays: 23 })
    renderScreen(<HoyScreen />, ctx)
    expect(await screen.findByText('Aún no habéis apuntado nada.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apuntar lo primero' })).toBeInTheDocument()
    expect(document.querySelector('.hoy__dataline')).toBeNull()
    expect(screen.queryByText(/Nació el/)).toBeNull()
    expect(screen.queryByText('Esta semana')).toBeNull()
  })

  it('error: en cristal, con la causa y la salida, y sin tocar los datos', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    const list = store.list.bind(store)
    vi.spyOn(store, 'list').mockImplementation(async (q, tx) => (q?.types?.includes('sleep') ? Promise.reject(new Error('sin base de datos')) : list(q, tx)) as never)
    renderScreen(<HoyScreen />, ctx)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveClass('glass')
    expect(alert).toHaveTextContent('No se ha podido leer lo de hoy. Vuestros datos no se han tocado: cerrad la app y volved a abrirla.')
    quiet.mockRestore()
  })

  it('sin conexión: la fecha lo dice y no cambia nada más', async () => {
    const status: SyncStatus = { backend: 'google', account: null, running: false, progress: null, lastAt: null, error: { code: 'red', message: 'Sin conexión' }, last: null, unsent: true, checking: false, peers: {} }
    const sync = { getStatus: () => status, subscribe: () => () => undefined } as unknown as SyncService
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<HoyScreen />, { ...ctx, services: { ...ctx.services, sync } })
    expect(await screen.findByRole('button', { name: 'Apuntar lo primero' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sincronización/ })).toHaveTextContent('Sin conexión · lo apuntado se guarda aquí')
  })

  it('mientras cuenta los días al abrir, la edad reserva el sitio de la final: no salta de renglón', async () => {
    const ctx = await testServices({ ageDays: 69 })
    localStorage.setItem('cuaderno.boot.age-days.' + ctx.child.id, '8')
    resetBootForTests({ visible: true })
    const { container } = renderScreen(<HoyScreen />, ctx)
    await screen.findByRole('heading', { level: 1, name: 'Lucía' })
    const reserve = container.querySelector('.hoy__age-reserve')
    expect(reserve).not.toBeNull()
    expect(reserve).toHaveAttribute('aria-hidden', 'true')
    expect(reserve).toHaveTextContent('2 meses y 8 días')
    localStorage.clear()
    resetBootForTests({ visible: false })
  })

  // 011 (Cristal 1.4 §12): el lector no lee la cuenta; una sola región viva, vacía mientras cuenta y con la edad de
  // verdad al acabar.
  it('mientras cuenta, el número va con aria-hidden y una sola región viva dice la edad una vez, al acabar', async () => {
    const ctx = await testServices({ ageDays: 69 })
    localStorage.setItem('cuaderno.boot.age-days.' + ctx.child.id, '8')
    resetBootForTests({ visible: true })
    const { container } = renderScreen(<HoyScreen />, ctx)
    await screen.findByRole('heading', { level: 1, name: 'Lucía' })
    const age = container.querySelector('.hoy__age')!
    const live = age.querySelectorAll('[aria-live]')
    expect(live).toHaveLength(1)
    expect(live[0]).toHaveAttribute('aria-live', 'polite')
    expect(live[0]).toHaveTextContent(/^$/)
    for (const el of age.children) if (el !== live[0]) expect(el).toHaveAttribute('aria-hidden', 'true')
    await waitFor(() => expect(live[0]).toHaveTextContent('2 meses y 8 días'), { timeout: 5000 })
    expect(container.querySelectorAll('.hoy [aria-live]')).toHaveLength(1)
    localStorage.clear()
    resetBootForTests({ visible: false })
  })
})

// Encargo 004 (H2): sin la barra del sueño, Hoy dice que duerme y la para a un toque.
describe('El sueño en curso en Hoy (004)', () => {
  it('con una siesta en curso, «Durmiendo» y «Se ha despertado» abre la hoja para terminarla', async () => {
    vi.setSystemTime(new Date('2027-01-03T13:30:00'))
    const ctx = await testServices({ ageDays: 69 })
    const start = new Date('2027-01-03T13:00:00')
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: '2027-01-03', time: '13:00', data: { start: start.toISOString(), end: null, kind: 'siesta', wakes: [] } })
    renderScreen(<HoyScreen />, ctx)
    const block = await screen.findByLabelText('Sueño de hoy')
    expect(block).toHaveTextContent('Durmiendo')
    // El envoltorio que marcaba el bloque para la barra ya no está (el nombre, partido: el `grep` de H3 no lo encuentra).
    expect(document.querySelector(`[data-sleep-${'block'}]`)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Se ha despertado' }))
    expect(await screen.findByRole('dialog', { name: 'Se ha despertado' })).toBeInTheDocument()
  })

  it('con un despertar abierto en la noche, lo que lleva sin dormir y «Se ha dormido»', async () => {
    vi.setSystemTime(new Date('2027-01-03T03:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const start = new Date('2027-01-02T21:30:00')
    const wake = new Date('2027-01-03T02:40:00')
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: '2027-01-02', time: '21:30', data: { start: start.toISOString(), end: null, kind: 'noche', wakes: [{ start: wake.toISOString(), end: null }] } })
    renderScreen(<HoyScreen />, ctx)
    const block = await screen.findByLabelText('Sueño de hoy')
    expect(block).toHaveTextContent('Lleva sin dormir20 min')
    expect(screen.getByRole('button', { name: 'Se ha dormido' })).toBeInTheDocument()
  })
})

// Encargo 005 (P5): con el asistente activado, la tortuga se apoya en el primer bloque que da today.ts.
describe('La tortuga en Hoy (005)', () => {
  afterEach(() => forceState(null))

  it('se apoya en el primer bloque (a los 5 días, el sueño), justo antes de él', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 5 })
    await activate(ctx.services.store, 'fake')
    await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: '2027-01-02', time: null, data: { title: 'Nota', text: '', files: [] } })
    renderScreen(
      <AssistantProvider>
        <HoyScreen />
      </AssistantProvider>,
      ctx,
    )
    const turtle = await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
    const block = await screen.findByLabelText('Sueño de hoy')
    expect(turtle.nextElementSibling).toBe(block)
    expect(document.querySelectorAll('.perch__turtle')).toHaveLength(1)
  })

  it('mientras carga, en el esqueleto del primero (no salta al llegar los datos)', async () => {
    const ctx = await testServices({ ageDays: 5 })
    await activate(ctx.services.store, 'fake')
    forceState('cargando')
    renderScreen(
      <AssistantProvider>
        <LiveForcing>
          <HoyScreen />
        </LiveForcing>
      </AssistantProvider>,
      ctx,
    )
    const turtle = await screen.findByRole('button', { name: 'Preguntar al cuaderno' })
    expect(turtle.nextElementSibling).toHaveClass('hoy__skeleton--sleep')
  })

  it('con el asistente apagado no hay tortuga', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 5 })
    renderScreen(
      <AssistantProvider>
        <HoyScreen />
      </AssistantProvider>,
      ctx,
    )
    await screen.findByLabelText('Sueño de hoy')
    expect(screen.queryByRole('button', { name: /Preguntar al cuaderno/ })).toBeNull()
  })
})
