// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Turtle, TURTLE_STATES } from './Turtle'

const CSS = readFileSync(join(process.cwd(), 'src/app/assistant/assistant.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Las reglas de un CSS plano: [selector, cuerpo]. Sin anidar salvo @media y @keyframes, que se saltan o se abren. */
function rules(css: string): [string, string][] {
  const out: [string, string][] = []
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push([m[1].trim(), m[2]])
  return out
}

describe('Turtle (el dibujo 1 · Asomada)', () => {
  it('los seis estados ponen su data-state; celebrar pinta la postura de disponible', () => {
    expect([...TURTLE_STATES].sort()).toEqual(['celebrating', 'idle', 'listening', 'resting', 'speaking', 'thinking'])
    for (const s of TURTLE_STATES) {
      const { container, unmount } = render(<Turtle state={s} />)
      expect(container.querySelector('.turtle')).toHaveAttribute('data-state', s)
      unmount()
    }
    // Ninguna regla dibuja aún celebrar (llega con los hitos). Escuchar, sí (006 P5).
    const drawn = rules(CSS).filter(([sel]) => /data-state='celebrating'/.test(sel))
    expect(drawn).toEqual([])
  })

  it('escuchando (006 P5, H13): la cabeza ladeada hacia el campo, la mirada abajo y se mece; con «menos animaciones», la postura quieta', () => {
    const body = (sel: string) => rules(CSS).find(([s]) => s === sel)?.[1] ?? ''
    const head = body(".turtle[data-state='listening'] .t-head")
    expect(head).toMatch(/transform\s*:\s*rotate\(8deg\)/)
    expect(head).toMatch(/animation\s*:\s*t-listen calc\(2 \* var\(--dur-pulse\)\) var\(--ease-standard\) infinite alternate/)
    expect(body(".turtle[data-state='listening'] .t-pupils")).toMatch(/transform\s*:\s*translate\(1\.1px, 1\.2px\)/)
    expect(CSS).toMatch(/@keyframes t-listen/)
    // Con menos animaciones la cabeza no se anima (la regla general de .t-head), pero la postura sigue: ninguna regla
    // reducida le quita el transform.
    const reduced = rules(CSS).filter(([sel]) => sel.includes("[data-motion='reduced']") && /\.t-head/.test(sel))
    expect(reduced.some(([, b]) => /animation\s*:\s*none/.test(b))).toBe(true)
    expect(reduced.every(([, b]) => !/transform\s*:\s*none/.test(b))).toBe(true)
  })

  it('tiene sus piezas, cada una en su grupo, y lo de debajo del borde recortado', () => {
    const { container } = render(<Turtle />)
    for (const g of ['t-head', 't-pupils', 't-eyes-open', 't-eyes-closed', 't-mouth', 't-talk', 't-shellg']) expect(container.querySelector(`.${g}`), g).not.toBeNull()
    const clip = container.querySelector('clipPath')
    expect(clip).not.toBeNull()
    expect(container.querySelector(`[clip-path="url(#${clip!.id})"]`)).not.toBeNull()
    // Es un dibujo: el lector de pantalla no lo lee (el nombre lo pone quien la usa).
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('los dos tamaños: 1 (84 × 62) y 0,75', () => {
    const big = render(<Turtle />).container.querySelector('svg')!
    expect([big.getAttribute('width'), big.getAttribute('height')]).toEqual(['84', '62'])
    const small = render(<Turtle size={0.75} />).container
    expect(small.querySelector('.turtle')).toHaveAttribute('data-size', '0.75')
    expect([small.querySelector('svg')!.getAttribute('width'), small.querySelector('svg')!.getAttribute('height')]).toEqual(['63', '46.5'])
  })

  it('dos tortugas en la misma página no comparten degradados ni recorte', () => {
    const { container } = render(
      <>
        <Turtle />
        <Turtle />
      </>,
    )
    const ids = [...container.querySelectorAll('[id]')].map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('sin colores escritos a mano: el dibujo pinta con sus clases o con degradados de var(--turtle-*)', () => {
    const { container } = render(<Turtle />)
    for (const el of container.querySelectorAll('*')) {
      for (const a of ['fill', 'stroke', 'stop-color', 'color']) {
        const v = el.getAttribute(a)
        if (v) expect(v, `${el.tagName} ${a}`).toMatch(/^(url\(#[^)]+\)|none)$/)
      }
      const style = el.getAttribute('style') ?? ''
      for (const m of style.matchAll(/(?:fill|stroke|stop-color|color)\s*:\s*([^;]+)/g)) expect(m[1].trim()).toMatch(/^var\(--turtle-[\w-]+\)$/)
    }
    // En su CSS, los colores del dibujo son solo var(--turtle-*). La burbuja (P5b) es una hoja pequeña: pinta con los
    // tokens de las hojas (--sheet sobre --paper, --ink, --ink-3), nunca con un color escrito a mano. La conversación
    // (P6, reglas .chat*) es una pantalla de trabajo: pinta con los tokens de la casa, tampoco con un color a mano.
    for (const [sel, body] of rules(CSS)) {
      for (const m of body.matchAll(/(?:^|;)\s*(fill|stroke|stop-color|color|background(?:-color)?)\s*:\s*([^;]+)/g)) {
        // 007 P1: la marca de IA y los fallos de una redacción (`.ai-mark`, `.draft-*`) también viven en este CSS y pintan con los tokens de la casa.
        const chat = sel.split(',').every((s) => /^\.(chat|ai-mark|draft-)/.test(s.trim()))
        const allowed = chat
          ? /^(var\(--[\w-]+\)|none|transparent|inherit)$/
          : sel.includes('perch__bubble')
          ? /^(var\(--[\w-]+\)|linear-gradient\(var\(--[\w-]+\), var\(--[\w-]+\)\), var\(--[\w-]+\))$/
          : /^(var\(--turtle-[\w-]+\)|none|transparent|inherit)$/
        expect(m[2].trim(), `${sel} { ${m[1]} }`).toMatch(allowed)
      }
    }
  })

  it('con «menos animaciones» (data-motion="reduced" o el sistema) nada va en bucle (H8)', () => {
    // Las piezas que se animan en bucle…
    const looping = rules(CSS)
      .filter(([, body]) => /animation\s*:[^;]*infinite/.test(body))
      .flatMap(([sel]) => sel.split(',').map((s) => /\.(t-[\w-]+)\s*$/.exec(s.trim())?.[1]).filter(Boolean) as string[])
    expect(looping.length).toBeGreaterThan(0)
    // …están todas en la regla que las para, con data-motion y con el ajuste del sistema.
    const reduced = rules(CSS).filter(([sel, body]) => sel.includes("[data-motion='reduced']") && /animation\s*:\s*none/.test(body))
    const stopped = new Set(reduced.flatMap(([sel]) => [...sel.matchAll(/\.(t-[\w-]+)/g)].map((m) => m[1])))
    for (const p of looping) expect(stopped.has(p), p).toBe(true)
    const media = CSS.slice(CSS.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(media.length, 'falta el bloque del sistema').toBeLessThan(CSS.length)
    for (const p of looping) expect(media.slice(0, media.indexOf('}\n}') + 3)).toContain(`.${p}`)
  })
})
