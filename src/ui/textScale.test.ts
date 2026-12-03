// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { textStep, watchTextScale } from './textScale'

describe('La letra del sistema, para el CSS', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-text')
    document.documentElement.style.fontSize = ''
  })

  it('el tramo: normal, grande (desde el 110 %) y muy grande (desde el 160 %)', () => {
    expect(textStep(16)).toBe('m')
    expect(textStep(17)).toBe('m')
    expect(textStep(17.6)).toBe('l')
    expect(textStep(24)).toBe('l')
    expect(textStep(25.6)).toBe('xl')
    expect(textStep(32)).toBe('xl')
  })

  it('lo pone en <html> al empezar, con la letra que haya (en Android, el zoom de texto del WebView)', () => {
    document.documentElement.style.fontSize = '200%'
    const stop = watchTextScale()
    expect(document.documentElement.dataset.text).toBe('xl')
    stop()
  })

  // Encargo 002 (L17): el zoom, para que lo de 28 px o más no crezca más de 1,3 veces (--big-text en tokens.css).
  it('apunta el zoom de la letra en --text-zoom', () => {
    document.documentElement.style.fontSize = '200%'
    let stop = watchTextScale()
    expect(document.documentElement.style.getPropertyValue('--text-zoom')).toBe('2')
    stop()
    document.documentElement.style.fontSize = ''
    stop = watchTextScale()
    expect(document.documentElement.style.getPropertyValue('--text-zoom')).toBe('1')
    stop()
  })
})
