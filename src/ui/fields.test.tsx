// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { ChoiceChips, DateField, NumberField, TextArea, TextField, TimeField } from './fields'
import { formatFieldDate } from '../domain/dates'

function Theme({ initial = 'system' as string | null }) {
  const [value, setValue] = useState<string | null>(initial)
  return (
    <ChoiceChips
      ariaLabel="Apariencia"
      options={[
        { value: 'system', label: 'Como el móvil' },
        { value: 'light', label: 'Claro' },
        { value: 'dark', label: 'Oscuro' },
      ]}
      value={value}
      onChange={setValue}
    />
  )
}

describe('ChoiceChips, un grupo de radio', () => {
  it('se entra con el tabulador por la elegida y se mueve con las flechas', () => {
    render(<Theme />)
    const [system, light, dark] = screen.getAllByRole('radio')
    expect(system).toHaveAttribute('tabindex', '0')
    expect(light).toHaveAttribute('tabindex', '-1')
    expect(dark).toHaveAttribute('tabindex', '-1')

    system.focus()
    fireEvent.keyDown(system, { key: 'ArrowRight' })
    expect(light).toBeChecked()
    expect(light).toHaveFocus()
    expect(light).toHaveAttribute('tabindex', '0')

    fireEvent.keyDown(light, { key: 'ArrowDown' })
    expect(dark).toBeChecked()
    // Al final vuelve al principio, y al revés.
    fireEvent.keyDown(dark, { key: 'ArrowRight' })
    expect(system).toBeChecked()
    fireEvent.keyDown(system, { key: 'ArrowLeft' })
    expect(dark).toBeChecked()
    expect(dark).toHaveFocus()
  })

  it('sin ninguna elegida, se entra por la primera', () => {
    render(<Theme initial={null} />)
    const [system, light] = screen.getAllByRole('radio')
    expect(system).toHaveAttribute('tabindex', '0')
    expect(light).toHaveAttribute('tabindex', '-1')
  })
})

// Revisión de la 2.2.0: la pista y el error se veían, pero el lector de pantalla no los leía con el campo.
describe('La pista y el error van con su campo', () => {
  const noop = () => undefined

  it('la pista describe el campo; el error, también, y lo marca como no válido', () => {
    render(
      <>
        <TextField label="Nombre" value="" onChange={noop} hint="Como la llamáis" />
        <TextField label="Peso" value="" onChange={noop} error="Falta el peso" />
        <TextArea label="Notas" value="" onChange={noop} hint="Lo que queráis" />
        <DateField label="Qué día" value="" onChange={noop} hint="El día que salió" />
        <NumberField label="Temperatura" unit="°C" value="" onChange={noop} hint="Con coma" describedBy="fuera" />
      </>,
    )
    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription('Como la llamáis')
    expect(screen.getByLabelText('Peso')).toHaveAccessibleDescription('Falta el peso')
    expect(screen.getByLabelText('Peso')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Notas')).toHaveAccessibleDescription('Lo que queráis')
    expect(screen.getByLabelText('Qué día')).toHaveAccessibleDescription('El día que salió')
    expect(screen.getByLabelText('Temperatura').getAttribute('aria-describedby')!.split(' ')).toContain('fuera')
    expect(screen.getByLabelText('Nombre')).not.toHaveAttribute('aria-invalid')
  })

  it('sin pista ni error, sin descripción', () => {
    render(<TextField label="Nombre" value="" onChange={noop} />)
    expect(screen.getByLabelText('Nombre')).not.toHaveAttribute('aria-describedby')
  })
})

describe('Fecha y hora, en el campo de la casa (014)', () => {
  it('formatFieldDate: hoy, ayer, mañana, el día corto y el año si no es este', () => {
    const now = new Date('2026-11-29T12:00:00')
    expect(formatFieldDate('2026-11-29', now)).toBe('Hoy, 29 nov')
    expect(formatFieldDate('2026-11-28', now)).toBe('Ayer, 28 nov')
    expect(formatFieldDate('2026-11-30', now)).toBe('Mañana, 30 nov')
    expect(formatFieldDate('2026-11-27', now)).toBe('Vie, 27 nov')
    expect(formatFieldDate('2025-12-03', now)).toBe('Mié, 3 dic 2025')
    // Una fecha mal formada se enseña tal cual, sin tumbar la pantalla.
    expect(formatFieldDate('2026-11', now)).toBe('2026-11')
  })

  it('dice lo elegido en palabras; el nativo, transparente y con la etiqueta, recibe el cambio', () => {
    function Probe() {
      const [v, setV] = useState('')
      return <DateField label="Cuándo" value={v} onChange={setV} />
    }
    const { container } = render(<Probe />)
    expect(container.querySelector('.when-field__text')).toHaveTextContent('Elegir fecha')
    const input = screen.getByLabelText('Cuándo')
    expect(input).toHaveClass('when-field__input')
    fireEvent.change(input, { target: { value: '2025-12-03' } })
    expect(container.querySelector('.when-field__text')).toHaveTextContent('Mié, 3 dic 2025')
  })

  it('la hora, igual', () => {
    function Probe() {
      const [v, setV] = useState('')
      return <TimeField label="Hora" value={v} onChange={setV} />
    }
    const { container } = render(<Probe />)
    expect(container.querySelector('.when-field__text')).toHaveTextContent('Elegir')
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '13:57' } })
    expect(container.querySelector('.when-field__text')).toHaveTextContent('13:57')
  })
})
