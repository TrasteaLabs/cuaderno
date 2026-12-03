/**
 * La pantalla de lado (encargo 002, H5; inventario M1, M2): el eje X de Material 3. Un solo progreso `p` (0 fuera, 1 en
 * su sitio) da las dos capas; volver es el mismo camino al revés, así que interrumpirlo no salta.
 */
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AXIS_FADE, axisFrame, screenMotion } from './screenMotion'
import { underneath } from '../stackGestures'

const SHIFT = 30

describe('el eje X de M3 (axisFrame)', () => {
  it('fuera del todo: la nueva, 30 px a la derecha y sin verse; la de debajo, en su sitio y entera', () => {
    expect(axisFrame(0, SHIFT)).toEqual({ x: SHIFT, opacity: 0, underX: 0, underOpacity: 1 })
  })

  it('en su sitio: la nueva entera; la de debajo, 30 px a la izquierda y apagada', () => {
    expect(axisFrame(1, SHIFT)).toEqual({ x: 0, opacity: 1, underX: -SHIFT, underOpacity: 0 })
  })

  it('la de debajo se apaga en el primer 35 % y la nueva aparece en el resto', () => {
    expect(AXIS_FADE).toBe(0.35)
    const at = axisFrame(AXIS_FADE, SHIFT)
    expect(at.underOpacity).toBe(0)
    expect(at.opacity).toBe(0)
    expect(axisFrame(0.2, SHIFT).opacity).toBe(0)
    expect(axisFrame(0.2, SHIFT).underOpacity).toBeCloseTo(1 - 0.2 / 0.35, 5)
    expect(axisFrame(0.675, SHIFT).opacity).toBeCloseTo(0.5, 5)
    expect(axisFrame(0.675, SHIFT).underOpacity).toBe(0)
  })

  it('el recorrido es lineal con el progreso: a la mitad, 15 px cada una', () => {
    const half = axisFrame(0.5, SHIFT)
    expect(half.x).toBeCloseTo(15, 5)
    expect(half.underX).toBeCloseTo(-15, 5)
  })

  it('lo que se pasa el muelle no saca nada de su sitio ni de 0–1', () => {
    expect(axisFrame(1.04, SHIFT)).toEqual(axisFrame(1, SHIFT))
    expect(axisFrame(-0.02, SHIFT)).toEqual(axisFrame(0, SHIFT))
  })
})

describe('screenMotion', () => {
  beforeEach(() => document.documentElement.style.setProperty('--shift-axis', '30px'))
  afterEach(() => {
    document.documentElement.style.removeProperty('--shift-axis')
    delete document.documentElement.dataset.motion
  })

  // Visto en el móvil de pruebas: sin esto, la nueva salía un fotograma entera antes de empezar a entrar.
  it('al abrir, ya en el mismo momento está fuera (30 px y sin verse) y la de debajo, entera', () => {
    const el = document.createElement('section')
    const under = document.createElement('section')
    screenMotion(el, () => [under]).open()
    expect(el.style.transform).toBe('translateX(30px)')
    expect(el.style.opacity).toBe('0')
    expect(under.style.transform).toBe('')
    expect(under.style.opacity).toBe('')
  })

  // Revisión de diseño de P2: la restaurada al abrir la app (o la que llegó de lado) ya está en su sitio; volver
  // desde ella no puede empezar desde fuera.
  it('una pantalla que no entró con open() vuelve desde su sitio, sin saltar fuera', () => {
    const el = document.createElement('section')
    void screenMotion(el, () => []).close()
    expect(el.style.transform).toBe('')
    expect(el.style.opacity).toBe('')
  })

  it('con «menos animaciones», al volver solo se apaga: no se mueve', () => {
    document.documentElement.dataset.motion = 'reduced'
    const el = document.createElement('section')
    const under = document.createElement('section')
    void screenMotion(el, () => [under]).close()
    expect(el.style.transform).toBe('')
    expect(under.style.transform).toBe('')
    expect(under.style.opacity).toBe('')
  })

  it('las barras de abajo solo se apagan (su desenfoque no se desplaza)', () => {
    const el = document.createElement('section')
    const bar = document.createElement('nav')
    const m = screenMotion(el, () => [bar])
    m.open()
    expect(bar.style.transform).toBe('')
  })
})

describe('underneath', () => {
  // Revisión de diseño de P2: con dos «atrás» seguidos, la que se iba volvía a aparecer como «la de debajo».
  it('salta lo que se está yendo', () => {
    const app = document.createElement('div')
    const root = document.createElement('section')
    root.dataset.root = 'true'
    const leaving = document.createElement('section')
    leaving.dataset.root = 'false'
    leaving.className = 'screen is-leaving'
    const top = document.createElement('section')
    top.dataset.root = 'false'
    app.append(root, leaving, top)
    document.body.append(app)
    expect(underneath(top)[0]).toBe(root)
    app.remove()
  })

  // 014 (D101): pantalla sobre pantalla, lo que tapa la de debajo está oculto y no se toca ni se apaga.
  it('pantalla sobre pantalla: solo la de debajo, no la pestaña oculta que tiene detrás', () => {
    const app = document.createElement('div')
    const root = document.createElement('section')
    root.dataset.root = 'true'
    root.dataset.buried = ''
    const under = document.createElement('section')
    under.dataset.root = 'false'
    const top = document.createElement('section')
    top.dataset.root = 'false'
    app.append(root, under, top)
    document.body.append(app)
    expect(underneath(top)).toEqual([under])
    // Si la de debajo es la pestaña (pantalla sobre pestaña), se apagan ella y su barra.
    under.remove()
    delete root.dataset.buried
    const bars = document.createElement('div')
    bars.className = 'shell-bars'
    const nav = document.createElement('nav')
    bars.append(nav)
    app.append(bars)
    expect(underneath(top)).toEqual([root, nav])
    app.remove()
  })
})
