// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ReactionFields } from './ReactionFields'
import { FoodPicker } from './FoodPicker'
import { renderScreen, testServices } from '../../test/render'
import { GuideRow } from '../guides/Guide'
import { FEEDING_TOPIC_ARTICLES } from '../../content/guides'
import { readingMinutes } from '../../content/guides/model'

const noop = () => {}

describe('ReactionFields (023: la hoja de Pendiente y el formulario de una prueba comparten las mismas preguntas)', () => {
  it('pregunta cómo le sentó y si le gustó, sin aviso si no hace falta', () => {
    render(<ReactionFields reaction="ninguna" onReaction={noop} liked={1} onLiked={noop} />)
    expect(screen.getByText('¿Qué tal le sentó?')).toBeTruthy()
    expect(screen.getByText('¿Le gustó?')).toBeTruthy()
    expect(screen.queryByText(/pediatra/)).toBeNull()
  })

  it('con «algo» o «diagnosticada», la nota de su pediatra', () => {
    const { rerender } = render(<ReactionFields reaction="algo" onReaction={noop} liked={null} onLiked={noop} />)
    expect(screen.getByText('Si os preocupa, consultad con su pediatra.')).toBeTruthy()
    rerender(<ReactionFields reaction="diagnosticada" onReaction={noop} liked={null} onLiked={noop} />)
    expect(screen.getByText('Solo si lo confirmó su pediatra.')).toBeTruthy()
  })

  it('una reacción antigua solo se enseña en el formulario (keepOld)', () => {
    const { rerender } = render(<ReactionFields reaction="leve" onReaction={noop} liked={null} onLiked={noop} />)
    expect(screen.queryByText('Reacción leve')).toBeNull()
    rerender(<ReactionFields reaction="leve" onReaction={noop} liked={null} onLiked={noop} keepOld />)
    expect(screen.getByText('Reacción leve')).toBeTruthy()
  })
})

describe('GuideRow', () => {
  it('pinta el título y «resumen · N min» de la guía', () => {
    const a = FEEDING_TOPIC_ARTICLES[0]
    render(
      <ul>
        <GuideRow article={a} tone="food" thumb={null} onOpen={noop} />
      </ul>,
    )
    expect(screen.getByRole('button').textContent).toContain(a.title)
    expect(screen.getByText(`${a.summary} · ${readingMinutes(a)} min`)).toBeTruthy()
  })
})

describe('FoodPicker', () => {
  it('escrito sin acento, no ofrece añadir lo que ya está en la lista', async () => {
    const ctx = await testServices()
    renderScreen(<FoodPicker childId={ctx.child.id} value={{ foodId: '', foodName: '' }} onChange={noop} />, ctx)
    fireEvent.change(await screen.findByPlaceholderText(/^Buscar/), { target: { value: 'platano' } })
    expect(screen.getByRole('button', { name: /^Plátano/ })).toBeTruthy()
    expect(screen.queryByText('Añadir «platano»')).toBeNull()
  })
})
