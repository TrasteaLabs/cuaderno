// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { changesSince } from '../../store/merge'
import { renderScreen, testServices } from '../../test/render'
import { EditorScreen } from './EditorScreen'
import { putDraft } from './handoff'

/**
 * Encargo 014 (Apuntar en Cristal 1.6): un solo «Guardar», el de la barra, destacado y siempre a la vista (la barra va
 * pegada arriba). Antes eran dos (003: el de abajo destacado y el de la barra en texto). Es el botón del formulario,
 * así que Intro en un campo también guarda.
 */
describe('El formulario: un solo «Guardar» (014)', () => {
  it('uno, en la barra, destacado y del formulario', async () => {
    const ctx = await testServices({ ageDays: 60 })
    renderScreen(<EditorScreen />, ctx, { params: { type: 'note' } })
    const saves = await screen.findAllByRole('button', { name: 'Guardar' })
    expect(saves).toHaveLength(1)
    expect(saves[0]).toHaveClass('topbar__save', 'btn--primary')
    expect(saves[0]).toHaveAttribute('type', 'submit')
    expect(saves[0].closest('.topbar')).not.toBeNull()
    expect((saves[0] as HTMLButtonElement).form).toBe(document.querySelector('form.editor'))
  })

  it('Intro en un campo guarda', async () => {
    const ctx = await testServices({ ageDays: 60 })
    renderScreen(<EditorScreen />, ctx, { params: { type: 'measurement' } })
    fireEvent.change(await screen.findByLabelText('Peso'), { target: { value: '5,2' } })
    fireEvent.submit(document.querySelector('form.editor')!)
    await screen.findByText('Guardado')
    expect((await changesSince(ctx.services.store)).records.filter((r) => r.type === 'measurement').length).toBeGreaterThan(0)
  })

  it('el de la barra se ve de 40 px; el cuerpo deja hueco al final', () => {
    const css = readFileSync(join(__dirname, '../../ui/app.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css.match(/(?:^|\})\s*\.topbar__save\s*\{([^}]*)\}/)?.[1]).toMatch(/min-height:\s*40px/)
    const rule = css.match(/(?:^|\})\s*\.editor\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toMatch(/padding-bottom:\s*var\(--s-\d+\)/)
  })
})

/**
 * 006 P4 (H5): con `?propuesta=<clave>`, el borrador inicial es el de la fila de la tarjeta y, al guardar con su
 * guardado de siempre, se avisa a quien lo dejó. No es un modo nuevo: el mismo formulario, el mismo «Guardar».
 */
describe('El formulario con ?propuesta= (006 P4)', () => {
  const draft = () => ({ type: 'note' as const, date: '2026-11-12', time: '10:00', data: { text: 'Ha conocido a su prima Lucía', files: [], letter: false, title: '' } })

  it('abre con el borrador de la fila, también en StrictMode (los efectos se montan dos veces)', async () => {
    const ctx = await testServices({ ageDays: 200 })
    const key = putDraft(draft())
    renderScreen(<EditorScreen />, ctx, { params: { type: 'note', propuesta: key }, strict: true })
    expect(await screen.findByDisplayValue('Ha conocido a su prima Lucía')).toBeInTheDocument()
  })

  it('una clave que no existe abre el formulario vacío, como siempre', async () => {
    const ctx = await testServices({ ageDays: 200 })
    renderScreen(<EditorScreen />, ctx, { params: { type: 'note', propuesta: 'no-existe' } })
    await screen.findAllByRole('button', { name: 'Guardar' })
    expect(screen.queryByDisplayValue('Ha conocido a su prima Lucía')).toBeNull()
  })

  it('guardar crea el registro con el guardado de siempre y avisa a la tarjeta con su id', async () => {
    const ctx = await testServices({ ageDays: 200 })
    const saved = vi.fn()
    const key = putDraft(draft(), saved)
    renderScreen(<EditorScreen />, ctx, { params: { type: 'note', propuesta: key } })
    await screen.findByDisplayValue('Ha conocido a su prima Lucía')
    fireEvent.click(document.querySelector<HTMLButtonElement>('.topbar__save')!)
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1))
    const notes = (await changesSince(ctx.services.store)).records.filter((r) => r.type === 'note')
    expect(notes).toHaveLength(1)
    expect(saved).toHaveBeenCalledWith(notes[0].id)
    expect(notes[0]).toMatchObject({ date: '2026-11-12', time: '10:00', data: { text: 'Ha conocido a su prima Lucía' } })
  })

  it('con la clave ya usada (volver con «adelante»), abre vacío y lo que se guarde no se le apunta a la tarjeta', async () => {
    const ctx = await testServices({ ageDays: 200 })
    const saved = vi.fn()
    const key = putDraft(draft(), saved)
    const first = renderScreen(<EditorScreen />, ctx, { params: { type: 'note', propuesta: key } })
    await screen.findByDisplayValue('Ha conocido a su prima Lucía')
    first.unmount()
    renderScreen(<EditorScreen />, ctx, { params: { type: 'note', propuesta: key } })
    await screen.findAllByRole('button', { name: 'Guardar' })
    expect(screen.queryByDisplayValue('Ha conocido a su prima Lucía')).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: /nota|texto|qué/i }), { target: { value: 'Otra cosa' } })
    fireEvent.click(document.querySelector<HTMLButtonElement>('.topbar__save')!)
    // El aviso «Guardado» sale después de avisar (o no) a la tarjeta: así el aserto no llega antes que `onSaved`.
    await screen.findByText('Guardado')
    expect((await changesSince(ctx.services.store)).records.filter((r) => r.type === 'note')).toHaveLength(1)
    expect(saved).not.toHaveBeenCalled()
  })

  it('cerrar sin guardar no escribe nada ni avisa', async () => {
    const ctx = await testServices({ ageDays: 200 })
    const before = await changesSince(ctx.services.store)
    const saved = vi.fn()
    const key = putDraft(draft(), saved)
    const r = renderScreen(<EditorScreen />, ctx, { params: { type: 'note', propuesta: key } })
    await screen.findByDisplayValue('Ha conocido a su prima Lucía')
    r.unmount()
    expect(await changesSince(ctx.services.store)).toEqual(before)
    expect(saved).not.toHaveBeenCalled()
  })
})

/**
 * Un vídeo grande tarda más de un minuto en prepararse: si se guardaba antes, el momento quedaba sin él y parecía
 * que no se había subido.
 */
describe('El formulario con un archivo a medio preparar', () => {
  it('no guarda y dice por qué; al terminar, guarda', async () => {
    const photos = await import('../../ui/photos')
    const spy = vi.spyOn(photos, 'isImporting').mockReturnValue(true)
    const ctx = await testServices({ ageDays: 60 })
    renderScreen(<EditorScreen />, ctx, { params: { type: 'measurement' } })
    fireEvent.change(await screen.findByLabelText('Peso'), { target: { value: '5,2' } })
    fireEvent.submit(document.querySelector('form.editor')!)
    expect(await screen.findByRole('alert')).toHaveTextContent('Aún se está preparando un archivo')
    expect((await changesSince(ctx.services.store)).records.filter((r) => r.type === 'measurement')).toHaveLength(0)
    spy.mockReturnValue(false)
    fireEvent.submit(document.querySelector('form.editor')!)
    await screen.findByText('Guardado')
    spy.mockRestore()
  })
})
