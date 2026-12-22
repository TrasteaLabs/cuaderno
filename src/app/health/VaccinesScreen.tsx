import { Icon } from '../../ui/icons/Icon'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav } from '../router'
import { Screen, Section } from '../../ui/Screen'
import { Fold, Folds } from '../../ui/fields'
import { GuideBlock, GuideSource } from '../guides/Guide'
import { doseCovers, doseOrdinal, doseStates, dueSoon, groupByAge, outsidePlan, planForChild, type DoseState } from '../../domain/vaccines'
import { useEffect, useState, type ReactNode } from 'react'
import { useFresh } from '../../ui/fresh'
import { diffDays, formatLongDate, formatShortDate } from '../../domain/dates'
import { useToday } from '../../ui/clock'
import { CAMPAIGN_ASK, GRIPE, VACCINE_DISCLAIMER, VRS, type VaccinePlan } from '../../content/vaccines'
import { to } from '../../domain/paths'
import { TurtlePerch } from '../assistant/TurtlePerch'

/** Vacunas: el calendario de su comunidad (D104) frente a las dosis registradas. */
export function VaccinesScreen() {
  const child = useChild()
  const nav = useNav()
  const plan = planForChild(child)
  const { data, error } = useLive(({ store }) => store.list<'vaccine'>({ types: ['vaccine'], childId: child.id }), [child.id], ['vaccine'])
  const day = useToday()
  if (error) throw error
  const states = doseStates(plan, child.data.birthDate, day, data ?? [])
  // Las de los 12 y 14 años, cuando ya las anuncia Hoy (que trae aquí) o si están puestas.
  const soon = new Set(dueSoon(states, day))
  const groups = groupByAge(states).filter((g) => g.ageMonths <= 72 || g.doses.some((d) => d.status === 'puesta' || soon.has(d)))
  // Lo puesto que este calendario no tiene (de otra comunidad o de otra cohorte) y lo apuntado sin dosis: nunca desaparece.
  const outside = outsidePlan(plan, child.data.birthDate, data ?? [])
  const loose = (data ?? []).filter((v) => v.data.doseIds.length === 0)
  // Lo siguiente arriba y lo ya puesto plegado (P-02, D50): con 15 meses había que bajar 17 dosis.
  const isDone = (g: (typeof groups)[number]) => g.doses.every((d) => d.status === 'puesta' || d.dose.optional || d.dose.seasonal)
  // La dosis recién apuntada se marca al volver (D64). Si con ella se completa su edad, esa edad se
  // queda arriba mientras la pantalla siga abierta, para ver cómo se completa antes de plegarse.
  const fresh = useFresh(data ? states.filter((s) => s.status === 'puesta').map((s) => s.dose.id) : null)
  // Por grupo (edad, o rango o curso: a los 4 meses puede haber dos).
  const gkey = (g: (typeof groups)[number]) => `${g.ageMonths}|${g.label}`
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    const now = groups.filter((g) => isDone(g) && g.doses.some((d) => fresh.has(d.dose.id))).map(gkey)
    if (now.some((m) => !kept.has(m))) setKept(new Set([...kept, ...now]))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando hay dosis recién apuntadas; groups y kept se leen tal como están
  }, [fresh])
  const folded = groups.filter((g) => isDone(g) && !kept.has(gkey(g)))
  // Sin nada puesto no se pliega nada: «Al nacer» (todo opcional) no queda bajo «Ya puestas · 0 dosis».
  const nonePut = folded.every((g) => g.doses.every((d) => d.status !== 'puesta'))
  const done = nonePut ? [] : folded
  const unfolded = nonePut ? folded : []
  const justDone = groups.filter((g) => isDone(g) && kept.has(gkey(g)))
  const [next, ...later] = groups.filter((g) => !isDone(g))
  const given = done.reduce((n, g) => n + g.doses.filter((d) => d.status === 'puesta').length, 0)
  const renderGroup = (g: (typeof groups)[number]): ReactNode => (
    <section key={gkey(g)} className={`vax__group ${isDone(g) ? 'is-done' : ''} ${g.doses.some((d) => fresh.has(d.dose.id)) ? 'is-fresh' : ''}`}>
      <header className="vax__head">
        <h3 className="vax__age">{g.label}</h3>
        <span className="vax__date">{g.ageMonths === 0 ? '' : g === next && diffDays(day, g.dueDate) > 0 ? `${diffDays(day, g.dueDate) === 1 ? 'mañana' : `en ${diffDays(day, g.dueDate)} días`} · ${formatShortDate(g.dueDate)}` : formatShortDate(g.dueDate)}</span>
      </header>
      <ul className="list">
        {g.doses.map((s) => (
          <DoseRow key={s.dose.id} plan={plan} s={s} fresh={fresh.has(s.dose.id)} onClick={() => (s.given ? nav.push(to.entry(s.given.parentId ?? s.given.id)) : nav.push(to.create('vaccine', { dose: s.dose.id, name: s.dose.name })))} />
        ))}
      </ul>
    </section>
  )

  return (
    <Screen
      title="Vacunas"
      actions={
        <button className="icon-btn" aria-label="Apuntar vacuna" onClick={() => nav.push(to.create('vaccine'))}>
          <Icon name="add" size="lg" />
        </button>
      }
    >
      <h1 className="page-title">Vacunas</h1>

      {/* La tortuga (005) se apoya en el calendario oficial. */}
      <TurtlePerch screen="vacunas">
      <a className="official-card" href={plan.source.url} target="_blank" rel="noopener noreferrer">
        <span className="official-card__main">
          <span className="official-card__title">{plan.title}</span>
          <span className="official-card__sub">{officialLine(plan)}</span>
        </span>
        <Icon name="open_in_new" size="lg" />
        <span className="visually-hidden">(se abre en el navegador)</span>
      </a>
      </TurtlePerch>

      {plan.warning && (
        <div className="notice" role="note">
          <Icon name="info" size="md" />
          <span>
            {plan.warning.text}{' '}
            <a href={plan.warning.url} target="_blank" rel="noopener noreferrer">
              Ver su página
              <span className="visually-hidden"> (se abre en el navegador)</span>
            </a>
          </span>
        </div>
      )}

      {(next || justDone.length > 0 || unfolded.length > 0) && (
        <Section kicker="Lo siguiente">
          <div className="vax">
            {unfolded.map(renderGroup)}
            {justDone.map(renderGroup)}
            {next && renderGroup(next)}
          </div>
        </Section>
      )}

      {(plan.campaign || done.length > 0) && (
        <Folds>
          <Campaign plan={plan} />
          {done.length > 0 && (
            <Fold title="Ya puestas" summary={`${given} dosis`}>
              <div className="vax vax--folded">{done.map(renderGroup)}</div>
            </Fold>
          )}
        </Folds>
      )}

      {later.length > 0 && (
        <Section kicker="Más adelante">
          <div className="vax">{later.map(renderGroup)}</div>
        </Section>
      )}

      {outside.length + loose.length > 0 && (
        <Section kicker="Fuera de este calendario">
          <ul className="list">
            {[...outside.map((o) => ({ key: o.doseId, name: o.name, v: o.given })), ...loose.map((v) => ({ key: v.id, name: v.data.name, v }))].map(({ key, name, v }) => (
              <li key={key}>
                <button className="row" onClick={() => nav.push(to.entry(v.parentId ?? v.id))}>
                  <span className="vax__mark is-done">
                    <DoneMark fresh={false} />
                  </span>
                  <span className="row__main">
                    <span className="row__title">{name}</span>
                    <span className="row__sub">{v.date && `Puesta el ${formatShortDate(v.date)}`}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div style={{ marginTop: 24 }}>
        <GuideBlock footer={<GuideSource sources={[{ title: plan.source.title, url: plan.source.url }]} reviewedAt={plan.reviewedAt} />}>
          <p style={{ margin: 0 }}>{VACCINE_DISCLAIMER}</p>
        </GuideBlock>
      </div>
    </Screen>
  )
}

function DoseRow({ plan, s, fresh, onClick }: { plan: VaccinePlan; s: DoseState; fresh: boolean; onClick: () => void }) {
  const what = s.given
    ? `Puesta el ${formatShortDate(s.given.date!)}`
    : s.dose.seasonal || s.dose.optional
      ? s.dose.note
      : s.status === 'pendiente'
        ? 'Sin apuntar'
        : doseCovers(s.dose)
  const ordinal = doseOrdinal(plan, s.dose)
  const sub = [ordinal, what].filter(Boolean).join(' · ')
  return (
    <li>
      <button className={`row vax__row is-${s.status}`} onClick={onClick}>
        <span className={`vax__mark ${s.status === 'puesta' ? 'is-done' : ''} ${fresh ? 'is-fresh' : ''}`}>{s.status === 'puesta' && <DoneMark fresh={fresh} />}</span>
        <span className="row__main">
          <span className="row__title">
            {s.dose.name}
            {s.dose.optional && <span className="strength strength--orientativo">si aplica</span>}
          </span>
          {sub && <span className="row__sub">{sub}</span>}
        </span>
      </button>
    </li>
  )
}

/** Quién lo publica y de cuándo es: «Xunta de Galicia · en vigor desde el 1 de junio de 2026 · comprobado el…». */
function officialLine(plan: VaccinePlan): string {
  const year = plan.documentYear ? ` · documento de ${plan.documentYear}, vigente` : ''
  const since = plan.since ? ` · en vigor desde el ${formatLongDate(plan.since)}` : ''
  return `${plan.authority}${year}${since} · comprobado el ${formatLongDate(plan.reviewedAt)}`
}

/**
 * La campaña de esta temporada (VRS y gripe), como guía general con sus fuentes. Lo que no está verificado para su
 * comunidad da el texto general del calendario común y manda al centro de salud.
 */
function Campaign({ plan }: { plan: VaccinePlan }) {
  const c = plan.campaign
  if (!c) return null
  const parts = [
    { label: 'VRS', part: c.vrs, general: VRS.note },
    { label: 'Gripe', part: c.flu, general: GRIPE.note },
  ]
  const sources = parts.flatMap((p) => (p.part ? [p.part.source] : []))
  return (
    <Fold title={`Campaña ${c.season}`} summary="VRS y gripe">
      <GuideBlock footer={sources.length > 0 && <GuideSource sources={sources} reviewedAt={c.reviewedAt} />}>
        <ul className="guide__list">
          {parts.map((p) => (
            <li key={p.label}>
              <strong>{p.label}.</strong> {p.part ? p.part.text : `${p.general} ${CAMPAIGN_ASK}`}
            </li>
          ))}
        </ul>
      </GuideBlock>
    </Fold>
  )
}

/** La marca de puesta, trazada a mano para que se pueda dibujar al apuntarla (D64). */
function DoneMark({ fresh }: { fresh: boolean }) {
  return (
    <svg className="vax__check" viewBox="0 0 14 14" width={14} height={14} aria-hidden>
      <path d="M3 7.4 5.9 10.2 11 4.2" className={fresh ? 'draw-in' : undefined} pathLength={fresh ? 1 : undefined} />
    </svg>
  )
}
