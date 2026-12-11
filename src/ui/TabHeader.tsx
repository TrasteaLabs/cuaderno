import type { ReactNode } from 'react'

/**
 * Cabecera de pestaña (N5). `kicker` (la fecha en Hoy), `title` (h1), `sub` (la edad), `aside` (su foto) y
 * `actions` (botones de icono, el engranaje); `note`, una línea bajo todo (en Hoy, lo que dice la sincronización). `hero` pone el título en serif grande (Hoy y el expediente). Con `asideFirst`
 * la foto va delante, también para el foco y el lector de pantalla (el expediente, como una tarjeta de identidad). Estilos
 * en rows.css.
 */
export function TabHeader({
  kicker,
  title,
  sub,
  aside,
  actions,
  note,
  hero = false,
  asideFirst = false,
  className,
}: {
  kicker?: ReactNode
  title: ReactNode
  sub?: ReactNode
  aside?: ReactNode
  actions?: ReactNode
  note?: ReactNode
  hero?: boolean
  asideFirst?: boolean
  className?: string
}) {
  const side = aside && <div className="tab-header__aside">{aside}</div>
  return (
    <header className={['tab-header', hero && 'tab-header--hero', className].filter(Boolean).join(' ')}>
      {asideFirst && side}
      <div className="tab-header__titles">
        {kicker && <p className="tab-header__kicker">{kicker}</p>}
        <h1 className={hero ? 'tab-header__title' : 'page-title tab-header__title'}>{title}</h1>
        {sub && <p className="tab-header__sub">{sub}</p>}
      </div>
      {actions && <div className="tab-header__actions">{actions}</div>}
      {!asideFirst && side}
      {note}
    </header>
  )
}
