import { describe, expect, it, vi } from 'vitest'
import type { Draft } from '../../domain/draft'
import { onSaved, proposalPath, putDraft, takeDraft } from './handoff'

/**
 * 006 P4 (H5, plan › «Corregir»): la tarjeta deja el borrador de una fila y el formulario de siempre lo recoge como
 * borrador inicial; al guardar con su guardado de siempre, avisa a quien lo dejó. En memoria: nada se escribe aquí.
 */
const note = (text: string): Draft<'note'> => ({ type: 'note', date: '2026-11-12', time: '10:00', data: { text } as never })

describe('handoff (006 P4)', () => {
  it('putDraft da una clave y takeDraft devuelve el borrador una sola vez', () => {
    const key = putDraft(note('Ha conocido a su prima'))
    expect(typeof key).toBe('string')
    expect(takeDraft(key)).toMatchObject({ type: 'note', date: '2026-11-12', time: '10:00', data: { text: 'Ha conocido a su prima' } })
    expect(takeDraft(key)).toBeNull()
  })

  it('dos borradores, dos claves distintas', () => {
    const a = putDraft(note('a'))
    const b = putDraft(note('b'))
    expect(a).not.toBe(b)
    expect((takeDraft(b)?.data as { text: string }).text).toBe('b')
    expect((takeDraft(a)?.data as { text: string }).text).toBe('a')
  })

  it('lo que se cambie en el formulario no toca el borrador de la fila (es una copia)', () => {
    const d = note('original')
    const key = putDraft(d)
    const taken = takeDraft(key)!
    ;(taken.data as { text: string }).text = 'cambiado'
    expect((d.data as { text: string }).text).toBe('original')
  })

  it('onSaved avisa a quien lo dejó, con el id guardado, y solo una vez', () => {
    const saved = vi.fn()
    const key = putDraft(note('x'), saved)
    takeDraft(key)
    onSaved(key, 'id-1')
    expect(saved).toHaveBeenCalledExactlyOnceWith('id-1')
    onSaved(key, 'id-2')
    expect(saved).toHaveBeenCalledTimes(1)
  })

  it('una clave que no existe da null (el formulario abre vacío, como siempre) y onSaved no falla', () => {
    expect(takeDraft('no-existe')).toBeNull()
    expect(() => onSaved('no-existe', 'id')).not.toThrow()
  })

  it('proposalPath lleva al formulario de siempre de ese tipo con la clave (sin ruta nueva)', () => {
    expect(proposalPath('food_try', 'p7')).toBe('/nuevo/food_try?propuesta=p7')
  })
})
