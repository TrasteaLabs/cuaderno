import { describe, expect, it } from 'vitest'
import { memoryStore, manualClock } from '../../test/memoryStore'
import { memoryFileStore, mediaPath } from '../files'
import { BackupError, bytesSource, CHUNK, decryptStream, deriveKey, EncryptedWriter, newHeader } from './crypto'
import { createBackup, restoreBackup } from './backup'

const ITER = 1000 // en tests, pocas iteraciones (la app usa 600.000)

async function encrypt(plain: Uint8Array, pass = 'frase') {
  const header = newHeader(ITER)
  const parts: Uint8Array[] = []
  const w = new EncryptedWriter(await deriveKey(pass, header.salt, ITER), header, async (b) => void parts.push(b))
  await w.start()
  // Escrito en trozos irregulares, como en la app.
  for (let i = 0; i < plain.length; i += 70_001) await w.write(plain.subarray(i, i + 70_001))
  await w.finish()
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

async function decryptAll(bytes: Uint8Array, pass = 'frase') {
  const parts: Uint8Array[] = []
  for await (const p of decryptStream(bytesSource(bytes), pass)) parts.push(p)
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

describe('cifrado por bloques', { timeout: 120_000 }, () => {
  it('ida y vuelta con tamaños en el límite de bloque', async () => {
    for (const size of [0, 1, CHUNK - 1, CHUNK, CHUNK + 1, 2 * CHUNK + 5]) {
      const plain = new Uint8Array(size).fill(size & 255)
      expect(await decryptAll(await encrypt(plain))).toEqual(plain)
    }
  })

  it('rechaza una frase de paso incorrecta', async () => {
    const enc = await encrypt(new Uint8Array([1, 2, 3]))
    await expect(decryptAll(enc, 'otra')).rejects.toMatchObject({ code: 'clave' })
  })

  it('detecta una copia truncada en un límite de bloque', async () => {
    const enc = await encrypt(new Uint8Array(CHUNK + 100))
    const truncated = enc.subarray(0, enc.length - 116) // quita el último bloque entero
    await expect(decryptAll(truncated)).rejects.toBeInstanceOf(BackupError)
  })

  it('detecta un byte alterado', async () => {
    const enc = await encrypt(new Uint8Array(5000))
    enc[100] ^= 1
    await expect(decryptAll(enc)).rejects.toBeInstanceOf(BackupError)
  })
})

// Con el PC cargado (un emulador y Gradle de otra sesión), restaurar llegó a 94 s en el `check` (012); suelto, 30.
describe('copia de seguridad', { timeout: 180_000 }, () => {
  it('restaura registros y archivos en un móvil vacío', async () => {
    const a = await memoryStore('a')
    const fa = memoryFileStore()
    const photo = new Uint8Array(3 * CHUNK).fill(7)
    const f = await a.addFile({ id: crypto.randomUUID(), mime: 'image/jpeg', name: 'x.jpg', ext: 'jpg', size: photo.length, width: 1, height: 1, hasThumb: false, takenAt: null })
    await fa.write(mediaPath(f.id, 'jpg'), photo)
    const e = await a.create({ type: 'milestone', date: '2026-11-01', data: { title: 'Primera sonrisa', files: [f.id] } })

    const parts: Uint8Array[] = []
    const res = await createBackup(a, fa, 'nuestra frase', async (b) => void parts.push(b), { iterations: ITER })
    expect(res).toEqual({ records: 1, files: 1 })
    const blob = new Blob(parts as BlobPart[])

    const b = await memoryStore('b')
    const fb = memoryFileStore()
    const { blobSource } = await import('./crypto')
    const r = await restoreBackup(b, fb, blobSource(blob), 'nuestra frase')
    expect(r.applied).toBe(1)
    expect(r.missingFileIds).toEqual([])
    expect((await b.get(e.id))?.data).toEqual(e.data)
    expect(await fb.readBytes(mediaPath(f.id, 'jpg'))).toEqual(photo)
  })

  it('restaurar una copia antigua no pisa cambios posteriores', async () => {
    const clock = manualClock()
    const a = await memoryStore('a', clock.now)
    const fa = memoryFileStore()
    const e = await a.create({ type: 'note', date: '2026-11-01', data: { text: 'v1', files: [] } })
    const parts: Uint8Array[] = []
    await createBackup(a, fa, 'p', async (b) => void parts.push(b), { iterations: ITER })
    clock.advance(10_000)
    await a.update(e.id, { data: { text: 'v2', files: [] } })
    const { blobSource } = await import('./crypto')
    await restoreBackup(a, fa, blobSource(new Blob(parts as BlobPart[])), 'p')
    expect((await a.get<'note'>(e.id))?.data.text).toBe('v2')
  })
})
