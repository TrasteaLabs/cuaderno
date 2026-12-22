import { describe, expect, it } from 'vitest'
import { formatBytes, unusedFiles, type Usage } from './storage'
import type { FileMeta } from '../../domain/types'

const file = (id: string, createdAt: string): FileMeta => ({ id, mime: 'image/jpeg', name: id, ext: 'jpg', size: 1, width: null, height: null, hasThumb: false, takenAt: null, createdAt, deletedAt: null, hlc: '', device: 'd' })

describe('Almacenamiento', () => {
  it('lo que no usa nadie, si tiene más de un día', () => {
    const now = new Date('2026-10-16T12:00:00Z').getTime()
    const u: Usage = { files: [file('a', '2026-10-10T00:00:00Z'), file('b', '2026-10-10T00:00:00Z'), file('c', '2026-10-16T11:00:00Z')], uses: new Map([['a', []]]), device: 'd' }
    expect(unusedFiles(u, now).map((f) => f.id)).toEqual(['b'])
  })

  it('lo que nadie usa de otro móvil, solo pasados 30 días: su recuerdo puede no haber llegado aún', () => {
    const now = new Date('2026-10-16T12:00:00Z').getTime()
    const u: Usage = { files: [file('reciente', '2026-09-20T00:00:00Z'), file('antiguo', '2026-09-10T00:00:00Z')], uses: new Map(), device: 'otro' }
    expect(unusedFiles(u, now).map((f) => f.id)).toEqual(['antiguo'])
  })

  it('escribe los tamaños en español', () => {
    expect(formatBytes(1_234_000_000)).toBe('1,2 GB')
    expect(formatBytes(820_400_000)).toBe('820 MB')
    expect(formatBytes(12_340_000)).toBe('12,3 MB')
    expect(formatBytes(340_000)).toBe('340 kB')
  })
})

