// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CAPTURE_ACTIONS } from './actions'
import { EditorScreen } from '../editor/EditorScreen'
import { renderScreen, testServices } from '../../test/render'
import { today } from '../../domain/dates'
import type { CaptureKind } from '../../domain/capture'

/**
 * Apuntar en Cristal 1.6 (014): cada cosa de «+» que abre el formulario lo abre con un solo «Guardar» (el de la barra),
 * con fecha y hora en el campo de la casa, y guarda su registro con lo mínimo que pide su tipo (las mismas reglas de
 * siempre: sin ello, el aviso de siempre). El sueño va por su hoja; la foto del mes y las palabras, por su pantalla.
 */
const textbox = (name: RegExp) => screen.getByRole('textbox', { name })
const MINIMUM: Partial<Record<CaptureKind, () => unknown>> = {
  medication: () => fireEvent.change(textbox(/^Medicina/), { target: { value: 'Apiretal' } }),
  measurement: () => fireEvent.change(textbox(/^Peso/), { target: { value: '5,2' } }),
  vaccine: () => fireEvent.change(textbox(/^Vacuna/), { target: { value: 'Hexavalente' } }),
  fact: () => fireEvent.change(textbox(/^A qué/), { target: { value: 'Lactosa' } }),
  milestone: () => fireEvent.change(textbox(/^Qué ha aprendido/), { target: { value: 'Se ríe a carcajadas' } }),
  photo: () => fireEvent.change(textbox(/^¿Qué ha pasado\?/), { target: { value: 'En el parque' } }),
  letter: () => fireEvent.change(textbox(/^La carta/), { target: { value: 'Hola, Lucía' } }),
  document: () => fireEvent.change(textbox(/^Nombre/), { target: { value: 'Tarjeta sanitaria' } }),
  procedure: () => fireEvent.change(textbox(/^Nombre/), { target: { value: 'Empadronamiento' } }),
}

afterEach(() => cleanup())

describe('Apuntar: cada formulario de «+» (014)', { timeout: 60_000 }, () => {
  const kinds = (Object.keys(CAPTURE_ACTIONS) as CaptureKind[]).map((kind) => {
    const target = CAPTURE_ACTIONS[kind].target({ born: true, ageMonths: 9, day: today() })
    const m = typeof target === 'string' ? target.match(/^\/nuevo\/([^/?]+)(?:\?(.*))?$/) : null
    return { kind, params: m ? { type: m[1], ...Object.fromEntries(new URLSearchParams(m[2] ?? '')) } : null }
  })

  it('los que no van al formulario son el sueño, la foto del mes y las palabras', () => {
    expect(kinds.filter((k) => !k.params).map((k) => k.kind).sort()).toEqual(['monthly', 'past-sleep', 'sleep', 'word'])
  })

  for (const { kind, params } of kinds.filter((k) => k.params)) {
    it(`${kind}: abre con un «Guardar», fecha y hora de la casa, y guarda`, async () => {
      const ctx = await testServices({ ageDays: 280 })
      renderScreen(<EditorScreen />, ctx, { params: params! })
      const saves = await screen.findAllByRole('button', { name: 'Guardar' })
      expect(saves).toHaveLength(1)
      // Ningún campo de fecha u hora a la vista tal cual: el nativo va dentro del de la casa.
      for (const input of document.querySelectorAll('input[type="date"], input[type="time"]')) expect(input.closest('.when-field')).not.toBeNull()
      const before = (await ctx.services.store.list({ types: [params!.type as never] })).length
      if (kind === 'food') {
        // El alimento se elige en su hoja: el primero de la lista.
        fireEvent.click(screen.getByRole('button', { name: /Elegir alimento/ }))
        const sheet = await screen.findByRole('dialog', { name: 'Alimento' })
        fireEvent.click(within(sheet).getAllByRole('button').find((b) => b.classList.contains('row'))!)
        await waitFor(() => expect(screen.queryByRole('button', { name: /Elegir alimento/ })).toBeNull())
      } else await MINIMUM[kind]?.()
      fireEvent.click(saves[0])
      await waitFor(async () => expect((await ctx.services.store.list({ types: [params!.type as never] })).length).toBe(before + 1), { timeout: 5000 })
    })
  }
})
