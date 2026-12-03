// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GrowthSpark } from './GrowthSpark'

const point = (months: number, value: number) => ({ id: String(months), months, value, date: '2030-01-01', percentile: null })

describe('GrowthSpark', () => {
  it('pinta la banda y su última medida', () => {
    const { container } = render(<GrowthSpark indicator="weight" sex="f" points={[point(2, 5.2), point(4, 6.4)]} />)
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('circle')).toHaveLength(1)
  })

  it('sin sexo (016), sus medidas sin la banda de la OMS', () => {
    const { container } = render(<GrowthSpark indicator="weight" sex={null} points={[point(2, 5.2)]} />)
    expect(container.querySelector('.growth-spark__band')).toBeNull()
    expect(container.querySelectorAll('circle')).toHaveLength(1)
    expect(container.querySelector('circle')?.getAttribute('cy')).not.toBe('NaN')
  })

  it('con sexo, la banda', () => {
    const { container } = render(<GrowthSpark indicator="weight" sex="m" points={[point(2, 5.2)]} />)
    expect(container.querySelector('.growth-spark__band')).not.toBeNull()
  })

  it('pasados los 5 años (donde acaban las curvas de la OMS) no se pinta: su última medida caería fuera', () => {
    const { container } = render(<GrowthSpark indicator="weight" sex="f" points={[point(48, 16), point(75, 21)]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
