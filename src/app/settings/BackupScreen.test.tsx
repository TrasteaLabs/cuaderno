// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BackupScreen, restoreMessage, RestoreSheet } from './BackupScreen'
import { renderScreen, testServices } from '../../test/render'
import { META_LAST_BACKUP, META_PASSPHRASE } from '../../store/backup/backup'
import { mediaPath, memoryFileStore } from '../../store/files'
import { memoryRemote, RemoteError } from '../../sync/remote'
import { META_SYNC_BACKEND, SyncService, type SyncStatus } from '../../sync/service'
import { manualClock, memoryStore } from '../../test/memoryStore'

const deliver = vi.hoisted(() => vi.fn())
vi.mock('../../native/backupIo', () => ({ backupFileName: () => 'c.cuaderno', createBackupTarget: async () => ({ sink: async () => undefined, deliver }) }))
const created = vi.hoisted(() => ({ run: async (..._: unknown[]): Promise<{ records: number; files: number; missing: number }> => ({ records: 1, files: 1, missing: 0 }) }))
vi.mock('../../store/backup/backup', async (orig) => ({ ...(await orig<object>()), createBackup: (...a: unknown[]) => created.run(...a) }))

const WAIT = { timeout: 5000 }

async function mount(error: SyncStatus['error'] | undefined = undefined) {
  const ctx = await testServices()
  await ctx.services.store.setMeta(META_PASSPHRASE, 'una frase de prueba')
  const status = { backend: 'google', error, lastAt: null } as unknown as SyncStatus
  const sync = error === undefined ? null : ({ getStatus: () => status, subscribe: () => () => undefined } as unknown as SyncService)
  renderScreen(<BackupScreen />, { ...ctx, services: { ...ctx.services, sync } })
  return ctx.services.store
}

