import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { today } from '../../domain/dates'
import { to } from '../../domain/paths'
import { Icon } from '../../ui/icons/Icon'
import { tokenMs } from '../../ui/motion'
import { useNav } from '../router'
import { useAssistant, useForcedBubble, useForcedTurtle } from './AssistantContext'
import { bubbleById, bubbleLine, markShown, shownToday, type BubbleLine } from './bubbleRules'
import { Turtle, type TurtleState } from './Turtle'
import { useBubbleFacts } from './useBubbleFacts'
import { startFlight } from './TurtleFlyer'
import { TURTLE_SCREENS, turtleVisible, type TurtleScreen } from './turtleRules'
import './assistant.css'

/**
 * La tortuga apoyada (005, plan › «Dónde se ve la tortuga»): envuelve el primer bloque con superficie de una pantalla
 * y, con el asistente activado y a la vista, le pide su banda encima (`--turtle-perch`) y pone ahí la tortuga, a
 * `--s-4` del lado, con la diana acabando justo en el borde. Va con el bloque al desplazar: sin capa propia ni escuchar
 * el desplazamiento. Lo que se abre encima (hojas, diálogos, la hoja «+») la tapa como a cualquier contenido.
 * Sin tortuga no pinta nada y su banda vale 0: el bloque queda como estaba.
 *
 * Si el bloque empieza con un título (`.section__kicker`, `.section__head`, `.tcard__title`, `.tl-month__head`…), la
 * banda va entre el título y la superficie y la tortuga se apoya en la superficie, sin pisar el título ni su acción.
 * `gap`: el hueco que ya pone la pantalla si el bloque es hijo de un flex o grid (no se suma al margen).
 * `state` (006 P7): el estado que pide el bloque (la tortuga piensa mientras «Redactar con la tortuga» redacta); manda
 * sobre el descanso, pero lo forzado por `__demo.turtle` sigue mandando sobre él. Sin `state`, como siempre.
 */
/** La burbuja sale con calma, 700 ms después de asentarse la pantalla, y se va sola a los 8 s (diseno.md). */
export const BUBBLE_DELAY_MS = 700
export const BUBBLE_STAY_MS = 8000

const TITLES = '.section__kicker, .section__head, .tcard__title, .tl-month__head, .food-tried__note, .ficha-group__title'

