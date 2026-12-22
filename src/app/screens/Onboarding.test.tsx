// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Onboarding } from './Onboarding'
import { addDays, today } from '../../domain/dates'
import { ServicesProvider, type Services } from '../services'
import { memoryStore } from '../../test/memoryStore'
import { memoryFileStore } from '../../store/files'
import { FeedbackProvider } from '../../ui/feedback'
import * as photos from '../../ui/photos'

async function mount() {
  const mem = memoryFileStore()
  const services: Services = { notebook: 'real', store: await memoryStore(), files: Object.assign(mem, { clearAll: async () => mem.files.clear() }), sync: null }
  render(
    <ServicesProvider value={services}>
      <FeedbackProvider>
        <Onboarding />
      </FeedbackProvider>
    </ServicesProvider>,
  )
  return services
}

async function createWith(born: 'Sí' | 'Todavía no', sexOption: RegExp, home?: string, territory?: string) {
  const services = await mount()
  fireEvent.change(screen.getByLabelText('¿Cómo se llama?'), { target: { value: 'Pablo' } })
  fireEvent.click(screen.getByRole('radio', { name: born }))
  if (home) fireEvent.change(screen.getByLabelText('¿Dónde vivís? (opcional)'), { target: { value: home } })
  if (territory) fireEvent.change(screen.getByLabelText('Territorio histórico'), { target: { value: territory } })
  const create = screen.getByRole('button', { name: 'Crear el cuaderno' })
  fireEvent.change(screen.getByLabelText(born === 'Sí' ? 'Fecha de nacimiento' : 'Fecha prevista de parto'), { target: { value: '2026-11-01' } })
  // Sin decir si es niña o niño no se puede crear: hay que elegir una de las tres.
  expect(create).toBeDisabled()
  fireEvent.click(screen.getByRole('radio', { name: sexOption }))
  expect(create).toBeEnabled()
  fireEvent.click(create)
  await waitFor(async () => expect(await services.store.count({ types: ['child'] })).toBe(1), { timeout: 5000 })
  return (await services.store.list<'child'>({ types: ['child'] }))[0].data
}

describe('El alta (016)', { timeout: 30_000 }, () => {
  it('escribe niño', async () => {
    expect((await createWith('Sí', /^Niño$/)).sex).toBe('m')
  })

  it('escribe niña', async () => {
    expect((await createWith('Sí', /^Niña$/)).sex).toBe('f')
  })

  it('sin nacer y sin saberlo, queda sin sexo', async () => {
    const data = await createWith('Todavía no', /Aún no lo sabemos/)
    expect(data.sex).toBeNull()
    expect(data.born).toBe(false)
  })
})

describe('Dónde vivís, en el alta (018)', { timeout: 30_000 }, () => {
  it('la lista: las comunidades por orden, Ceuta, Melilla y «Prefiero no decirlo»', async () => {
    await mount()
    fireEvent.click(screen.getByRole('radio', { name: 'Sí' }))
    const options = [...(screen.getByLabelText('¿Dónde vivís? (opcional)') as HTMLSelectElement).options].map((o) => o.textContent)
    expect(options).toHaveLength(21)
    expect(options.slice(1, 3)).toEqual(['Andalucía', 'Aragón'])
    expect(options.slice(-3)).toEqual(['Ceuta', 'Melilla', 'Prefiero no decirlo'])
  })

  it('escribe la comunidad elegida', async () => {
    expect((await createWith('Sí', /^Niño$/, 'galicia')).vaccinePlan).toBe('galicia')
  })

  it('«Prefiero no decirlo», el común', async () => {
    expect((await createWith('Sí', /^Niño$/, 'comun')).vaccinePlan).toBe('comun')
  })

  it('se puede saltar: sin elegir, el común', async () => {
    expect((await createWith('Todavía no', /Aún no lo sabemos/)).vaccinePlan).toBe('comun')
  })

  it('el territorio histórico, solo con el País Vasco (019)', async () => {
    const data = await createWith('Sí', /^Niño$/, 'pais-vasco', 'gipuzkoa')
    expect(data).toMatchObject({ vaccinePlan: 'pais-vasco', foralTerritory: 'gipuzkoa' })
  })

  it('en el País Vasco se puede no decir el territorio', async () => {
    expect('foralTerritory' in (await createWith('Sí', /^Niño$/, 'pais-vasco'))).toBe(false)
  })

  it('fuera del País Vasco no se pregunta', async () => {
    await mount()
    fireEvent.click(screen.getByRole('radio', { name: 'Sí' }))
    fireEvent.change(screen.getByLabelText('¿Dónde vivís? (opcional)'), { target: { value: 'navarra' } })
    expect(screen.queryByLabelText('Territorio histórico')).toBeNull()
  })
})

