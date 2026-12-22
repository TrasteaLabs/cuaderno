// @vitest-environment jsdom
/**
 * Encargo 002, P3 (inventario M4, M8, M10, C1): cada clase de superficie con su movimiento de Material 3, también con
 * «menos animaciones».
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fadeThrough } from '../motion'
import { sheetMotion } from './sheetDrag'
import * as spring from './spring'
import { ROUTES, surfaceOf } from '../../app/routes'
import { useCover } from './cover'
import { useRef } from 'react'

const UI = join(__dirname, '..')
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '')
const base = strip(readFileSync(join(UI, 'base.css'), 'utf8'))
const app = strip(readFileSync(join(UI, 'app.css'), 'utf8'))
const shell = readFileSync(join(UI, '..', 'app', 'Shell.tsx'), 'utf8')

afterEach(() => {
  delete document.documentElement.dataset.motion
})

describe('cambiar de pestaña: fade through de M3 (M4)', () => {
  it('la que entra aparece creciendo de 0,92 a 1; la opacidad con la curva que frena al final, sin hueco', () => {
    const root = document.documentElement.style
    root.setProperty('--dur', '300ms')
    root.setProperty('--ease-standard', 'cubic-bezier(0.2, 0, 0, 1)')
    root.setProperty('--ease-enter', 'cubic-bezier(0.05, 0.7, 0.1, 1)')
    const el = document.createElement('section')
    const animate = vi.fn()
    Object.assign(el, { animate })
    fadeThrough(el)
    for (const t of ['--dur', '--ease-standard', '--ease-enter']) root.removeProperty(t)
    const calls = animate.mock.calls as [Keyframe[], KeyframeAnimationOptions][]
    const scale = calls.find(([f]) => 'transform' in f[0])!
    const fade = calls.find(([f]) => 'opacity' in f[0])!
    expect(scale[0]).toEqual([{ transform: 'scale(0.92)' }, { transform: 'none' }])
    expect(fade[0]).toEqual([{ opacity: 0 }, { opacity: 1 }])
    expect(scale[1]).toMatchObject({ duration: 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' })
    expect(fade[1]).toMatchObject({ duration: 300, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)' })
  })

  it('con «menos animaciones», solo el fundido (sin crecer)', () => {
    document.documentElement.dataset.motion = 'reduced'
    const el = document.createElement('section')
    const animate = vi.fn()
    Object.assign(el, { animate })
    fadeThrough(el)
    const [frames] = animate.mock.calls[0]
    expect(JSON.stringify(frames)).not.toMatch(/scale/)
  })

  it('Shell usa fadeThrough al cambiar de pestaña', () => {
    expect(shell).toMatch(/fadeThrough\(el\)/)
  })
})

describe('la barra de pestañas de M3 (C1)', () => {
  it('sin el indicador líquido: una píldora detrás del icono de cada pestaña', () => {
    expect(shell).not.toMatch(/nav__indicator/)
    expect(app).not.toMatch(/\.nav__indicator/)
    expect(shell).toMatch(/nav__pill/)
    expect(app).toMatch(/\.nav__item\[aria-current='page'\] \.nav__pill::before\s*\{[^}]*opacity:\s*1/)
  })

  it('la píldora (detrás del icono, que no crece) se ensancha con muelle y se funde con la curva estándar', () => {
    const pill = app.match(/(?:^|\})\s*\.nav__pill::before\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(pill).toMatch(/transform var\(--dur-spring-normal\) var\(--ease-spring-normal\)/)
    expect(pill).toMatch(/opacity var\(--dur-fast\) var\(--ease-standard\)/)
    expect(pill).toMatch(/transform:\s*scaleX\(0\.5\)/)
  })
})

describe('la barra con la letra muy grande y con «menos animaciones» (revisiones de P3)', () => {
  it('con data-text=xl la barra crece y solo rotula la elegida; cada pestaña lleva su nombre en el botón', () => {
    expect(app).toMatch(/:root\[data-text='xl'\]\s*\{[^}]*--nav-h:\s*96px/)
    expect(app).toMatch(/:root\[data-text='xl'\] \.nav__item:not\(\[aria-current='page'\]\) \.nav__label\s*\{[^}]*display:\s*none/)
    expect(shell).toMatch(/className="nav__item"[^>]*aria-label=\{label\}/)
  })

  it('con «menos animaciones» la píldora se funde en --dur-reduced, sin ensancharse', () => {
    expect(app).toMatch(/:root\[data-motion='reduced'\] \.nav__pill::before\s*\{[^}]*transform:\s*none;[^}]*opacity var\(--dur-reduced\)/)
  })

  it('el asa de las hojas de la pila queda por debajo de los botones de su barra', () => {
    expect(base).toMatch(/\.screen--sheet \.topbar > :is\(button, \.btn, \.icon-btn\):not\(\.sheet__grip\)\s*\{[^}]*z-index:\s*2/)
    expect(base).toMatch(/\.screen--sheet \.sheet__grip\s*\{[^}]*z-index:\s*1/)
    // Y por encima del título, que no se pulsa: su zona de 48 px es suya (revisión de diseño de P4).
    expect(base).toMatch(/(?:^|\})\s*\.sheet__grip\s*\{[^}]*z-index:\s*1/)
  })
})

describe('las cubiertas (M8)', () => {
  it('cada ruta con su clase: las de `sheet`, hoja; las de `cover`, cubierta; el resto, pantalla', () => {
    for (const r of ROUTES) {
      const path = r.path.replace(/:\w+/g, 'x')
      expect(surfaceOf(path), r.path).toBe(r.sheet ? 'sheet' : r.cover ? 'cover' : 'screen')
    }
    expect(ROUTES.filter((r) => r.sheet).map((r) => r.path)).toEqual(['/registro/:id', '/nuevo/:type', '/editar/:id'])
    expect(ROUTES.filter((r) => r.cover).map((r) => r.path)).toEqual(['/recuerdos/camara'])
  })

  it('la cámara es cubierta; el registro sigue siendo hoja', () => {
    expect(surfaceOf('/recuerdos/camara')).toBe('cover')
    expect(surfaceOf('/registro/abc')).toBe('sheet')
    expect(surfaceOf('/vacunas')).toBe('screen')
  })

  it('una cubierta sube desde abajo, baja antes de quitarse (con el muelle normal) y no responde mientras baja', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    const springs = vi.spyOn(spring, 'tokenSpring')
    let leave: ((then: () => void) => void) | null = null
    function Probe() {
      const ref = useRef<HTMLDivElement>(null)
      leave = useCover(ref)
      return <div ref={ref} className="probe" />
    }
    render(<Probe />)
    const el = document.querySelector<HTMLElement>('.probe')!
    expect(el.style.transform).toMatch(/^translateY\(\d/)
    expect(springs).toHaveBeenLastCalledWith('--spring-wide')
    act(() => void vi.advanceTimersByTime(2000))
    expect(el.style.transform).toBe('')
    const gone = vi.fn()
    act(() => leave!(gone))
    act(() => leave!(gone))
    expect(springs).toHaveBeenLastCalledWith('--spring-normal')
    expect(el.inert).toBe(true)
    expect(gone).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(2000))
    springs.mockRestore()
    vi.useRealTimers()
    return Promise.resolve().then(() => expect(gone).toHaveBeenCalledTimes(1))
  })

  it('la cámara (cubierta de la pila) también baja con el muelle normal', () => {
    const src = readFileSync(join(UI, 'stackGestures.ts'), 'utf8')
    expect(src).toMatch(/closeSpring: cover \? '--spring-normal' : undefined/)
    expect(readFileSync(join(UI, '..', 'app', 'Shell.tsx'), 'utf8')).toMatch(/stackMotion\(el, sheet, scrim\.current, surface === 'cover'\)/)
  })

  it('recortar foto y recortar vídeo son cubiertas', () => {
    for (const f of ['CropSheet.tsx', 'VideoTrimSheet.tsx']) {
      const src = readFileSync(join(UI, f), 'utf8')
      expect(src, f).toMatch(/useCover\(root\)/)
      expect(src, f).toMatch(/leave\(onCancel\)/)
    }
  })

  // Revisión de P3: con la foto recortada escribiéndose, cancelar (la cruz o atrás) no hace nada.
  it('recortar foto no se cancela mientras guarda', () => {
    const src = readFileSync(join(UI, 'CropSheet.tsx'), 'utf8')
    expect(src).toMatch(/const cancel = \(\) => \{\s*if \(saving\) return false\s*leave\(onCancel\)/)
    expect(src).toMatch(/useBackHandler\(true, cancel,/)
    expect(src).toMatch(/onClick=\{cancel\} disabled=\{saving\}/)
  })
})

describe('«menos animaciones»: todas las clases, en fundido corto (M10)', () => {
  const blocks = [base.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/g)?.join('\n') ?? '', base]
  it.each([
    ['el diálogo', '.dialog'],
    ['su fondo', '.dialog-backdrop'],
    ['el aviso', '.snackbar'],
    ['la que entra de lado', '.screen.screen--from-next'],
    ['la que sustituye a otra en el sitio', '.screen--swap > *'],
  ])('%s entra con fade-in de --dur-reduced', (_, sel) => {
    const esc = sel.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&')
    for (const prefix of [":root\\[data-motion='reduced'\\]", ':root']) {
      const re = new RegExp(`${prefix} ${esc}[^{]*\\{[^}]*animation:\\s*fade-in var\\(--dur-reduced\\) var\\(--ease-standard\\)`)
      expect(blocks.some((b) => re.test(b)), `${prefix} ${sel}`).toBe(true)
    }
  })

  it.each(['.dialog.is-leaving', '.snackbar.is-leaving', '.screen.exit-fade', '.screen.exit-next'])('%s sale con un fundido de --dur-reduced', (sel) => {
    const esc = sel.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&')
    const re = new RegExp(`:root\\[data-motion='reduced'\\] ${esc}[^{]*\\{[^}]*transition:\\s*opacity var\\(--dur-reduced\\) var\\(--ease-standard\\)`)
    expect(re.test(base), sel).toBe(true)
  })

  it('--dur-reduced no baja a 0 con «menos animaciones»', () => {
    const tokens = readFileSync(join(UI, 'tokens.css'), 'utf8')
    expect(tokens).not.toMatch(/--dur-reduced:\s*0/)
  })

  it('el velo de una hoja se funde con ella, no aparece de golpe', () => {
    document.documentElement.dataset.motion = 'reduced'
    document.documentElement.style.setProperty('--dur-reduced', '150ms')
    const el = document.createElement('div')
    Object.assign(el, { animate: () => ({ finished: new Promise(() => undefined), cancel: () => undefined }) })
    const veil: number[] = []
    sheetMotion(el, { veil: (f) => veil.push(f) }).open()
    document.documentElement.style.removeProperty('--dur-reduced')
    expect(veil[0]).toBe(0)
    expect(veil).not.toContain(1)
  })
})
