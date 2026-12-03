import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { memoryStore } from '../../test/memoryStore'
import { homeWords } from '../../test/casa'
import { memoryFileStore, mediaPath } from '../files'
import { bytesSource, decryptStream } from './crypto'
import { restoreBackup } from './backup'
import { fetchRemoteFile, syncOnce } from '../../sync/engine'
import { memoryRemote } from '../../sync/remote'
import type { RecordType } from '../../domain/types'

/**
 * La mudanza (022): la familia pasa de la app antigua (el identificador de antes, 2.12.0) a la nueva con una copia
 * cifrada. `fixtures/copia-2.12.0.cuaderno` la hizo el código de la 2.12.0 (etiqueta 49fefb8, en una copia de
 * trabajo aparte) con un cuaderno inventado: la demo de entonces más fotos, un vídeo, un PDF, un álbum, una carta, un
 * trámite hecho, un papel, el sueño en marcha, una lápida de registro y otra de archivo. `copia-2.12.0.json` dice lo
 * que llevaba, contado por aquel código.
 */
const DIR = join(__dirname, 'fixtures')
const copy = () => bytesSource(new Uint8Array(readFileSync(join(DIR, 'copia-2.12.0.cuaderno'))))
const expected = JSON.parse(readFileSync(join(DIR, 'copia-2.12.0.json'), 'utf8')) as {
  passphrase: string
  records: number
  byType: Record<RecordType, { live: number; deleted: number }>
  files: { path: string; sha256: string; size: number }[]
  removedFile: string
  childId: string
}
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')

async function counts(store: Awaited<ReturnType<typeof memoryStore>>) {
  const all = await store.list({ includeDeleted: true })
  const out: Partial<Record<RecordType, { live: number; deleted: number }>> = {}
  for (const e of all) {
    const t = (out[e.type] ??= { live: 0, deleted: 0 })
    if (e.deletedAt) t.deleted++
    else t.live++
  }
  return { total: all.length, byType: out }
}

describe('La mudanza desde la 2.12.0 (022)', { timeout: 60_000 }, () => {
  it('la copia de la app antigua se restaura entera: cada registro por tipo, las lápidas y los bytes de cada archivo', async () => {
    const store = await memoryStore('movilnuevo')
    const files = memoryFileStore()
    const r = await restoreBackup(store, files, copy(), expected.passphrase)
    const c = await counts(store)
    expect(c.total).toBe(expected.records)
    expect(c.byType).toEqual(expected.byType)
    // Los mismos ficheros, byte a byte (fotos con su miniatura, el vídeo y el PDF); el quitado se quedó en el otro móvil.
    const travelled = expected.files.filter((f) => !f.path.includes(expected.removedFile))
    expect(travelled.length).toBe(expected.files.length - 1)
    expect(r.filesWritten).toBe(travelled.length)
    for (const f of travelled) {
      const b = files.files.get(f.path)
      expect(b, f.path).toBeDefined()
      expect(sha(b!), f.path).toBe(f.sha256)
    }
    expect(r.missingFileIds).toEqual([])
    // El archivo quitado viaja como lápida y sin bytes.
    const gone = (await store.listFiles(true)).find((f) => f.id === expected.removedFile)
    expect(gone?.deletedAt).toBeTruthy()
    expect([...files.files.keys()].some((p) => p.includes(expected.removedFile))).toBe(false)
    // Lo que se ve después: la niña, su sueño en marcha, el álbum con sus fotos y el papel con su PDF.
    const [child] = await store.list<'child'>({ types: ['child'] })
    expect(child.id).toBe(expected.childId)
    const running = (await store.list<'sleep'>({ types: ['sleep'] })).filter((s) => !s.data.end)
    expect(running).toHaveLength(1)
    const [album] = await store.list<'album'>({ types: ['album'] })
    for (const id of album.data.selection ?? []) expect((await store.listFiles()).some((f) => f.id === id)).toBe(true)
    const [doc] = await store.list<'document'>({ types: ['document'] })
    const pdf = (await store.listFiles()).find((f) => f.id === doc.data.files[0])!
    expect(files.files.get(mediaPath(pdf.id, pdf.ext))?.length).toBe(pdf.size)
  })

  it('restaurarla dos veces no duplica nada', async () => {
    const store = await memoryStore('movilnuevo')
    const files = memoryFileStore()
    await restoreBackup(store, files, copy(), expected.passphrase)
    const again = await restoreBackup(store, files, copy(), expected.passphrase)
    expect(again.applied).toBe(0)
    expect(again.filesWritten).toBe(0)
    expect((await counts(store)).total).toBe(expected.records)
  })

  it('sobre un cuaderno que ya tiene cosas, las conserva y suma las de la copia', async () => {
    const store = await memoryStore('movilnuevo')
    const files = memoryFileStore()
    const other = await store.create({ type: 'child', date: '2027-01-10', data: { name: 'Hugo', sex: 'm', born: true, birthDate: '2027-01-10', ids: [], photoFileId: null } as never })
    const note = await store.create({ type: 'note', childId: other.id, date: '2027-02-01', data: { title: 'Apuntada antes de restaurar', files: [] } })
    await restoreBackup(store, files, copy(), expected.passphrase)
    expect((await store.get(note.id))?.data).toMatchObject({ title: 'Apuntada antes de restaurar' })
    expect(await store.list({ types: ['child'] })).toHaveLength(2)
    expect((await counts(store)).total).toBe(expected.records + 2)
  })

  it('después, el móvil nuevo sube el cuaderno a una carpeta de Drive nueva y la web lo trae entero', async () => {
    const phone = { store: await memoryStore('movilnuevo'), files: memoryFileStore() }
    await restoreBackup(phone.store, phone.files, copy(), expected.passphrase)
    const drive = memoryRemote()
    const pass = 'frase nueva de la familia'
    await syncOnce({ store: phone.store, files: phone.files, remote: drive, passphrase: pass, keepOriginal: true, iterations: 1000 })
    const web = { store: await memoryStore('web1'), files: memoryFileStore() }
    await syncOnce({ store: web.store, files: web.files, remote: drive, passphrase: pass, keepOriginal: false, iterations: 1000 })
    expect((await counts(web.store)).byType).toEqual(expected.byType)
    // Cada foto, el vídeo y el PDF se pueden abrir en la web (bajados al verlos), con los mismos bytes.
    for (const f of await web.store.listFiles()) {
      const path = mediaPath(f.id, f.ext)
      if (!web.files.files.has(path)) expect(await fetchRemoteFile(drive, pass, web.files, f), f.name).toBe(true)
      expect(sha(web.files.files.get(path)!)).toBe(sha(phone.files.files.get(path)!))
    }
  })

  it('la copia de ejemplo, que irá al repo público, no lleva nada de casa', async () => {
    const parts: Uint8Array[] = []
    for await (const p of decryptStream(copy(), expected.passphrase)) parts.push(p)
    const text = new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(parts))
    expect(homeWords(text)).toEqual([])
    expect(text).not.toMatch(/@(?:gmail|hotmail|outlook|icloud)\.com|[A-Za-z]:[\\/]+Users[\\/]/i)
  })
})
