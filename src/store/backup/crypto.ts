/**
 * Cifrado de copias y paquetes: AES-256-GCM por bloques (streaming), clave derivada de la frase
 * de paso familiar con PBKDF2-SHA256.
 *
 * Formato:
 *   cabecera (37 bytes): "CUADERN1" | versión (1) | iteraciones u32 BE | sal (16) | prefijo de nonce (8)
 *   bloques: cifrado de hasta CHUNK bytes + etiqueta GCM (16)
 * Nonce de cada bloque = prefijo (8) | contador u32 BE. El dato adicional (AAD) marca si es el
 * último bloque: así se detecta un archivo truncado o con bloques reordenados.
 */

export const MAGIC = new TextEncoder().encode('CUADERN1')
export const FORMAT_VERSION = 1
export const HEADER_LEN = 8 + 1 + 4 + 16 + 8
export const CHUNK = 1024 * 1024
export const TAG = 16
export const DEFAULT_ITERATIONS = 600_000

const AAD_MORE = new Uint8Array([0])
const AAD_LAST = new Uint8Array([1])

export interface Header {
  version: number
  iterations: number
  salt: Uint8Array
  noncePrefix: Uint8Array
}

export function encodeHeader(h: Header): Uint8Array {
  const out = new Uint8Array(HEADER_LEN)
  out.set(MAGIC, 0)
  out[8] = h.version
  new DataView(out.buffer).setUint32(9, h.iterations)
  out.set(h.salt, 13)
  out.set(h.noncePrefix, 29)
  return out
}

export function decodeHeader(bytes: Uint8Array): Header {
  if (bytes.length < HEADER_LEN || !MAGIC.every((b, i) => bytes[i] === b)) throw new BackupError('formato', 'No es una copia del Cuaderno')
  const version = bytes[8]
  if (version > FORMAT_VERSION) throw new BackupError('version', 'La copia es de una versión más nueva de la app: actualizad Cuaderno en este móvil')
  return {
    version,
    iterations: new DataView(bytes.buffer, bytes.byteOffset).getUint32(9),
    salt: bytes.slice(13, 29),
    noncePrefix: bytes.slice(29, 37),
  }
}

export class BackupError extends Error {
  readonly code: 'formato' | 'version' | 'clave' | 'danado'
  constructor(code: BackupError['code'], message: string) {
    super(message)
    this.code = code
  }
}

/**
 * Cabecera nueva. La sincronización (D39) pasa siempre la misma sal (la de su carpeta): así la clave
 * se deriva una sola vez para miles de archivos, y cada uno sigue abriéndose solo con la frase.
 */
export function newHeader(iterations = DEFAULT_ITERATIONS, salt?: Uint8Array): Header {
  return { version: FORMAT_VERSION, iterations, salt: salt ?? crypto.getRandomValues(new Uint8Array(16)), noncePrefix: crypto.getRandomValues(new Uint8Array(8)) }
}

/** Claves ya derivadas, por frase, sal e iteraciones: PBKDF2 tarda casi un segundo en el móvil. */
const keyCache = new Map<string, Promise<CryptoKey>>()

export function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const id = `${iterations}:${Array.from(salt).join(',')}:${passphrase.normalize('NFC')}`
  let key = keyCache.get(id)
  if (!key) {
    key = (async () => {
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey'])
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    })()
    key.catch(() => keyCache.delete(id))
    // Pocas a la vez: solo hacen falta la de las copias y la de la carpeta de Drive.
    if (keyCache.size > 8) keyCache.delete(keyCache.keys().next().value!)
    keyCache.set(id, key)
  }
  return key
}

function nonce(prefix: Uint8Array, counter: number): Uint8Array {
  const n = new Uint8Array(12)
  n.set(prefix, 0)
  new DataView(n.buffer).setUint32(8, counter)
  return n
}

