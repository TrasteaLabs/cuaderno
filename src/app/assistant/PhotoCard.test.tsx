// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addDays } from '../../domain/dates'
import { renderScreen, testServices } from '../../test/render'
import { PhotoCard } from './PhotoCard'

const show = async (offset: number) => {
  const ctx = await testServices({ ageDays: 69 })
  const day = addDays(ctx.child.data.birthDate, offset)
  renderScreen(<PhotoCard card={{ kind: 'photo', recordId: 'no-esta', fileId: 'f', day, exact: true }} />, ctx)
  return screen.findByText(/^Recuerdo del /)
}

describe('el pie de la foto de una respuesta', () => {
  it('la del día que nació lo dice así', async () => {
    expect(await show(0)).toHaveTextContent(/· el día que nació/)
  })

  it('la de antes de nacer va sin edad', async () => {
    const caption = await show(-12)
    expect(caption).not.toHaveTextContent(/tenía|Nace/)
  })
})
