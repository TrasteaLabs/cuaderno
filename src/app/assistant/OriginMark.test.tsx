// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Origin } from '../../assistant/ask'
import { OriginMark } from './OriginMark'

/** 005 P6 (H17): las tres marcas de origen, que pone la app, y la mezcla; el único enlace externo es la fuente de la guía. */
const GUIDE: Origin = { kind: 'guide', title: 'Alimentación complementaria', sourceTitle: 'AEP: Recomendaciones', url: 'https://www.aeped.es/x', reviewedAt: '2026-01-15' }

describe('OriginMark (005 P6)', () => {
  it('«Del cuaderno»', () => {
    render(<OriginMark marks={[{ kind: 'notebook' }]} />)
    expect(screen.getByText('Del cuaderno')).toBeInTheDocument()
    expect(document.querySelector('[data-icon="fact_check"]')).not.toBeNull()
    expect(document.querySelectorAll('a')).toHaveLength(0)
  })

  it('la guía: su título, su fuente con enlace externo y la fecha de revisión', () => {
    render(<OriginMark marks={[GUIDE]} />)
    const link = screen.getByRole('link', { name: /AEP: Recomendaciones/ })
    expect(link).toHaveAttribute('href', 'https://www.aeped.es/x')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(document.querySelector('.chat-mark--guide')).toHaveTextContent('Guía: Alimentación complementaria · AEP: Recomendaciones · revisada en enero de 2026')
    expect(document.querySelector('[data-icon="auto_stories"]')).not.toBeNull()
  })

  it('«Respuesta de IA, sin revisar», con borde discontinuo e info', () => {
    render(<OriginMark marks={[{ kind: 'ai' }]} />)
    expect(screen.getByText('Respuesta de IA, sin revisar')).toBeInTheDocument()
    expect(document.querySelector('.chat-mark--line [data-icon="info"]')).not.toBeNull()
  })

  it('la mezcla: cuaderno y guía juntas, y el único enlace es el de la fuente', () => {
    render(<OriginMark marks={[{ kind: 'notebook' }, GUIDE]} />)
    expect(screen.getByText('Del cuaderno')).toBeInTheDocument()
    expect(screen.getByText(/Guía: Alimentación complementaria/)).toBeInTheDocument()
    const links = [...document.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(links).toEqual(['https://www.aeped.es/x'])
  })

  it('cortada: «Respuesta cortada · no se ha guardado», sin marcas', () => {
    render(<OriginMark marks={[{ kind: 'notebook' }]} cut />)
    expect(screen.getByText('Respuesta cortada · no se ha guardado')).toBeInTheDocument()
    expect(screen.queryByText('Del cuaderno')).toBeNull()
  })
})
