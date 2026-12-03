// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FLIGHT_TARGET, flightMotion, hasFlight, resetFlights, startFlight, TurtleFlyer } from './TurtleFlyer'

/**
 * 005 P6 (diseno.md › «La animación al abrir la conversación»): al tocar la tortuga, una copia viaja de su sitio a la
 * tortuga del campo con Web Animations en `--dur-scene`, solo con `transform` y `opacity`, y vuelve en `--dur-wide`;
 * mientras, las dos de verdad están a `opacity: 0` y al acabar a la suya; atrás a media ida no deja ninguna oculta; con
 * «menos animaciones», solo un fundido de `--dur-reduced`; sin tortuga a la vista, no hay viaje.
 */

/** Una animación de mentira que se acaba o se cancela a mano (jsdom no tiene Web Animations). */
interface FakeAnim {
  el: Element
  keyframes: Keyframe[]
  opts: KeyframeAnimationOptions
  finish(): void
  cancel(): void
  finished: Promise<unknown>
}
let anims: FakeAnim[] = []
function fakeAnimate(this: Element, keyframes: Keyframe[], opts: KeyframeAnimationOptions) {
  let resolve!: (v: unknown) => void
  let reject!: (e: unknown) => void
  const finished = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  finished.catch(() => undefined)
  const a: FakeAnim = { el: this, keyframes, opts, finished, finish: () => resolve(a), cancel: () => reject(new DOMException('cancel', 'AbortError')) }
  anims.push(a)
  return a as unknown as Animation
}

const box = (left: number, top: number, width: number, height: number) => () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect

function scene() {
  const tab = document.createElement('div')
  tab.innerHTML = '<button class="perch__turtle"><span class="turtle" data-state="idle"><svg></svg></span></button>'
  const source = tab.querySelector<HTMLElement>('.turtle')!
  source.getBoundingClientRect = box(280, 120, 84, 62)
  document.body.append(tab)
  const screenEl = document.createElement('section')
  screenEl.innerHTML = `<div class="chat__thread"></div><span class="chat-perch" ${FLIGHT_TARGET}><span class="turtle"><svg></svg></span></span>`
  const target = screenEl.querySelector<HTMLElement>(`[${FLIGHT_TARGET}]`)!
  target.getBoundingClientRect = box(20, 700, 63, 46.5)
  document.body.append(screenEl)
  return { source, screenEl, target }
}

const copies = () => document.querySelectorAll('.turtle-flyer .turtle-flyer__copy')
const props = (k: Keyframe[]) => new Set(k.flatMap((f) => Object.keys(f).filter((p) => p !== 'offset' && p !== 'easing' && p !== 'composite')))
const tick = () => act(() => new Promise((r) => setTimeout(r, 0)))

beforeEach(() => {
  anims = []
  Element.prototype.animate = fakeAnimate as unknown as Element['animate']
  const root = document.documentElement.style
  root.setProperty('--dur-scene', '900ms')
  root.setProperty('--dur-wide', '420ms')
  root.setProperty('--dur-reduced', '150ms')
  root.setProperty('--ease-standard', 'cubic-bezier(0.2, 0, 0, 1)')
  root.setProperty('--ease-enter', 'cubic-bezier(0.05, 0.7, 0.1, 1)')
  Object.assign(window, { innerWidth: 412, innerHeight: 915 })
  render(<TurtleFlyer />)
})
afterEach(() => {
  resetFlights()
  delete (Element.prototype as { animate?: unknown }).animate
  delete document.documentElement.dataset.motion
  document.body.innerHTML = ''
})

