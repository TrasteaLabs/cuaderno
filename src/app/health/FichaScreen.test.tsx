// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FichaScreen } from './FichaScreen'
import { renderScreen, testServices } from '../../test/render'
import { twoSiblings } from '../../test/siblings'

describe('Ficha', () => {
  it('enseña sus alergias y condiciones, también las que ya no tiene, y cada una se abre', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const fact = { childId: ctx.child.id, date: '2026-12-20', time: null }
    const { id } = await ctx.services.store.create({ type: 'health_fact', ...fact, data: { kind: 'alergia', title: 'Proteína de leche de vaca', status: 'activa', files: [] } })
    await ctx.services.store.create({ type: 'health_fact', ...fact, data: { kind: 'intolerancia', title: 'Lactosa', status: 'resuelta', files: [] } })
    await ctx.services.store.create({ type: 'health_fact', ...fact, data: { kind: 'intolerancia', title: 'Fructosa', status: 'activa', files: [] } })
    const r = renderScreen(<FichaScreen />, ctx)
    expect(await screen.findByRole('button', { name: /Lactosa.*Intolerancia · ya no la tiene/ })).toBeInTheDocument()
    // Primero las alergias, luego las intolerancias y las condiciones; las que ya no, al final.
    const facts = screen.getAllByRole('button', { name: /(Alergia|Intolerancia|Condición)( · ya no la tiene)?$/ }).map((b) => b.textContent)
    expect(facts).toEqual(['Proteína de leche de vacaAlergia', 'FructosaIntolerancia', 'LactosaIntolerancia · ya no la tiene'])
    fireEvent.click(screen.getByRole('button', { name: /Proteína de leche de vaca/ }))
    expect(r.nav()).toBe(`#/registro/${id}`)
  })

  it('dice su sexo y se cambia al editarla, sin tocar lo demás (016)', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<FichaScreen />, ctx)
    expect(await screen.findByText('Niña')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Niño' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect((await ctx.services.store.get<'child'>(ctx.child.id))!.data.sex).toBe('m'), { timeout: 5000 })
    expect(await screen.findByText('Niño')).toBeInTheDocument()
    const after = (await ctx.services.store.get<'child'>(ctx.child.id))!.data
    expect({ ...after, sex: 'f' }).toEqual({ ...ctx.child.data, bloodType: undefined, insurance: undefined })

    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Preferimos no decirlo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect((await ctx.services.store.get<'child'>(ctx.child.id))!.data.sex).toBeNull(), { timeout: 5000 })
    await waitFor(() => expect(screen.queryByText('Niño')).toBeNull(), { timeout: 5000 })
  })

  it('«Dónde vivís» es de la casa: se cambia en todos los hijos y no toca sus vacunas (018)', async () => {
    const ctx = await twoSiblings()
    const store = ctx.services.store
    const vaccines = async () => store.list({ types: ['vaccine'], includeDeleted: true })
    const before = await vaccines()
    renderScreen(<FichaScreen />, { services: ctx.services, child: ctx.a })
    expect(await screen.findByText('Andalucía')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha' }))
    expect(await screen.findByText('Para todos vuestros hijos.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Comunidad'), { target: { value: 'galicia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    const plans = async () => (await store.list<'child'>({ types: ['child'] })).map((c) => c.data.vaccinePlan)
    await waitFor(async () => expect(await plans()).toEqual(['galicia', 'galicia']), { timeout: 5000 })
    expect(await screen.findByText('Galicia')).toBeInTheDocument()
    expect(await vaccines()).toEqual(before)
    // Y lo demás de Hugo, como estaba.
    expect({ ...(await store.get<'child'>(ctx.b.id))!.data, vaccinePlan: 'andalucia' }).toEqual(ctx.b.data)
  })

  it('un cuaderno de antes, sin valor, es Andalucía y guardar sin tocarlo no lo escribe', async () => {
    const ctx = await testServices({ ageDays: 69 })
    const old = { ...ctx.child.data }
    delete old.vaccinePlan
    await ctx.services.store.update<'child'>(ctx.child.id, { data: old })
    renderScreen(<FichaScreen />, ctx)
    expect(await screen.findByText('Andalucía')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha' }))
    expect((screen.getByLabelText('Comunidad') as HTMLSelectElement).value).toBe('andalucia')
    fireEvent.click(await screen.findByRole('radio', { name: 'Niño' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect((await ctx.services.store.get<'child'>(ctx.child.id))!.data.sex).toBe('m'), { timeout: 5000 })
    expect((await ctx.services.store.get<'child'>(ctx.child.id))!.data.vaccinePlan).toBeUndefined()
  })
})

describe('Ficha: el seguro', () => {
  it('con solo el teléfono, se ve', async () => {
    const ctx = await testServices({ ageDays: 69 })
    const child = await ctx.services.store.update<'child'>(ctx.child.id, { data: { ...ctx.child.data, insurance: { phone: '900 000 000' } } })
    renderScreen(<FichaScreen />, { services: ctx.services, child })
    expect(await screen.findByRole('link', { name: 'Llamar al 900 000 000' })).toBeInTheDocument()
  })
})
