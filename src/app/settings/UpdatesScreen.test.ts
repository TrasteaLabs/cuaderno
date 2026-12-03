import { describe, expect, it } from 'vitest'
import { updateCard } from './UpdatesScreen'
import { demoUpdateView, DEMO_UPDATES } from '../../update/demoUpdate'

const NOW = new Date('2026-11-30T12:00:00+01:00')
const card = (state: (typeof DEMO_UPDATES)[number]) => updateCard(demoUpdateView(state, NOW.getTime()), NOW)

describe('Ajustes › Actualizaciones: la tarjeta de cada estado (021)', () => {
  it('mientras busca, el botón sigue ahí (si se desmonta, el foco se pierde)', () => {
    expect(card('buscando').action).toBe('check')
  })

  it('«Volver a intentarlo» vuelve a bajar tras un corte o un fallo al instalar; tras un fichero malo, no promete reintentar', () => {
    expect(card('fallo-bajada').action).toBe('retry')
    expect(card('fallo-instalar').action).toBe('retry')
    expect(card('fallo-fichero').action).toBe('back')
  })

  it('una versión que no es la anunciada no se llama «fichero malo»', () => {
    const v = demoUpdateView('fallo-fichero', NOW.getTime())
    const version = updateCard({ ...v, phase: { kind: 'failed', problem: 'version' } }, NOW)
    expect(version.title).not.toBe(card('fallo-fichero').title)
  })

  it('la versión estable de la demo no se escribe como beta', () => {
    expect(card('hay-nueva').title).toBe('Hay una versión nueva: 2.19.0')
    expect(card('beta').title).toMatch(/beta 2$/)
  })

  it('todos los estados de la demo tienen tarjeta', () => {
    for (const s of DEMO_UPDATES) expect(card(s).title, s).toBeTruthy()
  })
})
