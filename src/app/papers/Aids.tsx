import { Icon } from '../../ui/icons/Icon'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { useNav, useParams } from '../router'
import { EmptyState, Screen, Section } from '../../ui/Screen'
import { useFeedback } from '../../ui/feedback'
import { GuideBlock, GuideSource } from '../guides/Guide'
import { Fold } from '../memories/memoryFields'
import { AID_GROUPS, AID_WHO_LABEL, aidAuthority, aidById, aidReviewedAt, type AidGuide, type AidWho } from '../../content/aids'
import { aidsFor, amountFor, keepMoney } from '../../domain/aids'
import { homeOf } from '../../domain/region'
import { AID_STATUS_LABEL } from '../../domain/labels'
import { aidOpensOn, bornInWindow, effectiveDue, procedureFromTemplate } from '../../domain/procedures'
import { addDays, diffDays, formatLongDate, formatShortDate } from '../../domain/dates'
import { useToday } from '../../ui/clock'
import type { ChildData, Entry, ProcedureStatus } from '../../domain/types'
import { haptic } from '../../native/haptics'
import { to } from '../../domain/paths'
import { contactKind, SCHOOL_ROLE } from '../../domain/contacts'
import { Row } from '../../ui/rows'
import { ContactRow } from './ContactsScreen'

const AID_STATUSES: ProcedureStatus[] = ['pendiente', 'en_curso', 'hecho', 'no_aplica']
const WHO_SHORT: Record<AidWho, string> = { madre: 'Madre', padre: 'Padre', ambos: 'Los dos', familia: 'Familia' }

/** El trámite con que la familia sigue cada ayuda (el más reciente, si hubiera dos). */
function trackedBy(procs: Entry<'procedure'>[]) {
  const m = new Map<string, Entry<'procedure'>>()
  for (const p of procs) if (p.data.templateId && aidById(p.data.templateId)) m.set(p.data.templateId, p)
  return m
}

function deadlineText(due: string, day: string): string {
  const d = diffDays(day, due)
  return d < 0 ? `El plazo acabó el ${formatShortDate(due)}` : d === 0 ? 'El plazo acaba hoy' : d === 1 ? 'El plazo acaba mañana' : `Hasta el ${formatShortDate(due)} · quedan ${d} días`
}

/**
 * Si ya no se puede pedir: retirada, cerrada o con su plazo pasado (el de la convocatoria, no la fecha que la familia se
 * apunte). Las cerradas con un plazo extraordinario aún abierto (`stillOpen`) y las que se admiten tarde (`lateOk`) se siguen pudiendo pedir.
 */
function isOver(a: AidGuide, child: ChildData, day: string): boolean {
  if (a.retired || (a.closed && !(a.stillOpen && day <= a.stillOpen))) return true
  if (a.lateOk) return false
  const due = effectiveDue(procedureFromTemplate(a.id), child)
  if (!due) return false
  // Los plazos en días son los más cortos que pueden ser («3 meses» son de 89 a 92): no se quita el botón antes de tiempo.
  return (a.deadline ? due : addDays(due, 3)) < day
}

/**
 * Papeles → Ayudas (D48, 019): lo que se puede pedir por el nacimiento, del Estado y de su territorio (`aidsFor`).
 * Arriba, la que tiene el plazo más cerca; después, por grupos; al final, las apuntadas que ya no se proponen aquí
 * (de otra comunidad tras mudarse, o retiradas), que nunca desaparecen. Cada una abre su guía.
 */
