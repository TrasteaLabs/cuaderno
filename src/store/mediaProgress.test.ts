import { describe, expect, it } from 'vitest'
import { memoryFileStore } from './files'
import { COPY_SHARE, videoProgress } from './media'

/**
 * Un vídeo grande tardaba más de un minuto en copiarse a la app con el cuadro gris y sin cifra: parecía que no se
 * subía. La copia y la conversión se cuentan seguidas, de 0 a 100.
 */
describe('El avance de un vídeo', () => {
  it('la copia va de 0 a su parte y la conversión, de ahí a 100, sin volver atrás', () => {
    const seen: number[] = []
    const p = videoProgress((n) => seen.push(n))
    p.copy!(0)
    p.copy!(0.5)
    p.copy!(1)
    p.convert!(0)
    p.convert!(50)
    p.convert!(100)
    expect(seen[0]).toBe(0)
    expect(seen[2]).toBe(COPY_SHARE)
    expect(seen[3]).toBe(COPY_SHARE)
    expect(seen.at(-1)).toBe(100)
    expect([...seen].sort((a, b) => a - b)).toEqual(seen)
  })

  it('sin quien escuche, nada', () => {
    expect(videoProgress(undefined)).toEqual({ copy: undefined, convert: undefined })
  })

  it('escribir un archivo avisa al terminar', async () => {
    const files = memoryFileStore()
    const seen: number[] = []
    await files.writeBlob('tmp/a.mp4', new Blob([new Uint8Array(10)]), (d) => seen.push(d))
    expect(seen.at(-1)).toBe(1)
  })
})
