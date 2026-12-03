// @vitest-environment jsdom
/**
 * 2.9.0, en el móvil de pruebas: el WebView pintaba el anillo de foco (un cuadrado oscuro) al tocar las pestañas de abajo y lo
 * que recibe el foco por código al abrir y cerrar las capas. El anillo es para el teclado: con el dedo no sale.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { watchInputModality } from './inputModality'

const root = process.cwd()
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '')

describe('el anillo de foco, solo con teclado', () => {
  let stop: () => void = () => {}
  afterEach(() => {
    stop()
    delete document.documentElement.dataset.input
  })

  it('arranca en «pointer» (al abrir no hay anillo); con una tecla, «key»; al tocar, otra vez «pointer»', () => {
    stop = watchInputModality()
    expect(document.documentElement.dataset.input).toBe('pointer')
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.documentElement.dataset.input).toBe('key')
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(document.documentElement.dataset.input).toBe('pointer')
  })

  it('al pararlo deja de escuchar', () => {
    stop = watchInputModality()
    stop()
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.documentElement.dataset.input).toBe('pointer')
  })

  it('el CSS quita el anillo con el dedo, salvo en los campos de texto', () => {
    const css = noComments(readFileSync(join(root, 'src/ui/base.css'), 'utf8'))
    expect(css).toMatch(/:root\[data-input='pointer'\] :focus-visible:not\(input, textarea, select, \[contenteditable\]\)[^{]*\{\s*outline:\s*none;/)
  })

  it('en la barra de abajo, la capa al pulsar y el anillo van en la pastilla, no en toda la columna', () => {
    const app = noComments(readFileSync(join(root, 'src/ui/app.css'), 'utf8'))
    const layer = noComments(readFileSync(join(root, 'src/ui/state-layer.css'), 'utf8'))
    const shell = readFileSync(join(root, 'src/app/Shell.tsx'), 'utf8')
    expect(shell).toMatch(/className="nav__item" data-light="off"/)
    expect(layer).toMatch(/\.nav__item:active \.nav__pill\s*\{\s*background-image:\s*var\(--state-layer\);/)
    expect(app).toMatch(/\.nav__item:focus-visible\s*\{\s*outline:\s*none;/)
    expect(app).toMatch(/\.nav__item:focus-visible \.nav__pill\s*\{\s*outline:\s*2px solid var\(--focus\);/)
  })
})