export function AidsTab({ procs }: { procs: Entry<'procedure'>[] }) {
  const child = useChild()
  const nav = useNav()
  const day = useToday()
  const tracked = trackedBy(procs)
  const fam = aidsFor(homeOf(child))
  const shown = new Set(fam.aids.map((a) => a.id))
  const elsewhere = [...tracked.keys()].filter((id) => !shown.has(id)).map((id) => aidById(id)!)
  const dueOf = (a: AidGuide) => {
    const p = tracked.get(a.id)
    return p ? effectiveDue(p.data, child.data) : (a.deadline ?? null)
  }
  // El destacado: la que vence antes, si no está hecha ni descartada, le toca por fecha y no ha pasado.
  const urgent = fam.aids.map((a) => ({ a, due: dueOf(a) }))
    .filter(({ a, due }) => {
      const s = tracked.get(a.id)?.data.status
      return due && due >= day && diffDays(day, due) <= 90 && s !== 'hecho' && s !== 'no_aplica' && bornInWindow(a.id, child.data) !== false
    })
    .sort((x, y) => x.due!.localeCompare(y.due!))[0]

  return (
    <>
      {urgent && (
        <div className="papers-next">
          <button className="papers-next__item" onClick={() => nav.push(to.aid(urgent.a.id))}>
            <span className="papers-next__label">Con plazo cerca</span>
            <span className="papers-next__title">{urgent.a.title}</span>
            <span className="papers-next__sub">{[amountFor(urgent.a, child.data), deadlineText(urgent.due!, day)].join(' · ')}</span>
          </button>
        </div>
      )}

      {/* Después del destacado (lo que vence va primero): la línea que pide decir dónde viven. */}
      {(fam.askRegion || fam.askTerritory) && (
        <ul className="list aids-ask">
          <Row
            icon={<Icon name="location_on" size="lg" />}
            title={fam.askRegion ? 'Decid dónde vivís para ver las de vuestra comunidad' : 'Decid vuestro territorio histórico para ver las de la Diputación'}
            sub="En la Ficha"
            onClick={() => nav.push(to.ficha)}
          />
        </ul>
      )}

      {AID_GROUPS.map((g) => {
        const items = fam.aids.filter((a) => a.group === g.id && a !== urgent?.a)
        if (!items.length) return null
        return (
          <Section key={g.id} kicker={g.title}>
            {g.text && <p className="faint aids-group-text">{g.text}</p>}
            <ul className="list aid-list">
              {items.map((a) => (
                <AidRow key={a.id} a={a} p={tracked.get(a.id)} />
              ))}
            </ul>
          </Section>
        )
      })}

      {elsewhere.length > 0 && (
        <Section kicker="Otras que apuntasteis">
          <ul className="list aid-list">
            {elsewhere.map((a) => (
              <AidRow key={a.id} a={a} p={tracked.get(a.id)} />
            ))}
          </ul>
        </Section>
      )}

      <div className="folds papers-folds">
        <Fold title="Conviene saber" summary={fam.notes.length === 1 ? '1 nota' : `${fam.notes.length} notas`}>
          {fam.sets.flatMap((set) =>
            (set.notes ?? []).map((n) => (
              <div key={n.title} style={{ marginBottom: 12 }}>
                <GuideBlock title={n.title} footer={<GuideSource sources={[{ title: set.authority }]} reviewedAt={set.aidsReviewedAt} />}>
                  <p style={{ margin: 0 }}>{n.text}</p>
                </GuideBlock>
              </div>
            )),
          )}
        </Fold>
      </div>
    </>
  )
}

function AidRow({ a, p }: { a: AidGuide; p?: Entry<'procedure'> }) {
  const nav = useNav()
  const child = useChild()
  const outside = bornInWindow(a.id, child.data) === false
  const sub = [a.retired ? 'Ya no se propone' : (a.closed ?? (outside ? 'Nació fuera del periodo' : null)), amountFor(a, child.data), WHO_SHORT[a.who], aidAuthority(a)].filter(Boolean).join(' · ')
  const off = p?.data.status === 'no_aplica'
  return (
    <li>
      <button className={`row aid-row ${off ? 'is-off' : ''}`} onClick={() => nav.push(to.aid(a.id))}>
        <span className="row__main">
          <span className="row__title">{a.title}</span>
          <span className="row__sub">{sub}</span>
        </span>
        <span className="row__end">
          {p && <span className={`aid-status is-${p.data.status}`}>{AID_STATUS_LABEL[p.data.status]}</span>}
          <Icon name="chevron_right" size="md" />
        </span>
      </button>
    </li>
  )
}

/** Cambiar el estado de un trámite que sigue una ayuda, de un toque. */
function AidStatusChips({ p }: { p: Entry<'procedure'> }) {
  const { store } = useServices()
  async function setStatus(status: ProcedureStatus) {
    if (status === p.data.status) return
    await store.update<'procedure'>(p.id, { data: { ...p.data, status, history: [...p.data.history, { status, at: new Date().toISOString() }] } })
    haptic()
  }
  return (
    <div className="chips" role="radiogroup" aria-label="Estado">
      {AID_STATUSES.map((s) => (
        <button key={s} className="chip" role="radio" aria-checked={p.data.status === s} onClick={() => void setStatus(s)}>
          {AID_STATUS_LABEL[s]}
        </button>
      ))}
    </div>
  )
}

