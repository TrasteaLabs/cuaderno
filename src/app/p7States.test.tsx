// @vitest-environment jsdom
/**
 * P7 (encargo 001): las pantallas «completa» de `pantallas.md` en su estado vacío, con la voz de la casa (H12):
 * una frase y su siguiente paso, sin «Cargando…», sin «¿Estás seguro?», sin «¡Ups» ni «pronto». La cámara y
 * «Mirar juntas» van de noche (`[data-night]`), como el sueño.
 */
import { readFileSync } from 'node:fs'
import { screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../test/render'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { CalendarScreen } from './screens/CalendarScreen'
import { DiarioScreen } from './screens/DiarioScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import { VaccinesScreen } from './health/VaccinesScreen'
import { GrowthScreen } from './growth/GrowthScreen'
import { LettersScreen, VoiceScreen } from './memories/collections'
import { WordsScreen } from './memories/WordsScreen'
import { DailyScreen } from './memories/DailyScreen'
import { TogetherScreen } from './memories/TogetherScreen'
import { SyncScreen } from './settings/SyncScreen'
import { CameraScreen } from './memories/CameraScreen'
import { photoTitle } from './memories/photoTitle'
import { SleepScreen } from './sleep/SleepScreen'
import { SleepTodayScreen } from './sleep/SleepTodayScreen'
import { ContactsScreen } from './papers/ContactsScreen'
import { FeedingScreen } from './food/FeedingScreen'
import { ConsultationsScreen } from './health/ConsultationsScreen'
import { FichaScreen } from './health/FichaScreen'
import { MedicationsScreen } from './health/MedicationsScreen'
import { MonthsScreen } from './memories/MonthsScreen'
import { AlbumsScreen } from './albums/AlbumsScreen'

const BANNED = [/Cargando(…|\.\.\.)/i, /¿Estás segur[oa]/i, /¡Ups/i, /\bpronto\b/i, /\berror\b/i, /undefined|NaN/]

const SCREENS: [string, () => ReactNode, RegExp][] = [
  ['Diario', () => <DiarioScreen />, /Nace Lucía/],
  ['Calendario', () => <CalendarScreen />, /Nada apuntado este día\. Apuntar una cita hoy/],
  ['Vacunas', () => <VaccinesScreen />, /Lo siguiente.*Sin apuntar/],
  ['Crecimiento', () => <GrowthScreen />, /Aún no hay medidas.*Apuntar medida/],
  ['Su primer mes', () => <DailyScreen />, /Una foto cada día.*0 de 30 días/],
  ['Cartas', () => <LettersScreen />, /Escribidle algo para cuando sea mayor/],
  ['Su voz', () => <VoiceScreen />, /Sus ruidos, su risa, su primera palabra/],
  ['Palabras', () => <WordsScreen />, /apuntadla aquí.*Apuntar la primera/],
  ['Mirar juntos', () => <TogetherScreen />, /Aquí saldrán sus fotos/],
  ['Perfil', () => <ProfileScreen />, /Foto de perfil.*Fecha de nacimiento/],
]

/** Las que, si no se podía leer, se pintaban vacías o decían que no hay nada apuntado (028). */
const MUST_FAIL: [string, () => ReactNode][] = [
  ['Tendencias', () => <SleepScreen />],
  ['Sueño de hoy', () => <SleepTodayScreen />],
  ['Médicos y centros', () => <ContactsScreen />],
  ['Alimentación', () => <FeedingScreen />],
  ['Consultas', () => <ConsultationsScreen />],
  ['Ficha', () => <FichaScreen />],
  ['Medicación', () => <MedicationsScreen />],
  ['Mes a mes', () => <MonthsScreen />],
  ['Álbumes', () => <AlbumsScreen />],
]

describe('P7: el vacío de cada pantalla «completa», con la voz de la casa', { timeout: 20_000 }, () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  for (const [name, ui, empty] of SCREENS) {
    it(`${name}: sin nada apuntado, una frase con su siguiente paso`, async () => {
      vi.setSystemTime(new Date('2027-01-03T10:00:00'))
      const ctx = await testServices({ ageDays: 69 })
      const r = renderScreen(ui(), ctx)
      await waitFor(() => expect(r.container.textContent).toMatch(empty), { timeout: 3000 }).catch(() => {
        throw new Error(`${name}: ${r.container.textContent}`)
      })
      for (const re of BANNED) expect(r.container.textContent).not.toMatch(re)
    })
  }

  // El Perfil solo lee la niña, que ya está en memoria. Crecimiento entra desde el encargo 003 (P3, fila 14).
  for (const [name, ui] of [...SCREENS.filter(([n]) => n !== 'Perfil'), ...MUST_FAIL]) {
    it(`${name}: si no se puede leer, la causa y la salida`, async () => {
      vi.setSystemTime(new Date('2027-01-03T10:00:00'))
      const ctx = await testServices({ ageDays: 69 })
      const store = ctx.services.store as unknown as Record<string, unknown>
      for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(store)).concat(Object.keys(store))) {
        if (k !== 'constructor' && !/^(subscribe|on)/.test(k) && typeof store[k] === 'function') store[k] = () => Promise.reject(new Error('disco'))
      }
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const r = renderScreen(<ErrorBoundary>{ui()}</ErrorBoundary>, ctx)
      await waitFor(() => expect(r.container.textContent).toMatch(/[Nn]o se ha(n)? podido/), { timeout: 3000 }).catch(() => {
        throw new Error(`${name}: ${r.container.textContent}`)
      })
      expect(r.container.textContent).toMatch(/Vuestros datos/)
      for (const re of BANNED.slice(0, 4)) expect(r.container.textContent).not.toMatch(re)
    })
  }

  // Encargo 003 (P3, fila 14 del inventario): con error, Crecimiento decía «Aún no hay medidas» y ofrecía añadir una.
  it('Crecimiento con error enseña el aviso de la pantalla, no «Aún no hay medidas»', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    vi.spyOn(ctx.services.store, 'list').mockRejectedValue(new Error('disco'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = renderScreen(<GrowthScreen />, ctx)
    const alert = await waitFor(() => r.getByRole('alert'))
    expect(alert).toHaveClass('notice', 'notice--warn')
    expect(alert).toHaveTextContent(/No se han podido leer sus medidas.*Vuestros datos no se han tocado/)
    expect(r.container.textContent).not.toMatch(/Aún no hay medidas/)
    // El «+» de la cabecera sigue; el botón del vacío, no.
    expect(r.container.querySelector('.empty')).toBeNull()
  })

  it('Sincronizar, en el cuaderno de prueba (sin servicio), no sale en blanco: dice por qué', async () => {
    const ctx = await testServices({ ageDays: 69 })
    expect(ctx.services.sync).toBeNull()
    renderScreen(<SyncScreen />, ctx)
    expect(await screen.findByRole('heading', { name: 'Sincronización' })).toBeInTheDocument()
    expect(screen.getByText(/El cuaderno de prueba no se sincroniza/)).toBeInTheDocument()
  })

  it('la cámara va de noche', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<CameraScreen />, ctx)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveClass('camera')
    expect(dialog).toHaveAttribute('data-night')
  })

  it('«Mirar juntas» va de noche', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<TogetherScreen />, ctx)
    const dialog = await screen.findByRole('dialog', { name: 'Mirar juntos' })
    expect(dialog).toHaveAttribute('data-night')
  })

  it('el título de la foto de un mes se lee bien (visto en el móvil de pruebas: «Foto de sus Recién nacida»)', () => {
    expect(photoTitle(0, null)).toBe('Foto de los primeros días')
    expect(photoTitle(-1, null)).toBe('Foto de antes de nacer')
    expect(photoTitle(1, null)).toBe('Foto de su primer mes')
    expect(photoTitle(3, null)).toBe('Foto de sus 3 meses')
    expect(photoTitle(0, 12)).toBe('Foto del día 12')
  })

  it('la cámara del mes en que nace no dice «sus Recién nacida»', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<CameraScreen />, ctx)
    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).not.toMatch(/sus Recién/)
  })

  it('los botones de lente y zoom de la cámara miden un toque entero (48 px)', () => {
    const css = readFileSync('src/ui/memories.css', 'utf8') // jsdom: import.meta.url no es file:
    const rule = css.match(/\.camera__zoom button \{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toMatch(/min-width:\s*var\(--tap\)/)
    expect(rule).toMatch(/min-height:\s*var\(--tap\)/)
  })
})
