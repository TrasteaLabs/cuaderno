// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeRecognizer, overrideRecognizer, type FakeDictation } from '../../native/voice'
import { useDictation } from './useDictation'

/**
 * 006 P5 · H10: el estado del dictado con el reconocedor de mentira. Lo dicho cae en el campo (parcial y final) y
 * **nunca se envía solo**: el hook no sabe enviar, y quien envía (el `ask` espiado) no se llama. Parar con el botón,
 * callarse, cancelar y un corte dejan lo reconocido. Sin conexión funciona igual: no hay `fetch`.
 */
afterEach(() => {
  overrideRecognizer(null)
  vi.restoreAllMocks()
})

async function setup(script: FakeDictation) {
  const fake = fakeRecognizer({ stepMs: 1, ...script })
  overrideRecognizer(fake)
  const ask = vi.fn()
  const fetchSpy = vi.spyOn(globalThis, 'fetch')
  const texts: [string, boolean][] = []
  const onFailed = vi.fn()
  const h = renderHook(() => useDictation({ onText: (t, partial) => texts.push([t, partial]), onFailed }))
  await waitFor(() => expect(h.result.current.state).not.toBe('unsupported'))
  return { fake, ask, fetchSpy, texts, onFailed, h }
}
const pause = (ms = 30) => act(() => new Promise((r) => setTimeout(r, ms)))

describe('useDictation (H10)', () => {
  it('parcial y final caen en el campo y no se envía', async () => {
    const { h, texts, ask, fake } = await setup({ availability: { state: 'ready' }, words: ['ha', 'dormido', 'dos', 'horas'] })
    expect(h.result.current.state).toBe('idle')
    expect(fake.calls).toEqual(['availability'])
    await act(() => h.result.current.start(''))
    expect(h.result.current.state).toBe('listening')
    await pause()
    expect(texts.at(-1)).toEqual(['ha dormido dos horas', true])
    expect(h.result.current.partial).toBe(true)
    await act(() => h.result.current.stop())
    expect(h.result.current.state).toBe('idle')
    expect(texts.at(-1)).toEqual(['ha dormido dos horas', false])
    expect(h.result.current.text).toBe('ha dormido dos horas')
    expect(h.result.current.partial).toBe(false)
    expect(ask).not.toHaveBeenCalled()
  })

  it('lo dictado se suma a lo que ya había escrito en el campo', async () => {
    const { h, texts } = await setup({ availability: { state: 'ready' }, words: ['plátano'], end: 'final' })
    await act(() => h.result.current.start('Hoy ha comido'))
    await pause()
    expect(texts.at(-1)).toEqual(['Hoy ha comido plátano', false])
    expect(h.result.current.state).toBe('idle')
  })

  it('callarse (no_speech) deja el texto y vuelve a reposo sin aviso', async () => {
    const { h, texts, onFailed } = await setup({ availability: { state: 'ready' }, words: [], end: 'no_speech' })
    await act(() => h.result.current.start('lo que había'))
    await pause()
    expect(h.result.current.state).toBe('idle')
    expect(texts.at(-1) ?? ['lo que había']).toEqual(expect.arrayContaining(['lo que había']))
    expect(onFailed).not.toHaveBeenCalled()
  })

  it('cancelado: vuelve a reposo y lo reconocido hasta ahí se queda', async () => {
    const { h, texts, ask } = await setup({ availability: { state: 'ready' }, words: ['se', 'ha', 'reído'] })
    await act(() => h.result.current.start(''))
    await pause()
    await act(() => h.result.current.cancel())
    expect(h.result.current.state).toBe('idle')
    expect(texts.at(-1)?.[0]).toBe('se ha reído')
    expect(ask).not.toHaveBeenCalled()
  })

  it('un corte (pausa de la app: una llamada, bloquear) deja lo reconocido', async () => {
    const { h, texts, fake } = await setup({ availability: { state: 'ready' }, words: ['pesa', 'ocho', 'kilos'] })
    await act(() => h.result.current.start(''))
    await pause()
    await act(async () => fake.interrupt())
    expect(h.result.current.state).toBe('idle')
    expect(texts.at(-1)).toEqual(['pesa ocho kilos', false])
  })

  it('sin conexión funciona igual: ninguna llamada a fetch', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const { h, fetchSpy, texts } = await setup({ availability: { state: 'ready' }, words: ['agua'], end: 'final' })
    await act(() => h.result.current.start(''))
    await pause()
    expect(texts.at(-1)).toEqual(['agua', false])
    expect(fetchSpy).not.toHaveBeenCalled()
    online.mockRestore()
  })

  it('sin permiso: no_permission, y el campo sigue como estaba', async () => {
    const { h, texts } = await setup({ availability: { state: 'ready' }, permission: 'denied' })
    await act(() => h.result.current.start('escrito a mano'))
    await pause()
    expect(h.result.current.state).toBe('no_permission')
    expect(texts.every(([t]) => t === 'escrito a mano')).toBe(true)
  })

  it('sin idioma al empezar (Android 12): pasa a no_language', async () => {
    const { h } = await setup({ availability: { state: 'ready' }, startError: 'no_language' })
    await act(() => h.result.current.start(''))
    await pause()
    expect(h.result.current.state).toBe('no_language')
  })

  it('un fallo del reconocedor avisa una vez y vuelve a reposo', async () => {
    const { h, onFailed } = await setup({ availability: { state: 'ready' }, words: ['hola'], end: 'failed' })
    await act(() => h.result.current.start(''))
    await pause()
    expect(h.result.current.state).toBe('idle')
    expect(onFailed).toHaveBeenCalledTimes(1)
  })

  it('con unsupported o sin idioma, no se puede dictar', async () => {
    const fake = fakeRecognizer({ availability: { state: 'unsupported' } })
    overrideRecognizer(fake)
    const a = renderHook(() => useDictation({ onText: () => {} }))
    await pause()
    expect(a.result.current.state).toBe('unsupported')
    overrideRecognizer(fakeRecognizer({ availability: { state: 'no_language', canDownload: false } }))
    const b = renderHook(() => useDictation({ onText: () => {} }))
    await waitFor(() => expect(b.result.current.state).toBe('no_language'))
  })

  it('al desmontar mientras escucha, cancela el reconocedor', async () => {
    const { h, fake } = await setup({ availability: { state: 'ready' }, words: ['hola'] })
    await act(() => h.result.current.start(''))
    h.unmount()
    expect(fake.calls).toContain('cancel')
  })
})
