import { useEffect, useRef } from 'react'
import { tokenEase, tokenMs } from '../../ui/motion'
import { reducedMotion } from '../../ui/presence'
import type { ScreenMotion } from '../../ui/motion/screenMotion'

/**
 * El viaje de la tortuga al abrir la conversación y al volver (005, diseno.md › «La animación al abrir la
 * conversación»; plan › «El viaje»). Al tocar la tortuga apoyada (o su burbuja), `TurtlePerch` llama a `startFlight`
 * con su dibujo; cuando `/asistente` entra, `Shell` usa `flightMotion` en lugar del eje X: una copia del dibujo, en la
 * capa de `TurtleFlyer` (encima de las pantallas), va de su sitio a la tortuga del campo (`[data-flight-target]`) en
 * `--dur-scene` mientras la conversación se funde en `--dur-wide`; al volver, el mismo camino al revés en `--dur-wide`.
 * Mientras viaja, las dos de verdad están a `opacity: 0`; al acabar o al cancelarse, vuelven a la suya. Solo
 * `transform` y `opacity`, con Web Animations y los tiempos y curvas de los tokens; `will-change` solo en la copia.
 * Sin tortuga a la vista (escondida, fuera de la pantalla, abierta desde otro sitio), no hay viaje: entra de lado.
 * Con «menos animaciones», un fundido de `--dur-reduced`. Ligero a propósito: lo carga `Shell` (layers.test.ts).
 */

/** El atributo de la tortuga del campo, adonde llega la copia. */
export const FLIGHT_TARGET = 'data-flight-target'
/** Cuánto vale un toque sin pantalla nueva: pasado esto, el viaje pendiente se olvida. */
const PENDING_MS = 1500

interface Box {
  left: number
  top: number
  width: number
  height: number
}

let layer: HTMLElement | null = null
let pending: { source: HTMLElement; at: number } | null = null

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

/** Se ve entera en la ventana (con un poco de margen): si no, no hay viaje. */
function onScreen(b: Box): boolean {
  if (b.width <= 0 || b.height <= 0) return false
  const w = window.innerWidth
  const h = window.innerHeight
  return b.left >= 0 && b.top >= 0 && b.left + b.width <= w && b.top + b.height <= h
}

/** La tortuga apoyada que se ha tocado: si se ve, la conversación entrará con su viaje. */
export function startFlight(source: Element | null | undefined): boolean {
  pending = null
  if (!(source instanceof HTMLElement) || !onScreen(boxOf(source))) return false
  pending = { source, at: now() }
  return true
}

/** Hay un viaje esperando a la conversación (lo mira `Shell` al montar `/asistente`). */
export function hasFlight(): boolean {
  if (pending && now() - pending.at > PENDING_MS) pending = null
  return !!pending
}

/** Solo para los tests: sin viaje pendiente ni capa. */
export function resetFlights() {
  pending = null
}

