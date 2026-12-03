// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Fact, FactList, HubRow, Row, ThumbRow } from './rows'
import { TabHeader } from './TabHeader'

describe('Row', () => {
  it('es un botón con título y estado, y llama al tocar', () => {
    const onClick = vi.fn()
    render(<ul><Row cat="health" title="Vacunas" sub="Al día" onClick={onClick} /></ul>)
    const btn = screen.getByRole('button', { name: /Vacunas/ })
    expect(btn).toHaveTextContent('Al día')
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledOnce()
  })
  it('deshabilitada no llama', () => {
    const onClick = vi.fn()
    render(<ul><Row title="Copia" sub="Aún no hay ninguna" onClick={onClick} disabled /></ul>)
    const btn = screen.getByRole('button', { name: /Copia/ })
    expect(btn).toBeDisabled()
    fireEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
  })
  it('sin nada que abrir no es un botón', () => {
    render(<ul><Row title="Grupo sanguíneo" sub="0+" /></ul>)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('listitem')).toHaveTextContent('Grupo sanguíneo0+')
  })
  it('es un elemento de la lista y enseña lo que lleva a la derecha', () => {
    render(<ul><Row title="Peso" sub="9,2 kg" aside={<span>curva</span>} onClick={() => {}} /></ul>)
    expect(screen.getByRole('listitem')).toContainElement(screen.getByRole('button', { name: /Peso/ }))
    expect(screen.getByRole('button', { name: /Peso/ })).toHaveTextContent('curva')
  })
})

describe('HubRow', () => {
  it('es un botón de la lista con su estado', () => {
    const onClick = vi.fn()
    render(<ul><HubRow cat="papers" title="Ficha" sub="Tarjeta sanitaria, DNI…" onClick={onClick} /></ul>)
    const btn = screen.getByRole('button', { name: /Ficha/ })
    expect(screen.getByRole('listitem')).toContainElement(btn)
    expect(btn).toHaveTextContent('Tarjeta sanitaria, DNI…')
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledOnce()
  })
})

describe('ThumbRow', () => {
  it('sin foto enseña el icono, y llama al tocar', () => {
    const onClick = vi.fn()
    render(<ul><ThumbRow icon={<svg aria-hidden />} title="Cartas para ella" sub="2 cerradas" onClick={onClick} /></ul>)
    const btn = screen.getByRole('button', { name: /Cartas para ella/ })
    expect(btn).toHaveTextContent('2 cerradas')
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledOnce()
  })
})

describe('TabHeader', () => {
  it('pone el título como h1 y las acciones al lado', () => {
    render(<TabHeader kicker="Sábado, 24 de octubre" title="Lucía" sub="2 meses y 9 días" actions={<button aria-label="Ajustes" />} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lucía')
    expect(screen.getByRole('button', { name: 'Ajustes' })).toBeInTheDocument()
    expect(screen.getByText('Sábado, 24 de octubre')).toBeInTheDocument()
    expect(screen.getByText('2 meses y 9 días')).toBeInTheDocument()
  })
  it('con la foto delante (Lucía), el foco la recorre en el orden en que se ve: foto, título, engranaje', () => {
    render(<TabHeader hero asideFirst title="Lucía" aside={<button aria-label="Foto de Lucía" />} actions={<button aria-label="Ajustes" />} />)
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Foto de Lucía', 'Ajustes'])
    const [photo] = screen.getAllByRole('button')
    expect(photo.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('sin fecha ni edad solo pinta el título', () => {
    const { container } = render(<TabHeader title="Diario" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Diario')
    expect(container).toHaveTextContent(/^Diario$/)
  })
})

describe('FactList', () => {
  it('pares etiqueta y valor en una lista agrupada, con su acción a la derecha', () => {
    const { container } = render(
      <FactList label="Identificación">
        <Fact label="NUHSA" value="AN0000000000" mono action={<button aria-label="Copiar NUHSA">c</button>} />
        <Fact label="Grupo sanguíneo" value="Sin indicar" quiet />
      </FactList>,
    )
    expect(container.querySelector('dl.facts.group')).toHaveAttribute('aria-label', 'Identificación')
    const terms = [...container.querySelectorAll('dt')].map((d) => d.textContent)
    expect(terms).toEqual(['NUHSA', 'Grupo sanguíneo'])
    expect(container.querySelector('.fact__number')).toHaveTextContent('AN0000000000')
    expect(screen.getByRole('button', { name: 'Copiar NUHSA' }).closest('dd')).not.toBeNull()
    expect(screen.getByText('Sin indicar')).toHaveClass('faint')
  })
})
