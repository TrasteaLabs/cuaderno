import { keep } from '../../ui/text'
import { Icon } from '../../ui/icons/Icon'
import { useId, useState, type ReactNode } from 'react'
import { formatShortDate, formatSourceDate, today } from '../../domain/dates'
import { isStale } from '../../domain/stale'
import { readingMinutes, type Article } from '../../content/guides/model'

/** La fila de una guía en una lista (Comer, Sueño): su miniatura, el título y «resumen · N min». */
export function GuideRow({ article, thumb, tone, onOpen }: { article: Article; thumb: ReactNode; tone: 'food' | 'sleep'; onOpen: () => void }) {
  return (
    <li>
      <button className="row" onClick={onOpen}>
        <span className={`guide-thumb guide-thumb--${tone}`} aria-hidden>
          {thumb}
        </span>
        <span className="row__main">
          <span className="row__title">{article.title}</span>
          <span className="row__sub">
            {article.summary} · {keep(`${readingMinutes(article)} min`)}
          </span>
        </span>
        <Icon name="chevron_right" size="md" className="faint" />
      </button>
    </li>
  )
}

/**
 * Bloque «Guía general»: una nota de referencia junto a datos suyos (crecimiento, vacunas, papeles,
 * horas de sueño), con fuente y fecha de revisión. Las guías completas son artículos (Article.tsx).
 */
/** `level`: el nivel de su título; 3 dentro de una sección, 2 si es una sección de la hoja (como «Cuándo consultar»). */
export function GuideBlock({ title, children, footer, level = 3 }: { title?: ReactNode; children: ReactNode; footer?: ReactNode; level?: 2 | 3 }) {
  const H = level === 2 ? 'h2' : 'h3'
  // Con su título por nombre: con dos notas en una pantalla, el lector de pantalla no anuncia dos «complementario» iguales.
  const titleId = useId()
  return (
    <aside className="guide" aria-labelledby={title ? titleId : undefined}>
      <span className="guide__label">
        <Icon name="auto_stories" size="sm" /> Guía general
      </span>
      {title && (
        <H className="guide__title" id={titleId}>
          {title}
        </H>
      )}
      {children}
      {footer}
    </aside>
  )
}

/** Fuentes y fecha de revisión, plegadas: se abren solo si se quiere profundizar. */
export function GuideSource({ sources, reviewedAt }: { sources: { title: string; url?: string; org?: string; date?: string | null }[]; reviewedAt: string }) {
  const [open, setOpen] = useState(false)
  const old = isStale(reviewedAt, today())
  // Una fila por documento, no por organismo: dos páginas de la AEP son dos fuentes, cada una con su fecha.
  const unique = [...new Map(sources.map((s) => [s.url ?? s.title, s])).values()]
  return (
    <div className="gsource">
      <button className="gsource__toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        Fuentes · revisado el {formatShortDate(reviewedAt)}
        <Icon name="expand_more" size="sm" className={open ? 'icon--turned' : undefined} />
      </button>
      {old && <span className="gsource__old">Tiene más de un año: puede haber cambiado.</span>}
      {open && (
        <ul className="gsource__list">
          {unique.map((s) => (
            <li key={s.url ?? s.title}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.org ?? s.title}
                </a>
              ) : (
                (s.org ?? s.title)
              )}
              {s.org && s.title !== s.org && <span className="faint"> · {s.title}</span>}
              {s.date && <span className="faint"> · {formatSourceDate(s.date)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
