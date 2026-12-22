// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DriveSpace } from './DriveSpace'
import { renderScreen, testServices } from '../../test/render'
import { META_KEEP_MONTHS, type SyncService, type SyncStatus } from '../../sync/service'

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
})
