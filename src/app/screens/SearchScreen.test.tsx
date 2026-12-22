// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SearchScreen } from './SearchScreen'
import { renderScreen } from '../../test/render'
import { twoSiblings } from '../../test/siblings'
import { today } from '../../domain/dates'

const WAIT = { timeout: 5000 }

describe('Buscar con hermanos', { timeout: 20_000 }, () => {
  it('los contactos son de la casa: salen con los dos; lo de cada uno, solo con él', async () => {
    const { services, a, b } = await twoSiblings()
    await services.store.create({ type: 'contact', childId: a.id, date: today(), data: { name: 'Doctora Zarzamora', role: 'Pediatra', kind: 'persona' } })
    const search = (child: typeof a, q: string) => {
      cleanup()
      renderScreen(<SearchScreen />, { services, child })
      fireEvent.change(screen.getByRole('textbox', { name: 'Buscar' }), { target: { value: q } })
    }
    for (const child of [a, b]) {
      search(child, 'zarzamora')
      expect(await screen.findAllByText('Doctora Zarzamora', {}, WAIT)).toHaveLength(1)
    }
    search(b, 'LUCIAA')
    expect(await screen.findByText('Sin resultados', {}, WAIT)).toBeInTheDocument()
  })
})
