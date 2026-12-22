import { Icon } from './icons/Icon'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useBackHandler } from './back'
import { useLayer } from './layers'
import { useSheetDrag } from './motion/sheetDrag'

/**
 * Hoja inferior. Se cierra con el botón atrás de Android, tocando fuera, con la 'close' o bajándola con el dedo.
 * `full` la extiende casi a pantalla completa (formularios largos).
 * Sube desde abajo con muelle y se baja con el dedo, desde la cabecera o desde el contenido si está arriba del todo;
 * al soltar manda la velocidad (D83, `motion/sheetDrag.ts`). Con «menos animaciones», un fundido.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  full = false,
  label,
  className,
  onExited,
}: {
  open: boolean
  /** `false` si no se cierra ahora (leyendo una copia): el «atrás» la sigue encontrando después. */
  onClose: () => void | boolean
  title?: ReactNode
  children: ReactNode
  footer?: ReactNode
  full?: boolean
  label?: string
  className?: string
  /** Cuando ha terminado de bajar y se ha quitado. */
  onExited?: () => void
}) {
  // Si se ha escrito algo desde que se abrió: un aviso que abre otra pantalla pregunta antes de cerrarla.
  const typed = useRef(false)
  useEffect(() => {
    if (open) typed.current = false
  }, [open])
  useBackHandler(open, onClose, { unsaved: () => typed.current })
  const ref = useRef<HTMLDivElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  // Montada mientras está abierta y mientras baja; se quita cuando el muelle la ha sacado de la vista.
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  const leaving = !open && mounted
  useSheetDrag(ref, {
    head,
    body,
    veil: backdrop,
    open,
    full,
    onClose,
    onExited: () => {
      setMounted(false)
      onExited?.()
    },
  })
  // Mientras sale, con lo que tenía: quien la abre suele vaciar su contenido al cerrarla.
  const shown = useRef({ title, children, footer })
  if (open) shown.current = { title, children, footer }
  const view = leaving ? shown.current : { title, children, footer }

  // Una capa (011, `layers.ts`): el foco va a la hoja solo al abrirla, lo de detrás queda inert, Escape la cierra si
  // es la de arriba y al cerrarse el foco vuelve. `onClose` suele ser una función nueva en cada pintado: no cuenta
  // para volver a abrirla (si contara, cada letra escrita en un campo de la hoja le quitaría el foco).
  useLayer(open, [ref, backdrop], onClose, () => ref.current)

  if (!mounted) return null
  return createPortal(
    <>
      <div className={`sheet-backdrop ${leaving ? 'is-leaving' : ''}`} ref={backdrop} onClick={leaving ? undefined : onClose} />
      <div
        className={`sheet glass--opaque ${full ? 'sheet--full' : ''} ${leaving ? 'is-leaving' : ''} ${className ?? ''}`}
        inert={leaving || undefined}
        role="dialog"
        aria-modal="true"
        aria-label={label ?? (typeof title === 'string' ? title : undefined)}
        tabIndex={-1}
        ref={ref}
      >
        {/* El asa y la cabecera: desde aquí se baja siempre (display: contents, no cambia la maqueta). */}
        <div className="sheet__top" ref={head}>
          {/* La franja se arrastra entera; solo el asa del centro (96 × 48) se pulsa (encargo 003). Con título, la hoja ya
              tiene su «Cerrar»: el asa se queda para el dedo y el lector y el tabulador no la ven, así se anuncia un solo
              cierre (011). */}
          <div className="sheet__strip">
            <button
              type="button"
              className="sheet__grip"
              onClick={onClose}
              aria-label="Bajar la hoja"
              aria-hidden={title ? true : undefined}
              tabIndex={title ? -1 : undefined}
            >
              <span className="sheet__handle" />
            </button>
          </div>
          {view.title && (
            <div className="sheet__head">
              <h2 className="sheet__title">{view.title}</h2>
              <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
                <Icon name="close" size="lg" />
              </button>
            </div>
          )}
        </div>
        <div className="sheet__body" ref={body} onInput={() => (typed.current = true)}>
          {view.children}
        </div>
        {view.footer && <div className="sheet__foot">{view.footer}</div>}
      </div>
    </>,
    document.body,
  )
}
