// @vitest-environment jsdom
/**
 * Encargo 009, P3 (H12, H13): «Elegir el fragmento» pide el primer fotograma al cargar y la cuenta del fragmento
 * cuadra con los extremos que enseña.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { Capacitor } from '@capacitor/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FIRST_FRAME_SECONDS, trimSeconds, VideoTrimSheet } from './VideoTrimSheet'

afterEach(() => cleanup())

function open(duration: number) {
  render(<VideoTrimSheet url="blob:prueba" onConfirm={vi.fn()} onCancel={vi.fn()} />)
  const video = document.querySelector('video') as HTMLVideoElement
  let time = 0
  Object.defineProperty(video, 'duration', { configurable: true, value: duration })
  Object.defineProperty(video, 'currentTime', { configurable: true, get: () => time, set: (v: number) => (time = v) })
  act(() => {
    fireEvent.loadedMetadata(video)
  })
  return { video, time: () => time }
}

const line = () => document.querySelector('.trim__time')?.textContent ?? null

describe('trimSeconds', () => {
  it('usa el mismo redondeo que los extremos', () => {
    expect(trimSeconds({ start: 3.9, end: 8.4 })).toBe(4)
    expect(trimSeconds({ start: 0, end: 5.6 })).toBe(6)
    expect(trimSeconds({ start: 0, end: 0.4 })).toBe(1)
  })
})

describe('VideoTrimSheet · primer fotograma (H12)', () => {
  it('pide un currentTime mayor que 0 al cargar los metadatos, antes de tocar un asa', () => {
    const { time } = open(10)
    expect(time()).toBe(FIRST_FRAME_SECONDS)
    expect(time()).toBeGreaterThan(0)
  })

  it('con un vídeo de menos de un segundo no pasa de la mitad y la línea dice «1 s» sin NaN', () => {
    const { time } = open(0.4)
    expect(time()).toBeGreaterThan(0)
    expect(time()).toBeLessThanOrEqual(0.2)
    expect(line()).toContain('1 s')
    expect(line()).not.toContain('NaN')
  })

  it('sin metadatos (duration NaN) no hay línea de tiempo ni se cuelga, y el botón sigue como hoy', () => {
    const { time } = open(Number.NaN)
    expect(time()).toBe(0)
    expect(line()).toBeNull()
    const done = document.querySelector('.crop__done') as HTMLButtonElement
    expect(done.disabled).toBe(true)
    expect(done.textContent).toContain('Guardar')
  })
})

describe('VideoTrimSheet · cuenta del fragmento (H13)', () => {
  it('de 3,9 a 8,4 s dice «0:04 – 0:08 · 4 s»', () => {
    open(10)
    const strip = document.querySelector('.trim__strip') as HTMLElement
    strip.getBoundingClientRect = () => ({ width: 1000, left: 0, right: 1000, top: 0, bottom: 10, height: 10, x: 0, y: 0, toJSON: () => ({}) })
    const dialog = document.querySelector('.trim') as HTMLElement
    const start = document.querySelector('.trim__grip.is-start') as HTMLElement
    const end = document.querySelector('.trim__grip.is-end') as HTMLElement
    fireEvent.pointerDown(start, { clientX: 0, pointerId: 1 })
    fireEvent.pointerMove(dialog, { clientX: 390, pointerId: 1 })
    fireEvent.pointerUp(dialog, { pointerId: 1 })
    fireEvent.pointerDown(end, { clientX: 1000, pointerId: 1 })
    fireEvent.pointerMove(dialog, { clientX: 840, pointerId: 1 })
    fireEvent.pointerUp(dialog, { pointerId: 1 })
    expect(line()?.replace(/\s+/g, ' ').trim()).toBe('0:04 – 0:08 · 4 s')
  })

  it('un fragmento que empieza en 0 (0–5,6 s) dice «0:00 – 0:06 · 6 s»', () => {
    open(10)
    const strip = document.querySelector('.trim__strip') as HTMLElement
    strip.getBoundingClientRect = () => ({ width: 1000, left: 0, right: 1000, top: 0, bottom: 10, height: 10, x: 0, y: 0, toJSON: () => ({}) })
    const dialog = document.querySelector('.trim') as HTMLElement
    const end = document.querySelector('.trim__grip.is-end') as HTMLElement
    fireEvent.pointerDown(end, { clientX: 1000, pointerId: 1 })
    fireEvent.pointerMove(dialog, { clientX: 560, pointerId: 1 })
    expect(line()?.replace(/\s+/g, ' ').trim()).toBe('0:00 – 0:06 · 6 s')
  })
})

describe('VideoTrimSheet · un vídeo que no se puede ver aquí', () => {
  const broken = (adding: boolean) => {
    render(<VideoTrimSheet url="blob:prueba" adding={adding} onConfirm={vi.fn()} onCancel={vi.fn()} />)
    fireEvent.error(document.querySelector('video') as HTMLVideoElement)
    return { text: document.querySelector('.crop__error')?.textContent, disabled: (document.querySelector('.crop__done') as HTMLButtonElement).disabled }
  }
  afterEach(() => vi.restoreAllMocks())

  it('al añadirlo en el móvil avisa de que entra como mucho un minuto; en la web no promete guardarlo', () => {
    const native = vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    expect(broken(true)).toEqual({ text: 'Este vídeo no se puede ver aquí. Se guarda, como mucho, su primer minuto.', disabled: false })
    cleanup()
    native.mockReturnValue(false)
    expect(broken(true)).toEqual({ text: 'Este vídeo no se puede ver aquí.', disabled: true })
  })

  it('uno ya guardado sigue entero', () => {
    expect(broken(false)).toEqual({ text: 'Este vídeo no se puede ver aquí, pero se puede guardar entero.', disabled: false })
  })
})

describe('VideoTrimSheet · con teclado', () => {
  it('las asas se enfocan y se mueven con las flechas, y dicen el tiempo', () => {
    open(10)
    const start = document.querySelector('.trim__grip.is-start') as HTMLElement
    const end = document.querySelector('.trim__grip.is-end') as HTMLElement
    expect(start.tabIndex).toBe(0)
    expect(end.tabIndex).toBe(0)
    fireEvent.keyDown(start, { key: 'ArrowRight' })
    fireEvent.keyDown(end, { key: 'ArrowLeft' })
    expect(line()?.replace(/\s+/g, ' ').trim()).toBe('0:01 – 0:09 · 8 s')
    expect(start).toHaveAttribute('aria-valuetext', '0:01')
    expect(end).toHaveAttribute('aria-valuetext', '0:09')
  })
})

describe('VideoTrimSheet · lo que se ve al elegir el final', () => {
  it('al mover el final se queda en él; al llegar reproduciendo, vuelve al principio', () => {
    const { video, time } = open(10)
    video.play = vi.fn(async () => undefined)
    video.pause = vi.fn()
    fireEvent.keyDown(document.querySelector('.trim__grip.is-end') as HTMLElement, { key: 'ArrowLeft' })
    fireEvent.timeUpdate(video)
    expect(time()).toBe(9)
    fireEvent.click(document.querySelector('.trim__play') as HTMLElement)
    video.currentTime = 9.1
    fireEvent.timeUpdate(video)
    expect(time()).toBe(0)
    expect(video.pause).toHaveBeenCalled()
  })
})
