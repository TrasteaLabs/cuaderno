// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { customAlbum, photoPool } from '../../domain/album'
import { addDays, today } from '../../domain/dates'
import { renderScreen, testServices } from '../../test/render'
import { handleBack } from '../../ui/back'
import { AlbumScreen } from './AlbumScreen'
import { AlbumsScreen } from './AlbumsScreen'

const WAIT = { timeout: 5000 }

async function setup() {
  const ctx = await testServices({ ageDays: 60 })
  const { store } = ctx.services
  for (const id of ['a', 'b', 'c']) await store.addFile({ id, mime: 'image/jpeg', name: id, ext: 'jpg', size: 10, width: 3000, height: 2000, hasThumb: true, takenAt: null })
  const note = (title: string, days: number, files: string[]) => store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -days), data: { title, files } })
  const park = await note('En el parque', 4, ['a', 'b'])
  const walk = await note('Un paseo', 3, ['c'])
  const own = async (ids: string[]) => {
    const files = new Map((await store.getFiles(['a', 'b', 'c'])).map((f) => [f.id, f]))
    const data = customAlbum(photoPool(ctx.child.data.birthDate, [park, walk], files), ids, 'Nuestro álbum')
    return store.create({ type: 'album', childId: ctx.child.id, date: data.from, data })
  }
  const albums = () => store.list<'album'>({ types: ['album'] })
  return { ctx, store, walk, own, albums }
}

describe('Los cambios de un álbum', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-07-11T12:00:00'))
  })

  it('el título se guarda también al cerrar con «atrás»; sin cambiar nada, no se crea el álbum', async () => {
    const { ctx, albums } = await setup()
    renderScreen(<AlbumScreen />, ctx, { params: { rec: 'year:0' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Ajustes del álbum' }, WAIT))
    const title = await screen.findByLabelText('Título')
    act(() => title.focus())
    act(() => title.blur())
    act(() => void handleBack())
    await waitFor(() => expect(screen.queryByLabelText('Título')).toBeNull())
    expect(await albums()).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'Ajustes del álbum' }))
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'El año de los abuelos' } })
    act(() => void handleBack())
    expect(await screen.findByRole('heading', { level: 1, name: 'El año de los abuelos' })).toBeInTheDocument()
    await waitFor(async () => expect((await albums()).map((a) => a.data.title)).toEqual(['El año de los abuelos']), WAIT)
  })

  it('el pie de una foto también; sin cambiarlo, no se guarda nada', async () => {
    const { ctx, own, albums } = await setup()
    const album = await own(['a', 'b', 'c'])
    renderScreen(<AlbumScreen />, ctx, { params: { id: album.id } })
    await screen.findByRole('heading', { level: 1, name: 'Nuestro álbum' }, WAIT)
    const openCaption = async () => {
      for (const b of screen.getAllByRole('button', { name: /^Foto \d.*Cambiar/ })) {
        fireEvent.click(b)
        const field = screen.queryByLabelText('Pie de foto (opcional)')
        if (field) return field
        act(() => void handleBack())
      }
      throw new Error('ninguna foto con pie')
    }
    const same = await openCaption()
    act(() => same.focus())
    act(() => same.blur())
    act(() => void handleBack())
    expect((await albums())[0].hlc).toBe(album.hlc)

    fireEvent.change(await openCaption(), { target: { value: 'Con la abuela' } })
    act(() => void handleBack())
    expect(await screen.findByText('Con la abuela')).toBeInTheDocument()
    await waitFor(async () => expect(Object.values((await albums())[0].data.photo ?? {}).map((p) => p.caption)).toEqual(['Con la abuela']), WAIT)
  })

  it('con una foto borrada, la lista, el álbum y «Fotos del álbum» cuentan las que quedan', async () => {
    const { ctx, store, walk, own, albums } = await setup()
    const album = await own(['a', 'b', 'c'])
    await store.remove(walk.id)
    const list = renderScreen(<AlbumsScreen />, ctx)
    expect(await screen.findByRole('button', { name: /Nuestro álbum/ }, WAIT)).toHaveTextContent('2 fotos · editado')
    list.unmount()
    renderScreen(<AlbumScreen />, ctx, { params: { id: album.id } })
    expect(await screen.findByText(/· 2 fotos ·/, {}, WAIT)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fotos del álbum' }))
    expect(await screen.findByText(/^2 de 2 fotos/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Listo · 2 fotos' })).toBeInTheDocument()
    // Lo guardado sigue igual: con «Deshacer», la foto vuelve a su álbum.
    expect((await albums())[0].data.selection).toEqual(['a', 'b', 'c'])
  })

  it('«editado el» es el día de aquí también pasada la medianoche', async () => {
    const { ctx, own } = await setup()
    vi.setSystemTime(new Date('2027-07-12T00:30:00'))
    await own(['a', 'b'])
    renderScreen(<AlbumsScreen />, ctx)
    expect(await screen.findByRole('button', { name: /Nuestro álbum/ }, WAIT)).toHaveTextContent('editado el 12 jul')
  })

  it('la foto de una carta sale en su página', async () => {
    const { ctx, store, own } = await setup()
    await store.addFile({ id: 'carta', mime: 'image/jpeg', name: 'carta', ext: 'jpg', size: 10, width: 3000, height: 2000, hasThumb: true, takenAt: null })
    await store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -4), data: { title: 'Para ti', text: 'Hola', letter: true, files: ['carta'] } })
    const album = await own(['a', 'b', 'c'])
    await store.update<'album'>(album.id, { data: { ...album.data, letters: true } })
    renderScreen(<AlbumScreen />, ctx, { params: { id: album.id } })
    await screen.findByRole('heading', { level: 1, name: 'Nuestro álbum' }, WAIT)
    const page = document.querySelector('.ap--letter')!
    expect(page).not.toBeNull()
    expect(page.querySelector('.ap-slot__photo')).not.toBeNull()
  })
})
