import { describe, expect, it, vi } from 'vitest'
import { bytesToBase64, capacitorFileStore } from './files'

const saved = vi.hoisted(() => new Map<string, string>())
// El plugin en el navegador: guarda el base64 y da como tamaño el de ese texto.
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA' },
  Filesystem: {
    async stat({ path }: { path: string }) {
      if (!saved.has(path)) throw new Error('No existe')
      return { size: saved.get(path)!.length }
    },
    async readFile({ path }: { path: string }) {
      if (!saved.has(path)) throw new Error('No existe')
      return { data: saved.get(path)! }
    },
  },
}))

describe('archivos en el navegador', () => {
  it('el tamaño es el de los bytes, no el del base64 guardado', async () => {
    saved.set('media/a.jpg', bytesToBase64(new Uint8Array(3000)))
    const files = capacitorFileStore()
    expect(await files.size('media/a.jpg')).toBe(3000)
    expect(await files.size('media/b.jpg')).toBeNull()
  })
})
