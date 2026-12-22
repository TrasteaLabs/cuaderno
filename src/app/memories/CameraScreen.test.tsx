// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useEffect, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { to } from '../../domain/paths'
import { handleBack } from '../../ui/back'
import { ScreenContext, useNav } from '../router'
import { Shell } from '../Shell'
import { renderScreen, testServices } from '../../test/render'
import { CameraScreen } from './CameraScreen'

vi.mock('../../store/imageEncode', () => ({
  encodeImage: async () => ({ full: new Uint8Array([1]), thumb: new Uint8Array([1]), fullBlob: new Blob(['x'], { type: 'image/jpeg' }), width: 1536, height: 2048 }),
}))

/**
 * Encargo 003 (P3, fila 16 del inventario): visto una vez en el móvil de pruebas, al salir con «atrás» con la cámara abierta y
 * volver, la cámara no arrancaba (el icono de vídeo del WebView) hasta cerrar la app. La cámara se suelta en cuanto la
 * pantalla deja de estar delante, y se vuelve a pedir al volver: a la pantalla, a la app o si Android la corta.
 */
type FakeTrack = { readyState: 'live' | 'ended'; stop: () => void; getSettings: () => { deviceId: string }; addEventListener: (t: string, f: () => void) => void; removeEventListener: () => void; end: () => void }
let tracks: FakeTrack[] = []

function fakeStream() {
  const listeners: (() => void)[] = []
  const track: FakeTrack = {
    readyState: 'live',
    stop: vi.fn(() => void (track.readyState = 'ended')),
    getSettings: () => ({ deviceId: 'cam0' }),
    addEventListener: (t, f) => void (t === 'ended' && listeners.push(f)),
    removeEventListener: () => undefined,
    end: () => {
      track.readyState = 'ended'
      listeners.forEach((f) => f())
    },
  }
  tracks.push(track)
  return { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream
}

const getUserMedia = vi.fn(async () => fakeStream())
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 30)))

beforeEach(() => {
  tracks = []
  getUserMedia.mockClear()
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia, enumerateDevices: async () => [] } })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
})
afterEach(() => {
  delete (navigator as { mediaDevices?: unknown }).mediaDevices
  vi.restoreAllMocks()
})

/** La pantalla con un botón de fuera que la pone delante o detrás (como la pila al abrir otra o al salir). */
function Harness() {
  const [active, set] = useState(true)
  return (
    <>
      <button onClick={() => set((a) => !a)}>delante</button>
      <ScreenContext.Provider value={{ params: {}, active }}>
        <CameraScreen />
      </ScreenContext.Provider>
    </>
  )
}
const toggle = () => act(() => screen.getByRole('button', { name: 'delante', hidden: true }).click())

describe('La cámara al volver (003)', () => {
  it('al dejar de estar delante suelta la cámara, y al volver la pide otra vez', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Harness />, ctx)
    await screen.findByRole('dialog')
    await settle()
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    toggle()
    expect(tracks[0].stop).toHaveBeenCalled()
    toggle()
    await settle()
    expect(getUserMedia).toHaveBeenCalledTimes(2)
    expect(tracks[1].readyState).toBe('live')
  })

  it('al volver a la app con la cámara cortada, la pide otra vez', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Harness />, ctx)
    await screen.findByRole('dialog')
    await settle()
    // Android corta la cámara al irse la app al fondo; al volver, la pista ya no da imagen.
    tracks[0].readyState = 'ended'
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await settle()
    expect(getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('si Android corta la cámara con la pantalla delante, la pide otra vez (y no sin fin)', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Harness />, ctx)
    await screen.findByRole('dialog')
    await settle()
    for (let i = 0; i < 6; i++) {
      act(() => tracks[tracks.length - 1].end())
      await settle()
    }
    // Tres intentos y, si sigue, lo dice (no es el permiso: la corta Android).
    expect(getUserMedia).toHaveBeenCalledTimes(4)
    expect(screen.getByText(/La cámara se ha cortado/)).toBeInTheDocument()
  })

  it('una cámara que ha dado imagen un rato cuenta como arrancada: los cortes de después empiezan de cero', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Harness />, ctx)
    await screen.findByRole('dialog')
    await settle()
    let now = performance.now()
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    for (let i = 0; i < 5; i++) {
      // Cada corte, tras diez segundos con imagen.
      now += 10_000
      act(() => tracks[tracks.length - 1].end())
      await settle()
    }
    expect(getUserMedia).toHaveBeenCalledTimes(6)
    expect(screen.queryByText(/La cámara se ha cortado/)).toBeNull()
  })

  it('si al volver la cámara aún está ocupada, la pide otra vez en un momento', async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException('ocupada', 'NotReadableError'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Harness />, ctx)
    await screen.findByRole('dialog')
    await act(() => new Promise<void>((r) => setTimeout(r, 600)))
    expect(getUserMedia).toHaveBeenCalledTimes(2)
    expect(screen.queryByText(/No se puede abrir la cámara/)).toBeNull()
  })
})

