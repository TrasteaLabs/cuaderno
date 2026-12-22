// @vitest-environment jsdom
/** Un vídeo que el WebView no sabe abrir (algunos 4K): en el móvil entra como mucho su primer minuto. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStore } from '../test/memoryStore'
import { memoryFileStore } from './files'
import { importFile, remakeVideo } from './media'

const native = vi.hoisted(() => ({ transcodeVideo: vi.fn() }))
vi.mock('../native/media', () => ({ hasNativeMedia: () => true, pickedUri: async () => null, heicToJpeg: vi.fn(), transcodeVideo: native.transcodeVideo }))

const movie = () => new File([new Uint8Array(10)], 'paseo.mp4', { type: 'video/mp4' })
async function setup() {
  const files = memoryFileStore()
  files.nativeUri = async (p) => `file:///${p}`
  return { store: await memoryStore(), files }
}

describe('Un vídeo que no se puede abrir', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }))
    // jsdom no carga vídeos: contesta como el WebView con uno que no sabe leer.
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLMediaElement) {
      setTimeout(() => this.onerror?.(new Event('error')))
    })
    native.transcodeVideo.mockReset().mockResolvedValue({ size: 5, width: 10, height: 10, thumb: true })
  })

  it('al añadirlo se pide como mucho un minuto; uno ya guardado se rehace entero', async () => {
    const { store, files } = await setup()
    const f = await importFile(store, files, movie())
    expect(native.transcodeVideo.mock.calls[0][0]).toMatchObject({ maxMs: 60_000 })
    await remakeVideo(store, files, f, null)
    expect(native.transcodeVideo.mock.calls[1][0]).not.toHaveProperty('maxMs')
  })

  it('largo y sin poder recortarlo, no entra entero; uno corto, sí', async () => {
    const { store, files } = await setup()
    native.transcodeVideo.mockRejectedValue(Object.assign(new Error('no'), { code: 'LARGO' }))
    await expect(importFile(store, files, movie())).rejects.toThrow('No se pudo recortar el vídeo')
    native.transcodeVideo.mockRejectedValue(new Error('no'))
    expect((await importFile(store, files, movie())).size).toBe(10)
  })
})
