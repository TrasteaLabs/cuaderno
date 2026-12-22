// @vitest-environment jsdom
import { Capacitor } from '@capacitor/core'
import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SyncScreen } from './SyncScreen'
import { renderScreen, testServices } from '../../test/render'
import { META_KEEP_MONTHS, type SyncService, type SyncStatus } from '../../sync/service'

describe('Sincronización, «Cómo funciona»', { timeout: 20_000 }, () => {
  afterEach(() => void vi.restoreAllMocks())

  it.each([
    [null, 'Aquí, todas las fotos.'],
    ['6', 'Aquí, lo reciente; lo demás, en miniatura.'],
  ])('en Android dice qué fotos guarda este móvil (meses elegidos: %s)', async (months, text) => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    const ctx = await testServices()
    await ctx.services.store.setMeta(META_KEEP_MONTHS, months)
    const status = { backend: 'google', account: null, running: false, error: null, lastAt: null, peers: {} } as unknown as SyncStatus
    const sync = { mirrorOriginals: true, getStatus: () => status, subscribe: () => () => undefined } as unknown as SyncService
    renderScreen(<SyncScreen />, { ...ctx, services: { ...ctx.services, sync } })
    fireEvent.click(await screen.findByRole('button', { name: /Cómo funciona/ }, { timeout: 5000 }))
    expect(await screen.findByText(text, {}, { timeout: 5000 })).toBeInTheDocument()
  })
})
