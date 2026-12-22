import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStore, manualClock } from '../test/memoryStore'
import { memoryFileStore, mediaPath, thumbPath } from '../store/files'
import { decryptBytes, encryptBytes } from '../store/backup/crypto'
import { ENTRY_MANIFEST, writePackEnd, writePackEntry, writePackStart } from '../store/backup/pack'
import { encryptedSize, fetchRemoteFile, folderId, packageName, pullInBackground, pushInBackground, restartCursor, syncOnce, SyncError, type FolderInfo } from './engine'
import { memoryRemote, RemoteError } from './remote'
import { mergeInto } from '../store/merge'
import type { Store } from '../store/records'
import { dropFile, swapFile, tidyFiles } from '../app/storage/storage'
import { base64ToBytes } from '../store/files'

const ITER = 1000
const PASS = 'frase de la familia'

async function device(id: string, mirrorOriginals: boolean, clock = manualClock()) {
  const store = await memoryStore(id, clock.now)
  const files = memoryFileStore()
  return { store, files, clock, mirrorOriginals }
}

type Dev = Awaited<ReturnType<typeof device>>

const sync = (d: Dev, remote: ReturnType<typeof memoryRemote>, passphrase = PASS) =>
  syncOnce({ store: d.store, files: d.files, remote, passphrase, keepOriginal: d.mirrorOriginals, iterations: ITER })

async function addPhoto(d: Dev, bytes = new Uint8Array([1, 2, 3, 4])) {
  const id = crypto.randomUUID()
  await d.files.write(mediaPath(id, 'jpg'), bytes)
  await d.files.write(thumbPath(id), new Uint8Array([9, 9]))
  return d.store.addFile({ id, mime: 'image/jpeg', name: 'foto.jpg', ext: 'jpg', size: bytes.length, width: 10, height: 10, hasThumb: true, takenAt: null })
}

/** Solo sube lo que usa algún registro (D36). */
const inNote = (d: Dev, ...ids: string[]) => d.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Fotos', files: ids } })

async function notes(s: Store) {
  return (await s.list({ types: ['note'] })).map((e) => (e.data as { text: string }).text).sort()
}

