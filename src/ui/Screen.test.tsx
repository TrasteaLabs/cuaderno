// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { describe, expect, it } from 'vitest'
import { RouterProvider, ScreenContext } from '../app/router'
import { AddCard, PageHead, Screen, Section, useScrolledHeader } from './Screen'

describe('Section', () => {
  it('su rótulo es su encabezado', () => {
    render(<Section kicker="Lo próximo" action={<button>Ver el calendario</button>}>x</Section>)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Lo próximo')
  })

  it('con rótulo y título, el encabezado es el título y solo hay uno, lleve o no acción', () => {
    const { unmount } = render(<Section kicker="Su salud" title="Vacunas">x</Section>)
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Vacunas'])
    unmount()
    render(<Section kicker="Su salud" title="Vacunas" action={<button>Ver</button>}>x</Section>)
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Vacunas'])
  })
})

function Scrolling() {
  const head = useRef<HTMLElement>(null)
  useScrolledHeader(head)
  return (
    <div className="screen" data-testid="screen">
      <header className="topbar" ref={head} data-testid="head" />
    </div>
  )
}

describe('useScrolledHeader (P4)', () => {
  it('sin desplazar, la cabecera no lleva data-scrolled; al pasar contenido por debajo, si; al volver arriba, otra vez no', () => {
    render(<Scrolling />)
    const scroller = screen.getByTestId('screen')
    const head = screen.getByTestId('head')
    expect(head).not.toHaveAttribute('data-scrolled')
    scroller.scrollTop = 40
    fireEvent.scroll(scroller)
    expect(head).toHaveAttribute('data-scrolled')
    scroller.scrollTop = 0
    fireEvent.scroll(scroller)
    expect(head).not.toHaveAttribute('data-scrolled')
  })

  // Encargo 002 (C2): la barra de M3 que se pliega. El título pequeño solo sale cuando el grande se ha ido por debajo.
  it('con título grande, data-collapsed solo cuando ese título ha pasado por debajo de la cabecera', () => {
    const { container } = render(
      <div className="screen" data-testid="screen2">
        <TitledHead />
      </div>,
    )
    const scroller = screen.getByTestId('screen2')
    const head = container.querySelector<HTMLElement>('.topbar')!
    const title = container.querySelector<HTMLElement>('.page-title')!
    head.getBoundingClientRect = () => ({ top: 0, bottom: 56 }) as DOMRect
    let titleBottom = 120
    title.getBoundingClientRect = () => ({ top: titleBottom - 36, bottom: titleBottom }) as DOMRect
    fireEvent.scroll(scroller)
    expect(head).not.toHaveAttribute('data-collapsed')
    titleBottom = 50
    scroller.scrollTop = 70
    fireEvent.scroll(scroller)
    expect(head).toHaveAttribute('data-collapsed')
    titleBottom = 120
    scroller.scrollTop = 0
    fireEvent.scroll(scroller)
    expect(head).not.toHaveAttribute('data-collapsed')
  })
})

function TitledHead() {
  const head = useRef<HTMLElement>(null)
  useScrolledHeader(head)
  return (
    <>
      <header className="topbar" ref={head} />
      <h1 className="page-title">Vacunas</h1>
    </>
  )
}

// Encargo 003 (P3, fila 1 del inventario): en la hoja de la pila, TalkBack leía «Bajar la hoja» y «Cerrar» seguidos.
// El asa va colocada en el centro por CSS: en el DOM, el título queda entre los dos.
describe('Screen como hoja (003)', () => {
  it('el título va entre «Cerrar» y el asa en el orden de los nombres', () => {
    const { container } = render(
      <RouterProvider>
        <ScreenContext.Provider value={{ params: {}, active: true, sheet: 'base' }}>
          <Screen title="Vacunas" actions={<button>Guardar</button>}>
            x
          </Screen>
        </ScreenContext.Provider>
      </RouterProvider>,
    )
    const head = container.querySelector('.topbar')!
    const order = [...head.children].map((el) => el.getAttribute('aria-label') ?? el.textContent)
    expect(order).toEqual(['Cerrar', 'Vacunas', 'Bajar la hoja', 'Guardar'])
    // 011: un solo cierre anunciado; el asa, solo para el dedo.
    const grip = head.querySelector('.sheet__grip')!
    expect(grip).toHaveAttribute('aria-hidden', 'true')
    expect(grip).toHaveAttribute('tabindex', '-1')
  })
})

describe('PageHead y AddCard', () => {
  it('el título grande es el h1 de la pantalla y la línea, solo si se da', () => {
    const { container, rerender } = render(<PageHead title="Su primer año" sub="4 de 5 meses con su foto" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Su primer año' })).toHaveClass('page-title')
    expect(container.querySelector('.page-subtitle')).toHaveTextContent('4 de 5 meses con su foto')
    rerender(<PageHead title="Momentos" />)
    expect(container.querySelector('.page-subtitle')).toBeNull()
  })

  it('AddCard es un botón con lo que se añade', () => {
    let n = 0
    render(<AddCard title="Añadid su seguro privado" onClick={() => n++} />)
    fireEvent.click(screen.getByRole('button', { name: /Añadid su seguro privado/ }))
    expect(n).toBe(1)
  })
})
