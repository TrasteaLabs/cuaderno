import { Icon } from '../../ui/icons/Icon'
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav, useParams } from '../router'
import { EmptyState, Screen } from '../../ui/Screen'
import { Sheet } from '../../ui/Sheet'
import { FoodPicto } from '../../ui/FoodPicto'
import { HoursRange } from '../sleep/HoursRange'
import { FIGURES, TILE_CROSS, TILE_ICONS } from './figures'
import { useSvgTextScale } from '../../ui/svgScale'
import { articleById } from '../../content/guides'
import { DATA_BLOCKS, hoursFor, numbering, pointsOf, readingMinutes, reviewedDates, SOURCES, type Article, type Block, type Sentence, type Source } from '../../content/guides/model'
import feeding from '../../content/feeding.json'
import { MEAL, ALLERGEN_LIST, matchesAllergen } from '../../domain/foodPrep'
import { ageLimitLabel, CATALOG, foodHistories } from '../../domain/food'
import { sleepRhythm } from '../../domain/sleepRhythm'
import { ageAt, formatAgeOrExpected } from '../../domain/age'
import { addDays, diffDays, formatShortDate, formatSourceDate, today } from '../../domain/dates'
import { isStale } from '../../domain/stale'
import { to } from '../../domain/paths'

/**
 * Una guía como artículo (S8, D29): título, entradilla con el mensaje principal, índice, apartados
 * con texto seguido e ilustraciones, y las fuentes numeradas al final. Cada frase lleva el número de
 * sus fuentes; al tocarlo se abre una hoja con ellas. La solidez solo se nombra cuando importa:
 * «orientativo» y «Las fuentes no coinciden».
 */
export function GuideArticleScreen() {
  const { id } = useParams()
  const a = articleById(id)
  if (!a) {
    return (
      <Screen title="Guía">
        <EmptyState icon={<Icon name="auto_stories" size="xl" />} title="Esta guía no existe" text="Puede que haya cambiado de nombre en una versión nueva." />
      </Screen>
    )
  }
  return (
    <Screen title={a.module === 'sueno' ? 'Sueño' :'Guía de alimentación'}>
      <ArticleView a={a} />
    </Screen>
  )
}

interface Refs {
  num: Map<string, number>
  open(ids: string[]): void
  months: number
  article: Article
}
const RefsContext = createContext<Refs | null>(null)
const useRefs = () => useContext(RefsContext)!

const sourcesOf = (s: Sentence) => [...new Set(pointsOf(s.from).flatMap((p) => p.sources))]

function scrollTo(el: HTMLElement | null) {
  // Salto directo, sin animación: llega siempre (también con «reducir movimiento») y no se pierde el sitio.
  el?.scrollIntoView({ block: 'start' })
}