describe('sincronización por la carpeta de Drive (D39)', { timeout: 30_000 }, () => {
  it('lo de un móvil llega al otro, en los dos sentidos, con sus fotos', async () => {
    const remote = memoryRemote()
    const android = await device('andr', true)
    const iphone = await device('ipho', false)

    const photo = await addPhoto(android)
    await android.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Primer baño', files: [photo.id] } })
    const r1 = await sync(android, remote)
    expect(r1.sent).toBe(1)
    expect(r1.uploaded).toBe(2)
    expect(remote.dirs.get('cambios')!.has(packageName('andr', 1))).toBe(true)
    // En la nube todo va cifrado: los bytes de la foto no aparecen tal cual.
    const up = remote.dirs.get('archivos')!.get(`${photo.id}.jpg`)!
    expect(await decryptBytes(up, PASS)).toEqual(new Uint8Array([1, 2, 3, 4]))

    const r2 = await sync(iphone, remote)
    expect(r2.received).toBeGreaterThanOrEqual(1)
    expect(await notes(iphone.store)).toEqual(['Primer baño'])
    // El iPhone baja la miniatura, no el original…
    expect(await iphone.files.exists(thumbPath(photo.id))).toBe(true)
    expect(await iphone.files.exists(mediaPath(photo.id, 'jpg'))).toBe(false)
    // …hasta que se abre.
    expect(await fetchRemoteFile(remote, PASS, iphone.files, photo)).toBe(true)
    expect(await iphone.files.readBytes(mediaPath(photo.id, 'jpg'))).toEqual(new Uint8Array([1, 2, 3, 4]))
    // Lo que acaba de llegar no se devuelve.
    expect(r2.sent).toBe(0)
    expect([...remote.dirs.get('cambios')!.keys()]).toEqual([packageName('andr', 1)])

    // Lo que sube el iPhone llega a Android con el original, para sus copias.
    const hers = await addPhoto(iphone, new Uint8Array([7, 7, 7]))
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Paseo', files: [hers.id] } })
    await sync(iphone, remote)
    const r3 = await sync(android, remote)
    expect(r3.received).toBe(1)
    expect(await notes(android.store)).toEqual(['Paseo', 'Primer baño'])
    expect(await android.files.readBytes(mediaPath(hers.id, 'jpg'))).toEqual(new Uint8Array([7, 7, 7]))
  })

  it('sin cambios no sube nada, y repetir no duplica', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const b = await device('bbbb', true)
    await a.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Uno', files: [] } })
    await sync(a, remote)
    await sync(b, remote)
    const before = remote.dirs.get('cambios')!.size
    expect((await sync(a, remote)).sent).toBe(0)
    expect((await sync(b, remote)).received).toBe(0)
    expect(remote.dirs.get('cambios')!.size).toBe(before)
    expect(await notes(b.store)).toEqual(['Uno'])
  })

  it('si los dos editan lo mismo, se queda la última edición', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const a = await device('aaaa', true, clock)
    const b = await device('bbbb', false, clock)
    const e = await a.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Original', files: [] } })
    await sync(a, remote)
    await sync(b, remote)
    clock.advance(1000)
    await a.store.update(e.id, { data: { text: 'De Papá', files: [] } })
    clock.advance(1000)
    await b.store.update(e.id, { data: { text: 'De Mamá', files: [] } })
    await sync(a, remote)
    await sync(b, remote)
    await sync(a, remote)
    expect(await notes(a.store)).toEqual(['De Mamá'])
    expect(await notes(b.store)).toEqual(['De Mamá'])
  })

  it('lo borrado viaja como lápida y sus bytes se quitan en los dos sitios', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const b = await device('bbbb', true)
    const photo = await addPhoto(a)
    const e = await a.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Foto', files: [photo.id] } })
    await sync(a, remote)
    await sync(b, remote)
    expect(await b.files.exists(mediaPath(photo.id, 'jpg'))).toBe(true)

    await b.store.remove(e.id)
    await b.store.removeFile(photo.id)
    await b.files.remove(mediaPath(photo.id, 'jpg'))
    await b.files.remove(thumbPath(photo.id))
    await sync(b, remote)
    expect(remote.dirs.get('archivos')!.size).toBe(0)
    await sync(a, remote)
    expect(await notes(a.store)).toEqual([])
    expect(await a.files.exists(mediaPath(photo.id, 'jpg'))).toBe(false)
    expect(await a.store.list({ types: ['note'], includeDeleted: true })).toHaveLength(1)
  })

  describe('una foto cambiada en un móvil mientras en el otro, sin conexión, se edita su nota', () => {
    /** Los dos con la nota y su foto; Mamá la recorta (otra foto, y la vieja se borra) y Papá cambia el texto. */
    async function crossed(first: 'recorte' | 'texto', how: 'recorta' | 'quita' = 'recorta') {
      const remote = memoryRemote()
      const clock = manualClock()
      const dad = await device('papa0001', true, clock)
      const mum = await device('mama0001', false, clock)
      const old = await addPhoto(dad)
      const note = await inNote(dad, old.id)
      await sync(dad, remote)
      await sync(mum, remote)
      const crop = async () => {
        clock.advance(60_000)
        const cut = await addPhoto(mum, new Uint8Array([5, 5]))
        if (how === 'recorta') await swapFile(mum.store, mum.files, old, cut.id)
        else await dropFile(mum.store, mum.files, old)
        return cut
      }
      const edit = async () => {
        clock.advance(60_000)
        await dad.store.update<'note'>(note.id, { data: { text: 'Con los patos', files: [old.id] } })
      }
      if (first === 'texto') await edit()
      const cut = await crop()
      if (first === 'recorte') await edit()
      const inNow = async (d: Dev) => (await d.store.get<'note'>(note.id))!.data.files
      /** Unas vueltas más en los dos: la última no manda ni baja nada. */
      const settle = async () => {
        for (let i = 0; i < 3; i++) for (const d of [dad, mum]) await sync(d, remote)
        const before = remote.dirs.get('cambios')!.size
        for (const d of [dad, mum]) expect(await sync(d, remote)).toMatchObject({ sent: 0, received: 0, uploaded: 0, downloaded: 0, pending: 0 })
        expect(remote.dirs.get('cambios')!.size).toBe(before)
      }
      return { remote, dad, mum, old, cut, note, inNow, settle }
    }

    it.each(['mamá', 'papá'])('si se quitó y gana la edición, la foto que usa vuelve a los dos (primero sincroniza %s)', async (who) => {
      const { remote, dad, mum, old, inNow, settle } = await crossed('recorte', 'quita')
      for (const d of who === 'mamá' ? [mum, dad] : [dad, mum]) await sync(d, remote)
      await settle()
      for (const d of [dad, mum]) {
        expect(await inNow(d)).toEqual([old.id])
        expect((await d.store.getFile(old.id))!.deletedAt).toBeNull()
        expect(await d.files.exists(thumbPath(old.id))).toBe(true)
      }
      expect(await dad.files.readBytes(mediaPath(old.id, 'jpg'))).toEqual(new Uint8Array([1, 2, 3, 4]))
      expect(await fetchRemoteFile(remote, PASS, mum.files, old)).toBe(true)
    })

    it.each(['mamá', 'papá'])('si gana la edición, lleva el texto nuevo y la foto recortada, también sin el original aquí (primero sincroniza %s)', async (who) => {
      const { remote, dad, mum, old, cut, note, inNow, settle } = await crossed('recorte')
      // Como en el iPhone: del original solo tiene la miniatura.
      await dad.files.remove(mediaPath(old.id, 'jpg'))
      for (const d of who === 'mamá' ? [mum, dad] : [dad, mum]) await sync(d, remote)
      await settle()
      for (const d of [dad, mum]) {
        await tidyFiles(d.store, d.files)
        expect(await inNow(d)).toEqual([cut.id])
        expect((await d.store.get<'note'>(note.id))!.data.text).toBe('Con los patos')
        expect((await d.store.getFile(cut.id))!.deletedAt).toBeNull()
      }
      expect(await mum.files.readBytes(mediaPath(cut.id, 'jpg'))).toEqual(new Uint8Array([5, 5]))
      expect(await fetchRemoteFile(remote, PASS, dad.files, cut)).toBe(true)
    })

    it('si gana la que ya no la usa, se quita de los dos', async () => {
      const { remote, dad, mum, old, cut, inNow, settle } = await crossed('texto')
      await sync(mum, remote)
      await sync(dad, remote)
      await settle()
      for (const d of [dad, mum]) {
        expect(await inNow(d)).toEqual([cut.id])
        expect((await d.store.getFile(old.id))!.deletedAt).not.toBeNull()
        expect(await d.files.exists(mediaPath(old.id, 'jpg'))).toBe(false)
        expect(await d.files.exists(thumbPath(old.id))).toBe(false)
      }
      expect(remote.dirs.get('archivos')!.has(`${old.id}.jpg`)).toBe(false)
    })
  })

  it('con otra frase de paso no lee ni sube nada', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const b = await device('bbbb', true)
    await a.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Uno', files: [] } })
    await sync(a, remote)
    await b.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Dos', files: [] } })
    await expect(sync(b, remote, 'otra frase distinta')).rejects.toMatchObject({ code: 'clave' })
    expect(remote.dirs.get('cambios')!.size).toBe(1)
  })

  it('un paquete de una versión más nueva se queda sin aplicar hasta actualizar', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    await sync(a, remote)
    const info = JSON.parse(new TextDecoder().decode(remote.dirs.get('raiz')!.get('cuaderno.json')!)) as FolderInfo
    const parts: Uint8Array[] = []
    const out = { write: async (b: Uint8Array) => void parts.push(b) }
    await writePackStart(out)
    await writePackEntry(out, ENTRY_MANIFEST, 'manifest.json', new TextEncoder().encode(JSON.stringify({ format: 1, kind: 'cambios', schema: 999, device: 'zzzz', seq: 1, records: [], files: [] })))
    await writePackEnd(out)
    const plain = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
    let off = 0
    for (const p of parts) {
      plain.set(p, off)
      off += p.length
    }
    remote.dirs.get('cambios')!.set(packageName('zzzz', 1), await encryptBytes(plain, PASS, base64ToBytes(info.salt), ITER))
    await expect(sync(a, remote)).rejects.toBeInstanceOf(SyncError)
    expect(JSON.parse((await a.store.getMeta('sync_applied')) ?? '{}').zzzz).toBeUndefined()
  })

  it('el primer móvil sube todo lo que ya tenía', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const photo = await addPhoto(a)
    for (let i = 0; i < 5; i++) await a.store.create({ type: 'note', date: '2026-10-20', data: { text: `Nota ${i}`, files: i ? [] : [photo.id] } })
    const r = await sync(a, remote)
    expect(r.sent).toBe(5)
    expect(r.uploaded).toBe(2)
    const b = await device('bbbb', false)
    await sync(b, remote)
    expect(await notes(b.store)).toHaveLength(5)
    expect(await b.store.listFiles()).toHaveLength(1)
  })

  it('libera espacio: lo antiguo queda solo en la carpeta, con su miniatura aquí (D40)', async () => {
    const remote = memoryRemote()
    const clock = manualClock('2026-10-17T10:00:00.000Z')
    const a = await device('aaaa', true, clock)
    const old = await addPhoto(a, new Uint8Array(3000).fill(1))
    clock.advance(90 * 86_400_000)
    const recent = await addPhoto(a, new Uint8Array(2000).fill(2))
    await inNote(a, old.id, recent.id)
    const cutoff = new Date(clock.now().getTime() - 30 * 86_400_000).toISOString()
    const keepOriginal = (f: { createdAt: string; takenAt: string | null }) => (f.takenAt ?? f.createdAt) >= cutoff
    const run = () => syncOnce({ store: a.store, files: a.files, remote, passphrase: PASS, keepOriginal, freeSpace: true, iterations: ITER })

    // La misma vuelta sube y, comprobado que está entero, libera.
    const r = await run()
    expect(r.freed).toBe(3000)
    expect(await a.files.exists(mediaPath(old.id, 'jpg'))).toBe(false)
    expect(await a.files.exists(thumbPath(old.id))).toBe(true)
    expect(await a.files.exists(mediaPath(recent.id, 'jpg'))).toBe(true)
    // No se vuelve a bajar en la siguiente vuelta…
    const r2 = await run()
    expect(r2.downloaded).toBe(0)
    expect(await a.files.exists(mediaPath(old.id, 'jpg'))).toBe(false)
    // …y se trae al abrirlo.
    expect(await fetchRemoteFile(remote, PASS, a.files, old)).toBe(true)
    expect((await a.files.readBytes(mediaPath(old.id, 'jpg'))).length).toBe(3000)
  })

  it('no libera lo que no está entero en la carpeta', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const photo = await addPhoto(a, new Uint8Array(5000).fill(3))
    await inNote(a, photo.id)
    await sync(a, remote)
    // Una subida a medias: el archivo de la carpeta no tiene el tamaño que le toca.
    const name = `${photo.id}.jpg`
    remote.dirs.get('archivos')!.set(name, remote.dirs.get('archivos')!.get(name)!.slice(0, 100))
    const r = await syncOnce({ store: a.store, files: a.files, remote, passphrase: PASS, keepOriginal: false, freeSpace: true, iterations: ITER })
    expect(r.freed).toBe(0)
    expect(await a.files.exists(mediaPath(photo.id, 'jpg'))).toBe(true)
  })

  it('lo elegido en un formulario que no se ha guardado no se sube', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const photo = await addPhoto(a)
    const r = await sync(a, remote)
    expect(r.uploaded).toBe(0)
    expect(remote.dirs.get('archivos')?.has(`${photo.id}.jpg`) ?? false).toBe(false)
    // Al guardarse en un recuerdo, sube en la vuelta siguiente.
    await inNote(a, photo.id)
    expect((await sync(a, remote)).uploaded).toBe(2)
  })

  it('el tamaño cifrado cuadra con el cifrado real', async () => {
    for (const n of [0, 1, 1024 * 1024, 1024 * 1024 + 1, 3 * 1024 * 1024]) {
      const enc = await encryptBytes(new Uint8Array(n), PASS, new Uint8Array(16), ITER)
      expect(enc.length).toBe(encryptedSize(n))
    }
  })

  it('la consulta ligera dice qué ha subido el otro móvil (D41)', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const b = await device('bbbb', true)
    await sync(a, remote)
    const start = await remote.peek(null)
    expect(start.names).toEqual([])
    await addPhoto(b)
    await b.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Hola', files: [] } })
    const r = await sync(b, remote)
    const seen = await remote.peek(start.cursor)
    // Lo que ve A es justo lo que ha creado B (paquete, foto y miniatura).
    expect(seen.names.sort()).toEqual([...r.created].sort())
    expect(r.created.some((n) => n.startsWith('bbbb-'))).toBe(true)
    expect((await remote.peek(seen.cursor)).names).toEqual([])
  })

  it('los archivos grandes suben y bajan por trozos, iguales byte a byte (D42)', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const b = await device('bbbb', true)
    // 2,5 bloques de cifrado, con contenido distinto en cada byte.
    const big = new Uint8Array(2.5 * 1024 * 1024).map((_, i) => (i * 7 + (i >> 9)) & 255)
    const video = await addPhoto(a, big)
    await a.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Vídeo', files: [video.id] } })
    const opts = { iterations: ITER, streamMin: 1024 * 1024 }
    await syncOnce({ store: a.store, files: a.files, remote, passphrase: PASS, keepOriginal: true, ...opts })
    expect(remote.calls).toContain(`stream archivos/${video.id}.jpg`)
    expect(remote.dirs.get('archivos')!.get(`${video.id}.jpg`)!.length).toBe(encryptedSize(big.length))

    await syncOnce({ store: b.store, files: b.files, remote, passphrase: PASS, keepOriginal: true, ...opts })
    expect(remote.calls.some((c) => c.startsWith(`range archivos/${video.id}.jpg`))).toBe(true)
    expect(await b.files.readBytes(mediaPath(video.id, 'jpg'))).toEqual(big)
    // Nada se queda en tmp/: la descarga se movió a su sitio al terminar.
    expect([...b.files.files.keys()].some((k) => k.startsWith('tmp/'))).toBe(false)
  })

  it('una descarga que falla a medias no deja un archivo que parezca completo', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const photo = await addPhoto(a, new Uint8Array(10 * 1024 * 1024).fill(5))
    await inNote(a, photo.id)
    await sync(a, remote)
    const b = await device('bbbb', true)
    // La nube se corta después del primer trozo.
    let reads = 0
    const flaky = { ...remote, getRange: async (...args: Parameters<typeof remote.getRange>) => (++reads > 1 ? Promise.reject(new Error('corte')) : remote.getRange(...args)) }
    const r = await syncOnce({ store: b.store, files: b.files, remote: flaky, passphrase: PASS, keepOriginal: true, iterations: ITER, streamMin: 1024 * 1024 })
    expect(r.pending).toBeGreaterThan(0)
    expect(await b.files.exists(mediaPath(photo.id, 'jpg'))).toBe(false)
    // La siguiente vuelta lo trae entero.
    await syncOnce({ store: b.store, files: b.files, remote, passphrase: PASS, keepOriginal: true, iterations: ITER, streamMin: 1024 * 1024 })
    expect((await b.files.readBytes(mediaPath(photo.id, 'jpg'))).length).toBe(10 * 1024 * 1024)
  })

  it('un móvil nuevo empieza por la foto del cuaderno y solo baja lo posterior (D42)', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const a = await device('aaaa', true, clock)
    const b = await device('bbbb', true, clock)
    const run = (d: Dev) => syncOnce({ store: d.store, files: d.files, remote, passphrase: PASS, keepOriginal: true, iterations: ITER, snapshotEvery: 5 })
    for (let i = 0; i < 6; i++) {
      clock.advance(1000)
      await a.store.create({ type: 'note', date: '2026-10-20', data: { text: `A${i}`, files: [] } })
      await run(a)
      clock.advance(1000)
      await b.store.create({ type: 'note', date: '2026-10-20', data: { text: `B${i}`, files: [] } })
      await run(b)
    }
    await run(a)
    const names = [...remote.dirs.get('cambios')!.keys()]
    const snaps = names.filter((x) => x.startsWith('snap-'))
    expect(snaps.length).toBeGreaterThan(0)
    // Los paquetes se quedan: son la historia.
    expect(names.filter((x) => !x.startsWith('snap-')).length).toBe(12)

    // Un último cambio de B, posterior a la última foto.
    await b.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Último', files: [] } })
    await run(b)

    const c = await device('cccc', false, clock)
    remote.calls.length = 0
    const r = await run(c)
    const gets = remote.calls.filter((x) => x.startsWith('get cambios/'))
    expect(gets.some((x) => x.includes('snap-'))).toBe(true)
    // Como mucho las dos fotos que se conservan (de la segunda solo se mira qué incluye, D113) y lo posterior.
    expect(gets.filter((x) => x.includes('snap-')).length).toBeLessThanOrEqual(2)
    expect(gets.filter((x) => !x.includes('snap-')).length).toBeLessThanOrEqual(3)
    expect((await notes(c.store)).length).toBe(13)
    // Lo que trajo la foto no se devuelve a la carpeta.
    expect(r.sent).toBe(0)
  })

  it('lo que se juntó en el otro móvil llega de una vez, con la última versión de cada registro (D65)', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const android = await device('andr', true, clock)
    const iphone = await device('ipho', false, clock)
    // El sueño de la tarde: se apunta al dormirse y se corrige dos veces, cada vez con su paquete.
    const sleep = await android.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Siesta 1', files: [] } })
    await syncOnce({ store: android.store, files: android.files, remote, passphrase: PASS, keepOriginal: true, iterations: ITER, author: 'Papá' })
    for (const text of ['Siesta 2', 'Siesta 3']) {
      clock.advance(60_000)
      await android.store.update(sleep.id, { data: { text, files: [] } })
      await syncOnce({ store: android.store, files: android.files, remote, passphrase: PASS, keepOriginal: true, iterations: ITER, author: 'Papá' })
    }
    expect([...remote.dirs.get('cambios')!.keys()].filter((x) => x.startsWith('andr-')).length).toBe(3)

    const seen: string[][] = []
    iphone.store.subscribe(() => void notes(iphone.store).then((n) => seen.push(n)))
    const r = await sync(iphone, remote)
    // Un solo aviso a la pantalla, ya con lo último: nunca se ven las versiones intermedias.
    await new Promise((ok) => setTimeout(ok, 0))
    expect(seen).toEqual([['Siesta 3']])
    expect(r.received).toBe(1)
    expect(r.peers.andr?.author).toBe('Papá')
    expect(await notes(iphone.store)).toEqual(['Siesta 3'])
  })

  it('si falla un paquete, se aplican los anteriores y el resto se pide la próxima vez (D65)', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const android = await device('andr', true, clock)
    const iphone = await device('ipho', false, clock)
    for (const text of ['A', 'B', 'C']) {
      clock.advance(1000)
      await android.store.create({ type: 'note', date: '2026-10-20', data: { text, files: [] } })
      await sync(android, remote)
    }
    const get = remote.get.bind(remote)
    remote.get = async (dir, file) => {
      if (file.name === packageName('andr', 2)) throw new RemoteError('red', 'Sin conexión')
      return get(dir, file)
    }
    await expect(sync(iphone, remote)).rejects.toThrow('Sin conexión')
    expect(await notes(iphone.store)).toEqual(['A'])
    remote.get = get
    await sync(iphone, remote)
    expect(await notes(iphone.store)).toEqual(['A', 'B', 'C'])
  })

  it('con la ficha de la carpeta de la vuelta anterior no la vuelve a pedir (D65)', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    const first = await sync(a, remote)
    remote.calls.length = 0
    await a.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Otra', files: [] } })
    await syncOnce({ store: a.store, files: a.files, remote, passphrase: PASS, keepOriginal: true, iterations: ITER, folder: first.folder })
    expect(remote.calls.some((c) => c.includes('raiz'))).toBe(false)
    expect(remote.calls.some((c) => c.startsWith('put cambios/'))).toBe(true)
  })

  it('con la app cerrada, Android sube lo nuevo en su serie aparte y llega al otro móvil (D67)', async () => {
    const remote = memoryRemote()
    const android = await device('andr0001', true)
    const iphone = await device('ipho0001', false)
    await android.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Antes', files: [] } })
    await sync(android, remote)
    await sync(iphone, remote)

    // Sin nada nuevo, no sube nada.
    expect(await pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })).toEqual({ sent: 0 })
    await android.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Desde el widget', files: [] } })
    const r = await pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })
    expect(r).toEqual({ sent: 1, name: packageName('andr0001w', 1) })
    // Lo ya subido no se repite.
    expect((await pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })).sent).toBe(0)

    const r2 = await sync(iphone, remote)
    expect(r2.received).toBe(1)
    expect(await notes(iphone.store)).toEqual(['Antes', 'Desde el widget'])

    // Al abrir la app, Android no se baja su propio paquete y vuelve a enviar el registro en su serie.
    const r3 = await sync(android, remote)
    expect(r3.received).toBe(0)
    expect(r3.peers).toEqual({})
    expect(r3.sent).toBe(1)
    // Al otro le llega repetido y lo deja igual.
    const r4 = await sync(iphone, remote)
    expect(r4.received).toBe(0)
    expect(await notes(iphone.store)).toEqual(['Antes', 'Desde el widget'])
  })

  it('con fotos nuevas, la app cerrada no sube nada: se queda para la app (D67)', async () => {
    const remote = memoryRemote()
    const android = await device('andr0002', true)
    await sync(android, remote)
    const photo = await addPhoto(android)
    await inNote(android, photo.id)
    expect(await pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })).toEqual({ sent: 0, waiting: 'archivos' })
    expect([...remote.dirs.get('cambios')!.keys()].some((n) => n.startsWith('andr0002w-'))).toBe(false)
  })

  it('con la app cerrada no crea la carpeta si no existe (D67)', async () => {
    const remote = memoryRemote()
    const android = await device('andr0003', true)
    await android.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Nota', files: [] } })
    await expect(pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })).rejects.toBeInstanceOf(RemoteError)
    expect(remote.dirs.get('raiz')?.size ?? 0).toBe(0)
  })
})

