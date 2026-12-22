// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DriveSpace } from './DriveSpace'
import { renderScreen, testServices } from '../../test/render'
import { META_PASSPHRASE } from '../../store/backup/backup'
import { mediaPath, thumbPath } from '../../store/files'
import { memoryRemote } from '../../sync/remote'
import { META_KEEP_MONTHS, META_SYNC_BACKEND, SyncService, type SyncStatus } from '../../sync/service'

describe('Qué se guarda en el móvil', () => {
  it('sin nada solo en Drive, no dice que lo anterior está allí', async () => {
    const ctx = await testServices()
    await ctx.services.store.setMeta(META_KEEP_MONTHS, '3')
    const status = { backend: 'google' } as unknown as SyncStatus
    const sync = { mirrorOriginals: true, getStatus: () => status, subscribe: () => () => undefined } as unknown as SyncService
    renderScreen(<DriveSpace files={[]} />, { ...ctx, services: { ...ctx.services, sync } })
    expect(await screen.findByText('Qué se guarda en el móvil')).toBeInTheDocument()
    expect(screen.queryByText(/Lo anterior está solo en Drive/)).toBeNull()
  })

  it('al volver a «Todo», los originales que estaban solo en Drive vuelven en esa vuelta', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T10:00:00'))
    const ctx = await testServices()
    const { store, files } = ctx.services
    const add = async (day: string) => {
      const f = await store.addFile({ id: crypto.randomUUID(), mime: 'image/jpeg', name: 'a.jpg', ext: 'jpg', size: 3, width: 1, height: 1, hasThumb: true, takenAt: `${day}T10:00:00` })
      await files.write(mediaPath(f.id, 'jpg'), new Uint8Array([1, 2, 3]))
      await files.write(thumbPath(f.id), new Uint8Array([9]))
      await store.create({ type: 'note', childId: ctx.child.id, date: day, data: { title: 'Una foto', text: '', files: [f.id] } })
      return f.id
    }
    const ids = [await add('2026-01-01'), await add('2026-02-01'), await add('2026-03-01')]
    await store.setMeta(META_PASSPHRASE, 'una frase de prueba')
    await store.setMeta(META_SYNC_BACKEND, 'dev')
    await store.setMeta(META_KEEP_MONTHS, '3')
    const remote = memoryRemote()
    const sync = new SyncService(store, files, true, () => remote)
    await sync.init()
    await sync.sync()
    const here = async () => (await Promise.all(ids.map((id) => files.exists(mediaPath(id, 'jpg'))))).filter(Boolean).length
    expect(await here()).toBe(0)
    // Una hora después, con una foto nueva ya subida, las vueltas solo miran lo de los últimos minutos.
    vi.setSystemTime(new Date('2026-12-01T11:00:00'))
    await add('2026-12-01')
    await sync.sync()
    await sync.sync()
    renderScreen(<DriveSpace files={await store.listFiles()} />, { ...ctx, services: { ...ctx.services, sync } })
    fireEvent.click(await screen.findByRole('radio', { name: 'Todo' }, { timeout: 5000 }))
    await waitFor(async () => expect(await here()).toBe(3), { timeout: 5000 })
  }, 20_000)
})