/**
 * En la ayuda de la escuela infantil (D76), junto a «Vuestra ayuda»: la escuela guardada en Médicos y
 * centros, a un toque y con su botón de llamar; si no hay ninguna, el camino para guardarla.
 */
function SchoolRows() {
  const nav = useNav()
  const child = useChild()
  // De la casa (017): los contactos son de todos los hermanos.
  const { data: schools, error } = useLive(async ({ store }) => (await store.list<'contact'>({ types: ['contact'], order: 'asc' })).filter((c) => contactKind(c.data) === 'escuela'), [], ['contact'])
  // El título, desde el primer pintado (lo de debajo no salta al llegar los datos); si no se pueden leer, se dice.
  const many = !!schools && schools.length > 1
  return (
    <section className="aid-track aid-school" aria-label={many ? 'Sus escuelas' : 'Su escuela'}>
      <p className="aid-track__title">{many ? `Las escuelas de ${child.data.name}` : `La escuela de ${child.data.name}`}</p>
      {!schools ? (
        error ? <p className="muted">No se ha podido leer su escuela. Volved a abrir la ayuda.</p> : null
      ) : schools.length === 0 ? (
        <ul className="list aid-school__add">
          <Row icon={<Icon name="add" size="lg" />} title="Guardar su escuela" sub="En Médicos y centros"onClick={() => nav.push(to.create('contact', { role: SCHOOL_ROLE }))} />
        </ul>
      ) : (
        <ul className="list">
          {schools.map((s) => (
            <ContactRow key={s.id} c={s} onOpen={() => nav.push(to.entry(s.id))} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** La guía de una ayuda: qué es, lo esencial (cuánto, plazo, solicitar), quién puede pedirla y cómo. */
export function AidScreen() {
  const { id } = useParams()
  const a = aidById(id)
  const child = useChild()
  const nav = useNav()
  const { store } = useServices()
  const { toast } = useFeedback()
  const { data: procs } = useLive(({ store }) => store.list<'procedure'>({ types: ['procedure'], childId: child.id }), [child.id], ['procedure'])
  const day = useToday()
  if (!a) {
    return (
      <Screen title="Ayudas">
        <EmptyState icon={<Icon name="payments" size="xl" />} title="Esta ayuda ya no está" />
      </Screen>
    )
  }
  const p = procs ? trackedBy(procs).get(a.id) : undefined
  const due = p ? effectiveDue(p.data, child.data) : a.deadline ?? (a.deadlineDays != null && child.data.born !== false ? effectiveDue(procedureFromTemplate(a.id), child.data) : null)
  const opens = aidOpensOn(a.id, child.data)
  const inWindow = bornInWindow(a.id, child.data)
  const over = isOver(a, child.data, day)

  async function track(status: ProcedureStatus) {
    const e = await store.create({ type: 'procedure', childId: child.id, date: day, data: procedureFromTemplate(a!.id, status) })
    haptic()
    toast(status === 'no_aplica' ? 'Apuntado: no os corresponde' : 'Apuntada en vuestras ayudas', { label: 'Notas y archivos', opens: true, run: () => nav.push(to.entry(e.id)) })
  }

  return (
    <Screen title="Ayudas">
      <article className="art aid">
        <header className="art__head">
          <p className="art__kicker">
            {aidAuthority(a)} · {AID_WHO_LABEL[a.who].toLowerCase()}
          </p>
          <h1 className="art__title">{a.title}</h1>
          <p className="art__deck">{keepMoney(a.what)}</p>
        </header>

        <div className="art-essentials aid-key">
          <p className="aid-key__amount">{amountFor(a, child.data)}</p>
          {a.amounts && a.amounts.length > 0 && (
            <ul className="art-list aid-key__amounts">
              {a.amounts.map((x) => (
                <li key={x}>{keepMoney(x)}</li>
              ))}
            </ul>
          )}
          {due && <p className={`aid-key__when ${diffDays(day, due) <= 7 && due >= day ? 'is-soon' : ''}`}>{a.lateOk && due < day ? 'Aún se puede pedir' : deadlineText(due, day)}</p>}
          {!due && opens && <p className="aid-key__when">Se puede pedir desde el {formatLongDate(opens)}</p>}
          {a.retired && <p className="aid-key__when">{a.retired}</p>}
          {a.closed && <p className="aid-key__when">{a.closed}</p>}
          {inWindow != null && (
            <p className="aid-key__fit">
              {inWindow ? <Icon name="check" size="md" /> : <Icon name="close" size="md" />}
              <span>
                Nació el {formatLongDate(child.data.birthDate)}: {inWindow ? 'dentro' : 'fuera'} del periodo de la convocatoria.
              </span>
            </p>
          )}
          <div className="aid-key__actions">
            {a.applyUrl && !over && (
              <a className="btn btn--primary" href={a.applyUrl} target="_blank" rel="noopener noreferrer">
                {a.applyLabel ?? 'Solicitar'} <Icon name="open_in_new" size="sm" />
              </a>
            )}
            <a className="guide__link" href={a.infoUrl} target="_blank" rel="noopener noreferrer">
              Página oficial <Icon name="open_in_new" size="sm" />
            </a>
          </div>
        </div>

        {(p || !over) && <section className="aid-track" aria-label="Vuestra ayuda">
          {p ? (
            <>
              <p className="aid-track__title">Vuestra ayuda</p>
              <AidStatusChips p={p} />
              <button className="link-btn" onClick={() => nav.push(to.entry(p.id))}>
                Notas, archivos y plazo
              </button>
            </>
          ) : (
            <>
              <p className="aid-track__title">¿Os corresponde?</p>
              <div className="btn-row">
                <button className="btn btn--secondary" onClick={() => void track('pendiente')}>
                  La vamos a pedir
                </button>
                <button className="btn btn--ghost" onClick={() => void track('no_aplica')}>
                  No nos corresponde
                </button>
              </div>
            </>
          )}
        </section>}

        {a.id === 'escuela-infantil' && <SchoolRows />}

        <h2 className="art__h2">Quién puede pedirla</h2>
        <ul className="art-list">
          {a.requirements.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>

        <h2 className="art__h2">Cómo se pide</h2>
        <ol className="aid-steps">
          {a.how.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>

        {a.documents && a.documents.length > 0 && (
          <>
            <h2 className="art__h2">Qué hace falta</h2>
            <ul className="art-list">
              {a.documents.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </>
        )}

        <h2 className="art__h2">Cuándo</h2>
        <p className="art-p">{a.when}</p>

        {a.notes && a.notes.length > 0 && (
          <>
            <h2 className="art__h2">Conviene saber</h2>
            <ul className="art-list">
              {a.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </>
        )}

        <GuideSource sources={a.sources} reviewedAt={aidReviewedAt(a)} />
      </article>
    </Screen>
  )
}

/** En el detalle de un trámite que sigue una ayuda: el estado y lo esencial, con la guía completa a un toque. */
export function AidProcedureGuide({ p, a }: { p: Entry<'procedure'>; a: AidGuide }) {
  const nav = useNav()
  const child = useChild()
  const day = useToday()
  const due = effectiveDue(p.data, child.data)
  return (
    <>
      <div style={{ marginTop: 20 }}>
        <AidStatusChips p={p} />
      </div>
      {due && !p.data.dueDate && (p.data.status === 'pendiente' || p.data.status === 'en_curso') && <p className="muted" style={{ marginBottom: 0 }}>Plazo: {formatLongDate(due)}</p>}
      <div style={{ marginTop: 20 }}>
        <GuideBlock
          title={amountFor(a, child.data)}
          footer={
            <>
              <div className="aid-key__actions">
                {a.applyUrl && !isOver(a, child.data, day) && (
                  <a className="guide__link" href={a.applyUrl} target="_blank" rel="noopener noreferrer">
                    {a.applyLabel ?? 'Solicitar'} <Icon name="open_in_new" size="sm" />
                  </a>
                )}
                <button className="guide__link" onClick={() => nav.push(to.aid(a.id))}>
                  Ver la guía completa <Icon name="chevron_right" size="sm" />
                </button>
              </div>
              <GuideSource sources={a.sources} reviewedAt={aidReviewedAt(a)} />
            </>
          }
        >
          <p style={{ margin: 0 }}>{a.when}</p>
        </GuideBlock>
      </div>
    </>
  )
}
