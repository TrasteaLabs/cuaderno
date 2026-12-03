// @vitest-environment jsdom
/**
 * 011 (Cristal 1.4 §4): la media del periodo va como línea de referencia «Promedio», pero solo con dos puntos o más;
 * con uno, la media es el propio punto y la línea lo tapaba. Con varias series, cada una lleva su nombre al final.
 */
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BarChart, LineChart, type Axis } from './charts'

const axis: Axis = { labels: [['lun.', '16/11'], ['mar.', '17/11'], ['mié.', '18/11']] }
const fmt = (v: number) => String(v)

describe('gráficas de tendencias (011)', () => {
  it('la línea de la media sale con dos puntos o más, y debajo de las líneas', () => {
    const { container } = render(<LineChart axis={axis} series={[{ tone: 'night', values: [700, 760, null] }]} fmt={fmt} label="Sueño" avg={730} />)
    const avgLine = container.querySelector('.tchart__avg line')!
    const avgName = [...container.querySelectorAll('.tchart__avg text')]
    expect(avgName.map((t) => t.textContent)).toEqual(['Promedio'])
    const line = container.querySelector('.tchart__line')!
    // La raya, debajo de los datos; el nombre, encima, para que ningún punto lo tape.
    expect(avgLine.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(line.compareDocumentPosition(avgName[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('con un solo punto no hay línea de media', () => {
    const { container } = render(<LineChart axis={axis} series={[{ tone: 'night', values: [null, 796, null] }]} fmt={fmt} label="Sueño" avg={796} />)
    expect(container.querySelector('.tchart__avg')).toBeNull()
    expect(container.querySelector('.tchart__dot')).not.toBeNull()
  })

  it('con una sola barra no hay línea de media; con dos, sí', () => {
    const one = render(<BarChart axis={axis} values={[null, 3, null]} fmt={fmt} label="Siestas" avg={3} />)
    expect(one.container.querySelector('.tchart__avg')).toBeNull()
    one.unmount()
    const two = render(<BarChart axis={axis} values={[2, 3, null]} fmt={fmt} label="Siestas" avg={2.5} />)
    expect(two.container.querySelector('.tchart__avg')).not.toBeNull()
  })

  it('con varias series, cada una lleva su nombre al final de la línea', () => {
    const { container } = render(
      <LineChart
        axis={axis}
        series={[
          { tone: 'nap', values: [60, 70, 65], name: '1.ª' },
          { tone: 'nap2', values: [40, 45, 50], name: '2.ª' },
        ]}
        fmt={fmt}
        label="Siestas por orden"
      />,
    )
    expect([...container.querySelectorAll('.tchart__name')].map((t) => t.textContent)).toEqual(['1.ª', '2.ª'])
  })
})