describe('TurtleFlyer (005 P6)', () => {
  it('al tocarla, una copia va de su sitio al campo en --dur-scene, solo con transform; las dos de verdad, ocultas mientras', async () => {
    const { source, screenEl, target } = scene()
    expect(startFlight(source)).toBe(true)
    expect(hasFlight()).toBe(true)
    flightMotion(screenEl).open()
    expect(copies()).toHaveLength(1)
    expect(source.style.opacity).toBe('0')
    expect(target.style.opacity).toBe('0')
    const trip = anims.filter((a) => a.el.closest('.turtle-flyer'))
    expect(trip).toHaveLength(2)
    for (const a of trip) {
      expect(a.opts.duration).toBe(900)
      expect([...props(a.keyframes)]).toEqual(['transform'])
    }
    // La X lleva al campo y la Y con la escala: sube al principio y acaba a 0,75.
    expect(String(trip[0].keyframes.at(-1)!.transform)).toBe('translateX(-260px)')
    expect(String(trip[1].keyframes[1].transform)).toBe('translateY(-10px) scale(1.04)')
    expect(String(trip[1].keyframes.at(-1)!.transform)).toBe('translateY(580px) scale(0.75)')
    // La conversación se funde (solo opacity) y su hilo sube (transform y opacity).
    const fade = anims.find((a) => a.el === screenEl)!
    expect([...props(fade.keyframes)]).toEqual(['opacity'])
    expect(fade.opts.duration).toBe(420)
    const rise = anims.find((a) => a.el.classList.contains('chat__thread'))!
    expect([...props(rise.keyframes)].sort()).toEqual(['opacity', 'transform'])
    for (const a of trip) a.finish()
    await tick()
    expect(copies()).toHaveLength(0)
    expect(source.style.opacity).toBe('')
    expect(target.style.opacity).toBe('')
    expect(target).toHaveAttribute('data-blink')
  })

  it('al volver, el camino al revés en --dur-wide, y al acabar las dos a su opacidad', async () => {
    const { source, screenEl, target } = scene()
    startFlight(source)
    const m = flightMotion(screenEl)
    m.open()
    for (const a of anims) a.finish()
    await tick()
    anims = []
    const closed = m.close()
    expect(m.closing).toBe(true)
    expect(copies()).toHaveLength(1)
    expect(source.style.opacity).toBe('0')
    expect(target.style.opacity).toBe('0')
    const trip = anims.filter((a) => a.el.closest('.turtle-flyer'))
    for (const a of trip) expect(a.opts.duration).toBe(420)
    expect(String(trip[0].keyframes.at(-1)!.transform)).toBe('translateX(260px)')
    for (const a of anims) a.finish()
    expect(await closed).toBe(true)
    expect(copies()).toHaveLength(0)
    expect(source.style.opacity).toBe('')
    expect(target.style.opacity).toBe('')
  })

  it('atrás a media ida no deja ninguna oculta: se cancela, vuelve y las dos acaban a su opacidad', async () => {
    const { source, screenEl, target } = scene()
    startFlight(source)
    const m = flightMotion(screenEl)
    m.open()
    const outbound = anims.filter((a) => a.el.closest('.turtle-flyer'))
    const closed = m.close()
    await tick()
    // La ida se canceló: su copia ya no está; la de la vuelta, sí.
    expect(copies()).toHaveLength(1)
    for (const a of anims.filter((x) => !outbound.includes(x))) a.finish()
    expect(await closed).toBe(true)
    await tick()
    expect(copies()).toHaveLength(0)
    expect(source.style.opacity).toBe('')
    expect(target.style.opacity).toBe('')
  })

  it('abrir dos veces (StrictMode monta los efectos dos veces) deja una sola copia', () => {
    const { source, screenEl } = scene()
    startFlight(source)
    const m = flightMotion(screenEl)
    m.open()
    m.open()
    expect(copies()).toHaveLength(1)
    expect(source.style.opacity).toBe('0')
  })

  it('con «menos animaciones», solo un fundido de --dur-reduced, sin copia', async () => {
    document.documentElement.dataset.motion = 'reduced'
    const { source, screenEl, target } = scene()
    startFlight(source)
    const m = flightMotion(screenEl)
    m.open()
    expect(copies()).toHaveLength(0)
    expect(anims).toHaveLength(1)
    expect(anims[0].el).toBe(screenEl)
    expect([...props(anims[0].keyframes)]).toEqual(['opacity'])
    expect(anims[0].opts.duration).toBe(150)
    expect(source.style.opacity).toBe('')
    expect(target.style.opacity).toBe('')
    anims = []
    void m.close()
    expect(copies()).toHaveLength(0)
    expect(anims.map((a) => a.opts.duration)).toEqual([150])
  })

  it('sin tortuga a la vista (fuera de la pantalla, o sin tortuga), no hay viaje: /asistente entra de lado', () => {
    const { source } = scene()
    source.getBoundingClientRect = box(280, -200, 84, 62)
    expect(startFlight(source)).toBe(false)
    expect(hasFlight()).toBe(false)
    expect(startFlight(null)).toBe(false)
    expect(hasFlight()).toBe(false)
  })

  it('un toque viejo sin pantalla nueva se olvida', () => {
    const { source } = scene()
    const now = vi.spyOn(performance, 'now')
    now.mockReturnValue(1000)
    startFlight(source)
    now.mockReturnValue(5000)
    expect(hasFlight()).toBe(false)
    now.mockRestore()
  })
})
