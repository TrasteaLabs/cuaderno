import { describe, expect, it } from 'vitest'
import { writeBlobFast, type ByteChannel, type ByteWriter } from './files'

/**
 * La copia rápida de Android: un archivo grande va en bytes por su canal y no en base64 por el puente. Aquí, con un
 * móvil de mentira: llega entero y en orden, dos a la vez no se mezclan y, si algo falla, no queda nada a medias.
 */
function phone(opts: { failAt?: number; silent?: boolean } = {}) {
  const files = new Map<string, number[]>()
  const log: string[] = []
  let open: string | null = null
  let chunks = 0
  const channel: ByteChannel = {
    onmessage: null,
    postMessage(bytes) {
      if (opts.silent) return
      const mine = channel.onmessage
      chunks++
      queueMicrotask(() => {
        if (!open || chunks === opts.failAt) return mine?.({ data: 'error:sin sitio' })
        files.get(open)!.push(...new Uint8Array(bytes))
        mine?.({ data: `ok:${files.get(open)!.length}` })
      })
    },
  }
  const writer: ByteWriter = {
    async beginWrite({ path }) {
      log.push(`begin ${path}`)
      open = path
      files.set(path, [])
    },
    async endWrite({ size, abort }) {
      log.push(abort ? 'abort' : `end ${size}`)
      if (abort) {
        if (open) files.delete(open)
      } else if (!open || files.get(open)!.length !== size) throw new Error('incompleto')
      open = null
    },
  }
  return { channel, writer, files, log }
}

const blobOf = (n: number, from = 0) => new Blob([Uint8Array.from({ length: n }, (_, i) => (i + from) % 251)])

describe('writeBlobFast', () => {
  it('llega entero y en orden, por trozos, y cuenta el avance hasta 1', async () => {
    const p = phone()
    const seen: number[] = []
    await writeBlobFast(p.channel, p.writer, 'tmp/a.mp4', blobOf(1000), (d) => seen.push(d), 300)
    expect(p.files.get('tmp/a.mp4')).toEqual([...new Uint8Array(await blobOf(1000).arrayBuffer())])
    expect(seen).toEqual([0.3, 0.6, 0.9, 1])
    expect(p.log).toEqual(['begin tmp/a.mp4', 'end 1000'])
    expect(p.channel.onmessage).toBeNull()
  })

  it('dos a la vez van uno detrás de otro, sin mezclarse', async () => {
    const p = phone()
    await Promise.all([writeBlobFast(p.channel, p.writer, 'a', blobOf(700), undefined, 300), writeBlobFast(p.channel, p.writer, 'b', blobOf(500, 7), undefined, 300)])
    expect(p.log).toEqual(['begin a', 'end 700', 'begin b', 'end 500'])
    expect(p.files.get('b')).toEqual([...new Uint8Array(await blobOf(500, 7).arrayBuffer())])
  })

  it('si el móvil dice que no, no queda nada a medias y lanza el error; el siguiente entra', async () => {
    const p = phone({ failAt: 2 })
    await expect(writeBlobFast(p.channel, p.writer, 'a', blobOf(700), undefined, 300)).rejects.toThrow('sin sitio')
    expect(p.files.has('a')).toBe(false)
    expect(p.log).toEqual(['begin a', 'abort'])
    await writeBlobFast(p.channel, p.writer, 'b', blobOf(100), undefined, 300)
    expect(p.files.get('b')).toHaveLength(100)
  })

  it('si el móvil no contesta, se da por perdido', async () => {
    const p = phone({ silent: true })
    await expect(writeBlobFast(p.channel, p.writer, 'a', blobOf(10), undefined, 300, 20)).rejects.toThrow('no contesta')
    expect(p.log).toEqual(['begin a', 'abort'])
  })
})
