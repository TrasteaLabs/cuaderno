// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { artPhoto } from './art'

/**
 * La «foto» de ejemplo se saca con `toDataURL` (síncrono) y no con `canvas.toBlob`: en el hilo principal del móvil de pruebas
 * `toBlob` tarda de 2 a 9 s por foto (009, P4: la siembra del cuaderno de prueba no llegaba a Hoy en minutos).
 */
describe('artPhoto', () => {
  afterEach(() => vi.restoreAllMocks())

  function stubCanvas() {
    const ctx = new Proxy({}, { get: () => () => undefined, set: () => true })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(() => undefined) // nunca contesta
    const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,/9j/4AAQSkZJRg==')
    HTMLImageElement.prototype.decode = () => Promise.resolve()
    URL.createObjectURL = vi.fn(() => 'blob:x')
    return { toBlob, toDataURL }
  }

  it('devuelve un JPEG sin pasar por canvas.toBlob', async () => {
    const { toBlob, toDataURL } = stubCanvas()
    const blob = await Promise.race([artPhoto({ art: 'primerosDias' }), new Promise<'colgada'>((r) => setTimeout(() => r('colgada'), 1000))])
    expect(blob).not.toBe('colgada')
    expect(blob).toBeInstanceOf(Blob)
    expect((blob as Blob).type).toBe('image/jpeg')
    expect((blob as Blob).size).toBe(atob('/9j/4AAQSkZJRg==').length)
    expect(toDataURL).toHaveBeenCalledWith('image/jpeg', 0.86)
    expect(toBlob).not.toHaveBeenCalled()
  })

  it('si el lienzo no se puede codificar (data:,), devuelve null y no un archivo vacío', async () => {
    stubCanvas().toDataURL.mockReturnValue('data:,')
    expect(await artPhoto({ art: 'primerosDias' })).toBeNull()
  })

  it('sin lienzo devuelve null', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(await artPhoto({ art: 'primerosDias' })).toBeNull()
  })
})
