// @vitest-environment jsdom
/**
 * Papeles › Ayudas por territorio (019): lo del Estado y lo suyo, las líneas que piden decir dónde viven y, aparte,
 * lo apuntado que ya no se propone aquí (el Cheque Bebé retirado, una ayuda de otra comunidad tras mudarse).
 */
import { act, cleanup, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AidScreen, AidsTab } from './Aids'
import { PapersScreen, firstSentence } from './PapersScreen'
import { renderScreen, testServices } from '../../test/render'
import { procedureFromTemplate } from '../../domain/procedures'
import type { Entry } from '../../domain/types'

const WAIT = { timeout: 5000 }

async function mount(home: { vaccinePlan?: string; foralTerritory?: string }, saved: string[] = []) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-30T10:00:00'))
  const ctx = await testServices({ ageDays: 60 })
  const data = { ...ctx.child.data }
  delete data.vaccinePlan
  Object.assign(data, home)
  const child = await ctx.services.store.update<'child'>(ctx.child.id, { data })
  const procs: Entry<'procedure'>[] = []
  for (const id of saved) procs.push(await ctx.services.store.create({ type: 'procedure', childId: child.id, date: '2026-10-01', data: procedureFromTemplate(id) }))
  renderScreen(<AidsTab procs={procs} />, { services: ctx.services, child })
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Ayudas de cada territorio (019)', { timeout: 20_000 }, () => {
  it('un cuaderno de antes (Andalucía): las de la Junta y las del Estado, nada de Córdoba', async () => {
    await mount({})
    expect(await screen.findByText('Deducción andaluza por nacimiento', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getAllByText(/Estado/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Córdoba/)).toBeNull()
    expect(screen.queryByText(/Decid dónde vivís/)).toBeNull()
  })

  it('sin decir dónde vive: solo el Estado y la línea que lleva a la Ficha', async () => {
    await mount({ vaccinePlan: 'comun' })
    expect(await screen.findByText(/Decid dónde vivís/, undefined, WAIT)).toBeInTheDocument()
    expect(screen.queryByText(/Junta de Andalucía/)).toBeNull()
  })

  it('País Vasco sin territorio histórico: se pide; con Bizkaia, sus deducciones forales', async () => {
    await mount({ vaccinePlan: 'pais-vasco' })
    expect(await screen.findByText(/Decid vuestro territorio histórico/, undefined, WAIT)).toBeInTheDocument()
    expect(screen.queryByText(/Diputación Foral/)).toBeNull()
    cleanup()
    await mount({ vaccinePlan: 'pais-vasco', foralTerritory: 'bizkaia' })
    expect((await screen.findAllByText(/Diputación Foral de Bizkaia/, undefined, WAIT)).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Decid vuestro territorio/)).toBeNull()
  })

  it('lo apuntado que ya no se propone aquí sigue a la vista: el Cheque Bebé y una andaluza tras mudarse', async () => {
    await mount({ vaccinePlan: 'madrid' }, ['cheque-bebe-cordoba', 'andalucia-tercer-hijo'])
    expect(await screen.findByText('Otras que apuntasteis', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByText('Cheque Bebé de Córdoba')).toBeInTheDocument()
    expect(screen.getByText(/Ya no se propone/)).toBeInTheDocument()
    expect(screen.getByText('Ayuda andaluza por tercer hijo o parto múltiple')).toBeInTheDocument()
  })

  it('los trámites del nacimiento, tal como se hacen donde viven: en Andalucía, los del SAS con su plazo', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-30T10:00:00'))
    const ctx = await testServices({ ageDays: 3 })
    const child = await ctx.services.store.update<'child'>(ctx.child.id, { data: { ...ctx.child.data, vaccinePlan: 'andalucia' } })
    renderScreen(<PapersScreen />, { services: ctx.services, child })
    ;(await screen.findByText(/Ver y añadir/, undefined, WAIT)).click()
    expect(await screen.findByText('Tarjeta sanitaria y pediatra (SAS)', undefined, WAIT)).toBeInTheDocument()
    expect(screen.getAllByText(/Plazo: 2 días desde el nacimiento/).length).toBeGreaterThan(0)
  })

  it('la primera frase de «cuándo» lleva un solo punto', () => {
    expect(firstSentence('Solo si sois mutualistas.')).toBe('Solo si sois mutualistas.')
    expect(firstSentence('En 15 días. Después, en el registro')).toBe('En 15 días.')
    expect(firstSentence('Cuando os lo pidan')).toBe('Cuando os lo pidan.')
  })
})

