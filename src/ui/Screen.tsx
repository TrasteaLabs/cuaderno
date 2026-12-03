import { Icon } from './icons/Icon'
import type { IconName } from './icons/names'
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useNav, useScreenSheet } from '../app/router'
import { handleBack } from './back'

/**
 * Pantalla apilada: barra superior con «atrás», título y acciones. Abierta como hoja (SU-09), la barra
 * lleva el asa para arrastrarla hacia abajo y una 'close' para cerrarla; sobre otra hoja, la flecha vuelve a ella.
 */
export function Screen({
  title,
  actions,
  children,
  bodyClass = 'screen__body',
  className,
}: {
  title?: ReactNode
  actions?: ReactNode
  children: ReactNode
  bodyClass?: string
  className?: string
}) {
  const nav = useNav()
  const sheet = useScreenSheet()
  const head = useRef<HTMLElement>(null)
  useScrolledHeader(head)
  return (
    <div className={className}>
      <header className="topbar" ref={head}>
        <button className="icon-btn" onClick={() => handleBack() || nav.back()} aria-label={sheet === 'base' ? 'Cerrar' : 'Volver'}>
          {sheet === 'base' ? <Icon name="close" size="lg" /> : <Icon name="arrow_back" size="lg" />}
        </button>
        <div className="topbar__title">{title}</div>
        {/* El asa de la hoja (encargo 002, C3): se arrastra y se pulsa, como en `Sheet`. Va arriba en el centro por CSS.
            El cierre que se anuncia es el de la izquierda («Cerrar» o «Volver»): el asa se queda para el dedo y el lector
            y el tabulador no la ven (011; antes, 003, solo se separaban en el orden). */}
        {sheet && (
          <button type="button" className="sheet__grip" onClick={() => handleBack() || nav.back()} aria-label="Bajar la hoja" aria-hidden="true" tabIndex={-1}>
            <span className="sheet__handle" />
          </button>
        )}
        {actions}
      </header>
      <div className={bodyClass}>{children}</div>
    </div>
  )
}

/**
 * La cabecera fija no pinta fondo mientras no hay nada debajo (deja ver la escena, sin franja); en
 * cuanto el contenido de su pantalla pasa por debajo, `data-scrolled` la vuelve opaca (base.css). Si la pantalla tiene
 * título grande (`.page-title`), `data-collapsed` dice que ya se ha ido por debajo y su título pequeño sale. Escucha el
 * desplazamiento de la `.screen` que la contiene, pasivo y sin pintar de nuevo si no cambia.
 */
export function useScrolledHeader(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    const scroller = el?.closest('.screen')
    if (!el || !scroller) return
    const update = () => {
      el.toggleAttribute('data-scrolled', scroller.scrollTop > 0)
      // La barra que se pliega de M3 (encargo 002, C2): con título grande, el de la barra sale cuando aquel se ha ido.
      const big = scroller.querySelector('.page-title')
      el.toggleAttribute('data-collapsed', !!big && big.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom)
    }
    update()
    scroller.addEventListener('scroll', update, { passive: true })
    return () => scroller.removeEventListener('scroll', update)
  }, [ref])
}

/**
 * La cabecera de una pantalla (015): el título grande (`page-title`, que la barra pliega al desplazar) y, si orienta de
 * verdad, una línea debajo con lo que el título no dice (el dato que la resume: «4 de 5 meses con su foto»). Toda
 * pantalla de lista o de datos empieza así; las que son una sola cosa a pantalla completa (un mes, una guía, el visor)
 * llevan su propia cabecera.
 */
export function PageHead({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <>
      <h1 className="page-title">{title}</h1>
      {sub && <p className="page-subtitle">{sub}</p>}
    </>
  )
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode
  title: string
  text?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="empty__mark" aria-hidden>
        {icon}
      </div>
      <p className="empty__title">{title}</p>
      {text && <p className="empty__text">{text}</p>}
      {action}
    </div>
  )
}

/**
 * El vacío de una sección (015): cuando una pantalla tiene algo pero una de sus partes no, en vez de la lista va esta
 * tarjeta de borde discontinuo con lo que se añade («Añadid su seguro privado») y, si hace falta, una línea. La pantalla
 * entera vacía es `EmptyState`.
 */
export function AddCard({ title, text, onClick, icon = 'add' }: { title: string; text?: ReactNode; onClick: () => void; icon?: IconName }) {
  return (
    <button type="button" className="empty-inline" onClick={onClick}>
      <Icon name={icon} size="lg" />
      <span>
        <strong>{title}</strong>
        {text && (
          <>
            <br />
            {text}
          </>
        )}
      </span>
    </button>
  )
}

/** Una sección con su rótulo: el rótulo (`kicker`) es su encabezado, un `h2`, salvo que lleve también `title`, que lo es. */
export function Section({
  title,
  kicker,
  action,
  children,
  className,
}: {
  title?: ReactNode
  kicker?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`section ${className ?? ''}`}>
      {kicker && !action && !title && <h2 className="section__kicker">{kicker}</h2>}
      {kicker && action && !title && (
        <div className="section__head section__head--kicker">
          <h2 className="section__kicker">{kicker}</h2>
          {action}
        </div>
      )}
      {kicker && title && <p className="section__kicker">{kicker}</p>}
      {title && (
        <div className="section__head">
          <h2 className="section__title">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
