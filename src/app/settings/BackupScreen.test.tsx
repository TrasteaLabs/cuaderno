// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BackupScreen, restoreMessage } from './BackupScreen'
import { renderScreen, testServices } from '../../test/render'
import { META_LAST_BACKUP, META_PASSPHRASE } from '../../store/backup/backup'
import type { SyncService, SyncStatus } from '../../sync/service'

const deliver = vi.hoisted(() => vi.fn())
vi.mock('../../native/backupIo', () => ({ backupFileName: () => 'c.cuaderno', createBackupTarget: async () => ({ sink: async () => undefined, deliver }) }))
vi.mock('../../store/backup/backup', async (orig) => ({ ...(await orig<object>()), createBackup: async () => ({ records: 1, files: 1 }) }))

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

  it('lo que dice al traer una copia', () => {
    expect(restoreMessage('3 de marzo de 2026', 1, 0)).toBe('Copia del 3 de marzo de 2026: 1 registro nuevo o actualizado')
    expect(restoreMessage('3 de marzo de 2026', 2, 5)).toBe('Copia del 3 de marzo de 2026: 2 registros nuevos o actualizados')
    expect(restoreMessage('3 de marzo de 2026', 0, 1)).toBe('Copia del 3 de marzo de 2026: 1 archivo recuperado')
    expect(restoreMessage('3 de marzo de 2026', 0, 3)).toBe('Copia del 3 de marzo de 2026: 3 archivos recuperados')
    expect(restoreMessage('3 de marzo de 2026', 0, 0)).toBe('Copia del 3 de marzo de 2026: no había nada nuevo')
  })
})
