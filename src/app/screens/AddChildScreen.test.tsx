// @vitest-environment jsdom
/**
 * Añadir otro hijo (017): el nuevo nace con lo suyo y nada del primero cambia; también uno sin nacer, gemelos y el tope
 * de hijos por cuaderno.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AddChildScreen } from './AddChildScreen'
import { renderScreen } from '../../test/render'
import { twoSiblings } from '../../test/siblings'
import { MAX_CHILDREN } from '../child'
import { handleBack, hasUnsaved } from '../../ui/back'
import type { Entry } from '../../domain/types'
import type { Store } from '../../store/records'

const WAIT = { timeout: 5000 }

/** Todo lo del cuaderno salvo los niños nuevos, tal cual (registro entero). */
async function snapshot(store: Store, skip: Set<string> = new Set()) {
  const all = await store.list({ includeDeleted: true })
  return all.filter((e: Entry) => !skip.has(e.id) && !skip.has(e.childId ?? '')).sort((a, b) => (a.id < b.id ? -1 : 1))
}

async function fill(born: 'Sí' | 'Todavía no', name: string, sex: RegExp, date = '2026-11-01') {
  fireEvent.change(screen.getByLabelText('¿Cómo se llama?'), { target: { value: name } })
  fireEvent.click(screen.getByRole('radio', { name: born }))
  fireEvent.click(screen.getByRole('radio', { name: sex }))
  fireEvent.change(screen.getByLabelText(born === 'Sí' ? 'Fecha de nacimiento' : 'Fecha prevista de parto'), { target: { value: date } })
}

const children = async (store: Store) => store.list<'child'>({ types: ['child'] })

