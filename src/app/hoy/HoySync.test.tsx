// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AL_DIA, type SyncBadgeInfo } from '../settings/SyncScreen'
import { BUSY_AFTER_MS, useCalmBadge } from './HoySync'

const BUSY: SyncBadgeInfo = { tone: 'busy', icon: 'sync', label: 'Poniéndose al día', text: null }
const OFF: SyncBadgeInfo = { tone: 'warn', icon: 'cloud_off', label: 'Sin conexión', text: 'Sin conexión · lo apuntado se guarda aquí' }

// 026 (D112): Hoy no parpadea por un trabajo corto de la sincronización.
describe('el icono de Hoy sin parpadeos', () => {
  afterEach(() => vi.useRealTimers())

  it('al día, un trabajo corto no cambia el icono; uno largo, sí', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ b }) => useCalmBadge(b), { initialProps: { b: AL_DIA } })
    rerender({ b: BUSY })
    expect(result.current).toBe(AL_DIA)
    rerender({ b: AL_DIA })
    rerender({ b: BUSY })
    act(() => vi.advanceTimersByTime(BUSY_AFTER_MS - 100))
    expect(result.current).toBe(AL_DIA)
    act(() => vi.advanceTimersByTime(200))
    expect(result.current).toBe(BUSY)
  })

  it('al volver la red, el trabajo se ve en el momento: no se finge «Al día»', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ b }) => useCalmBadge(b), { initialProps: { b: OFF } })
    rerender({ b: BUSY })
    expect(result.current).toBe(BUSY)
  })

  it('sin sincronización, nada', () => {
    const { result } = renderHook(() => useCalmBadge(null))
    expect(result.current).toBeNull()
  })
})