describe('Un solo archivo por foto (D36)', () => {
  async function setup() {
    const { memoryStore } = await import('../../test/memoryStore')
    const { memoryFileStore, mediaPath, thumbPath } = await import('../../store/files')
    const store = await memoryStore()
    const files = memoryFileStore()
    const add = async (id: string, createdAt?: string) => {
      const f = await store.addFile({ id, mime: 'image/jpeg', name: id, ext: 'jpg', size: 10, width: null, height: null, hasThumb: true, takenAt: null })
      await files.write(mediaPath(id, 'jpg'), new Uint8Array([1]))
      await files.write(thumbPath(id), new Uint8Array([1]))
      if (createdAt) await store.writeFile({ ...f, createdAt })
      return { ...f, ...(createdAt ? { createdAt } : {}) }
    }
    return { store, files, add, mediaPath }
  }

  it('al cambiar una foto por otra, la vieja se borra del móvil y deja de usarse', async () => {
    const { store, files, add, mediaPath } = await setup()
    const old = await add('a')
    await add('b')
    const e = await store.create({ type: 'note', date: '2026-10-16', data: { title: 'x', text: '', files: ['a'], coverFileId: 'a', captions: { a: 'Chapotea' } } as never })
    const { swapFile } = await import('./storage')
    await swapFile(store, files, old, 'b')
    const after = await store.get<'note'>(e.id)
    expect(after?.data.captions).toEqual({ b: 'Chapotea' })
    expect(after?.data.files).toEqual(['b'])
    expect((after?.data as { coverFileId?: string }).coverFileId).toBe('b')
    expect(await files.exists(mediaPath('a', 'jpg'))).toBe(false)
    expect((await store.getFile('a'))?.deletedAt).not.toBeNull()
  })

  it('al abrir, borra lo que nadie usa desde ayer, los bytes de lo borrado y los temporales', async () => {
    const { store, files, add, mediaPath } = await setup()
    await add('viejo', '2026-01-01T00:00:00.000Z')
    await add('hoy')
    const usado = await add('usado', '2026-01-01T00:00:00.000Z')
    await store.create({ type: 'note', date: '2026-10-16', data: { title: 'x', text: '', files: [usado.id] } as never })
    const quitado = await add('quitado')
    await store.removeFile(quitado.id)
    await files.write('tmp/a.mp4', new Uint8Array([1]))
    const { tidyFiles } = await import('./storage')
    await tidyFiles(store, files)
    expect(await files.exists(mediaPath('viejo', 'jpg'))).toBe(false)
    expect(await files.exists(mediaPath('hoy', 'jpg'))).toBe(true)
    expect(await files.exists(mediaPath('usado', 'jpg'))).toBe(true)
    expect(await files.exists(mediaPath('quitado', 'jpg'))).toBe(false)
    expect(await files.exists('tmp/a.mp4')).toBe(false)
  })

  it('un archivo borrado que aún usa un registro vivo se recupera en vez de quedarse sin bytes', async () => {
    const { store, files, add, mediaPath } = await setup()
    await add('usada')
    await store.create({ type: 'note', date: '2026-10-16', data: { title: 'x', text: '', files: ['usada'] } })
    await store.removeFile('usada')
    const { tidyFiles } = await import('./storage')
    await tidyFiles(store, files)
    expect(await files.exists(mediaPath('usada', 'jpg'))).toBe(true)
    expect((await store.getFile('usada'))?.deletedAt).toBeNull()
  })

  it('al descartar un formulario, sus fotos se borran ya; las que usa un registro, no', async () => {
    const { store, files, add, mediaPath } = await setup()
    await add('nueva')
    await add('usada')
    await store.create({ type: 'note', date: '2026-10-16', data: { title: 'x', text: '', files: ['usada'] } as never })
    const { purgeUnusedIn } = await import('./storage')
    await purgeUnusedIn(store, files, [{ data: { files: ['nueva', 'usada'] } }])
    expect(await files.exists(mediaPath('nueva', 'jpg'))).toBe(false)
    expect((await store.getFile('nueva'))?.deletedAt).not.toBeNull()
    expect(await files.exists(mediaPath('usada', 'jpg'))).toBe(true)
  })

  it('al borrar un recuerdo, pasado el «Deshacer» sus fotos se borran salvo las que use otro', async () => {
    const { store, files, add, mediaPath } = await setup()
    await add('suya')
    await add('compartida')
    const e = await store.create({ type: 'note', date: '2026-10-16', data: { title: 'x', text: '', files: ['suya', 'compartida'] } as never })
    await store.create({ type: 'note', date: '2026-10-17', data: { title: 'y', text: '', files: ['compartida'] } as never })
    await store.remove(e.id)
    const { purgeUnusedIn, tidyFiles } = await import('./storage')
    // Recién borrado, el orden de al abrir no lo toca (se puede deshacer)…
    await tidyFiles(store, files)
    expect(await files.exists(mediaPath('suya', 'jpg'))).toBe(true)
    // …y pasado el «Deshacer», sí.
    await purgeUnusedIn(store, files, [e.data], new Set([e.id]))
    expect(await files.exists(mediaPath('suya', 'jpg'))).toBe(false)
    expect(await files.exists(mediaPath('compartida', 'jpg'))).toBe(true)
  })

  it('si se deshace el borrado, las fotos se quedan', async () => {
    const { store, files, add, mediaPath } = await setup()
    await add('suya')
    const e = await store.create({ type: 'note', date: '2026-10-16', data: { title: 'x', text: '', files: ['suya'] } as never })
    await store.remove(e.id)
    await store.restore(e.id)
    const { purgeUnusedIn } = await import('./storage')
    await purgeUnusedIn(store, files, [e.data], new Set([e.id]))
    expect(await files.exists(mediaPath('suya', 'jpg'))).toBe(true)
  })

  it('un registro borrado hace más de un día ya no retiene sus fotos', async () => {
    const { store } = await setup()
    await store.addFile({ id: 'f', mime: 'image/jpeg', name: 'f', ext: 'jpg', size: 1, width: null, height: null, hasThumb: false, takenAt: null })
    const e = await store.create({ type: 'note', date: '2026-10-16', data: { title: 'x', text: '', files: ['f'] } as never })
    await store.remove(e.id)
    const { loadUsage } = await import('./storage')
    expect((await loadUsage(store)).held?.has('f')).toBe(true)
    expect((await loadUsage(store, undefined, Date.now() + 2 * 86_400_000)).held?.has('f')).toBe(false)
  })
})