describe('con la app cerrada, Android baja lo del otro móvil (D110)', { timeout: 30_000 }, () => {
  const pull = (d: Dev, remote: ReturnType<typeof memoryRemote>, extra: { limit?: number } = {}) =>
    pullInBackground({ store: d.store, remote, passphrase: PASS, iterations: ITER, ...extra })

  /** Los dos móviles ya sincronizados una vez, como cuando la app lleva tiempo conectada. */
  async function pair() {
    const remote = memoryRemote()
    const clock = manualClock()
    const android = await device('andr0010', true, clock)
    const iphone = await device('ipho0010', false, clock)
    await android.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Antes', files: [] } })
    await sync(android, remote)
    await sync(iphone, remote)
    return { remote, clock, android, iphone }
  }

  /** Cada registro y ficha de archivo, con su marca: dos cuadernos iguales dan lo mismo. */
  async function state(s: Store) {
    const records = (await s.list({ includeDeleted: true })).map((e) => `${e.id}@${e.hlc}`).sort()
    const files = (await s.listFiles(true)).map((f) => `${f.id}@${f.hlc}`).sort()
    return { records, files }
  }

  const ownPackages = (remote: ReturnType<typeof memoryRemote>, device: string) => [...remote.dirs.get('cambios')!.keys()].filter((n) => n.startsWith(`${device}-`) || n.startsWith(`${device}w-`))

  it('llega lo apuntado en el otro móvil, y la app al abrirse queda igual que si lo hubiera bajado ella', async () => {
    const { remote, clock, android, iphone } = await pair()
    clock.advance(1000)
    const sleep = await iphone.store.create({ type: 'sleep', date: '2026-10-21', data: { kind: 'siesta', start: '2026-10-21T10:00:00.000Z', end: null } })
    await sync(iphone, remote)

    const r = await pull(android, remote)
    expect(r).toMatchObject({ received: 1, packages: 1 })
    expect(r.waiting).toBeUndefined()
    expect((await android.store.get(sleep.id))?.hlc).toBe(sleep.hlc)
    // La app no se ha enterado: su cursor sigue donde estaba.
    expect(JSON.parse((await android.store.getMeta('sync_applied'))!).ipho0010).toBeUndefined()
    // Otra vuelta no vuelve a bajar nada.
    remote.calls.length = 0
    expect(await pull(android, remote)).toMatchObject({ received: 0, packages: 0 })
    expect(remote.calls.some((c) => c.startsWith('get cambios/ipho'))).toBe(false)

    // Al abrir la app: vuelve a bajar ese paquete (no entra nada nuevo) y no le devuelve nada al otro.
    const before = ownPackages(remote, 'andr0010')
    const opened = await sync(android, remote)
    expect(opened.received).toBe(0)
    expect(opened.sent).toBe(0)
    expect(ownPackages(remote, 'andr0010')).toEqual(before)
    expect(await state(android.store)).toEqual(await state(iphone.store))
    expect((await sync(iphone, remote)).received).toBe(0)
  })

  it('lo que sube después con la app cerrada no devuelve lo que acaba de bajar', async () => {
    const { remote, clock, android, iphone } = await pair()
    clock.advance(1000)
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Del iPhone', files: [] } })
    await sync(iphone, remote)
    const r = await pull(android, remote)
    expect(r.received).toBe(1)
    expect(await pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER, folder: r.folder })).toEqual({ sent: 0 })
    expect(ownPackages(remote, 'andr0010').some((n) => n.startsWith('andr0010w-'))).toBe(false)
    // Lo tocado después en el widget sí sube, solo.
    clock.advance(1000)
    await android.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Desde el widget', files: [] } })
    expect((await pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })).sent).toBe(1)
    await sync(iphone, remote)
    expect(await notes(iphone.store)).toEqual(['Antes', 'Del iPhone', 'Desde el widget'])
  })

  it('si la subida no llegó a hacerse tras bajar una foto del otro, la siguiente vuelta no se queda esperando a la app', async () => {
    const { remote, clock, android, iphone } = await pair()
    clock.advance(1000)
    const photo = await addPhoto(iphone)
    await inNote(iphone, photo.id)
    await sync(iphone, remote)
    // Una vuelta baja la ficha de la foto y Android la corta antes de subir.
    expect((await pull(android, remote)).received).toBe(1)
    // En la siguiente, lo tocado en el widget sube igual: la foto no es de este móvil.
    clock.advance(1000)
    await android.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Desde el widget', files: [] } })
    const r = await pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })
    expect(r).toMatchObject({ sent: 1 })
    await sync(iphone, remote)
    expect(await notes(iphone.store)).toEqual(['Antes', 'Desde el widget', 'Fotos'])
  })

  it('si la app se abre mientras baja, no fusiona nada ni mueve el cursor: lo hace ella', async () => {
    const { remote, clock, android, iphone } = await pair()
    clock.advance(1000)
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Del iPhone', files: [] } })
    await sync(iphone, remote)
    expect(await pullInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER, shouldStop: () => true })).toMatchObject({ received: 0, waiting: 'app' })
    expect(await notes(android.store)).toEqual(['Antes'])
    expect(await android.store.getMeta('sync_applied_bg')).toBeNull()
    expect((await pull(android, remote)).received).toBe(1)
  })

  it('sin nada nuevo, una sola petición a la carpeta', async () => {
    const { remote, android } = await pair()
    remote.calls.length = 0
    expect(await pull(android, remote)).toMatchObject({ received: 0, packages: 0 })
    expect(remote.calls).toEqual(['list cambios'])
  })

  it('si un paquete falla a medias, el cursor no lo pasa: se aplican los anteriores y el resto se pide la próxima vez', async () => {
    const { remote, clock, android, iphone } = await pair()
    for (const text of ['A', 'B', 'C']) {
      clock.advance(1000)
      await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text, files: [] } })
      await sync(iphone, remote)
    }
    const get = remote.get.bind(remote)
    remote.get = async (dir, file) => {
      if (file.name === packageName('ipho0010', 2)) throw new RemoteError('red', 'Sin conexión')
      return get(dir, file)
    }
    const r = await pull(android, remote)
    expect(r.packages).toBe(1)
    expect(r.error).toBeInstanceOf(RemoteError)
    expect(await notes(android.store)).toEqual(['A', 'Antes'])
    expect(JSON.parse((await android.store.getMeta('sync_applied_bg'))!)).toEqual({ ipho0010: 1 })
    remote.get = get
    expect(await pull(android, remote)).toMatchObject({ packages: 2, received: 2 })
    expect(await notes(android.store)).toEqual(['A', 'Antes', 'B', 'C'])
  })

  it('como mucho unos cuantos paquetes por vuelta, el resto en la siguiente', async () => {
    const { remote, clock, android, iphone } = await pair()
    for (const text of ['A', 'B', 'C']) {
      clock.advance(1000)
      await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text, files: [] } })
      await sync(iphone, remote)
    }
    expect(await pull(android, remote, { limit: 2 })).toMatchObject({ packages: 2 })
    expect(await notes(android.store)).toEqual(['A', 'Antes', 'B'])
    expect(await pull(android, remote, { limit: 2 })).toMatchObject({ packages: 1 })
    expect(await notes(android.store)).toEqual(['A', 'Antes', 'B', 'C'])
  })

  it('lo borrado en el otro llega como lápida', async () => {
    const { remote, clock, android, iphone } = await pair()
    const [antes] = await iphone.store.list({ types: ['note'] })
    clock.advance(1000)
    await iphone.store.remove(antes.id)
    await sync(iphone, remote)
    expect((await pull(android, remote)).received).toBe(1)
    expect(await notes(android.store)).toEqual([])
    expect((await android.store.list({ types: ['note'], includeDeleted: true }))[0].deletedAt).not.toBeNull()
  })

  it('un registro con una foto entra sin la foto, y la app la trae al abrirse', async () => {
    const { remote, clock, android, iphone } = await pair()
    clock.advance(1000)
    const photo = await addPhoto(iphone, new Uint8Array([5, 5, 5]))
    await inNote(iphone, photo.id)
    await sync(iphone, remote)
    remote.calls.length = 0
    const r = await pull(android, remote)
    expect(r.received).toBe(1)
    expect(await notes(android.store)).toEqual(['Antes', 'Fotos'])
    expect((await android.store.listFiles()).map((f) => f.id)).toEqual([photo.id])
    // Sin pantalla no se baja ningún archivo.
    expect(remote.calls.some((c) => c.includes('archivos'))).toBe(false)
    expect(await android.files.exists(mediaPath(photo.id, 'jpg'))).toBe(false)
    // Ni cuenta como foto nueva de este móvil: lo tocado en el widget sigue subiendo con la app cerrada.
    expect(await pushInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })).toEqual({ sent: 0 })
    await sync(android, remote)
    expect(await android.files.readBytes(mediaPath(photo.id, 'jpg'))).toEqual(new Uint8Array([5, 5, 5]))
    expect(await android.files.exists(thumbPath(photo.id))).toBe(true)
  })

  it('una foto quitada en el otro: sin pantalla no se tocan sus bytes; la app los quita al abrirse (D36)', async () => {
    const { remote, clock, android, iphone } = await pair()
    const photo = await addPhoto(android)
    const note = await inNote(android, photo.id)
    await sync(android, remote)
    await sync(iphone, remote)
    clock.advance(1000)
    await iphone.store.remove(note.id)
    await iphone.store.removeFile(photo.id)
    await sync(iphone, remote)

    await pull(android, remote)
    expect((await android.store.listFiles(true)).find((f) => f.id === photo.id)?.deletedAt).not.toBeNull()
    expect(await android.files.exists(mediaPath(photo.id, 'jpg'))).toBe(true)
    await sync(android, remote)
    expect(await android.files.exists(mediaPath(photo.id, 'jpg'))).toBe(false)
    expect(await android.files.exists(thumbPath(photo.id))).toBe(false)
  })

  it('no hace nada si la app aún no ha sincronizado, si la carpeta es otra o si el otro tiene una versión más nueva', async () => {
    const remote = memoryRemote()
    const fresh = await device('andr0011', true)
    remote.calls.length = 0
    expect(await pullInBackground({ store: fresh.store, remote, passphrase: PASS, iterations: ITER })).toMatchObject({ received: 0, waiting: 'sin-sincronizar' })
    expect(remote.calls).toEqual([])

    const { remote: r2, android, iphone, clock } = await pair()
    clock.advance(1000)
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Nueva', files: [] } })
    await sync(iphone, r2)
    await android.store.setMeta('sync_folder', 'otra|carpeta')
    expect(await pull(android, r2)).toMatchObject({ received: 0, waiting: 'carpeta' })
    expect(await notes(android.store)).toEqual(['Antes'])

    await android.store.setMeta('sync_folder', null)
    const info = JSON.parse(new TextDecoder().decode(r2.dirs.get('raiz')!.get('cuaderno.json')!)) as FolderInfo
    await android.store.setMeta('sync_folder', folderId(info))
    // Un paquete de una versión más nueva delante: se queda sin aplicar, y lo de ese móvil con él.
    const parts: Uint8Array[] = []
    const out = { write: async (b: Uint8Array) => void parts.push(b) }
    await writePackStart(out)
    await writePackEntry(out, ENTRY_MANIFEST, 'manifest.json', new TextEncoder().encode(JSON.stringify({ format: 1, kind: 'cambios', schema: 999, device: 'zzzz0001', seq: 1, records: [], files: [] })))
    await writePackEnd(out)
    const plain = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
    let off = 0
    for (const p of parts) {
      plain.set(p, off)
      off += p.length
    }
    r2.dirs.get('cambios')!.set(packageName('zzzz0001', 1), await encryptBytes(plain, PASS, base64ToBytes(info.salt), ITER))
    const r = await pull(android, r2)
    expect(r.waiting).toBe('version')
    // Lo del iPhone sí entra; lo del móvil más nuevo, no.
    expect(await notes(android.store)).toEqual(['Antes', 'Nueva'])
    expect(JSON.parse((await android.store.getMeta('sync_applied_bg'))!).zzzz0001).toBeUndefined()
  })
})