describe('Copia de seguridad', { timeout: 20_000 }, () => {
  beforeEach(() => {
    deliver.mockReset()
    vi.restoreAllMocks()
  })

  it('si se cancela «Compartir», no queda apuntada como hecha', async () => {
    deliver.mockRejectedValue(new Error('Share canceled'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = await mount()
    await screen.findByText('Configurada', {}, WAIT)
    fireEvent.click(screen.getByRole('button', { name: /Hacer copia y guardarla/ }))
    await waitFor(() => expect(deliver).toHaveBeenCalled(), WAIT)
    await waitFor(() => expect(screen.queryByText(/Preparando|Cifrando/)).toBeNull(), WAIT)
    expect(await store.getMeta(META_LAST_BACKUP)).toBeNull()
  })

  it('entregada, queda apuntada y lo dice en singular', async () => {
    const store = await mount()
    await screen.findByText('Configurada', {}, WAIT)
    fireEvent.click(screen.getByRole('button', { name: /Hacer copia y guardarla/ }))
    expect(await screen.findByText('Copia lista: 1 registro y 1 archivo', {}, WAIT)).toBeInTheDocument()
    expect(await store.getMeta(META_LAST_BACKUP)).not.toBeNull()
  })

  it('si falta algún archivo, lo dice', async () => {
    vi.spyOn(created, 'run').mockResolvedValue({ records: 3, files: 1, missing: 2 })
    await mount()
    await screen.findByText('Configurada', {}, WAIT)
    fireEvent.click(screen.getByRole('button', { name: /Hacer copia y guardarla/ }))
    expect(await screen.findByText('Faltan 2 archivos que no están en este móvil', {}, WAIT)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }))
  })

  it('con la sincronización conectada, la frase de paso se ve (hace falta en el otro móvil) y no se cambia', async () => {
    await mount(null)
    await screen.findByText('Configurada', {}, WAIT)
    fireEvent.click(screen.getByRole('button', { name: /^Frase de paso de la familia/ }))
    const field = await screen.findByLabelText<HTMLInputElement>('Frase', {}, WAIT)
    expect(field.readOnly).toBe(true)
    expect(field.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: /Mostrar/ }))
    expect(field.type).toBe('text')
    expect(field.value).toBe('una frase de prueba')
    expect(screen.getByText('No se cambia mientras sincronizáis.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
    expect(screen.queryByLabelText('Repetidla')).toBeNull()
  })

  it('si la sincronización pide otra frase, sí se puede poner', async () => {
    await mount({ code: 'clave', message: '' })
    await screen.findByText('Configurada', {}, WAIT)
    fireEvent.click(screen.getByRole('button', { name: /^Frase de paso de la familia/ }))
    expect(await screen.findByRole('button', { name: 'Guardar' }, WAIT)).toBeInTheDocument()
    expect((screen.getByLabelText('Frase') as HTMLInputElement).readOnly).toBe(false)
  })

  describe('sin conexión, con la sincronización conectada', () => {
    async function offline(here: boolean) {
      const { createBackup } = await vi.importActual<typeof import('../../store/backup/backup')>('../../store/backup/backup')
      const spy = vi.spyOn(created, 'run').mockImplementation((...a) => (createBackup as (...a: unknown[]) => ReturnType<typeof created.run>)(...a))
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const ctx = await testServices()
      const { store, files } = ctx.services
      await store.setMeta(META_PASSPHRASE, 'una frase de prueba')
      await store.setMeta(META_SYNC_BACKEND, 'dev')
      const f = await store.addFile({ id: crypto.randomUUID(), mime: 'image/jpeg', name: 'a.jpg', ext: 'jpg', size: 3, width: 1, height: 1, hasThumb: false, takenAt: null })
      await store.create({ type: 'note', childId: ctx.child.id, date: '2026-10-01', data: { title: 'Una foto', text: '', files: [f.id] } })
      if (here) await files.write(mediaPath(f.id, 'jpg'), new Uint8Array([1, 2, 3]))
      const remote = memoryRemote()
      remote.list = async () => {
        throw new RemoteError('red', 'Sin conexión')
      }
      const sync = new SyncService(store, files, true, () => remote)
      await sync.init()
      renderScreen(<BackupScreen />, { ...ctx, services: { ...ctx.services, sync } })
      await screen.findByText('Configurada', {}, WAIT)
      fireEvent.click(screen.getByRole('button', { name: /Hacer una copia completa/ }))
      return { store, spy }
    }

    it('si todo está en el móvil, la copia se hace', async () => {
      const { store } = await offline(true)
      expect(await screen.findByText('Copia lista: 2 registros y 1 archivo', {}, WAIT)).toBeInTheDocument()
      expect(await store.getMeta(META_LAST_BACKUP)).not.toBeNull()
    })

    it('si falta una foto que está en Drive, no la hace a medias y dice por qué', async () => {
      const { store } = await offline(false)
      expect(await screen.findByText('Hay fotos que solo están en Drive. Probad otra vez con conexión.', {}, WAIT)).toBeInTheDocument()
      expect(deliver).not.toHaveBeenCalled()
      expect(await store.getMeta(META_LAST_BACKUP)).toBeNull()
    })
  })

  it.each([['con sus fotos', false], ['y también, en la siguiente, si algo falla después de traerla', true]])('lo que trae una copia sube a Drive en esa misma vuelta, %s', async (_, fails) => {
    const PASS = 'una frase de prueba'
    // La copia de hace meses: una nota con su foto, con marcas anteriores a todo lo de este móvil.
    const old = await memoryStore('antiguo', manualClock('2026-03-01T10:00:00.000Z').now)
    const oldFiles = memoryFileStore()
    const photo = await old.addFile({ id: crypto.randomUUID(), mime: 'image/jpeg', name: 'a.jpg', ext: 'jpg', size: 3, width: 1, height: 1, hasThumb: false, takenAt: null })
    await oldFiles.write(mediaPath(photo.id, 'jpg'), new Uint8Array([1, 2, 3]))
    await old.create({ type: 'note', date: '2026-03-01', data: { title: 'De la copia', text: '', files: [photo.id] } })
    const parts: Uint8Array[] = []
    const { createBackup } = await vi.importActual<typeof import('../../store/backup/backup')>('../../store/backup/backup')
    await createBackup(old, oldFiles, PASS, async (b) => void parts.push(b), { iterations: 1000 })

    const ctx = await testServices()
    const { store, files } = ctx.services
    await store.setMeta(META_PASSPHRASE, PASS)
    await store.setMeta(META_SYNC_BACKEND, 'dev')
    const remote = memoryRemote()
    const sync = new SyncService(store, files, true, () => remote)
    await sync.init()
    await sync.sync()
    expect(remote.dirs.get('archivos')!.size).toBe(0)
    const file = new File(parts as BlobPart[], 'c.cuaderno')
    if (fails) vi.spyOn(files, 'clearTmp').mockRejectedValueOnce(new Error('sin espacio'))
    const done = vi.fn()
    renderScreen(<RestoreSheet file={file} defaultPass={PASS} onClose={() => undefined} onDone={done} />, { ...ctx, services: { ...ctx.services, sync } })
    fireEvent.click(await screen.findByRole('button', { name: 'Traer datos' }, WAIT))
    if (fails) {
      await screen.findByText('sin espacio', {}, WAIT)
      await sync.sync()
    } else await waitFor(() => expect(done).toHaveBeenCalled(), WAIT)
    await waitFor(() => expect(remote.dirs.get('archivos')!.has(`${photo.id}.jpg`)).toBe(true), WAIT)
    expect(remote.dirs.get('cambios')!.size).toBe(2)
  })

  it('lo que dice al traer una copia', () => {
    expect(restoreMessage('3 de marzo de 2026', 1, 0)).toBe('Copia del 3 de marzo de 2026: 1 registro nuevo o actualizado')
    expect(restoreMessage('3 de marzo de 2026', 2, 5)).toBe('Copia del 3 de marzo de 2026: 2 registros nuevos o actualizados')
    expect(restoreMessage('3 de marzo de 2026', 0, 1)).toBe('Copia del 3 de marzo de 2026: 1 archivo recuperado')
    expect(restoreMessage('3 de marzo de 2026', 0, 3)).toBe('Copia del 3 de marzo de 2026: 3 archivos recuperados')
    expect(restoreMessage('3 de marzo de 2026', 0, 0)).toBe('Copia del 3 de marzo de 2026: no había nada nuevo')
  })
})
