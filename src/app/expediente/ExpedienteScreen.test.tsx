// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ExpedienteScreen } from './ExpedienteScreen'
import { renderScreen, testServices } from '../../test/render'
import { addDays, today } from '../../domain/dates'
import { procedureFromTemplate } from '../../domain/procedures'
import { activate } from '../../assistant/settings'
import { AssistantProvider } from '../assistant/AssistantContext'

describe('Lucía es su expediente', () => {
  it('Vacunas a un toque desde Lucía, y Ajustes en el engranaje', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const r = renderScreen(<ExpedienteScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: /^Vacunas/ }))
    expect(r.nav()).toBe('#/vacunas')
    fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }))
    expect(r.nav()).toBe('#/ajustes')
    expect(screen.queryByRole('button', { name: /^Salud$/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Sueño/ })).toBeNull()
  })

  it('antes de nacer, la víspera, la fecha prevista no sale dos veces en la cabecera', async () => {
    vi.setSystemTime(new Date('2026-10-25T10:00:00'))
    const ctx = await testServices({ born: false, ageDays: -1 })
    renderScreen(<ExpedienteScreen />, ctx)
    const titles = (await screen.findByRole('heading', { level: 1 })).parentElement!
    expect(titles).toHaveTextContent('Fecha prevista: mañana')
    expect(titles).toHaveTextContent('26 de octubre de 2026')
    expect(titles.textContent!.match(/fecha prevista/gi)).toHaveLength(1)
  })

  it('Papeles dice cuántos trámites hay abiertos y el plazo más cercano', async () => {
    vi.setSystemTime(new Date('2026-10-25T10:00:00'))
    const ctx = await testServices({ ageDays: 11 })
    const proc = (title: string, dueDate: string | null) => ({ title, category: 'prestaciones', status: 'pendiente', dueDate, documentIds: [], files: [], history: [] })
    for (const [t, d] of [['Inscripción en el Registro Civil', '2026-12-04'], ['Cheque Bebé', '2026-11-16'], ['Empadronamiento', null]] as const) await ctx.services.store.create({ type: 'procedure', childId: ctx.child.id, date: '2026-10-20', time: null, data: proc(t, d) as never })
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByRole('button', { name: /^Papeles/ })).toHaveTextContent(/3 trámites abiertos · el plazo más cercano, el 16.nov$/)
  })

  it('la cita de hoy sin hora está en «Ahora», no como la última consulta', async () => {
    vi.setSystemTime(new Date('2027-01-02T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    await store.create({ type: 'health', childId: ctx.child.id, date: '2027-01-03', time: null, data: { kind: 'revision', title: 'Revisión de los 2 meses', files: [] } })
    vi.setSystemTime(new Date('2027-01-03T12:00:00'))
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByText('Ahora')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Consultas/ })).toHaveTextContent(/Ninguna todavía/)
  })

  it('las ayudas no cuentan como trámites: van aparte, como en Papeles', async () => {
    vi.setSystemTime(new Date('2026-10-25T10:00:00'))
    const ctx = await testServices({ ageDays: 11 })
    const add = (templateId: string) => ctx.services.store.create({ type: 'procedure', childId: ctx.child.id, date: '2026-10-20', time: null, data: procedureFromTemplate(templateId) })
    await add('cheque-bebe-cordoba')
    await add('andalucia-tercer-hijo')
    await ctx.services.store.create({ type: 'procedure', childId: ctx.child.id, date: '2026-10-20', time: null, data: { ...procedureFromTemplate('empadronamiento'), dueDate: '2026-12-04' } })
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByRole('button', { name: /^Papeles/ })).toHaveTextContent(/1 trámite abierto · su plazo, el 4.dic · 2 ayudas en curso$/)
  })

  it('Crecimiento, Consultas y Médicos, también a un toque', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const r = renderScreen(<ExpedienteScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: /^Crecimiento/ }))
    expect(r.nav()).toBe('#/crecimiento')
    fireEvent.click(screen.getByRole('button', { name: /^Consultas/ }))
    expect(r.nav()).toBe('#/consultas')
    fireEvent.click(screen.getByRole('button', { name: /^Médicos y centros/ }))
    expect(r.nav()).toBe('#/contactos')
  })

  it('a los 2 meses, Alimentación dice cuándo empieza y lleva a la guía; no hay fila de Sueño', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const r = renderScreen(<ExpedienteScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: /Hacia los 6 meses · ver la guía/ }))
    expect(r.nav()).toBe('#/guia/comer-0-6')
    expect(screen.queryByRole('button', { name: /^Sueño/ })).toBeNull()
  })

  it('la próxima cita sale aunque sea dentro de 70 días', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    await ctx.services.store.create({ type: 'health', childId: ctx.child.id, date: addDays(today(), 70), time: '10:15', data: { kind: 'revision', title: 'Revisión de los 4 meses', files: [] } })
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByText('Revisión de los 4 meses')).toBeInTheDocument()
  })

  it('a los 3 años aparece la fila de Sueño en «Su día a día»', async () => {
    vi.setSystemTime(new Date('2029-10-31T10:00:00'))
    const ctx = await testServices({ ageDays: 1100 })
    const r = renderScreen(<ExpedienteScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: /^Sueño/ }))
    expect(r.nav()).toBe('#/sueno')
  })

  it('la foto abre su perfil; su número abre la ficha y «Copiar» lo copia', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    await ctx.services.store.update<'child'>(ctx.child.id, { data: { ...ctx.child.data, ids: [{ label: 'NUHSA (tarjeta sanitaria)', value: 'AN0123456789' }] } })
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const r = renderScreen(<ExpedienteScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: /^NUHSA · ver su ficha AN0123456789/ }))
    expect(r.nav()).toBe('#/ficha')
    fireEvent.click(screen.getByRole('button', { name: /^Copiar/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('AN0123456789'))
    expect(await screen.findByText('Copiado')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /foto de Lucía/ }))
    expect(r.nav()).toBe('#/perfil')
  })

  it('sin números, un solo botón lleva a su ficha', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const r = renderScreen(<ExpedienteScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: /Su ficha · añadid sus números/ }))
    expect(r.nav()).toBe('#/ficha')
    expect(screen.queryByRole('button', { name: /^Copiar/ })).toBeNull()
  })

  it('las alergias, a la vista debajo de su nombre', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const fact = { childId: ctx.child.id, date: '2026-12-20', time: null }
    await ctx.services.store.create({ type: 'health_fact', ...fact, data: { kind: 'alergia', title: 'Proteína de leche de vaca', status: 'activa', files: [] } })
    await ctx.services.store.create({ type: 'health_fact', ...fact, data: { kind: 'alergia', title: 'Huevo', status: 'resuelta', files: [] } })
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByRole('note')).toHaveTextContent('Alergias: Proteína de leche de vaca')
    expect(screen.getByRole('note')).not.toHaveTextContent('Huevo')
  })

  it('sin medicinas ni citas no hay «Ahora» (la cita se apunta desde «+»); con una cita, sí', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByRole('button', { name: /^Vacunas/ })).toBeInTheDocument()
    expect(screen.queryByText('Ahora')).toBeNull()
    expect(screen.queryByRole('button', { name: /Apuntar una cita/ })).toBeNull()
    await ctx.services.store.create({ type: 'health', childId: ctx.child.id, date: addDays(today(), 5), time: '10:15', data: { kind: 'revision', title: 'Revisión', files: [] } })
    expect(await screen.findByText('Ahora')).toBeInTheDocument()
  })

  it('si no se pueden leer sus medicinas, lo dice (no se queda cargando)', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    const list = store.list.bind(store)
    vi.spyOn(store, 'list').mockImplementation(async (q, tx) => (q?.types?.includes('medication') ? Promise.reject(new Error('sin base de datos')) : list(q, tx)) as never)
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido leer su expediente')
    quiet.mockRestore()
  })

  // 005 P7: la entrada a Dudas, en «Su salud», con el asistente activado en este móvil o con alguna duda (del otro móvil).
  it('Dudas sale con el asistente activado o con alguna duda, y no sin ninguna de las dos', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const off = await testServices({ ageDays: 69 })
    const a = renderScreen(<AssistantProvider><ExpedienteScreen /></AssistantProvider>, off)
    expect(await screen.findByRole('button', { name: /^Vacunas/ })).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 30))
    expect(screen.queryByRole('button', { name: /^Dudas/ })).toBeNull()
    a.unmount()

    const on = await testServices({ ageDays: 69 })
    await activate(on.services.store, 'fake')
    const b = renderScreen(<AssistantProvider><ExpedienteScreen /></AssistantProvider>, on)
    const row = await screen.findByRole('button', { name: /^Dudas/ })
    expect(row).not.toHaveTextContent('guardada')
    fireEvent.click(row)
    expect(b.nav()).toBe('#/dudas')
    b.unmount()

    const other = await testServices({ ageDays: 69 })
    const q = (forPediatrician: boolean) => ({ question: '¿Agua?', answer: 'En vaso.', origin: [{ kind: 'ai' as const }], forPediatrician, provider: 'fake', model: 'fake-fast' })
    await other.services.store.create({ type: 'question', childId: other.child.id, date: '2026-12-20', time: '10:00', data: q(true) })
    await other.services.store.create({ type: 'question', childId: other.child.id, date: '2026-12-21', time: '10:00', data: q(false) })
    renderScreen(<AssistantProvider><ExpedienteScreen /></AssistantProvider>, other)
    expect(await screen.findByRole('button', { name: /^Dudas/ })).toHaveTextContent('2 guardadas · 1 para preguntar al pediatra')
  })

  it('Medicación solo sale si le habéis dado alguna', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByRole('button', { name: /^Vacunas/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Medicación/ })).toBeNull()
    await ctx.services.store.create({ type: 'medication', childId: ctx.child.id, date: '2026-12-01', time: '10:00', data: { name: 'Paracetamol', dose: '2,5 ml', everyHours: 8, days: 3 } })
    expect(await screen.findByRole('button', { name: /^Medicación/ })).toBeInTheDocument()
  })

  it('mientras carga, su cabecera y nada más; las secciones llegan juntas', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    const list = store.list.bind(store)
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    // La niña se lee en el acto (como en la app); lo del expediente espera.
    vi.spyOn(store, 'list').mockImplementation(async (q, tx) => (q?.types?.includes('child') ? list(q, tx) : gate.then(() => list(q, tx))) as never)
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByRole('heading', { level: 1, name: 'Lucía' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ajustes' })).toBeInTheDocument()
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: /^Vacunas/ })).toBeNull()
    release()
    expect(await screen.findByRole('button', { name: /^Vacunas/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Papeles/ })).toBeInTheDocument()
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it('si no se puede leer, lo dice en lugar de quedarse en blanco', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    const list = store.list.bind(store)
    // Las vacunas solo las lee «Su salud»: basta con que falle una sección.
    vi.spyOn(store, 'list').mockImplementation(async (q, tx) => (q?.types?.includes('vaccine') ? Promise.reject(new Error('sin base de datos')) : list(q, tx)) as never)
    renderScreen(<ExpedienteScreen />, ctx)
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido leer su expediente')
    quiet.mockRestore()
  })
})
