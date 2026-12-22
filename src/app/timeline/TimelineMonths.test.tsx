// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TimelineMonths } from './TimelineMonths'
import { buildTimeline, type TimelineMonth } from './buildTimeline'
import { renderScreen, testServices } from '../../test/render'

const css = readFileSync(join(__dirname, 'timeline.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * Tras la entrega del 002: en el Diario con la luz de su foto, la cabecera de cada mes pintaba una franja lisa
 * del papel. Ahora solo pinta su fondo cuando se queda pegada arriba, y no deja hueco en la lista.
 */
describe('la cabecera del mes', () => {
  afterEach(() => void vi.unstubAllGlobals())
  const months = [
    { key: '2026-11', days: [{ date: '2026-11-09', items: [] }] },
    { key: '2026-10', days: [{ date: '2026-10-20', items: [] }] },
  ] as unknown as TimelineMonth[]

  it('solo lleva fondo pegada arriba (data-stuck)', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => (cb(0), 0))
    const { container } = render(
      <section className="screen" data-testid="s">
        <TimelineMonths months={months} birth="2025-08-06" />
      </section>,
    )
    const scroller = container.querySelector<HTMLElement>('.screen')!
    const [first, second] = [...container.querySelectorAll<HTMLElement>('.tl-month__head')]
    scroller.getBoundingClientRect = () => ({ top: 0 }) as DOMRect
    let firstTop = 300
    first.getBoundingClientRect = () => ({ top: firstTop }) as DOMRect
    second.getBoundingClientRect = () => ({ top: 900 }) as DOMRect
    fireEvent.scroll(scroller)
    expect(first).not.toHaveAttribute('data-stuck')
    firstTop = 0
    fireEvent.scroll(scroller)
    expect(first).toHaveAttribute('data-stuck')
    expect(second).not.toHaveAttribute('data-stuck')
  })

  it('sin fondo ni hueco en la lista y dejando pasar los toques; pegada, con fondo y parándolos', () => {
    const head = css.match(/(?:^|\})\s*\.tl-month__head\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(head).toMatch(/background:\s*transparent/)
    // Sin animar el color (solo opacidad): el fondo va en su capa, como la barra superior.
    expect(head).not.toMatch(/transition:[^;]*background/)
    expect(css).toMatch(/\.tl-month__head\[data-stuck\]::after\s*\{[^}]*opacity:\s*1/)
    expect(head).toMatch(/margin:\s*calc\(-1 \* var\(--safe-top\)\)/)
    expect(head).toMatch(/pointer-events:\s*none/)
    expect(css).toMatch(/\.tl-month__head::after\s*\{[^}]*background:\s*linear-gradient\(var\(--opaque\), var\(--opaque\)\), var\(--paper\)/)
    expect(css).toMatch(/\.tl-month__head\[data-stuck\]\s*\{[^}]*border-bottom-color:\s*var\(--line\)/)
    // Pegada tapa las filas que pasan por debajo: los toques son suyos.
    expect(css).toMatch(/\.tl-month__head\[data-stuck\]\s*\{[^}]*pointer-events:\s*auto/)
  })

  // 003 P3 (fila 8 del inventario): en Consultas y Buscar (pantallas con barra superior) la cabecera pegada quedaba
  // debajo de la barra y no se veía. Allí se pega bajo la barra; en el Diario (sin barra), arriba como siempre.
  it('en una pantalla con barra superior, el top de la cabecera pegada incluye la barra', () => {
    const rule = css.match(/(?:^|\})\s*\.screen:has\(\.topbar\) \.tl-month__head\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toMatch(/top:\s*calc\(var\(--topbar-h\) - var\(--safe-top\)\)/)
    const base = readFileSync(join(__dirname, '../../ui/base.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    // La barra mide lo que dice --topbar-h, así que las dos no se separan.
    expect(base).toMatch(/(?:^|\})\s*\.topbar\s*\{[^}]*min-height:\s*var\(--topbar-h\)/)
  })

  it('con barra, la cabecera cuenta como pegada al llegar bajo la barra, no arriba del todo', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => (cb(0), 0))
    const { container } = render(
      <section className="screen">
        <TimelineMonths months={months} birth="2025-08-06" />
      </section>,
    )
    const scroller = container.querySelector<HTMLElement>('.screen')!
    const [first] = [...container.querySelectorAll<HTMLElement>('.tl-month__head')]
    // jsdom no aplica la hoja de estilos: el top calculado (56 − 0) se pone a mano.
    first.style.top = '56px'
    scroller.getBoundingClientRect = () => ({ top: 0 }) as DOMRect
    let firstTop = 200
    first.getBoundingClientRect = () => ({ top: firstTop }) as DOMRect
    fireEvent.scroll(scroller)
    expect(first).not.toHaveAttribute('data-stuck')
    firstTop = 56
    fireEvent.scroll(scroller)
    expect(first).toHaveAttribute('data-stuck')
  })
})

describe('los adjuntos de una fila sin fotos', () => {
  it.each([
    [['pdf', 'pdf', 'pdf', 'pdf', 'pdf', 'pdf'], '6 documentos'],
    [['pdf'], '1 documento'],
    [['mp4'], '1 vídeo'],
    [['webm', 'webm'], '2 grabaciones'],
    [['mp4', 'webm', 'pdf'], '1 vídeo · 1 grabación · 1 documento'],
  ])('%j dice «%s»', async (exts, text) => {
    const ctx = await testServices({ ageDays: 60 })
    const { store } = ctx.services
    const mime: Record<string, string> = { pdf: 'application/pdf', mp4: 'video/mp4', webm: 'audio/webm' }
    for (const [i, ext] of exts.entries()) await store.addFile({ id: `f${i}`, mime: mime[ext], name: `f${i}`, ext, size: 10, width: null, height: null, hasThumb: false, takenAt: null })
    const note = await store.create({ type: 'note', childId: ctx.child.id, date: ctx.child.data.birthDate, data: { title: 'Con adjuntos', files: exts.map((_, i) => `f${i}`) } })
    renderScreen(<TimelineMonths months={buildTimeline([note], [], null, null)} birth={ctx.child.data.birthDate} />, ctx)
    expect(await screen.findByText(text)).toBeInTheDocument()
    cleanup()
  })
})
