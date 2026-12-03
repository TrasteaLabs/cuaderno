// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import { Activity } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ServicesProvider, useLive, type Services } from './services'
import { testServices } from '../test/render'

/** Unas cuantas tareas: lo que tardaría en llegar una consulta que se hubiera lanzado. */
const idle = () => new Promise((r) => setTimeout(r, 30))

describe('useLive bajo <Activity>', () => {
  it('no repite la consulta al volver a mostrarse si nada suyo cambió, y la repite una vez si cambió', async () => {
    const { services } = await testServices()
    const fn = vi.fn(async ({ store }: Services) => store.count({ types: ['note'] }))
    function Probe() {
      const { data } = useLive(fn, [], ['note'])
      return <p>{data === undefined ? 'cargando' : `${data} notas`}</p>
    }
    const ui = (visible: boolean) => (
      <ServicesProvider value={services}>
        <Activity mode={visible ? 'visible' : 'hidden'}>
          <Probe />
        </Activity>
      </ServicesProvider>
    )
    const r = render(ui(true))
    expect(await screen.findByText('0 notas')).toBeInTheDocument()
    expect(fn).toHaveBeenCalledTimes(1)

    // Oculta y vuelta a mostrar, sin cambios: no consulta.
    r.rerender(ui(false))
    r.rerender(ui(true))
    await idle()
    expect(fn).toHaveBeenCalledTimes(1)

    // Mientras estaba oculta cambió una nota: al mostrarse, una sola consulta.
    r.rerender(ui(false))
    await services.store.create({ type: 'note', childId: 'x', date: '2027-01-01', time: null, data: { title: 'Una', text: '', files: [] } })
    await idle()
    expect(fn).toHaveBeenCalledTimes(1)
    r.rerender(ui(true))
    expect(await screen.findByText('1 notas')).toBeInTheDocument()
    await idle()
    expect(fn).toHaveBeenCalledTimes(2)

    // Un cambio de otro tipo no cuenta.
    r.rerender(ui(false))
    services.store.emit(['sleep'])
    r.rerender(ui(true))
    await idle()
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('una pestaña ya visible sigue recargando con sus tipos', async () => {
    const { services } = await testServices()
    const fn = vi.fn(async ({ store }: Services) => store.count({ types: ['note'] }))
    function Probe() {
      useLive(fn, [], ['note'])
      return null
    }
    render(
      <ServicesProvider value={services}>
        <Probe />
      </ServicesProvider>,
    )
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1))
    services.store.emit(['sleep'])
    await idle()
    expect(fn).toHaveBeenCalledTimes(1)
    services.store.emit(['note'])
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(2))
  })

  it('al pasar de «todo» a sus tipos (el detalle ya sabe qué registro es), no lee otra vez y deja de oír lo ajeno', async () => {
    const { services } = await testServices()
    const fn = vi.fn(async ({ store }: Services) => store.count({ types: ['note'] }))
    function Probe({ types }: { types: ['note'] | 'all' }) {
      useLive(fn, [], types)
      return null
    }
    const ui = (types: ['note'] | 'all') => (
      <ServicesProvider value={services}>
        <Probe types={types} />
      </ServicesProvider>
    )
    const r = render(ui('all'))
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1))
    services.store.emit(['sleep'])
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(2))

    r.rerender(ui(['note']))
    await idle()
    expect(fn).toHaveBeenCalledTimes(2)
    services.store.emit(['sleep'])
    await idle()
    expect(fn).toHaveBeenCalledTimes(2)
    services.store.emit(['note'])
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(3))
  })

  it('si sus dependencias cambian y vuelven antes de leer (cerrar y abrir una hoja), lee de nuevo', async () => {
    const { services } = await testServices()
    const fn = vi.fn(async ({ store }: Services, open: boolean) => (open ? store.count({ types: ['note'] }) : null))
    function Probe({ open }: { open: boolean }) {
      const { data, loading } = useLive((s) => fn(s, open), [open], open ? ['note'] : [])
      return <p>{loading ? 'leyendo' : data == null ? 'cerrada' : `${data} notas`}</p>
    }
    const ui = (open: boolean) => (
      <ServicesProvider value={services}>
        <Probe open={open} />
      </ServicesProvider>
    )
    const r = render(ui(true))
    expect(await screen.findByText('0 notas')).toBeInTheDocument()
    r.rerender(ui(false))
    r.rerender(ui(true))
    expect(await screen.findByText('0 notas')).toBeInTheDocument()
    expect(fn.mock.calls.filter(([, open]) => open)).toHaveLength(2)
  })
})