/** Un paquete de cambios hecho a mano, cifrado como los de la app. */
async function rawPackage(m: { device: string; seq: number; records: unknown[] }, salt = new Uint8Array(16)) {
  const parts: Uint8Array[] = []
  const out = { write: async (b: Uint8Array) => void parts.push(b) }
  await writePackStart(out)
  await writePackEntry(out, ENTRY_MANIFEST, 'manifest.json', new TextEncoder().encode(JSON.stringify({ format: 1, kind: 'cambios', app: '', schema: 1, createdAt: '2026-10-21T10:00:00.000Z', files: [], ...m })))
  await writePackEnd(out)
  const plain = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let off = 0
  for (const p of parts) {
    plain.set(p, off)
    off += p.length
  }
  return encryptBytes(plain, PASS, salt, ITER)
}

/**
 * La nube con un archivo repetido en `cambios/`: dos con el mismo nombre (y contenido distinto), como cuando
 * Drive crea dos al reintentar una subida o dos pestañas de la web suben el mismo número.
 */
function withDuplicate(remote: ReturnType<typeof memoryRemote>, name: string, bytes: Uint8Array) {
  const list = remote.list.bind(remote)
  const get = remote.get.bind(remote)
  remote.list = async (dir) => [...(await list(dir)), ...(dir === 'cambios' ? [{ id: 'repetido', name, size: bytes.length }] : [])]
  remote.get = async (dir, file) => (file.id === 'repetido' ? bytes : get(dir, file))
}