describe('Añadir otro hijo', { timeout: 30_000 }, () => {
  it('uno nacido: nace con lo suyo y lo de los otros no cambia', async () => {
    const ctx = await twoSiblings()
    const store = ctx.services.store
    const before = await snapshot(store)
    renderScreen(<AddChildScreen />, { services: ctx.services, child: ctx.a })
    await screen.findByLabelText('¿Cómo se llama?')
    await fill('Sí', 'Marta', /^Niña$/)
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }))
    await waitFor(async () => expect((await children(store)).length).toBe(3), WAIT)
    const added = (await children(store)).find((c) => c.data.name === 'Marta')!
    expect(added.childId).toBe(added.id)
    expect(added.data).toMatchObject({ sex: 'f', born: true, birthDate: '2026-11-01' })
    expect(await snapshot(store, new Set([added.id]))).toEqual(before)
  })

  it('hereda dónde viven sus hermanos, sin preguntarlo (018)', async () => {
    const ctx = await twoSiblings()
    const store = ctx.services.store
    for (const c of [ctx.a, ctx.b]) await store.update<'child'>(c.id, { data: { ...c.data, vaccinePlan: 'cataluna' } })
    renderScreen(<AddChildScreen />, { services: ctx.services, child: ctx.a })
    await fill('Sí', 'Marta', /^Niña$/)
    expect(screen.queryByLabelText(/¿Dónde vivís?/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }))
    await waitFor(async () => expect((await children(store)).length).toBe(3), WAIT)
    expect((await children(store)).find((c) => c.data.name === 'Marta')!.data.vaccinePlan).toBe('cataluna')
  })

  it('con algo escrito, pregunta antes de salir; vacío o ya añadido, no', async () => {
    const ctx = await twoSiblings()
    renderScreen(<AddChildScreen />, { services: ctx.services, child: ctx.a })
    await screen.findByLabelText('¿Cómo se llama?')
    expect(hasUnsaved(true)).toBe(false)
    await fill('Sí', 'Marta', /^Niña$/)
    expect(hasUnsaved(true)).toBe(true)
    act(() => void handleBack())
    fireEvent.click(await screen.findByRole('button', { name: 'Seguir editando' }))
    expect(screen.getByLabelText('¿Cómo se llama?')).toHaveValue('Marta')
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }))
    await waitFor(async () => expect((await children(ctx.services.store)).length).toBe(3), WAIT)
    await waitFor(() => expect(hasUnsaved(true)).toBe(false), WAIT)
  })

  it('uno sin nacer', async () => {
    const ctx = await twoSiblings()
    renderScreen(<AddChildScreen />, { services: ctx.services, child: ctx.a })
    await fill('Todavía no', 'Pequeño', /Aún no lo sabemos/, '2027-03-01')
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }))
    await waitFor(async () => expect((await children(ctx.services.store)).length).toBe(3), WAIT)
    const added = (await children(ctx.services.store)).find((c) => c.data.name === 'Pequeño')!
    expect(added.data).toMatchObject({ sex: null, born: false, birthDate: '2027-03-01' })
  })

  it('gemelos: dos, del mismo día, cada uno con su nombre y su sexo', async () => {
    const ctx = await twoSiblings()
    renderScreen(<AddChildScreen />, { services: ctx.services, child: ctx.a })
    await fill('Sí', 'Leo', /^Niño$/)
    fireEvent.click(screen.getByRole('radio', { name: 'Sí, dos' }))
    const add = screen.getByRole('button', { name: 'Añadir' })
    // Sin el segundo nombre ni su sexo, no se puede.
    expect(add).toBeDisabled()
    fireEvent.change(screen.getByLabelText('¿Cómo se llama el otro?'), { target: { value: 'Vera' } })
    fireEvent.click(screen.getAllByRole('radio', { name: /^Niña$/ })[1])
    expect(add).toBeEnabled()
    fireEvent.click(add)
    await waitFor(async () => expect((await children(ctx.services.store)).length).toBe(4), WAIT)
    const all = await children(ctx.services.store)
    const leo = all.find((c) => c.data.name === 'Leo')!
    const vera = all.find((c) => c.data.name === 'Vera')!
    expect([leo.data.sex, vera.data.sex]).toEqual(['m', 'f'])
    expect(leo.data.birthDate).toBe(vera.data.birthDate)
    expect(leo.id).not.toBe(vera.id)
  })

  it(`con ${MAX_CHILDREN} hijos no se añade ninguno más, y con uno menos, no caben gemelos`, async () => {
    const ctx = await twoSiblings()
    const store = ctx.services.store
    for (let i = 2; i < MAX_CHILDREN - 1; i++) {
      const id = crypto.randomUUID()
      await store.create({ id, type: 'child', childId: id, date: '2025-01-01', data: { name: `Hijo ${i}`, sex: 'm', born: true, birthDate: '2025-01-01', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    }
    const r = renderScreen(<AddChildScreen />, { services: ctx.services, child: ctx.a })
    await fill('Sí', 'Leo', /^Niño$/)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Añadir' })).toBeEnabled(), WAIT)
    fireEvent.click(screen.getByRole('radio', { name: 'Sí, dos' }))
    fireEvent.change(screen.getByLabelText('¿Cómo se llama el otro?'), { target: { value: 'Vera' } })
    fireEvent.click(screen.getAllByRole('radio', { name: /^Niña$/ })[1])
    expect(screen.getByRole('button', { name: 'Añadir' })).toBeDisabled()
    expect(screen.getByRole('note').textContent).toMatch(/Solo se puede añadir uno más/)
    r.unmount()

    const id = crypto.randomUUID()
    await store.create({ id, type: 'child', childId: id, date: '2025-01-01', data: { name: 'El último', sex: 'm', born: true, birthDate: '2025-01-01', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    expect((await children(store)).length).toBe(MAX_CHILDREN)
    renderScreen(<AddChildScreen />, { services: ctx.services, child: ctx.a })
    // Lleno: solo lo dice, sin un formulario que no se puede enviar.
    await waitFor(() => expect(screen.getByRole('note').textContent).toMatch('El cuaderno ya tiene el máximo de hijos'), WAIT)
    expect(screen.queryByRole('button', { name: 'Añadir' })).toBeNull()
  })
  it('si falla a medias, reintentar no lo añade dos veces', async () => {
    const ctx = await twoSiblings()
    const store = ctx.services.store
    // El niño se escribe y lo de su nacimiento falla la primera vez.
    const orig = store.get.bind(store)
    let failed = false
    const get = vi.spyOn(store, 'get').mockImplementation((async (id: string) => {
      const e = await orig(id)
      if (!failed && e?.type === 'child' && (e as Entry<'child'>).data.name === 'Marta') {
        failed = true
        throw new Error('sin disco')
      }
      return e
    }) as typeof store.get)
    renderScreen(<AddChildScreen />, { services: ctx.services, child: ctx.a })
    await screen.findByLabelText('¿Cómo se llama?')
    await fill('Sí', 'Marta', /^Niña$/)
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }))
    await screen.findByText('No se ha guardado.', undefined, WAIT)
    expect((await children(store)).length).toBe(3)
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }))
    await waitFor(() => expect(screen.queryByText('No se ha guardado.')).toBeNull(), WAIT)
    await waitFor(async () => expect(get.mock.calls.length).toBeGreaterThan(1), WAIT)
    expect((await children(store)).filter((c) => c.data.name === 'Marta')).toHaveLength(1)
  })
})