function ArticleView({ a }: { a: Article }) {
  const child = useChild()
  const nav = useNav()
  const born = child.data.born !== false
  const day = today()
  const months = born ? ageAt(child.data.birthDate, day).months : -1
  const num = useMemo(() => numbering(a), [a])
  const [sheet, setSheet] = useState<string[] | null>(null)
  const anchors = useRef(new Map<string, HTMLElement | null>())
  const dates = reviewedDates(a)
  const old = isStale(dates[0], day)
  const next = articleById(a.next)
  const refs: Refs = { num, open: setSheet, months, article: a }
  const go = (id: string) => scrollTo(anchors.current.get(id) ?? null)
  const listed = [...num.entries()].map(([id, n]) => ({ n, s: SOURCES.get(id) })).filter((x): x is { n: number; s: Source } => !!x.s)

  return (
    <RefsContext.Provider value={refs}>
      <article className="art">
        <header className="art__head">
          <p className="art__kicker">{a.kicker}</p>
          <h1 className="art__title">{a.title}</h1>
          <p className="art__deck">{a.deck}</p>
          <p className="art__meta">
            <span className="art__general">
              <Icon name="auto_stories" size="sm" /> Guía general
            </span>
            <span>{readingMinutes(a)} min de lectura</span>
            <span>Revisada el {formatShortDate(dates[0])}</span>
            <button className="art__meta-link" onClick={() => go('fuentes')}>
              {num.size} {num.size === 1 ? 'fuente' : 'fuentes'}
            </button>
          </p>
          {old && <p className="art__old">Tiene más de un año: puede haber cambiado.</p>}
        </header>

        {a.module === 'alimentacion' && a.months && born && months >= a.months[0] && months < a.months[1] && <HerFeeding name={child.data.name} />}

        {a.intro?.map((b, i) => <BlockView key={i} b={b} />)}

        {a.sections.length >= 3 && (
          <nav className="art-toc" aria-label="En esta guía">
            <p className="art-toc__title">En esta guía</p>
            <ul>
              {a.sections.map((s) => (
                <li key={s.id}>
                  <button onClick={() => go(s.id)}>
                    {s.title}
                    <Icon name="chevron_right" size="sm" />
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {a.sections.map((s) => (
          <section key={s.id} className="art__section" aria-labelledby={`art-${s.id}`}>
            <h2 id={`art-${s.id}`} className="art__h2" ref={(el) => void anchors.current.set(s.id, el)}>
              {s.title}
            </h2>
            {s.blocks.map((b, i) => (
              <BlockView key={i} b={b} />
            ))}
          </section>
        ))}

        <section className="art-sources" aria-labelledby="art-fuentes" ref={(el) => void anchors.current.set('fuentes', el)}>
          <h2 id="art-fuentes" className="art__h2">
            Fuentes
          </h2>
          <p className="art-sources__intro">
            Revisadas el {dates.map((d) => formatShortDate(d)).join(' y el ')}. Es información general: no se refiere a {child.data.name} ni sustituye a su pediatra.
          </p>
          <ol className="art-sources__list">
            {listed.map(({ n, s }) => (
              <li key={s.id}>
                <SourceRow n={n} s={s} />
              </li>
            ))}
          </ol>
        </section>

        {next && (
          <button className="art-next" onClick={() => nav.push(to.guide(next.id))}>
            <span>
              <span className="art-next__kicker">Siguiente · {next.kicker.split(' · ').pop()}</span>
              <span className="art-next__title">{next.title}</span>
            </span>
            <Icon name="chevron_right" size="md" />
          </button>
        )}
      </article>

      <Sheet
        open={sheet != null}
        onClose={() => setSheet(null)}
        title={sheet && sheet.length === 1 ? 'Esta frase se apoya en una fuente' : `Esta frase se apoya en ${sheet?.length ?? 0} fuentes`}
        footer={
          <button
            className="btn btn--secondary btn--block"
            onClick={() => {
              setSheet(null)
              setTimeout(() => go('fuentes'), 50)
            }}
          >
            Ver las {num.size} fuentes de la guía
          </button>
        }
      >
        <ol className="art-sources__list">
          {(sheet ?? [])
            .map((id) => ({ n: num.get(id) ?? 0, s: SOURCES.get(id) }))
            .filter((x): x is { n: number; s: Source } => !!x.s)
            .sort((x, y) => x.n - y.n)
            .map(({ n, s }) => (
              <li key={s.id}>
                <SourceRow n={n} s={s} />
              </li>
            ))}
        </ol>
      </Sheet>
    </RefsContext.Provider>
  )
}

function SourceRow({ n, s }: { n: number; s: Source }) {
  const body = (
    <>
      <span className="art-src__n">{n}</span>
      <span className="art-src__main">
        <span className="art-src__org">
          {s.org}
          {s.date && <span className="art-src__date"> · {formatSourceDate(s.date)}</span>}
        </span>
        <span className="art-src__title">{s.title}</span>
      </span>
      {s.url && <Icon name="open_in_new" size="md" className="art-src__out" />}
    </>
  )
  return s.url ? (
    <a className="art-src" href={s.url} target="_blank" rel="noopener noreferrer">
      {body}
    </a>
  ) : (
    <span className="art-src">{body}</span>
  )
}

/** «1, 2, 3» → «1–3»: los números seguidos se juntan. */
function compact(ns: number[]): string {
  const out: string[] = []
  for (let i = 0; i < ns.length; ) {
    let j = i
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++
    out.push(j - i >= 2 ? `${ns[i]}–${ns[j]}` : ns.slice(i, j + 1).join(','))
    i = j + 1
  }
  return out.join(',')
}

/** La marca numerada de una frase; abre la hoja con sus fuentes. */
function Ref({ ids }: { ids: string[] }) {
  const { num, open } = useRefs()
  const ns = [...new Set(ids.map((id) => num.get(id)).filter((n): n is number => !!n))].sort((x, y) => x - y)
  if (!ns.length) return null
  return (
    <button className="art-ref" onClick={() => open(ids)} aria-label={`${ns.length === 1 ? 'Fuente' : 'Fuentes'} ${ns.join(', ')}`}>
      <sup>{compact(ns)}</sup>
    </button>
  )
}

/** Una frase con su negrita, sus fuentes y, si lo es, «orientativo». */
function Say({ s, refs = true }: { s: Sentence; refs?: boolean }) {
  const orient = pointsOf(s.from).some((p) => p.strength === 'orientativo')
  return (
    <>
      {s.lead && <strong>{s.lead}</strong>}
      {s.text}
      {refs && <Ref ids={sourcesOf(s)} />}
      {orient && <span className="art-orient"> · orientativo</span>}
    </>
  )
}

function Mark({ kind }: { kind: 'si' | 'cuidado' | 'no' }) {
  return (
    <span className={`art-mark art-mark--${kind}`} aria-hidden>
      {kind === 'si' ? <Icon name="check" size="md" /> : kind === 'cuidado' ? <Icon name="priority_high" size="md" /> : <Icon name="close" size="md" />}
    </span>
  )
}

const MARK_LABEL = { si: 'Recomendado', cuidado: 'Con condiciones', no: 'Nunca' }

function BlockView({ b }: { b: Block }): ReactNode {
  const nav = useNav()
  switch (b.type) {
    case 'p':
      return (
        <p className={`art-p ${b.muted ? 'art-p--muted' : ''}`}>
          {b.parts.map((s, i) => (
            <span key={i}>
              {i > 0 && ' '}
              <Say s={s} />
            </span>
          ))}
        </p>
      )
    case 'h3':
      return <h3 className="art__h3">{b.text}</h3>
    case 'essentials':
      return (
        <section className="art-essentials" aria-labelledby="art-esencial">
          <h2 id="art-esencial" className="art-essentials__title">
            {b.title}
          </h2>
          <ul>
            {b.items.map((s) => (
              <li key={s.text}>
                <Icon name="check_circle" size="lg" />
                <span>
                  <Say s={s} refs={false} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )
    case 'checks':
      return (
        <ul className="art-checks">
          {b.items.map((s) => (
            <li key={s.text}>
              <Icon name="check_circle" size="lg" />
              <span>
                <Say s={s} />
              </span>
            </li>
          ))}
        </ul>
      )
    case 'list':
      return (
        <ul className="art-list">
          {b.items.map((s) => (
            <li key={s.text}>
              <Say s={s} />
            </li>
          ))}
        </ul>
      )
    case 'options':
      return (
        <ul className="art-options">
          {b.items.map((o) => (
            <li key={o.title}>
              <Mark kind={o.mark} />
              <div>
                <h3 className="art-options__title">
                  <span className="visually-hidden">{MARK_LABEL[o.mark]}: </span>
                  {o.title}
                </h3>
                <p className="art-options__text">
                  <Say s={o.text} />
                </p>
                {o.list && (
                  <ul className="art-options__list">
                    {o.list.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      )
    case 'disagree':
      return (
        <div className="art-disagree">
          <p className="art-disagree__title">
            <Icon name="swap_horiz" size="md" />
            <span>
              {b.title}
              <Ref ids={sourcesOf({ text: '', from: b.from })} />
            </span>
          </p>
          {b.title !== 'Las fuentes no coinciden' && <p className="art-disagree__sub">Las fuentes no coinciden.</p>}
          <dl>
            {b.rows.map((r) => (
              <div key={r.who}>
                <dt>{r.who}</dt>
                <dd>{r.what}</dd>
              </div>
            ))}
          </dl>
        </div>
      )
    case 'pair':
      return (
        <div className="art-pair">
          {b.items.map((it) => (
            <div key={it.title} className={`art-pair__item ${it.tone ? `is-${it.tone}` : ''}`}>
              {it.label && <span className="art-pair__label">{it.label}</span>}
              <span className={it.label ? 'art-pair__big' : 'art-pair__title'}>{it.title}</span>
              {it.text && <span className="art-pair__text">{it.text}</span>}
            </div>
          ))}
        </div>
      )
    case 'tiles':
      return (
        <ul className={`art-tiles ${b.crossed ? 'art-tiles--small' : ''}`}>
          {b.items.map((t) => (
            <li key={t.text}>
              <svg width={b.crossed ? 30 : 40} height={b.crossed ? 30 : 40} viewBox="0 0 40 40" aria-hidden>
                {TILE_ICONS[t.icon]}
                {b.crossed && TILE_CROSS}
              </svg>
              <span>{t.text}</span>
            </li>
          ))}
        </ul>
      )
    case 'chips':
      return (
        <ul className="art-chips">
          {b.items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )
    case 'figure': {
      const Fig = FIGURES[b.figure]
      return (
        <figure className="art-figure">
          <figcaption className="art-figure__caption">{b.caption}</figcaption>
          <ScaledFigure>
            <Fig />
          </ScaledFigure>
          {b.legend && (
            <ol className="art-legend">
              {b.legend.map((s, i) => (
                <li key={i}>
                  <span className="art-legend__n" aria-hidden>
                    {i + 1}
                  </span>
                  <span>
                    <Say s={s} />
                  </span>
                </li>
              ))}
            </ol>
          )}
          {b.note && (
            <p className="art-figure__note">
              <Say s={b.note} />
            </p>
          )}
        </figure>
      )
    }
    case 'forms':
      return (
        <ul className="art-forms">
          {b.items.map((f) => (
            <li key={f.title}>
              <FoodPicto picto={f.picto} size={64} />
              <span>
                <span className="art-forms__title">{f.title}</span>
                <span className="art-forms__text">
                  <Say s={f.text} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      )
    case 'meal':
      return (
        <ul className="art-checks">
          {MEAL.map((m) => (
            <li key={m.title}>
              <Icon name="check_circle" size="lg" />
              <span>
                <strong>{m.title}.</strong> {m.text}
                <Ref ids={m.sources} />
              </span>
            </li>
          ))}
        </ul>
      )
    case 'avoid':
      return <AvoidBlock />
    case 'hours':
      return <HoursBlock band={b.band} />
    case 'link':
      return (
        <button className="art-link" onClick={() => nav.push(b.to)}>
          <span>
            <span className="art-link__label">{b.label}</span>
            {b.detail && <span className="art-link__detail">{b.detail}</span>}
          </span>
          <Icon name="chevron_right" size="md" />
        </button>
      )
  }
}

/** «La niña, ahora»: sus datos junto a la guía de su etapa, con su estilo y enlace a su registro. */
function HerFeeding({ name }: { name: string }) {
  const child = useChild()
  const nav = useNav()
  const { data } = useLive(({ store }) => store.list<'food_try'>({ types: ['food_try'], childId: child.id }), [child.id], ['food_try'])
  const histories = useMemo(() => foodHistories(data ?? []), [data])
  const tried = [...histories.keys()]
  const allergens = ALLERGEN_LIST.filter((item) =>
    tried.some((id) => {
      const f = CATALOG.find((x) => x.id === id)
      return !!f && matchesAllergen(item, f)
    }),
  ).length
  return (
    <button className="art-her" onClick={() => nav.push(to.feeding)}>
      <span className="art-her__avatar" aria-hidden>
        {name.charAt(0)}
      </span>
      <span className="art-her__main">
        <span className="art-her__title">
          {name}, ahora: {formatAgeOrExpected(child.data, today())}
        </span>
        <span className="art-her__sub">
          {tried.length === 0 ? 'Aún no ha probado ningún alimento' : `Ha probado ${tried.length} ${tried.length === 1 ? 'alimento' : 'alimentos'}`} · alérgenos, {allergens} de {ALLERGEN_LIST.length}
        </span>
      </span>
      <Icon name="chevron_right" size="md" />
    </button>
  )
}

/** Horas al día para una edad, con su rango de estos días si está en esa edad y hay datos. */
function HoursBlock({ band }: { band: string }) {
  const child = useChild()
  const { article, months } = useRefs()
  const h = hoursFor(band)
  const day = today()
  const born = child.data.born !== false
  const inBand = born && !!article.months && months >= article.months[0] && months < article.months[1]
  const { data } = useLive(({ store }) => store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: addDays(day, -20) }), [child.id, day], ['sleep'])
  if (!h) return null
  const r = inBand && data ? sleepRhythm(data, day, diffDays(child.data.birthDate, day)) : null
  return (
    <div className="art-figure">
      <HoursRange min={h.min} max={h.max} her={r?.ok ? r.rhythm.total : null} name={child.data.name} />
      <p className="art-figure__note">
        Es la referencia general para su edad, siestas incluidas.
        <Ref ids={h.sources} />
      </p>
    </div>
  )
}

interface AvoidItem {
  food: string
  untilMonths: number | null
  reason: string
  note?: string
  sources: string[]
}

const AVOID_BUCKETS: { title: string; test: (m: number | null) => boolean }[] = [
  { title: 'Hasta el año', test: (m) => m != null && m <= 12 },
  { title: 'Hasta los 2 años', test: (m) => m != null && m > 12 && m <= 24 },
  { title: 'Hasta los 3–6 años', test: (m) => m != null && m > 24 && m <= 72 },
  { title: 'Hasta los 8–10 años', test: (m) => m != null && m > 72 },
  { title: 'Sin edad: siempre con cuidado', test: (m) => m == null },
]

/** Qué evitar (MEJ-07, D26): por plazos, solo lo que aún aplica a su edad; la nota, al tocar. */
function AvoidBlock() {
  const { months } = useRefs()
  const [detail, setDetail] = useState<string | null>(null)
  const items = (feeding.avoid as AvoidItem[]).filter((a) => a.untilMonths == null || a.untilMonths > months)
  return (
    <>
      <p className="art-p art-p--muted">
        {months >= 0 ? `Con su edad, solo lo que todavía aplica: ${items.length} de ${feeding.avoid.length}.` : 'Todo lo que no conviene antes de cierta edad.'}
        <Ref ids={[...DATA_BLOCKS.avoid.sources]} />
      </p>
      {AVOID_BUCKETS.map((b) => {
        const list = items.filter((a) => b.test(a.untilMonths))
        if (!list.length) return null
        return (
          <div key={b.title} className="art-avoid">
            <h3 className="art__h3">{b.title}</h3>
            <ul className="art-avoid__list">
              {list.map((a) => (
                <li key={a.food}>
                  <button className="art-avoid__item" aria-expanded={a.note ? detail === a.food : undefined} onClick={() => a.note && setDetail(detail === a.food ? null : a.food)}>
                    <span className="art-avoid__food">{a.food}</span>
                    <span className="art-avoid__reason">
                      {a.reason}
                      {a.untilMonths != null && ` · hasta los ${ageLimitLabel(a.untilMonths)}`}
                    </span>
                    {detail === a.food && a.note && <span className="art-avoid__note">{a.note}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </>
  )
}

/** La figura de una guía, con su letra a tamaño real aunque el dibujo se estire (Cristal 1.4 §4; 011). */
function ScaledFigure({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useSvgTextScale(ref)
  return <div ref={ref}>{children}</div>
}
