// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bootSteps, bootTimes, isColdStart, resetBootForTests, useBootCount } from './boot'
import { bezier } from './curve'

const KEY = 'cuaderno.boot.age-days'

beforeEach(() => {
  localStorage.clear()
  resetBootForTests({ visible: true })
  document.documentElement.removeAttribute('data-motion')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('arranque (encargo 001, H6)', () => {
  it('sin valor anterior, fundido y el valor de ya', () => {
    const { result } = renderHook(() => useBootCount('age-days', 24))
    expect(result.current).toEqual({ value: 24, mode: 'fade' })
    expect(localStorage.getItem(KEY)).toBe('24')
  })

  it('si no cambió, quieto', () => {
    localStorage.setItem(KEY, '24')
    const { result } = renderHook(() => useBootCount('age-days', 24))
    expect(result.current).toEqual({ value: 24, mode: 'still' })
  })

  it('si cambió, cuenta desde el último valor, en 40 pasos como mucho, y acaba en el valor', () => {
    vi.useFakeTimers()
    localStorage.setItem(KEY, '10')
    const seen: number[] = []
    const { result } = renderHook(() => {
      const r = useBootCount('age-days', 300)
      seen.push(r.value)
      return r
    })
    expect(result.current.mode).toBe('count')
    expect(result.current.value).toBe(10)
    act(() => void vi.advanceTimersByTime(2000))
    expect(result.current.value).toBe(300)
    const distinct = [...new Set(seen)]
    expect(distinct[0]).toBe(10)
    expect(distinct.at(-1)).toBe(300)
    // El de partida más, como mucho, 40 pasos.
    expect(distinct.length).toBeLessThanOrEqual(41)
    // Siempre hacia delante.
    expect(distinct).toEqual([...distinct].sort((a, b) => a - b))
    expect(localStorage.getItem(KEY)).toBe('300')
  })

  it('los pasos: pocos días, uno por día; muchos, 40 que acaban en el valor', () => {
    expect(bootSteps(10, 13)).toEqual([11, 12, 13])
    const many = bootSteps(0, 1000)
    expect(many).toHaveLength(40)
    expect(many.at(-1)).toBe(1000)
    expect(bootSteps(5, 5)).toEqual([])
    // Hacia atrás (cambió la fecha de nacimiento), también acaba en el valor.
    expect(bootSteps(20, 17)).toEqual([19, 18, 17])
  })

  // Cristal 1.6 (D27; encargo 012): con «menos animaciones», la cifra que cambió no se queda quieta: se funde (150 ms).
  it('con menos animaciones, el valor de ya con un fundido si cambió; quieto si no', () => {
    document.documentElement.dataset.motion = 'reduced'
    localStorage.setItem(KEY, '10')
    const { result } = renderHook(() => useBootCount('age-days', 24))
    expect(result.current).toEqual({ value: 24, mode: 'fade' })
    resetBootForTests({ visible: true })
    const again = renderHook(() => useBootCount('age-days', 24))
    expect(again.result.current).toEqual({ value: 24, mode: 'still' })
  })

  it('los tiempos de los pasos: 500 ms con --ease-out, más seguidos al principio', () => {
    const t = bootTimes(40, 500, bezier(0.23, 1, 0.32, 1))
    expect(t).toHaveLength(40)
    expect(t.at(-1)).toBe(500)
    expect(t).toEqual([...t].sort((a, b) => a - b))
    // La mitad del camino, muy antes de la mitad del tiempo.
    expect(t[19]).toBeLessThan(150)
    expect(bootTimes(0, 500, bezier(0.23, 1, 0.32, 1))).toEqual([])
  })

  it('al volver de segundo plano, quieto en el valor', () => {
    localStorage.setItem(KEY, '10')
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(isColdStart()).toBe(false)
    const { result } = renderHook(() => useBootCount('age-days', 24))
    expect(result.current).toEqual({ value: 24, mode: 'still' })
  })

  it('si el proceso arrancó con la app oculta (un aviso, el widget), no es arranque en frío', () => {
    resetBootForTests({ visible: false })
    expect(isColdStart()).toBe(false)
  })

  it('el arranque en frío es solo la primera vez: lo que se monta después ya no cuenta', () => {
    vi.useFakeTimers()
    localStorage.setItem(KEY, '10')
    expect(isColdStart()).toBe(true)
    renderHook(() => useBootCount('age-days', 24))
    act(() => void vi.advanceTimersByTime(2000))
    expect(isColdStart()).toBe(false)
    localStorage.setItem(KEY, '10')
    const { result } = renderHook(() => useBootCount('age-days', 24))
    expect(result.current).toEqual({ value: 24, mode: 'still' })
  })
})