export function TurtlePerch({ screen, gap, state: asked, children }: { screen: TurtleScreen; gap?: string; state?: TurtleState; children: ReactNode }) {
  const { settings, sleeping, childName, setDraft } = useAssistant()
  const forcedState = useForcedTurtle()
  const forcedBubble = useForcedBubble()
  const nav = useNav()
  const ref = useRef<HTMLDivElement>(null)
  const { side } = TURTLE_SCREENS[screen]
  const visible = forcedState === 'hidden' || forcedState === 'off' ? false : forcedState !== null || turtleVisible(settings)
  const state: TurtleState = forcedState && forcedState !== 'hidden' && forcedState !== 'off' ? forcedState : (asked ?? (sleeping ? 'resting' : 'idle'))

  // El título y el borde de la superficie: se miran al montar y cuando cambia el bloque o su tamaño (la letra, el ancho,
  // otra pestaña), nunca al desplazar.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !visible) return
    let title: Element | null = null
    const measure = () => {
      // El título es el primero de la cadena de primeros hijos del bloque (sin contar lo escondido, como la sonda de las
      // cabeceras fijas del Diario); la superficie, lo que le sigue. Si lo que sigue vuelve a empezar con un título (los
      // grupos de «Probados»), se baja otra vez: la tortuga se apoya en la primera superficie, nunca sobre un texto.
      const firstShown = (p: Element) => [...p.children].find((c) => !c.classList.contains('perch__turtle') && !c.classList.contains('perch__bubble') && !c.hasAttribute('hidden'))
      const nextShown = (e: Element) => {
        let n = e.nextElementSibling
        while (n?.hasAttribute('hidden')) n = n.nextElementSibling
        return n
      }
      let surface: Element | null | undefined = firstShown(el)
      let found: Element | null = null
      for (let guard = 0; surface && guard < 4; guard++) {
        let node: Element | null | undefined = surface
        let t: Element | null = null
        while (node) {
          if (node.matches(TITLES)) {
            t = node
            break
          }
          node = firstShown(node)
        }
        if (!t) break
        found = t
        surface = nextShown(t)
      }
      if (found !== title) {
        title?.removeAttribute('data-perch-title')
        title = found
        title?.setAttribute('data-perch-title', '')
      }
      el.toggleAttribute('data-titled', !!title)
      // Sin superficie (solo una línea de texto, como «Todavía no hay medidas de peso»), no hay tortuga ni banda.
      const bare = !surface || surface.matches('p') || (surface.children.length === 1 && surface.firstElementChild!.matches('p'))
      el.toggleAttribute('data-bare', bare)
      const edge = surface ? surface.getBoundingClientRect().top - el.getBoundingClientRect().top : 0
      el.style.setProperty('--perch-edge', `${Math.round(edge * 10) / 10}px`)
    }
    measure()
    // Varios cambios seguidos (un mes nuevo del Diario, una lista que se rehace) se miden una sola vez, en el siguiente fotograma.
    let frame = 0
    const later = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0
        measure()
      })
    }
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later)
    ro?.observe(el)
    const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(later)
    mo?.observe(el, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      ro?.disconnect()
      mo?.disconnect()
      title?.removeAttribute('data-perch-title')
      el.removeAttribute('data-titled')
      el.removeAttribute('data-bare')
      el.style.removeProperty('--perch-edge')
    }
  }, [visible])

  const bubbleEl = useRef<HTMLButtonElement>(null)
  const bubble = useBubble({ screen, visible, state, perch: ref, el: bubbleEl, forcedBubble, childName })

  const label = sleeping && state === 'resting' ? `Preguntar al cuaderno. ${childName} duerme` : 'Preguntar al cuaderno'
  return (
    <div ref={ref} className="perch" data-turtle={visible ? '' : undefined} data-side={side} data-bubble={bubble.shown ? '' : undefined} style={{ '--turtle-perch': visible ? undefined : '0px', '--perch-gap': gap } as CSSProperties}>
      {visible && (
        <button
          type="button"
          className="perch__turtle"
          aria-label={label}
          style={{ width: '84px', height: '58px' }}
          onClick={(e) => {
            startFlight(e.currentTarget.querySelector('.turtle'))
            nav.push(to.assistant())
          }}
        >
          <Turtle state={state} mirror={side === 'start'} />
        </button>
      )}
      {/* La burbuja: un botón con su texto, después de la tortuga en el orden de lectura. No se anuncia (sin región
          viva ni role="status"): TalkBack la lee si se llega a ella. */}
      {visible && bubble.line && (
        <button
          type="button"
          ref={bubbleEl}
          className="perch__bubble"
          data-on={bubble.shown ? '' : undefined}
          aria-hidden={bubble.shown ? undefined : true}
          tabIndex={bubble.shown ? undefined : -1}
          onFocus={bubble.hold}
          onClick={() => {
            setDraft(bubble.line!.question)
            startFlight(ref.current?.querySelector('.perch__turtle .turtle'))
            bubble.close()
            nav.push(to.assistant())
          }}
        >
          <span>{bubble.line.text}</span>
          <Icon name="chevron_right" />
        </button>
      )}
      {children}
    </div>
  )
}

/**
 * Cuándo sale la burbuja y cuándo se va (diseno.md › «La burbuja»): una vez por visita (este montaje; volver a la
 * pantalla es otra), 700 ms después de tener sus datos si no se ha desplazado ni hay una hoja o un diálogo abierto;
 * se va a los 8 s, al desplazar, al tocar fuera o al salir. Solo escucha el desplazamiento mientras espera o se ve.
 * Antes de pintarla se mide: si no cabe en dos líneas dentro de la banda (letra grande), no sale ni cuenta como vista.
 * Al irse se funde en `--dur-fast` (sin toques ni lectura) y luego se quita.
 */
