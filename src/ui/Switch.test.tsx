// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Switch } from './Switch'

function Controlled({ initial = false, onChange }: { initial?: boolean; onChange?: (v: boolean) => void }) {
  const [on, setOn] = useState(initial)
  return (
    <Switch
      checked={on}
      label="Reducir transparencia"
      detail="Quita los efectos de cristal. Todo se lee igual."
      onChange={(v) => {
        setOn(v)
        onChange?.(v)
      }}
    />
  )
}

describe('Switch', () => {
  it('es un role="switch" con su etiqueta y su detalle como descripción', () => {
    render(<Controlled />)
    const sw = screen.getByRole('switch', { name: 'Reducir transparencia' })
    expect(sw).toHaveAccessibleDescription('Quita los efectos de cristal. Todo se lee igual.')
  })

  it('aria-checked sigue a checked y al tocar avisa con el valor contrario', () => {
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    const sw = screen.getByRole('switch')
    expect(sw).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(sw)
    expect(onChange).toHaveBeenLastCalledWith(true)
    expect(sw).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(sw)
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it('con el teclado: es un botón nativo (Intro y Espacio lo activan), enfocable, que no envía formularios', () => {
    render(<Controlled initial />)
    const sw = screen.getByRole('switch')
    expect(sw.tagName).toBe('BUTTON')
    expect(sw).toHaveAttribute('type', 'button')
    sw.focus()
    expect(sw).toHaveFocus()
  })

  it('el dibujo no es el del iPhone: un carril con su marca dentro, oculto al lector', () => {
    const { container } = render(<Controlled />)
    const track = container.querySelector('.switch__track')
    expect(track).toHaveAttribute('aria-hidden', 'true')
    expect(track?.querySelector('.switch__thumb')).not.toBeNull()
  })

  it('sin detalle no lleva descripción', () => {
    render(<Switch checked={false} onChange={() => {}} label="Avisos" />)
    expect(screen.getByRole('switch', { name: 'Avisos' })).not.toHaveAttribute('aria-describedby')
  })
})