/** La copia: el dibujo de la tortuga de verdad, clonado, en la capa del viaje y encima de su sitio. */
function makeCopy(source: HTMLElement, from: Box): { outer: HTMLElement; inner: HTMLElement } | null {
  if (!layer) return null
  const outer = document.createElement('div')
  outer.className = 'turtle-flyer__copy'
  Object.assign(outer.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` })
  const inner = source.cloneNode(true) as HTMLElement
  inner.removeAttribute(FLIGHT_TARGET)
  inner.style.opacity = ''
  inner.classList.add('turtle-flyer__body')
  outer.append(inner)
  layer.append(outer)
  return { outer, inner }
}

const hide = (els: HTMLElement[]) => els.forEach((e) => (e.style.opacity = '0'))
const show = (els: HTMLElement[]) => els.forEach((e) => (e.style.opacity = ''))

interface Trip {
  anims: Animation[]
  copy: { outer: HTMLElement; inner: HTMLElement }
  hidden: HTMLElement[]
  done: Promise<boolean>
  /** Dónde se ve la copia ahora (para volver desde ahí si se cancela a medias). */
  box(): Box
  cancel(): void
}

/**
 * Lleva la copia de `from` a `to`: la X con `--ease-standard` y la Y con `--ease-enter`, que juntas hacen una curva; al
 * ir (`lift`), en el primer 18 % sube 10 px y crece a 1,04 antes de dejarse caer. Oculta las dos de verdad mientras.
 */
function fly(source: HTMLElement, from: Box, to: Box, ms: number, lift: boolean, hidden: HTMLElement[]): Trip | null {
  // Sin Web Animations (jsdom) no hay viaje: la conversación solo se muestra.
  if (typeof source.animate !== 'function' || ms <= 0) return null
  const copy = makeCopy(source, from)
  if (!copy) return null
  hide(hidden)
  const dx = to.left - from.left
  const dy = to.top - from.top
  const k = from.width > 0 ? to.width / from.width : 1
  const xs = copy.outer.animate([{ transform: 'translateX(0px)' }, { transform: `translateX(${dx}px)` }], { duration: ms, easing: tokenEase('--ease-standard'), fill: 'forwards' })
  const ys = copy.inner.animate(
    lift
      ? [{ transform: 'translateY(0px) scale(1)' }, { offset: 0.18, transform: 'translateY(-10px) scale(1.04)' }, { transform: `translateY(${dy}px) scale(${k})` }]
      : [{ transform: 'translateY(0px) scale(1)' }, { transform: `translateY(${dy}px) scale(${k})` }],
    { duration: ms, easing: tokenEase('--ease-enter'), fill: 'forwards' },
  )
  const anims = [xs, ys]
  let over = false
  const end = () => {
    if (over) return
    over = true
    copy.outer.replaceWith()
    show(hidden)
  }
  const done = Promise.all(anims.map((a) => a.finished)).then(
    () => (end(), true),
    () => (end(), false),
  )
  return {
    anims,
    copy,
    hidden,
    done,
    box: () => boxOf(copy.inner),
    cancel() {
      for (const a of anims) a.cancel()
      end()
    },
  }
}

/** Parpadea al posarse (`[data-blink]` en assistant.css): se quita y se vuelve a poner para que empiece de nuevo. */
function blink(el: HTMLElement) {
  el.removeAttribute('data-blink')
  void el.offsetWidth
  el.setAttribute('data-blink', '')
}

/** La llegada: la del campo se asienta (de 1,03 a 1 con `--spring-effect`). */
function settle(target: HTMLElement) {
  if (typeof target.animate !== 'function') return
  target.animate([{ transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: tokenMs('--dur-spring-effect'), easing: tokenEase('--ease-spring-effect') })
}

interface FlightState {
  source: HTMLElement | null
  trip: Trip | null
  fade: Animation | null
  rise: Animation | null
  closing: Promise<boolean> | null
}
const states = new WeakMap<HTMLElement, FlightState>()

function fadeScreen(el: HTMLElement, shown: boolean, ms: number): Animation | null {
  el.style.opacity = shown ? '' : '0'
  if (typeof el.animate !== 'function' || ms <= 0) return null
  return el.animate(shown ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: tokenEase('--ease-standard'), fill: shown ? 'none' : 'forwards' })
}

/**
 * El movimiento de `/asistente` cuando llega con su viaje (lo elige `Shell` con `hasFlight()` al montarla). Tiene la
 * forma de `screenMotion`: entra, vuelve y avisa cuando se ha ido.
 */
export function flightMotion(el: HTMLElement): ScreenMotion {
  let st = states.get(el)
  if (!st) {
    st = { source: pending?.source ?? null, trip: null, fade: null, rise: null, closing: null }
    pending = null
    states.set(el, st)
  }
  const s = st
  const target = () => el.querySelector<HTMLElement>(`[${FLIGHT_TARGET}]`)
  const stopTrip = () => {
    s.trip?.cancel()
    s.trip = null
  }
  return {
    get closing() {
      return !!s.closing
    },
    open() {
      // Otra vez (StrictMode monta los efectos dos veces): la ida anterior se cancela, nunca dos copias a la vez.
      stopTrip()
      s.rise?.cancel()
      s.fade?.cancel()
      const reduced = reducedMotion()
      const t = target()
      const source = s.source
      if (reduced || !t || !source?.isConnected) {
        s.fade = fadeScreen(el, true, tokenMs(reduced ? '--dur-reduced' : '--dur-wide'))
        return
      }
      const scene = tokenMs('--dur-scene')
      const wide = tokenMs('--dur-wide')
      // La conversación se funde encima; su hilo sube 12 px y aparece, empezando a mitad del fundido.
      s.fade = fadeScreen(el, true, wide)
      const thread = el.querySelector<HTMLElement>('.chat__thread')
      if (thread && typeof thread.animate === 'function')
        s.rise = thread.animate([{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'translateY(0px)', opacity: 1 }], { duration: scene, delay: wide / 2, easing: tokenEase('--ease-enter'), fill: 'backwards' })
      const trip = fly(source, boxOf(source), boxOf(t), scene, true, [source, t])
      s.trip = trip
      void trip?.done.then((arrived) => {
        if (s.trip === trip) s.trip = null
        if (arrived) {
          settle(t)
          blink(t)
        }
      })
    },
    close() {
      if (s.closing) return s.closing
      const reduced = reducedMotion()
      const t = target()
      const source = s.source
      // Atrás a media ida: la vuelta sale de donde va la copia, y las dos de verdad recuperan su opacidad.
      const from = s.trip ? s.trip.box() : t ? boxOf(t) : null
      stopTrip()
      s.rise?.cancel()
      s.fade?.cancel()
      const wide = tokenMs(reduced ? '--dur-reduced' : '--dur-wide')
      const fade = fadeScreen(el, false, wide)
      s.fade = fade
      const trip = !reduced && t && from && source?.isConnected && onScreen(boxOf(source)) ? fly(source, from, boxOf(source), wide, false, [source, t]) : null
      s.trip = trip
      const faded = fade ? fade.finished.then(() => true, () => true) : Promise.resolve(true)
      void trip?.done.then((arrived) => arrived && source && blink(source))
      s.closing = Promise.all([faded, trip?.done ?? Promise.resolve(true)]).then(() => {
        s.trip = null
        return true
      })
      return s.closing
    },
    whenClosed() {
      return s.closing ?? Promise.resolve(true)
    },
  }
}

/** La capa del viaje, en `Shell`, encima de las pantallas. Vacía salvo mientras viaja la copia. */
export function TurtleFlyer() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    layer = el
    return () => {
      if (layer === el) layer = null
    }
  }, [])
  return <div ref={ref} className="turtle-flyer" aria-hidden="true" />
}
