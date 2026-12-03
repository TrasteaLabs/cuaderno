// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { renderScreen } from '../test/render'
import { MARK_A, ONLY_B, twoSiblings } from '../test/siblings'
import { runTool, TOOLS } from '../assistant/tools'
import { addDays, today } from '../domain/dates'
import { HoyScreen } from './hoy/HoyScreen'
import { DiarioScreen } from './screens/DiarioScreen'
import { RecuerdosScreen } from './screens/RecuerdosScreen'
import { ExpedienteScreen } from './expediente/ExpedienteScreen'
import { FichaScreen } from './health/FichaScreen'
import { VaccinesScreen } from './health/VaccinesScreen'
import { GrowthScreen } from './growth/GrowthScreen'
import { ConsultationsScreen } from './health/ConsultationsScreen'
import { MedicationsScreen } from './health/MedicationsScreen'
import { SleepTodayScreen } from './sleep/SleepTodayScreen'
import { SleepScreen } from './sleep/SleepScreen'
import { FeedingScreen } from './food/FeedingScreen'
import { PapersScreen } from './papers/PapersScreen'
import { ArchiveScreen } from './memories/ArchiveScreen'
import { DoubtsScreen } from './doubts/DoubtsScreen'
import { DevelopmentScreen } from './memories/DevelopmentScreen'
import { WordsScreen } from './memories/WordsScreen'
import { LettersScreen, MomentsScreen } from './memories/collections'
import { MonthsScreen } from './memories/MonthsScreen'
import { CalendarScreen } from './screens/CalendarScreen'
import { SearchScreen } from './screens/SearchScreen'
import { PediatricianScreen } from './pediatrician/PediatricianScreen'

/**
 * Multiplicidad (017): con dos hermanos, lo que se ve de uno no lleva nada del otro. Se abre Lucía (la primera) y se
 * busca lo que solo tiene Hugo (`ONLY_B`) en cada pantalla y en lo que leen las herramientas del asistente.
 *
 * `MIXING` es lo que aún mezcla: la lista solo baja y, al acabar el encargo, está vacía. Si una pantalla de la lista ya no
 * mezcla, el test falla para que se quite (así también se prueba que el test caza una mezcla).
 */
const MIXING = new Set<string>([])

const SCREENS: [string, () => ReactNode][] = [
  ['Hoy', () => <HoyScreen />],
  ['Diario', () => <DiarioScreen />],
  ['Recuerdos', () => <RecuerdosScreen />],
  ['Su pestaña', () => <ExpedienteScreen />],
  ['Ficha', () => <FichaScreen />],
  ['Vacunas', () => <VaccinesScreen />],
  ['Crecimiento', () => <GrowthScreen />],
  ['Consultas', () => <ConsultationsScreen />],
  ['Medicación', () => <MedicationsScreen />],
  ['Sueño de hoy', () => <SleepTodayScreen />],
  ['Sueño', () => <SleepScreen />],
  ['Alimentación', () => <FeedingScreen />],
  ['Papeles', () => <PapersScreen />],
  ['Archivo', () => <ArchiveScreen />],
  ['Dudas', () => <DoubtsScreen />],
  ['Su desarrollo', () => <DevelopmentScreen />],
  ['Palabras', () => <WordsScreen />],
  ['Cartas', () => <LettersScreen />],
  ['Momentos', () => <MomentsScreen />],
  ['Meses', () => <MonthsScreen />],
  ['Calendario', () => <CalendarScreen />],
  ['Buscar', () => <SearchScreen />],
  ['Para el pediatra', () => <PediatricianScreen />],
]

const leaksIn = (text: string) => ONLY_B.filter((m) => text.includes(m))

function ResizeObserverStub() {
  return { observe: () => undefined, unobserve: () => undefined, disconnect: () => undefined }
}

describe('Con dos hermanos, nada de uno en el otro (017)', { timeout: 60_000 }, () => {
  it('el test caza una mezcla', () => {
    expect(leaksIn('Paseo HUGOB')).toEqual(['HUGOB'])
    expect(leaksIn('8,88 kg')).toEqual(['8,88'])
    expect(leaksIn(`Paseo ${MARK_A} · 12,34 kg`)).toEqual([])
  })

  it.each(SCREENS)('%s', async (name, ui) => {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub)
    const ctx = await twoSiblings()
    const { container, unmount } = renderScreen(ui(), { services: ctx.services, child: ctx.a })
    // Lo que se lee al abrir: se espera a que se asiente.
    await act(() => new Promise((r) => setTimeout(r, 600)))
    const leaks = leaksIn(container.textContent ?? '')
    expect(leaks.length > 0, `${name}: ${leaks.join(', ') || 'no mezcla'}`).toBe(MIXING.has(name))
    unmount()
    vi.unstubAllGlobals()
  })

  it.each(TOOLS.map((t) => t.def.name))('el asistente: %s', async (name) => {
    const ctx = await twoSiblings()
    const t = today()
    const args: Record<string, unknown> = {
      search_records: { text: 'HUGOB' },
      sleep_day: { date: addDays(t, -1) },
      sleep_period: { from: addDays(t, -7), to: t },
      guides: { topic: 'dormir-seguro' },
      show_ficha_card: { field: 'ids' },
      propose_fact: { text: 'Le gusta el agua' },
      propose_entries: { items: [] },
    }
    const r = await runTool({ id: 'x', name, args: args[name] ?? {} }, { store: ctx.services.store, child: ctx.a, now: new Date(), fichaValues: [] })
    const leaks = leaksIn(JSON.stringify(r))
    expect(leaks.length > 0, `${name}: ${leaks.join(', ') || 'no mezcla'}`).toBe(MIXING.has(`asistente: ${name}`))
  })
})
