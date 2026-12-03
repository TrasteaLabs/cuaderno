// @vitest-environment jsdom
/** Dos «atrás» seguidos (revisión de diseño de P2): la de en medio sale desde lo poco que se veía, sin reaparecer. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screenMotion } from './screenMotion'

describe('dos «atrás» seguidos', () => {
  let frames: FrameRequestCallback[] = []
  let now = 0
  beforeEach(() => {
    document.documentElement.style.setProperty('--shift-axis', '30px')
    frames = []
    now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.documentElement.style.removeProperty('--shift-axis')
  })
  // `reverse`: los muelles de un mismo fotograma, en el orden contrario (el navegador no promete el orden de dos bucles).
  const tick = (n: number, reverse = false) => {
    for (let i = 0; i < n; i++) {
      now += 16
      const run = reverse ? [...frames].reverse() : frames
      frames = []
      for (const cb of run) cb(now)
    }
  }

  it('la de en medio no vuelve a verse entera', () => {
    const root = document.createElement('section')
    const middle = document.createElement('section')
    const top = document.createElement('section')
    void screenMotion(top, () => [middle]).close()
    tick(4)
    expect(Number(middle.style.opacity)).toBeLessThan(0.5)
    void screenMotion(middle, () => [root]).close()
    const seen: number[] = []
    for (let i = 0; i < 30; i++) {
      tick(1)
      seen.push(middle.style.opacity === '' ? 1 : Number(middle.style.opacity))
    }
    expect(Math.max(...seen)).toBeLessThan(0.5)
  })

  it('al irse la de arriba, no destapa lo de más abajo, que aún pinta la de en medio', () => {
    const root = document.createElement('section')
    const middle = document.createElement('section')
    const top = document.createElement('section')
    // Como `underneath` en la app: en cuanto la de en medio se va, lo de debajo de la de arriba pasa a ser la raíz.
    let middleLeaving = false
    void screenMotion(top, () => (middleLeaving ? [root] : [middle])).close()
    tick(3)
    middleLeaving = true
    void screenMotion(middle, () => [root]).close()
    for (let i = 0; i < 80; i++) {
      tick(1, true)
      if (middle.style.opacity === '' || frames.length === 0) break
      // Mientras la de en medio se sigue yendo, la raíz va con lo que ella le pinta: nunca entera de golpe.
      expect(root.style.opacity, `fotograma ${i}`).not.toBe('')
    }
  })
})
