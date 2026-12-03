// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { readSettings } from '../../assistant/settings'
import type { ProviderId } from '../../assistant/provider'
import { AssistantProvider } from '../assistant/AssistantContext'
import { AssistantNoticeScreen } from './AssistantNoticeScreen'

/**
 * 005 P7 (H2): el aviso previo dice qué sale, a quién, cuánto lo guarda cada proveedor (con su cifra de verdad, la de
 * `plan.md`), qué no sale nunca y lo del tope de gasto. Sin pulsar «Activar … en este móvil», no se activa.
 */
async function mount(provider: ProviderId) {
  const ctx = await testServices({ name: 'Vera', ageDays: 200 })
  const r = renderScreen(
    <AssistantProvider>
      <AssistantNoticeScreen />
    </AssistantProvider>,
    ctx,
    { params: { provider } },
  )
  return { ...r, ctx }
}

const text = () => document.body.textContent ?? ''

describe('El aviso previo (H2)', () => {
  it('dice qué sale, a quién y qué no sale nunca, y lo del tope de gasto', async () => {
    await mount('anthropic')
    await screen.findByRole('button', { name: 'Activar Claude en este móvil' })
    expect(text()).toMatch(/Vuestra pregunta, el nombre y la edad de Vera/)
    expect(text()).toMatch(/lo que haga falta del cuaderno/)
    expect(text()).toMatch(/Lo que sabe de vosotros/)
    expect(text()).toMatch(/A Anthropic, la empresa de Claude/)
    expect(text()).toMatch(/Las fotos y los números de la Ficha/)
    expect(text()).toMatch(/tope de gasto mensual/)
    expect(text()).toMatch(/No es su pediatra/)
    expect(text()).toMatch(/Activarlo aquí no lo activa en el otro móvil/)
  })

  it('cuánto lo guarda cada uno: 30 días Anthropic y OpenAI; «un tiempo limitado» Google', async () => {
    await mount('anthropic')
    await screen.findByRole('button', { name: 'Activar Claude en este móvil' })
    expect(text()).toMatch(/30 días/)
    fireEvent.click(screen.getByRole('radio', { name: /^ChatGPT/ }))
    expect(await screen.findByRole('button', { name: 'Activar ChatGPT en este móvil' })).toBeInTheDocument()
    expect(text()).toMatch(/A OpenAI, la empresa de ChatGPT/)
    expect(text()).toMatch(/30 días/)
    fireEvent.click(screen.getByRole('radio', { name: /^Gemini/ }))
    expect(await screen.findByRole('button', { name: 'Activar Gemini en este móvil' })).toBeInTheDocument()
    expect(text()).toMatch(/A Google, la empresa de Gemini/)
    expect(text()).toMatch(/un tiempo limitado/)
    expect(text()).not.toMatch(/30 días/)
  })

  it('con Gemini, «No recomendado» y por qué; Claude, «Recomendado»', async () => {
    await mount('gemini')
    await screen.findByRole('button', { name: 'Activar Gemini en este móvil' })
    expect(screen.getByRole('radio', { name: /^Gemini/ })).toHaveAccessibleName(/No recomendado: sus condiciones no permiten usarlo para consejo médico/)
    expect(screen.getByRole('radio', { name: /^Claude/ })).toHaveAccessibleName(/Recomendado/)
    expect(screen.getByRole('radio', { name: /^Gemini/ })).toBeChecked()
    expect(text()).toMatch(/Para dudas de crianza es mejor otro/)
  })

  it('atrás sin pulsar el botón lo deja apagado; el botón lo activa con su proveedor', async () => {
    const { ctx } = await mount('anthropic')
    await screen.findByRole('button', { name: 'Activar Claude en este móvil' })
    // Sin tocar nada: apagado.
    expect((await readSettings(ctx.services.store)).enabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Activar Claude en este móvil' }))
    await act(() => new Promise((r) => setTimeout(r, 20)))
    const s = await readSettings(ctx.services.store)
    expect(s.enabled).toBe(true)
    expect(s.provider).toBe('anthropic')
    expect(s.noticeAccepted).toEqual(['anthropic'])
  })

  it('el de prueba solo con las herramientas de desarrollo, y dice que no sale nada', async () => {
    await mount('fake')
    expect(await screen.findByRole('button', { name: 'Activar el asistente de prueba en este móvil' })).toBeInTheDocument()
    expect(text()).toMatch(/no sale nada de este móvil/)
  })
})
