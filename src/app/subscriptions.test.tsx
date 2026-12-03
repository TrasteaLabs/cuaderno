// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { HoyScreen } from './hoy/HoyScreen'
import { DiarioScreen } from './screens/DiarioScreen'
import { RecuerdosScreen } from './screens/RecuerdosScreen'
import { ExpedienteScreen } from './expediente/ExpedienteScreen'
import { renderScreen, testServices } from '../test/render'
import type { RecordType } from '../domain/types'

/**
 * El guardia de las suscripciones (03 §5): ninguna pestaña raíz se recarga con un tipo ajeno a ella. Es de
 * comportamiento y no una expresión regular sobre sus archivos, porque una pestaña pinta piezas que viven
 * fuera de ellos (SyncBadge, MedicationNow, TimelineMonths, la agenda) y cualquiera puede escuchar `'all'`.
 * Si falla, el nombre del test dice qué pestaña recarga y con qué: se arregla esa suscripción.
 */
const TABS: [string, () => ReactNode, RecordType][] = [
  ['Hoy', () => <HoyScreen />, 'album'],
  ['Diario', () => <DiarioScreen />, 'album'],
  ['Recuerdos', () => <RecuerdosScreen />, 'dose'],
  ['Lucía', () => <ExpedienteScreen />, 'interview'],
]

/** Unas cuantas tareas: lo que tardaría en llegar una consulta que se hubiera lanzado. */
const idle = (ms = 50) => new Promise((r) => setTimeout(r, ms))

describe('Las pestañas no consultan nada cuando cambia lo que no pintan', () => {
  for (const [name, root, foreign] of TABS) {
    it(`${name} no consulta nada cuando cambia un tipo ajeno (${foreign})`, { timeout: 30_000 }, async () => {
      // El cuaderno de ejemplo de 15 meses: con medicinas, citas, meses, hitos, sueño… cada pestaña pinta casi todo.
      const ctx = await testServices({ ageDays: 460, demo: true })
      const { store } = ctx.services
      const reads = { list: vi.spyOn(store, 'list'), count: vi.spyOn(store, 'count'), get: vi.spyOn(store, 'get') }
      const total = () => Object.values(reads).reduce((n, s) => n + s.mock.calls.length, 0)
      renderScreen(root(), ctx)
      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
      // Cargada: unas cuantas tareas seguidas sin ninguna consulta nueva.
      for (let before = -1; before !== total(); ) {
        before = total()
        await idle(100)
      }
      expect(total()).toBeGreaterThan(0)

      for (const spy of Object.values(reads)) spy.mockClear()
      store.emit([foreign])
      await idle()
      for (const [method, spy] of Object.entries(reads)) expect(spy.mock.calls, `${name} recarga con «${foreign}» (store.${method})`).toEqual([])
    })
  }
})
