import { useRef, type PointerEvent, type ReactNode } from 'react'
import { haptic } from '../native/haptics'
import { tokenMs } from './motion'
import { onExitEnd } from './presence'

/** Una acción que se hace deslizando la fila (SU-09). */
export interface SwipeAction {
  label: string
  icon: ReactNode
  run: () => void
  /** `done` en verde (hecho); `later` en el tono de lo pendiente (posponer). */
  tone: 'done' | 'later'
}

/**
 * Fila que se desliza para hacer algo sin abrirla: hacia la derecha, `right` (p. ej. «Hecho»); hacia la
 * izquierda, `left` (p. ej. «Mañana»). Debajo se ve la acción y, pasado el umbral, se hace al soltar.
 * Para el lector de pantalla, las mismas acciones son botones (ocultos a la vista).
 */
export function SwipeRow({ left, right, children }: { left?: SwipeAction; right?: SwipeAction; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const g = useRef<{ x: number; y: number; d: number; on: boolean; armed: boolean } | null>(null)
  const dragged = useRef(false)

  const move = (d: number, animate: boolean) => {
    const el = ref.current
    if (!el) return
    // Al soltar, vuelve a su sitio o sale por su lado con muelle (D83), no con curva por tiempo.
    el.style.transition = animate ? 'transform var(--dur-spring-normal) var(--ease-spring-normal)' : 'none'
    el.style.transform = d ? `translateX(${d}px)` : ''
    el.parentElement?.setAttribute('data-side', d > 0 ? 'right' : d < 0 ? 'left' : '')
  }
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    g.current = { x: e.clientX, y: e.clientY, d: 0, on: false, armed: false }
    dragged.current = false
  }
  const onMove = (e: PointerEvent) => {
    const s = g.current
    const el = ref.current
    if (!s || !el) return
    const dx = e.clientX - s.x
    if (!s.on) {
      if (Math.abs(e.clientY - s.y) > 10) return void (g.current = null)
      if (Math.abs(dx) < 10) return
      s.on = true
      dragged.current = true
      el.setPointerCapture(e.pointerId)
    }
    const action = dx > 0 ? right : left
    // Sin acción por ese lado, apenas se mueve.
    s.d = action ? dx : dx * 0.15
    const armed = !!action && Math.abs(s.d) > el.clientWidth * 0.35
    if (armed !== s.armed) {
      s.armed = armed
      if (armed) haptic()
      el.parentElement?.toggleAttribute('data-armed', armed)
    }
    move(s.d, false)
  }
  const onUp = () => {
    const s = g.current
    g.current = null
    const el = ref.current
    if (!s?.on || !el) return
    const action = s.d > 0 ? right : left
    el.parentElement?.removeAttribute('data-armed')
    if (action && s.armed) {
      // Sale por su lado y el hueco se cierra (D61); después se hace. Si la fila sigue (no se quitó de la
      // lista), vuelve a su sitio.
      move(Math.sign(s.d) * el.clientWidth, true)
      const w = wrap.current
      // El hueco empieza a cerrarse cuando la fila ya ha hecho dos tercios del camino, y la acción se
      // hace cuando termina de cerrarse. Los tiempos salen de los tokens (0 con «menos animaciones»).
      window.setTimeout(() => {
        if (!w) return action.run()
        w.style.height = `${w.offsetHeight}px`
        void w.offsetHeight
        w.style.transition = 'height var(--dur) var(--ease-enter), opacity var(--dur) var(--ease-enter)'
        w.style.height = '0px'
        w.style.opacity = '0'
        onExitEnd([w], () => {
          action.run()
          window.setTimeout(() => {
            if (!w.isConnected) return
            w.style.cssText = ''
            move(0, false)
          }, 60)
        })
      }, (tokenMs('--dur-spring-normal') * 2) / 3)
    } else move(0, true)
  }

  return (
    <div className="swipe-row" data-gesture ref={wrap}>
      {right && (
        <span className={`swipe-row__action swipe-row__action--right is-${right.tone}`} aria-hidden>
          {right.icon}
          {right.label}
        </span>
      )}
      {left && (
        <span className={`swipe-row__action swipe-row__action--left is-${left.tone}`} aria-hidden>
          {left.label}
          {left.icon}
        </span>
      )}
      <div
        className="swipe-row__body"
        ref={ref}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        // Tras deslizar, el toque no abre la fila.
        onClickCapture={(e) => {
          if (dragged.current) {
            e.stopPropagation()
            e.preventDefault()
            dragged.current = false
          }
        }}
      >
        {children}
      </div>
      {(left || right) && (
        <span className="visually-hidden">
          {right && <button onClick={right.run}>{right.label}</button>}
          {left && <button onClick={left.run}>{left.label}</button>}
        </span>
      )}
    </div>
  )
}
