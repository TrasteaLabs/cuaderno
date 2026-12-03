// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from './Checkbox'

function Controlled({ initial = false, onChange }: { initial?: boolean; onChange?: (v: boolean) => void }) {
  const [on, setOn] = useState(initial)
  return (
    <Checkbox
      checked={on}
      label="Apuntar Sueño: Siesta · 2 h"
      onChange={(v) => {
        setOn(v)
        onChange?.(v)
      }}
    />
  )
}

describe('Checkbox (006 P3, la casilla de M3)', () => {
  it('es un role="checkbox" con su nombre accesible', () => {
    render(<Controlled />)
    expect(screen.getByRole('checkbox', { name: 'Apuntar Sueño: Siesta · 2 h' })).toBeInTheDocument()
  })

  it('aria-checked sigue a checked y al tocar avisa con el valor contrario', () => {
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    const box = screen.getByRole('checkbox')
    expect(box).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(box)
    expect(onChange).toHaveBeenLastCalledWith(true)
    expect(box).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(box)
    expect(onChange).toHaveBeenLastCalledWith(false)
    expect(box).toHaveAttribute('aria-checked', 'false')
  })

  it('es un botón nativo (Intro y Espacio lo activan), enfocable, que no envía formularios', () => {
    render(<Controlled initial />)
    const box = screen.getByRole('checkbox')
    expect(box.tagName).toBe('BUTTON')
    expect(box).toHaveAttribute('type', 'button')
    box.focus()
    expect(box).toHaveFocus()
  })

  it('la diana es la de 48 px de la casa (clase checkbox, --tap) y el dibujo, de 18 px, va oculto al lector', () => {
    const { container } = render(<Controlled initial />)
    const box = screen.getByRole('checkbox')
    expect(box).toHaveClass('checkbox')
    const mark = container.querySelector('.checkbox__box')
    expect(mark).toHaveAttribute('aria-hidden', 'true')
    expect(mark?.querySelector('[data-icon="check"]')).not.toBeNull()
  })

  it('desactivada (mientras se guarda), lo anuncia con aria-disabled y no cambia al tocarla', () => {
    const onChange = vi.fn()
    render(<Checkbox checked label="Apuntar Alimento: Plátano" disabled onChange={onChange} />)
    const box = screen.getByRole('checkbox', { name: 'Apuntar Alimento: Plátano' })
    expect(box).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(box)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('la regla de 48 px está en rows.css, con el token --tap', async () => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const css = readFileSync(join(process.cwd(), 'src/ui/rows.css'), 'utf8')
    const rule = css.match(/\.checkbox\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toMatch(/width:\s*var\(--tap\)/)
    expect(rule).toMatch(/height:\s*var\(--tap\)/)
  })
})
