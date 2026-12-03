// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ServicesProvider } from '../services'
import { ChildProvider } from '../child'
import { testServices } from '../../test/render'
import { DEFAULT_SCENE_COLORS, type SceneColors } from '../../ui/scene/sceneColors'
import { SCENE_CACHE_KEY, sceneIo, useSceneColors } from './useSceneColors'
import { childItemKey } from '../childStorage'

type Ctx = Awaited<ReturnType<typeof testServices>>

const RED: SceneColors = ['#cc5544', '#dd8877', '#eeaa99']
const BLUE: SceneColors = ['#4455cc', '#7788dd', '#99aaee']

function wrapper(ctx: Ctx) {
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider value={ctx.services}>
      <ChildProvider child={ctx.child}>{children}</ChildProvider>
    </ServicesProvider>
  )
}

/** Un recuerdo con una foto (o un papel, con `paper`). */
async function addPhoto(ctx: Ctx, id: string, createdDay: string, opts: { mime?: string; paper?: boolean } = {}) {
  const { store } = ctx.services
  await store.addFile({ id, mime: opts.mime ?? 'image/jpeg', name: id, ext: 'jpg', size: 10, width: 32, height: 32, hasThumb: true, takenAt: `${createdDay}T10:00:00.000Z` })
  if (opts.paper) await store.create({ type: 'document', childId: ctx.child.id, date: createdDay, time: null, data: { title: 'Pasaporte', category: 'identidad', files: [id] } })
  else await store.create({ type: 'note', childId: ctx.child.id, date: createdDay, time: null, data: { title: id, text: '', files: [id] } })
}

describe('useSceneColors', () => {
  let read: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    read = vi.spyOn(sceneIo, 'read').mockImplementation(async (_services, fileId) => (fileId === 'roja' ? RED : BLUE))
  })
  afterEach(() => {
    read.mockRestore()
    vi.unstubAllGlobals()
  })

  it('sin fotos, los colores por defecto y sin leer nada', async () => {
    const ctx = await testServices()
    const { result } = renderHook(() => useSceneColors(), { wrapper: wrapper(ctx) })
    await act(async () => undefined)
    expect(result.current).toEqual(DEFAULT_SCENE_COLORS)
    expect(read).not.toHaveBeenCalled()
  })

  it('saca los colores de la última foto, los guarda y no recalcula si el fileId no cambia', async () => {
    const ctx = await testServices()
    await addPhoto(ctx, 'roja', '2026-11-01')
    const { result, rerender } = renderHook(() => useSceneColors(), { wrapper: wrapper(ctx) })
    await waitFor(() => expect(result.current).toEqual(RED))
    // Con la clave de su niño (017).
    expect(JSON.parse(localStorage.getItem(childItemKey(SCENE_CACHE_KEY, ctx.child.id))!)).toEqual({ v: 1, fileId: 'roja', colors: RED })
    rerender()
    await act(async () => undefined)
    expect(read).toHaveBeenCalledTimes(1)

    // Otra vez abierta la app: sale de lo guardado, sin volver a leer la foto.
    const again = renderHook(() => useSceneColors(), { wrapper: wrapper(ctx) })
    expect(again.result.current).toEqual(RED)
    await act(async () => undefined)
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('recalcula cuando llega una foto más reciente', async () => {
    const ctx = await testServices()
    await addPhoto(ctx, 'roja', '2026-11-01')
    const { result } = renderHook(() => useSceneColors(), { wrapper: wrapper(ctx) })
    await waitFor(() => expect(result.current).toEqual(RED))
    await act(async () => addPhoto(ctx, 'azul', '2026-11-05'))
    await waitFor(() => expect(result.current).toEqual(BLUE))
    expect(read).toHaveBeenLastCalledWith(ctx.services, 'azul')
  })

  it('los adjuntos de Papeles no cuentan', async () => {
    const ctx = await testServices()
    await addPhoto(ctx, 'roja', '2026-11-01')
    await addPhoto(ctx, 'pasaporte', '2026-11-06', { paper: true })
    const { result } = renderHook(() => useSceneColors(), { wrapper: wrapper(ctx) })
    await waitFor(() => expect(result.current).toEqual(RED))
    expect(read).not.toHaveBeenCalledWith(ctx.services, 'pasaporte')
  })

  it('si la lectura falla, los colores por defecto', async () => {
    read.mockRejectedValue(new Error('sin miniatura'))
    const ctx = await testServices()
    await addPhoto(ctx, 'roja', '2026-11-01')
    const { result } = renderHook(() => useSceneColors(), { wrapper: wrapper(ctx) })
    await waitFor(() => expect(read).toHaveBeenCalled())
    await act(async () => undefined)
    expect(result.current).toEqual(DEFAULT_SCENE_COLORS)
  })

  it('lo guardado roto o de otra versión no cuenta', async () => {
    localStorage.setItem(SCENE_CACHE_KEY, '{roto')
    const ctx = await testServices()
    await addPhoto(ctx, 'roja', '2026-11-01')
    const { result } = renderHook(() => useSceneColors(), { wrapper: wrapper(ctx) })
    await waitFor(() => expect(result.current).toEqual(RED))
  })

  it('sin localStorage, no rompe', async () => {
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') }, removeItem: () => undefined, clear: () => undefined }
    vi.stubGlobal('localStorage', broken)
    const ctx = await testServices()
    await addPhoto(ctx, 'roja', '2026-11-01')
    const { result } = renderHook(() => useSceneColors(), { wrapper: wrapper(ctx) })
    await waitFor(() => expect(result.current).toEqual(RED))
  })
})