let nav: ReturnType<typeof useNav>
function Grab() {
  const n = useNav()
  useEffect(() => void (nav = n), [n])
  return null
}

describe('La cámara desde un formulario a medias', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-20T12:00:00'))
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1536, height: 2048, close: () => undefined }))
    URL.createObjectURL = () => 'blob:foto'
    URL.revokeObjectURL = () => undefined
  })
  afterEach(() => vi.unstubAllGlobals())

  const WAIT = { timeout: 5000 }
  const text = () => document.querySelector<HTMLTextAreaElement>('form.editor textarea')!
  async function openForm(path: ReturnType<typeof to.create>, ageDays: number) {
    const ctx = await testServices({ ageDays })
    renderScreen(
      <>
        <Shell />
        <Grab />
      </>,
      ctx,
    )
    await screen.findByRole('navigation', { name: 'Navegación principal' }, WAIT)
    act(() => nav.push(path))
    await screen.findByRole('button', { name: /^Hacerla con/ }, WAIT)
    return ctx.services.store
  }

  it('la foto del mes: cerrar la cámara deja lo escrito, y «Usar esta foto» la lleva al formulario', async () => {
    const store = await openForm(to.create('monthly', { month: 3 }), 110)
    fireEvent.change(text(), { target: { value: 'Ya se ríe a carcajadas' } })
    fireEvent.change(screen.getByLabelText('Fecha de la foto'), { target: { value: '2027-01-12' } })
    fireEvent.click(screen.getByRole('button', { name: /^Hacerla con/ }))
    await screen.findByRole('button', { name: 'Cerrar la cámara' }, WAIT)
    act(() => void handleBack())
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cerrar la cámara' })).toBeNull(), WAIT)
    expect(text()).toHaveValue('Ya se ríe a carcajadas')

    fireEvent.click(await screen.findByRole('button', { name: /^Hacerla con/ }, WAIT))
    await settle()
    fireEvent.click(await screen.findByRole('button', { name: 'Hacer la foto' }, WAIT))
    fireEvent.click(await screen.findByRole('button', { name: 'Usar esta foto' }, WAIT))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Usar esta foto' })).toBeNull(), WAIT)
    expect(await screen.findByRole('button', { name: 'Quitar la foto 1' }, WAIT)).toBeInTheDocument()
    expect(await store.list({ types: ['monthly'] })).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect(await store.list({ types: ['monthly'] })).toHaveLength(1), WAIT)
    const [m] = await store.list<'monthly'>({ types: ['monthly'] })
    expect(m).toMatchObject({ date: '2027-01-12', data: { month: 3, text: 'Ya se ríe a carcajadas' } })
    expect(m.data.files).toHaveLength(1)
    expect((await store.getFile(m.data.files[0]))?.deletedAt).toBeNull()
  })

  it('la foto del día, igual', async () => {
    await openForm(to.create('daily', { day: 4 }), 6)
    fireEvent.change(text(), { target: { value: 'Ya abre los ojos' } })
    fireEvent.click(screen.getByRole('button', { name: /^Hacerla con/ }))
    await screen.findByRole('button', { name: 'Cerrar la cámara' }, WAIT)
    act(() => void handleBack())
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cerrar la cámara' })).toBeNull(), WAIT)
    expect(text()).toHaveValue('Ya abre los ojos')
  })

  it('sin nada escrito, la cámara guarda la foto ella sola, como siempre', async () => {
    const store = await openForm(to.create('monthly', { month: 3 }), 110)
    fireEvent.click(screen.getByRole('button', { name: /^Hacerla con/ }))
    await settle()
    fireEvent.click(await screen.findByRole('button', { name: 'Hacer la foto' }, WAIT))
    fireEvent.click(await screen.findByRole('button', { name: 'Usar esta foto' }, WAIT))
    await waitFor(async () => expect(await store.list({ types: ['monthly'] })).toHaveLength(1), WAIT)
    await waitFor(() => expect(nav.stack).toHaveLength(0), WAIT)
  })
})
