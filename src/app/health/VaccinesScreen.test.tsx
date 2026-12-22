// @vitest-environment jsdom
/**
 * Vacunas con el calendario de su comunidad (018): quién lo publica, el aviso de fuente, la campaña de la temporada
 * y lo puesto que el calendario elegido no tiene. Un cuaderno de antes (sin valor) sigue con el andaluz.
 */
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { VaccinesScreen } from './VaccinesScreen'
import { renderScreen, testServices } from '../../test/render'

const WAIT = { timeout: 5000 }

async function mount(vaccinePlan: string | undefined, vaccines: { doseIds: string[]; date: string }[] = []) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-30T10:00:00'))
  const ctx = await testServices({ ageDays: 200 })
  const data = { ...ctx.child.data }
  if (vaccinePlan === undefined) delete data.vaccinePlan
  else data.vaccinePlan = vaccinePlan
  const child = await ctx.services.store.update<'child'>(ctx.child.id, { data })
  for (const v of vaccines) await ctx.services.store.create({ type: 'vaccine', childId: child.id, date: v.date, data: { name: 'Vacuna apuntada', doseIds: v.doseIds, files: [] } })
  renderScreen(<VaccinesScreen />, { services: ctx.services, child })
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Vacunas por comunidad (018)', { timeout: 20_000 }, () => {
  it('un cuaderno de antes, sin valor: el de Andalucía, como siempre', async () => {
    await mount(undefined)
    expect(await screen.findByText('Calendario de Andalucía 2026', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByText(/^Junta de Andalucía · comprobado el/)).toBeInTheDocument()
    // La campaña, plegada (029): el título basta y el detalle se abre.
    fireEvent.click(screen.getByRole('button', { name: /^Campaña 2026-27/ }))
    expect(screen.getByText(/Del 21 de septiembre de 2026/)).toBeInTheDocument()
  })

  it('Galicia: su organismo y desde cuándo está en vigor', async () => {
    await mount('galicia')
    expect(await screen.findByText('Calendario de Galicia 2026', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByText(/^Xunta de Galicia · en vigor desde el 1 de junio de 2026 · comprobado el/)).toBeInTheDocument()
  })

  it('Cataluña: el año del documento', async () => {
    await mount('cataluna')
    expect(await screen.findByText(/^Generalitat de Catalunya · documento de 2025, vigente · comprobado el/, undefined, WAIT)).toBeInTheDocument()
  })

  it('Ceuta: el común, con su aviso y su enlace; el VRS sin verificar manda al centro de salud', async () => {
    await mount('ceuta')
    expect(await screen.findByText(/Ceuta solo tiene publicado el calendario de 2025/, undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^Ver su página ?\(se abre en el navegador\)$/ })).toHaveAttribute('href', 'https://www.ceuta.es/ceuta/programas/calendario-vacunaciones')
    fireEvent.click(screen.getByRole('button', { name: /^Campaña/ }))
    expect(screen.getByText(/os los da vuestro centro de salud/)).toBeInTheDocument()
    expect(screen.getByText(/Desde el 30 de octubre de 2026/)).toBeInTheDocument()
  })

  it('«Prefiero no decirlo»: el común del Ministerio', async () => {
    await mount('comun')
    expect(await screen.findByText(/^Ministerio de Sanidad · comprobado el/, undefined, WAIT)).toBeInTheDocument()
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('lo puesto que este calendario no tiene se ve aparte, nunca desaparece', async () => {
    await mount('comun', [{ doseIds: ['hexa-1', 'menacwy-1'], date: '2026-07-01' }])
    expect(await screen.findByText('Fuera de este calendario', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByText('Meningococo ACWY · 1.ª dosis')).toBeInTheDocument()
  })
})

describe('Recién nacido sin nada apuntado', { timeout: 20_000 }, () => {
  it('«Al nacer» no queda plegado bajo «Ya puestas · 0 dosis»', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-30T10:00:00'))
    const ctx = await testServices({ ageDays: 3 })
    renderScreen(<VaccinesScreen />, ctx)
    expect(await screen.findByRole('heading', { name: 'Al nacer' }, WAIT)).toBeInTheDocument()
    expect(screen.queryByText('Ya puestas')).toBeNull()
  })
})