describe('sincronización fiable (026)', { timeout: 30_000 }, () => {
  it('lo apuntado sube aunque el original de una foto no pueda subir: queda pendiente y llega con su miniatura', async () => {
    const remote = memoryRemote()
    const android = await device('andr0261', true)
    const iphone = await device('ipho0261', false)
    const photo = await addPhoto(android)
    await android.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Con foto', files: [photo.id] } })
    const put = remote.put.bind(remote)
    remote.put = async (dir, name, bytes) => {
      if (name === `${photo.id}.jpg`) throw new RemoteError('red', 'Se ha cortado')
      return put(dir, name, bytes)
    }
    const r = await sync(android, remote)
    expect(r.sent).toBe(1)
    expect(r.pending).toBe(1)
    expect(remote.dirs.get('archivos')!.has(`${photo.id}.thumb`)).toBe(true)
    expect(remote.dirs.get('archivos')!.has(`${photo.id}.jpg`)).toBe(false)

    // El otro móvil recibe la nota y la miniatura; el original, cuando llegue.
    await sync(iphone, remote)
    expect(await notes(iphone.store)).toEqual(['Con foto'])
    expect(await iphone.files.exists(thumbPath(photo.id))).toBe(true)
    expect(await fetchRemoteFile(remote, PASS, iphone.files, photo)).toBe(false)

    // La vuelta siguiente sube el original sin volver a mandar la nota.
    remote.put = put
    const r2 = await sync(android, remote)
    expect(r2).toMatchObject({ sent: 0, uploaded: 1, pending: 0 })
    expect(await fetchRemoteFile(remote, PASS, iphone.files, photo)).toBe(true)
  })

  it('si la red se corta en los originales, la vuelta no se da por fallida aunque toque liberar espacio', async () => {
    const remote = memoryRemote()
    const a = await device('andr0265', true)
    const photo = await addPhoto(a)
    await inNote(a, photo.id)
    // Al cortarse, nada más de la carpeta responde (tampoco la lista para liberar espacio).
    let down = false
    const put = remote.put.bind(remote)
    const list = remote.list.bind(remote)
    remote.put = async (dir, name, bytes) => {
      if (name === `${photo.id}.jpg`) down = true
      if (down) throw new RemoteError('red', 'Se ha cortado')
      return put(dir, name, bytes)
    }
    remote.list = async (dir) => {
      if (down) throw new RemoteError('red', 'Se ha cortado')
      return list(dir)
    }
    const r = await syncOnce({ store: a.store, files: a.files, remote, passphrase: PASS, keepOriginal: false, freeSpace: true, iterations: ITER })
    expect(r).toMatchObject({ sent: 1, pending: 1, freed: 0 })
    expect(await a.files.exists(mediaPath(photo.id, 'jpg'))).toBe(true)
  })

  it('el orden de subida: miniaturas, después lo apuntado y al final los originales', async () => {
    const remote = memoryRemote()
    const a = await device('andr0262', true)
    const photo = await addPhoto(a)
    await inNote(a, photo.id)
    await sync(a, remote)
    const puts = remote.calls.filter((c) => c.startsWith('put cambios/') || c.startsWith('put archivos/'))
    expect(puts).toEqual([`put archivos/${photo.id}.thumb`, `put cambios/${packageName('andr0262', 1)}`, `put archivos/${photo.id}.jpg`])
  })

  it('dos paquetes con el mismo nombre y contenido distinto: se fusionan los dos', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa0263', true)
    const b = await device('bbbb0263', true)
    const uno = await a.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Uno', files: [] } })
    await sync(a, remote)
    // Otra pestaña del mismo móvil sube su número 1 con otra cosa dentro.
    const dos = { ...uno, id: crypto.randomUUID(), data: { text: 'Dos', files: [] } }
    withDuplicate(remote, packageName('aaaa0263', 1), await rawPackage({ device: 'aaaa0263', seq: 1, records: [dos] }))
    await sync(b, remote)
    expect(await notes(b.store)).toEqual(['Dos', 'Uno'])
  })

  it('con la app cerrada también se fusionan los dos, y el cursor no pasa un nombre si falla uno de ellos', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const android = await device('andr0264', true, clock)
    const iphone = await device('ipho0264', false, clock)
    await android.store.create({ type: 'note', date: '2026-10-20', data: { text: 'Antes', files: [] } })
    await sync(android, remote)
    await sync(iphone, remote)
    clock.advance(1000)
    const uno = await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Uno', files: [] } })
    await sync(iphone, remote)
    const dos = { ...uno, id: crypto.randomUUID(), data: { text: 'Dos', files: [] } }
    const name = packageName('ipho0264', 1)
    expect(remote.dirs.get('cambios')!.has(name)).toBe(true)
    withDuplicate(remote, name, await rawPackage({ device: 'ipho0264', seq: 1, records: [dos] }))

    // El repetido no llega: lo demás entra, pero ese número se vuelve a pedir.
    const get = remote.get.bind(remote)
    remote.get = async (dir, file) => {
      if (file.id === 'repetido') throw new RemoteError('red', 'Sin conexión')
      return get(dir, file)
    }
    await pullInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })
    expect(JSON.parse((await android.store.getMeta('sync_applied_bg')) ?? '{}').ipho0264 ?? 0).toBe(0)
    remote.get = get
    await pullInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER })
    expect(await notes(android.store)).toEqual(['Antes', 'Dos', 'Uno'])
    expect(JSON.parse((await android.store.getMeta('sync_applied_bg'))!).ipho0264).toBe(1)
  })

  it('con un tope de paquetes por vuelta, dos con el mismo nombre no se separan', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const android = await device('andr0265', true, clock)
    const iphone = await device('ipho0265', false, clock)
    await sync(android, remote)
    await sync(iphone, remote)
    clock.advance(1000)
    const uno = await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Uno', files: [] } })
    await sync(iphone, remote)
    withDuplicate(remote, packageName('ipho0265', 1), await rawPackage({ device: 'ipho0265', seq: 1, records: [{ ...uno, id: crypto.randomUUID(), data: { text: 'Dos', files: [] } }] }))
    expect(await pullInBackground({ store: android.store, remote, passphrase: PASS, iterations: ITER, limit: 1 })).toMatchObject({ packages: 2 })
    expect(await notes(android.store)).toEqual(['Dos', 'Uno'])
  })
})

