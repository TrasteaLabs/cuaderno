// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BirthSheet } from './BirthSheet'
import { addDays, today } from '../../domain/dates'
import { renderScreen, testServices } from '../../test/render'

const WAIT = { timeout: 5000 }

async function open() {
  const ctx = await testServices({ ageDays: -5, born: false })
  const onClose = vi.fn()
  renderScreen(<BirthSheet open onClose={onClose} />, ctx)
  const save = await screen.findByRole('button', { name: 'Guardar el nacimiento' }, WAIT)
  const child = async () => (await ctx.services.store.get<'child'>(ctx.child.id))!.data
  return { ...ctx, save, onClose, child }
}

describe('«Ha nacido»', { timeout: 20_000 }, () => {
  it('no admite una fecha que aún no ha llegado', async () => {
    const { save, child } = await open()
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: addDays(today(), 1) } })
    expect(save).toBeDisabled()
    expect(screen.getByText('Aún no ha llegado')).toBeInTheDocument()
    expect((await child()).born).toBe(false)
  })

  it('con su foto a medio preparar no guarda y lo dice; al terminar, guarda con ella', async () => {
    const { save, services, child, onClose } = await open()
    let ready!: () => void
    const write = services.files.writeBlob.bind(services.files)
    const wait = new Promise<void>((r) => (ready = r))
    services.files.writeBlob = async (...a) => (await wait, write(...a))
    fireEvent.change(document.querySelector('input[type=file][multiple]')!, { target: { files: [new File(['x'], 'foto.gif', { type: 'image/gif' })] } })
    fireEvent.click(save)
    expect(await screen.findByText(/^Aún se está preparando un archivo/, {}, WAIT)).toBeInTheDocument()
    expect((await child()).born).toBe(false)
    act(() => ready())
    await waitFor(() => expect(document.querySelectorAll('.attach-grid__item:not(.skeleton)')).toHaveLength(1), WAIT)
    fireEvent.click(save)
    await waitFor(() => expect(onClose).toHaveBeenCalled(), WAIT)
    expect((await child()).birthPhotoFileId).toBeTruthy()
  })

  it('unas medidas que no pueden ser se dicen y no se guardan', async () => {
    const { save, child } = await open()
    fireEvent.change(screen.getByLabelText(/^Peso/), { target: { value: '35' } })
    fireEvent.click(save)
    expect(await screen.findByText(/^El peso no parece correcto/, {}, WAIT)).toBeInTheDocument()
    expect((await child()).born).toBe(false)
  })
})
