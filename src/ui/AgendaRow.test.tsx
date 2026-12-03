// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AgendaRow } from './AgendaRow'

describe('AgendaRow', () => {
  it('el día en el margen, con su mes, y el título y el detalle', () => {
    const { container } = render(
      <ul>
        <AgendaRow date="2026-11-16" today={false} title="Revisión del mes" detail="En 10 días, a las 10:15" />
      </ul>,
    )
    expect(container.querySelector('.agenda-row__day')).toHaveTextContent('16')
    expect(container.querySelector('.agenda-row__month')).toHaveTextContent('nov')
    expect(screen.getByText('Revisión del mes')).toBeInTheDocument()
    expect(screen.getByText('En 10 días, a las 10:15')).toBeInTheDocument()
    expect(container.querySelector('.agenda-row__dot')).toBeNull()
  })

  it('hoy lleva el punto cálido (oculto al lector) y lo dice con palabras', () => {
    const { container } = render(
      <ul>
        <AgendaRow date="2026-11-07" today title="Su foto del día" onOpen={() => {}} />
      </ul>,
    )
    expect(container.querySelector('.agenda-row__date')).toHaveClass('is-today')
    expect(container.querySelector('.agenda-row__dot')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.agenda-row__month')).toHaveTextContent('hoy')
    expect(screen.getByRole('button')).toHaveAccessibleName(/^Hoy, 7 de noviembre/)
  })

  it('con onOpen es un botón y recibe el elemento tocado (para nacer de él)', () => {
    const onOpen = vi.fn()
    render(
      <ul>
        <AgendaRow date="2026-12-14" today={false} title="Vacunas de los 2 meses" onOpen={onOpen} />
      </ul>,
    )
    const btn = screen.getByRole('button', { name: /Vacunas de los 2 meses/ })
    fireEvent.click(btn)
    expect(onOpen).toHaveBeenCalledWith(btn)
  })

  it('sin onOpen no es un botón', () => {
    render(
      <ul>
        <AgendaRow date="2026-12-14" today={false} title="Vacunas" />
      </ul>,
    )
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('listitem')).toHaveTextContent('Vacunas')
  })

  it('el lector de pantalla oye la fecha entera, no «14 dic»', () => {
    render(
      <ul>
        <AgendaRow date="2026-12-14" today={false} title="Vacunas" onOpen={() => {}} />
      </ul>,
    )
    expect(screen.getByRole('button')).toHaveAccessibleName(/^14 de diciembre,\s*Vacunas$/)
  })

  it('lo que ya tocaba lleva el día en melocotón (is-late); hoy manda sobre tarde', () => {
    const { container } = render(
      <ul>
        <AgendaRow date="2026-11-02" today={false} late title="Copia" />
        <AgendaRow date="2026-11-07" today late title="Foto" />
      </ul>,
    )
    const dates = container.querySelectorAll('.agenda-row__date')
    expect(dates[0]).toHaveClass('is-late')
    expect(dates[1]).toHaveClass('is-today')
    expect(dates[1]).not.toHaveClass('is-late')
  })

  it('sin fecha, solo el punto: ni día ni mes, y el lector no oye una fecha', () => {
    const { container } = render(
      <ul>
        <AgendaRow date={null} today={false} title="Haced vuestra primera copia" onOpen={() => {}} />
      </ul>,
    )
    expect(container.querySelector('.agenda-row__date')).toHaveClass('is-undated')
    expect(container.querySelector('.agenda-row__day')).toBeNull()
    expect(container.querySelector('.agenda-row__dot')).not.toBeNull()
    expect(screen.getByRole('button')).toHaveAccessibleName('Haced vuestra primera copia')
  })

  it('con swipe, la fila va dentro de la que se desliza y sus acciones son botones para el lector', () => {
    const run = vi.fn()
    const { container } = render(
      <ul>
        <AgendaRow date="2026-11-02" today={false} title="Copia" onOpen={() => {}} swipe={{ right: { label: 'Hecho', icon: null, run, tone: 'done' } }} />
      </ul>,
    )
    expect(container.querySelector('.swipe-row .agenda-row')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Hecho' })).toBeInTheDocument()
  })

  it('popup: abre una hoja en el sitio (aria-haspopup)', () => {
    render(
      <ul>
        <AgendaRow date="2026-11-02" today={false} title="¿Qué tal le sentó?" onOpen={() => {}} popup />
      </ul>,
    )
    expect(screen.getByRole('button')).toHaveAttribute('aria-haspopup', 'dialog')
  })
})