describe('la carpeta de Drive, ligera (027, D113)', { timeout: 60_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T10:00:00.000Z'))
  })
  afterEach(() => vi.useRealTimers())

  const later = (ms: number) => vi.setSystemTime(new Date(Date.now() + ms))
  const run = (d: Dev, remote: ReturnType<typeof memoryRemote>, extra: { snapshotEvery?: number; folder?: FolderInfo } = {}) =>
    syncOnce({ store: d.store, files: d.files, remote, passphrase: PASS, keepOriginal: d.mirrorOriginals, iterations: ITER, snapshotEvery: 5, ...extra })
  const write = async (d: Dev, text: string) => {
    d.clock.advance(1000)
    await d.store.create({ type: 'note', date: '2026-10-20', data: { text, files: [] } })
  }
  /** Cada registro y ficha de archivo, con su marca: dos cuadernos iguales dan lo mismo. */
  async function state(s: Store) {
    const records = (await s.list({ includeDeleted: true })).map((e) => `${e.id}@${e.hlc}`).sort()
    const files = (await s.listFiles(true)).map((f) => `${f.id}@${f.hlc}`).sort()
    return { records, files }
  }
  const folderOf = (remote: ReturnType<typeof memoryRemote>) => JSON.parse(new TextDecoder().decode(remote.dirs.get('raiz')!.get('cuaderno.json')!)) as FolderInfo
  const cambios = (remote: ReturnType<typeof memoryRemote>) => [...remote.dirs.get('cambios')!.keys()]

  it('tras compactar, un móvil atrasado se pone al día desde la foto y uno nuevo llega al mismo cuaderno, sin perder ni repetir nada', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const a = await device('aaaa', true, clock)
    const b = await device('bbbb', true, clock)
    for (let i = 0; i < 3; i++) {
      await write(a, `A${i}`)
      await run(a, remote)
      await write(b, `B${i}`)
      await run(b, remote)
      later(60_000)
    }
    // Lo apuntado con la app cerrada va en su serie (D67) y entra en las fotos como un móvil más.
    await write(a, 'Desde el widget')
    expect((await pushInBackground({ store: a.store, remote, passphrase: PASS, iterations: ITER })).name).toBe(packageName('aaaaw', 1))
    const before = folderOf(remote)

    // B se queda días sin abrirse; A sigue apuntando.
    for (let i = 3; i < 15; i++) {
      await write(a, `A${i}`)
      await run(a, remote)
      later(60_000)
    }
    // La carpeta ya dice que se compacta, con la misma sal y comprobación: es la misma carpeta. Aún no se ha quitado nada.
    const now = folderOf(remote)
    expect(now.format).toBe(2)
    expect(folderId(now)).toBe(folderId(before))
    expect([now.salt, now.check, now.iterations]).toEqual([before.salt, before.check, before.iterations])
    expect(cambios(remote)).toContain(packageName('aaaa', 1))

    // Pasada la espera (una semana), A va mandando lo viejo a la papelera, poco a poco.
    later(8 * 24 * 60 * 60_000)
    for (let i = 15; i < 30; i++) {
      await write(a, `A${i}`)
      await run(a, remote)
      later(60_000)
    }
    const names = cambios(remote)
    for (const gone of [packageName('aaaa', 1), packageName('bbbb', 1), packageName('aaaaw', 1)]) expect(names).not.toContain(gone)
    expect(names.filter((x) => x.startsWith('snap-')).length).toBeLessThanOrEqual(3)
    expect(remote.calls.filter((c) => c.startsWith('remove cambios/')).length).toBeGreaterThan(10)
    // Lo más reciente sigue ahí.
    expect(names).toContain(packageName('aaaa', 30))

    // B vuelve: le faltan paquetes que ya no están, carga la foto y sigue con lo posterior.
    await run(b, remote)
    expect(await state(b.store)).toEqual(await state(a.store))
    const bNotes = await notes(b.store)
    expect(bNotes.length).toBe(34)
    expect(new Set(bNotes).size).toBe(bNotes.length)

    // Un móvil nuevo llega al mismo cuaderno.
    const c = await device('cccc', false, clock)
    await run(c, remote)
    expect(await state(c.store)).toEqual(await state(a.store))
    // Y lo que B suba después le llega a A.
    await write(b, 'De vuelta')
    await run(b, remote)
    await run(a, remote)
    expect(await notes(a.store)).toContain('De vuelta')
  })

  it('un paquete de otro móvil posterior a las fotos no va a la papelera', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const a = await device('aaaa', true, clock)
    const b = await device('bbbb', true, clock)
    await write(b, 'B0')
    await run(b, remote)
    await run(a, remote)
    // B sube algo que A todavía no ha bajado cuando escribe sus fotos.
    for (let i = 0; i < 12; i++) {
      await write(a, `A${i}`)
      await run(a, remote)
      later(60_000)
    }
    await write(b, 'B1, sin bajar en A')
    await run(b, remote, { snapshotEvery: 1e9 })
    // Pasada la espera, sin pedir a A la lista entera (que lo vería).
    const folder = folderOf(remote)
    remote.dirs.get('raiz')!.set('cuaderno.json', new TextEncoder().encode(JSON.stringify({ ...folder, compactAfter: '2026-01-01T00:00:00.000Z' })))
    // A no lo ve en sus listas cortas, así que sus fotos no lo incluyen; al compactar sí está en la lista entera.
    const since = remote.listSince.bind(remote)
    remote.listSince = async (dir, t) => (await since(dir, t)).filter((f) => f.name !== packageName('bbbb', 2))
    const removed = () => remote.calls.filter((c) => c.startsWith('remove cambios/')).length
    for (let i = 12; i < 24; i++) {
      await write(a, `A${i}`)
      await run(a, remote)
      later(60_000)
    }
    expect(removed()).toBeGreaterThan(5)
    expect(cambios(remote)).not.toContain(packageName('bbbb', 1))
    expect(cambios(remote)).toContain(packageName('bbbb', 2))
    remote.listSince = since
    const c = await device('cccc', false, clock)
    await run(c, remote)
    expect(await notes(c.store)).toContain('B1, sin bajar en A')
  })

  it('una carpeta de un formato más nuevo para a esta versión y pide actualizar, también con la app cerrada', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    await write(a, 'Uno')
    await run(a, remote)
    // Como hacen la 2.19 y la 2.21 ante `format: 2` (`openFolder`, «info.format > 1»): paran, no saltan nada.
    const info = { ...folderOf(remote), format: 3 }
    remote.dirs.get('raiz')!.set('cuaderno.json', new TextEncoder().encode(JSON.stringify(info)))
    await write(a, 'Dos')
    await expect(run(a, remote)).rejects.toMatchObject({ code: 'version' })
    await expect(pushInBackground({ store: a.store, remote, passphrase: PASS, iterations: ITER })).rejects.toMatchObject({ code: 'version' })
    expect(cambios(remote)).toEqual([packageName('aaaa', 1)])
  })

  it('con la lista por cursor no se pierde un paquete creado en el mismo instante ni uno que la nube enseña tarde', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const a = await device('aaaa', true, clock)
    const b = await device('bbbb', true, clock)
    // Sin fotos del cuaderno: aquí se mira solo la lista por cursor.
    const run = (d: Dev, r: ReturnType<typeof memoryRemote>) => syncOnce({ store: d.store, files: d.files, remote: r, passphrase: PASS, keepOriginal: true, iterations: ITER, snapshotEvery: 1e9 })
    await write(a, 'Uno')
    await run(a, remote)
    await run(b, remote)
    // En el mismo instante que lo último que vio B.
    await write(a, 'Dos')
    await run(a, remote)
    remote.calls.length = 0
    await run(b, remote)
    expect(remote.calls).toContain('since cambios')
    expect(remote.calls).not.toContain('list cambios')
    expect(await notes(b.store)).toEqual(['Dos', 'Uno'])

    // Uno que Drive tarda en enseñar.
    later(60_000)
    await write(a, 'Tres')
    await run(a, remote)
    remote.hidden.add(`cambios/${packageName('aaaa', 3)}`)
    later(60_000)
    await run(b, remote)
    expect(await notes(b.store)).toEqual(['Dos', 'Uno'])
    later(60_000)
    remote.hidden.clear()
    remote.calls.length = 0
    await run(b, remote)
    expect(remote.calls).not.toContain('list cambios')
    expect(await notes(b.store)).toEqual(['Dos', 'Tres', 'Uno'])

    // Y si el que tarda tiene otro detrás: no se salta, se espera y se pide la lista entera.
    later(60_000)
    await write(a, 'Cuatro')
    await run(a, remote)
    await write(a, 'Cinco')
    await run(a, remote)
    remote.hidden.add(`cambios/${packageName('aaaa', 4)}`)
    await run(b, remote)
    expect(await notes(b.store)).toEqual(['Dos', 'Tres', 'Uno'])
    remote.hidden.clear()
    remote.calls.length = 0
    await run(b, remote)
    expect(remote.calls).toContain('list cambios')
    expect(await notes(b.store)).toEqual(['Cinco', 'Cuatro', 'Dos', 'Tres', 'Uno'])
  })

  it('una vuelta sin novedades pide lo mismo con 5.000 paquetes en la carpeta que con uno', async () => {
    const seen: string[][] = []
    for (const count of [1, 5000]) {
      const remote = memoryRemote()
      const b = await device('bbbb', true)
      await run(b, remote)
      for (let i = 1; i <= count; i++) {
        remote.dirs.get('cambios')!.set(packageName('zzzz', i), new Uint8Array(1))
        remote.created.set(`cambios/${packageName('zzzz', i)}`, new Date().toISOString())
      }
      // Ya los tiene todos (en una vuelta anterior).
      await b.store.setMeta('sync_applied', JSON.stringify({ zzzz: count }))
      await b.store.setMeta('sync_cursor', null)
      const { folder } = await run(b, remote, { snapshotEvery: 1e9 })
      later(60 * 60_000)
      remote.calls.length = 0
      // Con la ficha de la carpeta de la vuelta anterior, como la app (D65).
      await run(b, remote, { snapshotEvery: 1e9, folder })
      seen.push(remote.calls.sort())
    }
    // Dos peticiones (los paquetes nuevos y los archivos nuevos), sin bajar ni leer la ficha de la carpeta.
    expect(seen[0]).toHaveLength(2)
    expect(seen[1]).toEqual(seen[0])
    expect(seen[1]).toContain('since cambios')
  })

  it('una vuelta sin novedades no repasa todos los archivos; una foto nueva del otro llega igual', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const a = await device('aaaa', true, clock)
    const b = await device('bbbb', true, clock)
    const old: string[] = []
    for (let i = 0; i < 3; i++) {
      const p = await addPhoto(a)
      old.push(p.id)
      await inNote(a, p.id)
    }
    await run(a, remote)
    await run(b, remote)
    // Pasado el solape del cursor, lo que ya se vio no se vuelve a mirar: solo lo de los últimos minutos.
    later(20 * 60_000)
    await inNote(a, (await addPhoto(a)).id)
    await run(a, remote)
    await run(b, remote)
    const listFiles = vi.spyOn(b.store, 'listFiles')
    const exists = vi.spyOn(b.files, 'exists')
    await run(b, remote)
    expect(listFiles).not.toHaveBeenCalled()
    expect(exists.mock.calls.length).toBeLessThanOrEqual(2)
    expect(exists.mock.calls.some(([path]) => old.some((id) => path.includes(id)))).toBe(false)
    // Una foto nueva en A: el original sube después del paquete, y llega igual.
    const photo = await addPhoto(a, new Uint8Array([5, 5, 5]))
    await inNote(a, photo.id)
    await run(a, remote)
    await run(b, remote)
    expect(await b.files.readBytes(mediaPath(photo.id, 'jpg'))).toEqual(new Uint8Array([5, 5, 5]))
    expect(listFiles).not.toHaveBeenCalled()
  })

  it('tras una vuelta con un archivo pendiente, la siguiente repasa contra la lista entera y no vuelve a subir lo que ya está', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    for (let i = 0; i < 3; i++) await inNote(a, (await addPhoto(a)).id)
    await run(a, remote)
    later(30 * 60_000)
    const late = await addPhoto(a)
    await inNote(a, late.id)
    const put = remote.put.bind(remote)
    remote.put = async (dir, name, bytes) => {
      if (name === `${late.id}.jpg`) throw new RemoteError('otro', 'Falla')
      return put(dir, name, bytes)
    }
    expect((await run(a, remote)).pending).toBe(1)
    remote.put = put
    later(60_000)
    remote.calls.length = 0
    const r = await run(a, remote)
    expect(r.pending).toBe(0)
    expect(remote.calls).toContain('list archivos')
    expect(remote.calls.filter((c) => c.startsWith('put archivos/'))).toEqual([`put archivos/${late.id}.jpg`])
  })

  it('una copia cargada mientras se sube otra cosa también llega, con su foto, en la vuelta siguiente', async () => {
    const remote = memoryRemote()
    const a = await device('aaaa', true)
    await write(a, 'Uno')
    await run(a, remote)
    const old = await device('viejo', true, manualClock('2026-01-01T10:00:00.000Z'))
    const photo = await addPhoto(old)
    const lost = await inNote(old, photo.id)
    const put = remote.put.bind(remote)
    remote.put = async (dir, name, bytes) => {
      if (dir === 'cambios') {
        remote.put = put
        // Lo que hace «Traer datos de una copia».
        await a.files.write(mediaPath(photo.id, 'jpg'), new Uint8Array([1, 2, 3, 4]))
        await a.files.write(thumbPath(photo.id), new Uint8Array([9, 9]))
        await mergeInto(a.store, [lost], [photo])
        await restartCursor(a.store, true)
      }
      return put(dir, name, bytes)
    }
    await write(a, 'Dos')
    await run(a, remote)
    await run(a, remote)
    const b = await device('bbbb', true)
    await run(b, remote)
    expect(await notes(b.store)).toEqual(['Dos', 'Fotos', 'Uno'])
    expect(await b.files.exists(mediaPath(photo.id, 'jpg'))).toBe(true)
    // Y ya está: la siguiente no vuelve a subir nada.
    expect(await run(a, remote)).toMatchObject({ sent: 0, uploaded: 0, pending: 0 })
  })

  it('con la app cerrada, si a un móvil le falta un paquete no lo salta: lo deja para la app', async () => {
    const remote = memoryRemote()
    const clock = manualClock()
    const a = await device('aaaa', true, clock)
    const b = await device('bbbb', true, clock)
    await write(a, 'Uno')
    await run(a, remote)
    await run(b, remote)
    for (const t of ['Dos', 'Tres']) {
      await write(a, t)
      await run(a, remote, { snapshotEvery: 1e9 })
    }
    remote.dirs.get('cambios')!.delete(packageName('aaaa', 2))
    const r = await pullInBackground({ store: b.store, remote, passphrase: PASS, iterations: ITER })
    expect(r).toMatchObject({ packages: 0, waiting: 'foto' })
    expect(await notes(b.store)).toEqual(['Uno'])
  })
})