function useBubble({ screen, visible, state, perch, el, forcedBubble, childName }: { screen: Parameters<typeof bubbleLine>[0]; visible: boolean; state: TurtleState; perch: RefObject<HTMLDivElement | null>; el: RefObject<HTMLButtonElement | null>; forcedBubble: string | null; childName: string }) {
  const facts = useBubbleFacts(screen)
  const [line, setLine] = useState<BubbleLine | null>(null)
  const [shown, setShown] = useState(false)
  const done = useRef(false)
  const closeRef = useRef<() => void>(() => undefined)
  const holdRef = useRef<() => void>(() => undefined)
  const factsRef = useRef(facts)
  useLayoutEffect(() => {
    factsRef.current = facts
  })
  const forced = forcedBubble ? bubbleById(forcedBubble, childName) : null
  const forcedHere = forced && forced.screen === screen ? forced.line : null
  const can = visible && state === 'idle' && (forcedHere !== null || !!facts)

  useEffect(() => {
    if (!can) return
    // `__demo.turtle(estado, { bubble })`: una frase forzada es otra visita.
    if (forcedHere) done.current = false
    if (done.current) return
    let timer = 0
    let stay = 0
    let gone = 0
    // Si ya salió y el efecto se rehace (los datos se releen, la tortuga cambia de estado), la visita ya la ha visto.
    let showed = false
    const off = () => {
      window.removeEventListener('scroll', close, true)
      document.removeEventListener('pointerdown', outside, true)
    }
    function close() {
      window.clearTimeout(timer)
      window.clearTimeout(stay)
      done.current = true
      off()
      setShown(false)
      // Se quita al acabar su fundido (con «menos animaciones», --dur-fast vale 0 y el fundido es --dur-reduced).
      gone = window.setTimeout(() => setLine(null), Math.max(tokenMs('--dur-fast'), tokenMs('--dur-reduced')))
    }
    function outside(e: Event) {
      const t = e.target as Element | null
      if (!t?.closest?.('.perch__bubble, .perch__turtle')) close()
    }
    closeRef.current = close
    // Con el foco en ella (TalkBack, el teclado), no se va sola: se va al desplazar, al tocar fuera o al salir.
    holdRef.current = () => window.clearTimeout(stay)
    window.addEventListener('scroll', close, { capture: true, passive: true })
    document.addEventListener('pointerdown', outside, true)
    timer = window.setTimeout(() => {
      if (document.querySelector('[aria-modal="true"]')) return close()
      const f = factsRef.current
      const next = forcedHere ?? (f ? bubbleLine(screen, f, new Date(), shownToday(today())) : null)
      if (!next) return close()
      showed = true
      setLine(next)
      stay = window.setTimeout(close, BUBBLE_STAY_MS)
    }, BUBBLE_DELAY_MS)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(stay)
      window.clearTimeout(gone)
      if (showed) done.current = true
      off()
      closeRef.current = () => undefined
      holdRef.current = () => undefined
      setShown(false)
      setLine(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la frase forzada entra por su id y los datos por la ref; volver a programarla con cada lectura sería otra visita
  }, [can, screen, forcedBubble])

  // ¿Cabe en dos líneas dentro de la banda? Se mide con la burbuja puesta pero aún transparente.
  useLayoutEffect(() => {
    const b = el.current
    const p = perch.current
    if (!line || !b || !p || done.current) return
    const band = parseFloat(getComputedStyle(p).getPropertyValue('--turtle-perch')) || 0
    const edge = parseFloat(p.style.getPropertyValue('--perch-edge')) || 0
    const surfaceTop = p.getBoundingClientRect().top + edge
    if (b.getBoundingClientRect().top < surfaceTop - band - 0.5) {
      // No cabe: no sale, y la tortuga sigue ahí para tocarla.
      closeRef.current()
      return
    }
    if (!forcedHere) markShown(today(), line.id)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se mide antes de pintar (useLayoutEffect): solo se enseña si cabe, sin parpadeo
    setShown(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se mide una vez por frase
  }, [line])

  const close = useCallback(() => closeRef.current(), [])
  const hold = useCallback(() => holdRef.current(), [])
  return { line, shown, close, hold }
}