/** Escritor cifrado: acumula texto plano y emite bloques cifrados al `sink`. */
export class EncryptedWriter {
  private buf = new Uint8Array(CHUNK)
  private len = 0
  private counter = 0
  private readonly key: CryptoKey
  private readonly header: Header
  private readonly sink: (bytes: Uint8Array) => Promise<void>

  constructor(key: CryptoKey, header: Header, sink: (bytes: Uint8Array) => Promise<void>) {
    this.key = key
    this.header = header
    this.sink = sink
  }

  async start() {
    await this.sink(encodeHeader(this.header))
  }

  async write(data: Uint8Array) {
    let off = 0
    while (off < data.length) {
      // Un bloque lleno se cifra solo cuando llegan más datos: así el último siempre lleva la marca final.
      if (this.len === CHUNK) await this.flush(false)
      const n = Math.min(CHUNK - this.len, data.length - off)
      this.buf.set(data.subarray(off, off + n), this.len)
      this.len += n
      off += n
    }
  }

  async finish() {
    await this.flush(true)
  }

  private async flush(last: boolean) {
    const plain = this.buf.slice(0, this.len)
    const iv = nonce(this.header.noncePrefix, this.counter++)
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: last ? AAD_LAST : AAD_MORE }, this.key, plain)
    this.len = 0
    await this.sink(new Uint8Array(ct))
  }
}

/** Origen de bytes con acceso por rangos (un File/Blob lee del disco sin cargarlo entero). */
export interface ByteSource {
  size: number
  read(offset: number, length: number): Promise<Uint8Array>
}

export function blobSource(blob: Blob): ByteSource {
  return {
    size: blob.size,
    async read(offset, length) {
      return new Uint8Array(await blob.slice(offset, offset + length).arrayBuffer())
    },
  }
}

export function bytesSource(bytes: Uint8Array): ByteSource {
  return { size: bytes.length, read: async (o, l) => bytes.subarray(o, o + l) }
}

/** Lector cifrado: descifra bloque a bloque y entrega texto plano en orden. */
export async function* decryptStream(src: ByteSource, passphrase: string): AsyncGenerator<Uint8Array> {
  const header = decodeHeader(await src.read(0, HEADER_LEN))
  const key = await deriveKey(passphrase, header.salt, header.iterations)
  let pos = HEADER_LEN
  let counter = 0
  if (pos >= src.size) throw new BackupError('danado', 'La copia está vacía o incompleta')
  while (pos < src.size) {
    const len = Math.min(CHUNK + TAG, src.size - pos)
    const last = pos + len >= src.size
    const ct = await src.read(pos, len)
    let plain: ArrayBuffer
    try {
      plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce(header.noncePrefix, counter) as BufferSource, additionalData: last ? AAD_LAST : AAD_MORE }, key, ct as BufferSource)
    } catch {
      throw counter === 0 ? new BackupError('clave', 'La frase de paso no es correcta') : new BackupError('danado', 'La copia está dañada o incompleta')
    }
    counter++
    pos += len
    yield new Uint8Array(plain)
  }
}

/** Cifra unos bytes enteros (un paquete de cambios, una foto) con el formato de las copias. */
export async function encryptBytes(plain: Uint8Array, passphrase: string, salt: Uint8Array, iterations = DEFAULT_ITERATIONS): Promise<Uint8Array> {
  const header = newHeader(iterations, salt)
  const key = await deriveKey(passphrase, header.salt, header.iterations)
  const parts: Uint8Array[] = []
  const enc = new EncryptedWriter(key, header, async (b) => void parts.push(b.slice()))
  await enc.start()
  await enc.write(plain)
  await enc.finish()
  return concatBytes(parts)
}

export async function decryptBytes(bytes: Uint8Array, passphrase: string): Promise<Uint8Array> {
  const parts: Uint8Array[] = []
  for await (const p of decryptStream(bytesSource(bytes), passphrase)) parts.push(p)
  return concatBytes(parts)
}

export function concatBytes(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0))
  let off = 0
  for (const p of parts) {
    out.set(p, off)
    off += p.length
  }
  return out
}
