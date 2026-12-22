// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ProfileScreen } from './ProfileScreen'
import { saveBirth } from './birth'
import * as photos from '../../ui/photos'
import { renderScreen, testServices } from '../../test/render'
import { addDays, today } from '../../domain/dates'

describe('Perfil', { timeout: 20_000 }, () => {
  it('nacido, no guarda una fecha de nacimiento futura', async () => {
    const ctx = await testServices()
    renderScreen(<ProfileScreen />, ctx)
    const date = screen.getByLabelText('Fecha de nacimiento')
    expect(date).toHaveAttribute('max', today())
    fireEvent.change(date, { target: { value: addDays(today(), 1) } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Esa fecha aún no ha llegado')).toBeInTheDocument()
    expect((await ctx.services.store.get<'child'>(ctx.child.id))!.data.birthDate).toBe(ctx.child.data.birthDate)
  })

  it('con una foto a medio preparar no guarda y lo dice', async () => {
    const ctx = await testServices()
    renderScreen(<ProfileScreen />, ctx)
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Otro nombre' } })
    const spy = vi.spyOn(photos, 'isImporting').mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText(/^Aún se está preparando un archivo/)).toBeInTheDocument()
    expect((await ctx.services.store.get<'child'>(ctx.child.id))!.data.name).toBe(ctx.child.data.name)
    spy.mockRestore()
  })

  it('un peso mal escrito se dice y no borra la medida al nacer que había', async () => {
    const ctx = await testServices()
    const { store } = ctx.services
    await saveBirth(store, ctx.child, { date: ctx.child.data.birthDate, time: '', weight: '3,25', length: '49,5', head: '34', place: '', photo: [] })
    const child = (await store.get<'child'>(ctx.child.id))!
    const measures = async () => (await store.list<'measurement'>({ types: ['measurement'] })).map((m) => m.data.weightKg)
    renderScreen(<ProfileScreen />, { ...ctx, child })
    const save = screen.getByRole('button', { name: 'Guardar' })
    const weight = screen.getByLabelText(/^Peso al nacer/)
    fireEvent.change(weight, { target: { value: '3,2,5' } })
    fireEvent.click(save)
    expect(await screen.findByText('Hay una medida que no es un número')).toBeInTheDocument()
    fireEvent.change(weight, { target: { value: '35' } })
    fireEvent.click(save)
    expect(await screen.findByText(/^El peso no parece correcto/)).toBeInTheDocument()
    expect(await measures()).toEqual([3.25])
    fireEvent.change(weight, { target: { value: '3350' } })
    fireEvent.click(save)
    await waitFor(async () => expect(await measures()).toEqual([3.35]), { timeout: 5000 })
  })
})