describe('La mudanza, desde el alta (022)', { timeout: 60_000 }, () => {
  it('sin crear nada antes, trae el cuaderno de una copia de la app antigua', async () => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const dir = join(__dirname, '../../store/backup/fixtures')
    const expected = JSON.parse(readFileSync(join(dir, 'copia-2.12.0.json'), 'utf8')) as { records: number; passphrase: string }
    const services = await mount()
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!
    const file = new File([readFileSync(join(dir, 'copia-2.12.0.cuaderno'))], 'copia-2.12.0.cuaderno')
    fireEvent.click(screen.getByRole('button', { name: /Tenéis una copia de su cuaderno/ }))
    fireEvent.change(input, { target: { files: [file] } })
    fireEvent.change(await screen.findByLabelText('Frase de paso de esa copia'), { target: { value: expected.passphrase } })
    fireEvent.click(screen.getByRole('button', { name: 'Traer datos' }))
    await waitFor(async () => expect(await services.store.count({ types: ['child'] })).toBe(1), { timeout: 20_000 })
    expect((await services.store.list({ includeDeleted: true })).length).toBe(expected.records)
  })
})

describe('Ha nacido ya', { timeout: 30_000 }, () => {
  it('no admite una fecha futura', async () => {
    await mount()
    fireEvent.change(screen.getByLabelText('¿Cómo se llama?'), { target: { value: 'Pablo' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Sí' }))
    fireEvent.click(screen.getByRole('radio', { name: /^Niño$/ }))
    const date = screen.getByLabelText('Fecha de nacimiento')
    expect(date).toHaveAttribute('max', today())
    fireEvent.change(date, { target: { value: addDays(today(), 1) } })
    expect(screen.getByRole('button', { name: 'Crear el cuaderno' })).toBeDisabled()
    fireEvent.change(date, { target: { value: today() } })
    expect(screen.getByRole('button', { name: 'Crear el cuaderno' })).toBeEnabled()
  })
})

describe('El alta con datos del nacimiento', { timeout: 30_000 }, () => {
  async function filled() {
    const services = await mount()
    fireEvent.change(screen.getByLabelText('¿Cómo se llama?'), { target: { value: 'Pablo' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Sí' }))
    fireEvent.click(screen.getByRole('radio', { name: /^Niño$/ }))
    fireEvent.change(screen.getByLabelText('Fecha de nacimiento'), { target: { value: addDays(today(), -3) } })
    const count = () => services.store.count({ types: ['child'] })
    return { services, count, create: screen.getByRole('button', { name: 'Crear el cuaderno' }) }
  }

  it('con su foto a medio preparar no crea el cuaderno y lo dice', async () => {
    const { count, create } = await filled()
    const spy = vi.spyOn(photos, 'isImporting').mockReturnValue(true)
    fireEvent.click(create)
    expect(await screen.findByText(/^Aún se está preparando un archivo/)).toBeInTheDocument()
    expect(await count()).toBe(0)
    spy.mockRestore()
    fireEvent.click(create)
    await waitFor(async () => expect(await count()).toBe(1), { timeout: 5000 })
  })

  it('unas medidas que no pueden ser se dicen y no se guardan', async () => {
    const { count, create } = await filled()
    fireEvent.click(screen.getByRole('button', { name: /Añadir datos del nacimiento/ }))
    fireEvent.change(screen.getByLabelText(/^Peso/), { target: { value: '35' } })
    fireEvent.click(create)
    expect(await screen.findByText(/^El peso no parece correcto/)).toBeInTheDocument()
    expect(await count()).toBe(0)
  })
})