describe('La guía de una ayuda que ya no se puede pedir', { timeout: 20_000 }, () => {
  async function guide(id: string, ageDays = 60) {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-30T10:00:00'))
    const ctx = await testServices({ ageDays })
    renderScreen(<AidScreen />, ctx, { params: { id } })
    await screen.findByRole('heading', { level: 1 }, WAIT)
    await act(() => new Promise((r) => setTimeout(r, 40)))
  }

  it('retirada o con el plazo pasado, sin «La vamos a pedir» ni la solicitud', async () => {
    await guide('cheque-bebe-cordoba')
    expect(screen.queryByRole('button', { name: 'La vamos a pedir' })).toBeNull()
    expect(screen.queryByRole('link', { name: /Rellenar la solicitud/ })).toBeNull()
    expect(screen.getByText(/Ayuntamiento de Córdoba · /)).toBeInTheDocument()
  })

  it('con el plazo desde el nacimiento pasado, tampoco; en los días dudosos del final, sí', async () => {
    await guide('melilla-bono-bebe', 70)
    expect(screen.queryByRole('button', { name: 'La vamos a pedir' })).toBeNull()
    cleanup()
    // «2 meses» son de 59 a 62 días.
    await guide('melilla-bono-bebe', 61)
    expect(screen.getByRole('button', { name: 'La vamos a pedir' })).toBeInTheDocument()
  })

  it('la que se admite tarde se sigue pudiendo pedir, y lo dice', async () => {
    await guide('pais-vasco-ayuda-hijos', 130)
    expect(screen.getByRole('button', { name: 'La vamos a pedir' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ir a la sede del Gobierno Vasco/ })).toBeInTheDocument()
    expect(screen.getByText('Aún se puede pedir')).toBeInTheDocument()
    expect(screen.queryByText(/El plazo acabó/)).toBeNull()
  })

  it('con el plazo extraordinario abierto, se sigue pudiendo pedir', async () => {
    await guide('comunitat-valenciana-bono-infantil')
    expect(screen.getByRole('button', { name: 'La vamos a pedir' })).toBeInTheDocument()
  })
})

describe('Papeles abiertos de un día para otro', { timeout: 20_000 }, () => {
  async function open(ui: (procs: Entry<'procedure'>[]) => ReactNode, template: string, params?: Record<string, string>) {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-30T22:00:00'))
    const ctx = await testServices({ ageDays: 60 })
    const proc = await ctx.services.store.create({ type: 'procedure', childId: ctx.child.id, date: '2026-10-01', data: { ...procedureFromTemplate(template), dueDate: '2026-12-03' } })
    renderScreen(ui([proc]), ctx, { params })
  }
  const nextMorning = () => {
    vi.setSystemTime(new Date('2026-12-01T08:00:00'))
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
  }

  it.each([
    ['los trámites', () => <PapersScreen />, 'registro-civil', undefined],
    ['las ayudas', (procs: Entry<'procedure'>[]) => <AidsTab procs={procs} />, 'escuela-infantil', undefined],
    ['la guía de una ayuda', () => <AidScreen />, 'escuela-infantil', { id: 'escuela-infantil' }],
  ] as const)('en %s, los días de plazo se cuentan desde el día nuevo', async (_, ui, template, params) => {
    await open(ui, template, params)
    expect(await screen.findByText(/(en|quedan) 3 días/, undefined, WAIT)).toBeInTheDocument()
    nextMorning()
    expect(await screen.findByText(/(en|quedan) 2 días/, undefined, WAIT)).toBeInTheDocument()
  })
})
