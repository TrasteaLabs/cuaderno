// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SettingsScreen } from './SettingsScreen'
import { renderScreen, testServices } from '../../test/render'
import { activate, setTurtle } from '../../assistant/settings'
import { AssistantProvider } from '../assistant/AssistantContext'

// La web (D43) busca versión nueva desde Ajustes; aquí, una búsqueda que no termina.
const checkForUpdate = vi.hoisted(() => vi.fn(() => new Promise(() => undefined)))
vi.mock('../../sw/register', () => ({ isWebApp: () => true, checkForUpdate }))

describe('Ajustes', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('en el cuaderno de prueba, Sincronización y Copia de seguridad no se abren', async () => {
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    expect(await screen.findByRole('button', { name: /^Sincronización/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Copia de seguridad/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Almacenamiento/ })).toBeEnabled()
  })

  it('en el real, la copia se abre desde su fila', async () => {
    const ctx = await testServices()
    const r = renderScreen(<SettingsScreen />, { ...ctx, services: { ...ctx.services, notebook: 'real' } })
    const backup = await screen.findByRole('button', { name: /^Copia de seguridad/ })
    expect(backup).toBeEnabled()
    fireEvent.click(backup)
    expect(r.nav()).toBe('#/ajustes/copia')
  })

  // 005 P7: la fila «Asistente», en «La app», con su estado en una línea.
  it('la fila «Asistente» dice si está apagado o con quién y con la tortuga, y abre Ajustes › Asistente', async () => {
    const ctx = await testServices()
    const r = renderScreen(<AssistantProvider><SettingsScreen /></AssistantProvider>, ctx)
    const row = await screen.findByRole('button', { name: /^Asistente/ })
    expect(row).toHaveTextContent('Apagado')
    fireEvent.click(row)
    expect(r.nav()).toBe('#/ajustes/asistente')
    r.unmount()

    await activate(ctx.services.store, 'anthropic')
    const r2 = renderScreen(<AssistantProvider><SettingsScreen /></AssistantProvider>, ctx)
    expect(await screen.findByText('Claude · tortuga a la vista')).toBeInTheDocument()
    r2.unmount()

    await setTurtle(ctx.services.store, false)
    renderScreen(<AssistantProvider><SettingsScreen /></AssistantProvider>, ctx)
    expect(await screen.findByText('Claude · tortuga escondida')).toBeInTheDocument()
  })

  it('el tema es un grupo con nombre para el lector de pantalla', async () => {
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    const group = await screen.findByRole('radiogroup', { name: 'Apariencia' })
    expect(group).toHaveTextContent('Como el móvil')
  })

  it('mientras carga, «Acerca de» no dice que el cuaderno está vacío', async () => {
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    expect(screen.getByText(/^Cuaderno \d/)).not.toHaveTextContent(/0 registros/)
    expect(await screen.findByText(/1 registro y 0 archivos/)).toBeInTheDocument()
  })

  it('«Acerca de» lleva la firma del estudio justo después de la nota de privacidad (016)', async () => {
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    const seal = await screen.findByText('Hecho por Álvaro García · Córdoba')
    const privacy = screen.getByText(/^Sin cuentas, sin anuncios/)
    expect(privacy.compareDocumentPosition(seal) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(privacy.nextElementSibling).toBe(seal)
    expect(seal.nextElementSibling).toHaveTextContent('Trastea Labs')
  })

  it('«Acerca de» dice entre qué fechas se revisaron las guías y cuándo toca la próxima revisión', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 9, 26, 10))
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    const line = await screen.findByText(/^Guías revisadas/)
    expect(line).toHaveTextContent('Guías revisadas entre el 8 oct y el 22 dic 2026 · la próxima revisión, en enero de 2027')
    expect(line.querySelector('strong')).toBeNull()
    vi.useRealTimers()
  })

  it('con una guía de hace más de un año, la línea dice cuáles y las destaca', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 15 oct 2027: las del 8 y el 9 oct 2026 pasan del año; desarrollo (19 oct), las vacunas (30 nov) y crecimiento (22 dic), no.
    vi.setSystemTime(new Date(2027, 9, 15, 10))
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    const line = await screen.findByText(/^Guías revisadas/)
    const stale = line.querySelector('strong')
    expect(stale).toHaveTextContent(/sueño/)
    expect(stale).not.toHaveTextContent(/vacunas/)
    expect(stale).toHaveTextContent(/revisadas hace más de un año/)
    expect(stale).not.toHaveTextContent(/desarrollo/)
    expect(line).not.toHaveTextContent('la próxima revisión')
    vi.useRealTimers()
  })

  it('un año y un día después de la más reciente (las tablas de crecimiento, 22 dic 2026), todas pasan del año y lo dice una vez', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 11, 23, 10))
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    const line = await screen.findByText(/^Guías revisadas/)
    expect(line.querySelector('strong')).toHaveTextContent(/^todas revisadas hace más de un año$/)
    vi.useRealTimers()
  })

  it('si no se puede leer el cuaderno, lo dice y las filas siguen abriendo su pantalla', async () => {
    const ctx = await testServices()
    ctx.services.store.listFiles = () => Promise.reject(new Error('sin acceso'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const r = renderScreen(<SettingsScreen />, ctx)
    expect(await screen.findByText(/no se han podido contar/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Almacenamiento/ })).toHaveTextContent('No se ha podido mirar')
    expect(screen.getByRole('button', { name: /^Este móvil/ })).toHaveTextContent('No se ha podido mirar')
    fireEvent.click(screen.getByRole('button', { name: /^Almacenamiento/ }))
    expect(r.nav()).toBe('#/ajustes/almacenamiento')
  })

  it('en la web, al buscar actualización dice que está buscando', async () => {
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: 'Buscar actualización' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Buscando…')
  })

  it('mientras busca, el botón no se deshabilita (el foco y el lector de pantalla siguen en él) ni busca dos veces', async () => {
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    const btn = await screen.findByRole('button', { name: 'Buscar actualización' })
    btn.focus()
    const before = checkForUpdate.mock.calls.length
    fireEvent.click(btn)
    await screen.findByRole('status')
    expect(btn).toBeEnabled()
    expect(btn).toHaveAttribute('aria-disabled', 'true')
    expect(btn).toHaveFocus()
    fireEvent.click(btn)
    expect(checkForUpdate.mock.calls.length - before).toBe(1)
  })

  it('quien apunta conserva sus mayúsculas («Apunta Abuela Carmen»)', async () => {
    const ctx = await testServices()
    await ctx.services.store.setMeta('author', 'Abuela Carmen')
    renderScreen(<SettingsScreen />, ctx)
    expect(await screen.findByText(/^Apunta Abuela Carmen/)).toBeInTheDocument()
  })

  it('sin archivos, Almacenamiento lo dice en vez de «1 kB en 0 archivos»', async () => {
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    expect(await screen.findByRole('button', { name: /^Almacenamiento/ })).toHaveTextContent('Sin fotos ni archivos todavía')
  })

  it('«Acerca de» dice «1 registro», no «1 registros»', async () => {
    const ctx = await testServices()
    renderScreen(<SettingsScreen />, ctx)
    expect(await screen.findByText(/1 registro y 0 archivos en el cuaderno de prueba/)).toBeInTheDocument()
  })
})
