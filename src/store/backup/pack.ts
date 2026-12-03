/**
 * Contenido (en claro) de una copia: una secuencia de entradas, pensada para leerse y
 * escribirse en streaming, sin límites de 4 GB:
 *   "CDPK" | entradas… | 0
 *   entrada = tipo u8 (1 = manifiesto JSON, 2 = archivo) | largo del nombre u16 | nombre UTF-8
 *             | tamaño (u32 alto, u32 bajo) | bytes
 */

const PACK_MAGIC = new TextEncoder().encode('CDPK')
export const ENTRY_MANIFEST = 1
export const ENTRY_FILE = 2

export interface PackSink {
  write(data: Uint8Array): Promise<void>
}

export async function writePackStart(sink: PackSink) {
  await sink.write(PACK_MAGIC)
}

export async function writePackEntry(sink: PackSink, type: number, name: string, bytes: Uint8Array) {
  const nameBytes = new TextEncoder().encode(name)
  const head = new Uint8Array(1 + 2 + nameBytes.length + 8)
  const dv = new DataView(head.buffer)
  head[0] = type
  dv.setUint16(1, nameBytes.length)
  head.set(nameBytes, 3)
  const size = bytes.length
  dv.setUint32(3 + nameBytes.length, Math.floor(size / 2 ** 32))
  dv.setUint32(7 + nameBytes.length, size >>> 0)
  await sink.write(head)
  await sink.write(bytes)
}

export async function writePackEnd(sink: PackSink) {
  await sink.write(new Uint8Array([0]))
}

/** Lee exactamente n bytes de una secuencia de trozos. */
class ByteQueue {
  private chunks: Uint8Array[] = []
  private size = 0
  private readonly it: AsyncIterator<Uint8Array>

  constructor(it: AsyncIterator<Uint8Array>) {
    this.it = it
  }

  async take(n: number): Promise<Uint8Array> {
    while (this.size < n) {
      const next = await this.it.next()
      if (next.done) throw new Error('Copia incompleta')
      this.chunks.push(next.value)
      this.size += next.value.length
    }
    const out = new Uint8Array(n)
    let off = 0
    while (off < n) {
      const c = this.chunks[0]
      const k = Math.min(c.length, n - off)
      out.set(c.subarray(0, k), off)
      off += k
      if (k === c.length) this.chunks.shift()
      else this.chunks[0] = c.subarray(k)
    }
    this.size -= n
    return out
  }
}

export interface PackEntry {
  type: number
  name: string
  bytes: Uint8Array
}

export async function* readPack(plain: AsyncIterable<Uint8Array>): AsyncGenerator<PackEntry> {
  const q = new ByteQueue(plain[Symbol.asyncIterator]())
  const magic = await q.take(4)
  if (!PACK_MAGIC.every((b, i) => magic[i] === b)) throw new Error('Contenido de copia no reconocido')
  for (;;) {
    const type = (await q.take(1))[0]
    if (type === 0) return
    const nameLen = new DataView((await q.take(2)).buffer).getUint16(0)
    const name = new TextDecoder().decode(await q.take(nameLen))
    const sizeBytes = await q.take(8)
    const dv = new DataView(sizeBytes.buffer)
    const size = dv.getUint32(0) * 2 ** 32 + dv.getUint32(4)
    yield { type, name, bytes: await q.take(size) }
  }
}
