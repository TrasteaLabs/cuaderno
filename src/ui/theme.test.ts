// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, getReduceTransparency, setReduceTransparency } from './theme'

const html = () => document.documentElement

describe('Reducir transparencia (H4)', () => {
  afterEach(() => {
    html().removeAttribute('data-transparency')
    vi.unstubAllGlobals()
  })

  it('por defecto, con transparencia', () => {
    expect(getReduceTransparency()).toBe(false)
  })

  it('el ajuste pone y quita data-transparency, y se recuerda', () => {
    setReduceTransparency(true)
    expect(html()).toHaveAttribute('data-transparency', 'reduced')
    expect(localStorage.getItem('cuaderno.transparency')).toBe('reduced')
    expect(getReduceTransparency()).toBe(true)
    setReduceTransparency(false)
    expect(html()).not.toHaveAttribute('data-transparency')
    expect(getReduceTransparency()).toBe(false)
  })

  it('al abrir la app, applyTheme pone lo guardado', () => {
    localStorage.setItem('cuaderno.transparency', 'reduced')
    applyTheme()
    expect(html()).toHaveAttribute('data-transparency', 'reduced')
  })

  it('sin localStorage, se aplica en esta sesión y no rompe', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') } })
    expect(getReduceTransparency()).toBe(false)
    setReduceTransparency(true)
    expect(html()).toHaveAttribute('data-transparency', 'reduced')
  })
})
