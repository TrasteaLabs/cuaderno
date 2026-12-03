import { Icon } from '../../ui/icons/Icon'
import type { ReactNode } from 'react'
import { useChild } from '../child'
import { useNav } from '../router'
import { Screen, Section } from '../../ui/Screen'
import { articleForAge, FEEDING_STAGE_ARTICLES, FEEDING_TOPIC_ARTICLES } from '../../content/guides'
import { readingMinutes } from '../../content/guides/model'
import { ageAt } from '../../domain/age'
import { today } from '../../domain/dates'
import { to } from '../../domain/paths'

const TOPIC_ICON: Record<string, ReactNode> = {
  'que-evitar': <Icon name="block" size="lg" />,
  alergenos: <Icon name="egg" size="lg" />,
  'cada-vez-que-come': <Icon name="restaurant" size="lg" />,
}

/**
 * Guía de alimentación (D26, D29): en segundo plano respecto al registro. Las etapas, en una línea de
 * tiempo con la suya marcada; debajo, los temas que valen a cualquier edad. Cada uno es un artículo.
 */
export function FeedingGuideScreen() {
  const child = useChild()
  const nav = useNav()
  const born = child.data.born !== false
  const months = born ? ageAt(child.data.birthDate, today()).months : -1
  const current = born ? articleForAge(FEEDING_STAGE_ARTICLES, months) : null

  return (
    <Screen title="Guía de alimentación">
      <h1 className="page-title">Guía de alimentación</h1>
      <p className="page-subtitle">Información general, no sustituye a su pediatra.</p>

      <Section kicker="Por etapas">
        <ol className="stages">
          {FEEDING_STAGE_ARTICLES.map((a) => {
            const now = a.id === current?.id
            return (
              <li key={a.id} className={`stages__item ${now ? 'is-now' : ''}`}>
                <span className="stages__rail" aria-hidden>
                  <span className="stages__dot" />
                </span>
                <button className="stages__btn" onClick={() => nav.push(to.guide(a.id))} aria-current={now ? 'step' : undefined}>
                  <span className="stages__age">
                    <span>{a.kicker.split(' · ').pop()}</span>
                    {now && <span className="stages__now">{child.data.name} está aquí</span>}
                  </span>
                  <span className="stages__title">{a.title}</span>
                  {now && (
                    <span className="stages__sub">
                      {a.summary} · {readingMinutes(a)} min
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ol>
      </Section>

      <Section kicker="Temas">
        <ul className="list">
          {FEEDING_TOPIC_ARTICLES.map((a) => (
            <li key={a.id}>
              <button className="row" onClick={() => nav.push(to.guide(a.id))}>
                <span className="guide-thumb guide-thumb--food" aria-hidden>
                  {TOPIC_ICON[a.id]}
                </span>
                <span className="row__main">
                  <span className="row__title">{a.title}</span>
                  <span className="row__sub">
                    {a.summary} · {readingMinutes(a)} min
                  </span>
                </span>
                <Icon name="chevron_right" size="md" className="faint" />
              </button>
            </li>
          ))}
        </ul>
      </Section>
    </Screen>
  )
}
