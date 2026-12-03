// @vitest-environment jsdom
import { act, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ScreenContext } from '../router'
import { renderScreen, testServices } from '../../test/render'
import { CameraScreen } from './CameraScreen'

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
