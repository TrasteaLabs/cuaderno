// @vitest-environment jsdom
/**
 * Grabar su voz y adjuntar: lo grabado y lo añadido no se pierden por el orden en que se hagan las cosas, y el
 * micrófono se suelta siempre.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EditorScreen } from '../app/editor/EditorScreen'
import { renderScreen, testServices } from '../test/render'
import { handleBack } from './back'

const WAIT = { timeout: 5000 }
/** Los micrófonos abiertos y las grabadoras en marcha del navegador de mentira. */
const mics = new Set<object>()
const recorders = new Set<object>()
/** Lo que tarda el móvil en abrir el micrófono. */
let opening = 0

class FakeRecorder {
  static isTypeSupported = () => true
  mimeType = 'audio/webm'
  ondataavailable: ((e: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  constructor(stream: { recorder?: FakeRecorder }) {
    stream.recorder = this
  }
  start() {
    recorders.add(this)
  }
  stop() {
    if (!recorders.delete(this)) return
    setTimeout(() => {
      this.ondataavailable?.({ data: new Blob(['voz'], { type: 'audio/webm' }) })
      this.onstop?.()
    }, 0)
  }
}

beforeEach(() => {
  mics.clear()
  recorders.clear()
  opening = 0
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: async () => {
        await new Promise((r) => setTimeout(r, opening))
        const stream: { recorder?: FakeRecorder; getTracks?: () => { stop: () => void }[] } = {}
        // Como el navegador: al cortar el micrófono, su grabadora para sola.
        stream.getTracks = () => [{ stop: () => (mics.delete(stream), stream.recorder?.stop()) }]
        mics.add(stream)
        return stream
      },
    },
  })
})

async function open(params: Record<string, string>) {
  const ctx = await testServices({ ageDays: 400 })
  const r = renderScreen(<EditorScreen />, ctx, { params })
  await screen.findByRole('button', { name: 'Guardar' }, WAIT)
  return { ...ctx, r }
}
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
async function record() {
  fireEvent.click(await screen.findByRole('button', { name: /Empezar a grabar/ }, WAIT))
  const stop = await screen.findByRole('button', { name: /Parar/ }, WAIT)
  await act(async () => undefined)
  return stop
}
const attached = () => document.querySelectorAll('.attach-grid__item:not(.skeleton)').length

describe('Grabar su voz', { timeout: 20_000 }, () => {
  it('mientras se graba no se guarda y dice por qué; al parar, se guarda con la voz', async () => {
    const { services } = await open({ type: 'note', audio: '1' })
    const stop = await record()
    save()
    expect(await screen.findByText('Parad la grabación antes de guardar.', {}, WAIT)).toBeInTheDocument()
    expect(await services.store.count({ types: ['note'] })).toBe(0)
    fireEvent.click(stop)
    await waitFor(() => expect(attached()).toBe(1), WAIT)
    save()
    await screen.findByText('Guardado', {}, WAIT)
    expect((await services.store.list<'note'>({ types: ['note'] }))[0].data.files).toHaveLength(1)
  })

  it('mientras se graba, atrás pregunta', async () => {
    await open({ type: 'note', audio: '1' })
    await record()
    act(() => expect(handleBack()).toBe(true))
    expect(await screen.findByText('¿Descartar los cambios?', {}, WAIT)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Seguir editando' }))
    expect(screen.getByRole('button', { name: /Parar/ })).toBeInTheDocument()
  })

  it('salir a mitad de una grabación no deja bloqueado el siguiente formulario', async () => {
    const { r, services } = await open({ type: 'note', audio: '1' })
    await record()
    r.unmount()
    await waitFor(() => expect(mics.size).toBe(0), WAIT)
    await open({ type: 'note', audio: '1' })
    save()
    expect(await screen.findByText('Guardado', {}, WAIT)).toBeInTheDocument()
    expect(services).toBeDefined()
  })

  it('lo añadido mientras se grababa sigue al parar', async () => {
    const { services } = await open({ type: 'note', audio: '1' })
    const stop = await record()
    fireEvent.change(document.querySelector('input[type=file][multiple]')!, { target: { files: [new File(['x'], 'foto.gif', { type: 'image/gif' })] } })
    await waitFor(() => expect(attached()).toBe(1), WAIT)
    fireEvent.click(stop)
    await waitFor(() => expect(attached()).toBe(2), WAIT)
    save()
    await screen.findByText('Guardado', {}, WAIT)
    expect((await services.store.list<'note'>({ types: ['note'] }))[0].data.files).toHaveLength(2)
  })

  it('dos toques en «Empezar a grabar» abren un solo micrófono, y al parar no queda ninguno', async () => {
    opening = 100
    await open({ type: 'note', audio: '1' })
    const start = await screen.findByRole('button', { name: /Empezar a grabar/ }, WAIT)
    fireEvent.click(start)
    fireEvent.click(start)
    const stop = await screen.findByRole('button', { name: /Parar/ }, WAIT)
    await act(() => new Promise<void>((r) => setTimeout(r, 200)))
    expect(mics.size).toBe(1)
    fireEvent.click(stop)
    await waitFor(() => expect(attached()).toBe(1), WAIT)
    expect(mics.size).toBe(0)
    expect(recorders.size).toBe(0)
  })

  it('salir mientras se abre el micrófono también lo suelta', async () => {
    opening = 100
    const { r } = await open({ type: 'note', audio: '1' })
    fireEvent.click(await screen.findByRole('button', { name: /Empezar a grabar/ }, WAIT))
    r.unmount()
    await act(() => new Promise<void>((res) => setTimeout(res, 250)))
    expect(mics.size).toBe(0)
    expect(recorders.size).toBe(0)
  })
})

describe('Grabar en la entrevista', { timeout: 20_000 }, () => {
  it('lo escrito en otras respuestas mientras se grababa sigue al parar', async () => {
    const { services } = await open({ type: 'interview', age: '1' })
    fireEvent.click(screen.getAllByRole('button', { name: 'Grabar su respuesta' })[0])
    const stop = await record()
    const other = screen.getAllByRole('textbox')[1]
    fireEvent.change(other, { target: { value: 'La pelota roja' } })
    fireEvent.click(stop)
    await screen.findByRole('button', { name: 'Quitar la grabación' }, WAIT)
    expect(screen.getAllByRole('textbox')[1]).toHaveValue('La pelota roja')
    save()
    await screen.findByText('Guardado', {}, WAIT)
    const { answers } = (await services.store.list<'interview'>({ types: ['interview'] }))[0].data
    expect(answers.map((a) => a.text ?? !!a.audioFileId).sort()).toEqual(['La pelota roja', true])
  })

  it('empezar otra respuesta guarda la que se estaba grabando, con lo escrito', async () => {
    await open({ type: 'interview', age: '1' })
    fireEvent.click(screen.getAllByRole('button', { name: 'Grabar su respuesta' })[0])
    await record()
    fireEvent.change(screen.getAllByRole('textbox')[1], { target: { value: 'La pelota roja' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Grabar su respuesta' })[0])
    await screen.findByRole('button', { name: 'Quitar la grabación' }, WAIT)
    expect(screen.getAllByRole('textbox')[1]).toHaveValue('La pelota roja')
    // La segunda respuesta sigue lista para grabar.
    expect(screen.getByRole('button', { name: /Empezar a grabar/ })).toBeInTheDocument()
  })
})
