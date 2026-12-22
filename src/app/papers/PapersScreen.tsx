import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { useTabSwipe } from '../tabSwipe'
import { Screen, Section, EmptyState } from '../../ui/Screen'
import { Sheet } from '../../ui/Sheet'
import { AgendaRow } from '../../ui/AgendaRow'
import { useFeedback } from '../../ui/feedback'
import { openFile, openFileError, Photo, useFiles } from '../../ui/photos'
import { GuideBlock, GuideSource } from '../guides/Guide'
import { Fold } from '../memories/memoryFields'
import { PAPERS_NOTES, PHASE_LABEL, PROCEDURE_TEMPLATES, PROCEDURES_REVIEWED_AT, templateById, type ProcedureTemplate } from '../../content/procedures'
import { blockedBy, effectiveDue, isAidProcedure, isRetired, missingStarterTemplates, procedureFromTemplate, statusLabel, templateFor } from '../../domain/procedures'
import { homeOf } from '../../domain/region'
import { AidsTab } from './Aids'
import { diffDays, formatShortDate, today } from '../../domain/dates'
import { useToday } from '../../ui/clock'
import type { DocumentCategory, Entry } from '../../domain/types'
import { to } from '../../domain/paths'
import { plural } from '../../domain/plural'

const DOC_LABEL: Record<DocumentCategory, string> = { identidad: 'Identidad', salud: 'Salud', familia: 'Familia', prestaciones: 'Ayudas', otros: 'Otros' }

/**
 * Papeles (U4-06): trámites y documentos.
 * - Trámites: arriba lo siguiente que toca, con su plazo; los abiertos con la fecha en el margen, como
 *   la agenda de Hoy; los hechos, plegados.
 * - Ayudas (D48): prestaciones, deducciones y permisos, cada una con su guía; las que la familia
 *   sigue son trámites con la ayuda como plantilla.
 * - Documentos: los suyos y los archivos de los trámites (el PDF de la inscripción, la tarjeta…), en
 *   la misma categoría, con su miniatura.
 */
type PapersTab = 'tramites' | 'ayudas' | 'documentos'

export function PapersScreen({ initialTab = 'tramites' }: { initialTab?: PapersTab }) {
  const child = useChild()
  const nav = useNav()
  const [tab, setTab] = useState<PapersTab>(initialTab)
  const pane = useTabSwipe(['tramites', 'ayudas', 'documentos'] as const, tab, setTab)
  const { data, error } = useLive(
    async ({ store }) => ({
      procs: await store.list<'procedure'>({ types: ['procedure'], childId: child.id, order: 'asc' }),
      docs: await store.list<'document'>({ types: ['document'], childId: child.id }),
    }),
    [child.id],
    ['procedure', 'document'],
  )
  // Si no se puede leer, el aviso de error de la pantalla con «Reintentar» (como Vacunas), no un panel en blanco.
  if (error) throw error

  return (
    <Screen
      title=""
      actions={
        tab !== 'ayudas' && (
          <button className="icon-btn" aria-label={tab === 'tramites' ? 'Añadir trámite' : 'Añadir documento'} onClick={() => nav.push(tab === 'tramites' ? to.create('procedure') : to.create('document'))}>
            <Icon name="add" size="lg" />
          </button>
        )
      }
    >
      <h1 className="page-title">Papeles</h1>
      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={tab === 'tramites'} onClick={() => pane.select('tramites')}>
          Trámites
        </button>
        <button role="tab" aria-selected={tab === 'ayudas'} onClick={() => pane.select('ayudas')}>
          Ayudas
        </button>
        <button role="tab" aria-selected={tab === 'documentos'} onClick={() => pane.select('documentos')}>
          Documentos
        </button>
      </div>
      {/* Deslizando a los lados se pasa de una a otra (AN-06). */}
      <div key={tab} className={pane.cls}>
        {data && tab === 'tramites' && <Procedures procs={data.procs.filter((p) => !isAidProcedure(p) && !isRetired(p))} />}
        {data && tab === 'ayudas' && <AidsTab procs={data.procs} />}
        {data && tab === 'documentos' && <Documents docs={data.docs} procs={data.procs} />}
      </div>
    </Screen>
  )
}

function Procedures({ procs }: { procs: Entry<'procedure'>[] }) {
  const child = useChild()
  const nav = useNav()
  const { store } = useServices()
  const { toast } = useFeedback()
  const [starterOpen, setStarterOpen] = useState(false)
  // Cada plantilla, tal como se hace donde viven (019): «Tarjeta sanitaria (SAS)», con su plazo.
  const home = homeOf(child)
  const local = (t: ProcedureTemplate) => templateFor(t.id, home) ?? t
  const missing = missingStarterTemplates(procs).map(local)
  const have = new Set(procs.map((p) => p.data.templateId))
  const later = PROCEDURE_TEMPLATES.filter((t) => (t.phase === 'cuando-haga-falta' || t.optional) && !have.has(t.id)).map(local)
  const day = useToday()

  async function addTemplate(t: ProcedureTemplate) {
    const e = await store.create({ type: 'procedure', childId: child.id, date: day, data: procedureFromTemplate(t.id, 'pendiente', homeOf(child)) })
    toast(`Añadido: ${t.title}`, { label: 'Ver', opens: true, run: () => nav.push(to.entry(e.id)) })
  }

  const isOpen = (p: Entry<'procedure'>) => p.data.status === 'pendiente' || p.data.status === 'en_curso'
  const dueOf = (p: Entry<'procedure'>) => effectiveDue(p.data, child.data)
  // Abiertos: primero los que tienen plazo, del más cercano al más lejano; los bloqueados, al final.
  const open = procs
    .filter(isOpen)
    .sort((a, b) => Number(blockedBy(a, procs).length > 0) - Number(blockedBy(b, procs).length > 0) || (dueOf(a) ?? '9999').localeCompare(dueOf(b) ?? '9999'))
  const done = procs.filter((p) => p.data.status === 'hecho')
  const notApplicable = procs.filter((p) => p.data.status === 'no_aplica')
  const next = open.find((p) => !blockedBy(p, procs).length)
  const counted = procs.length - notApplicable.length

  return (
    <>
      {missing.length > 0 && procs.length === 0 && (
        <div className="starter">
          <p className="starter__title">{procs.length === 0 ? 'Los trámites del nacimiento' : 'Faltan trámites habituales'}</p>
          <button className="btn btn--primary" onClick={() => setStarterOpen(true)}>
            Ver y añadir ({missing.length})
          </button>
        </div>
      )}

      {counted > 0 && (
        <div className="papers-next">
          <p className="papers-next__count">
            {done.length} de {counted} hechos
          </p>
          <span className="papers-next__bar" aria-hidden>
            <span style={{ width: `${(done.length / counted) * 100}%` }} />
          </span>
          {next ? (
            <button className="papers-next__item" onClick={() => nav.push(to.entry(next.id))}>
              <span className="papers-next__label">Lo siguiente</span>
              <span className="papers-next__title">{next.data.title}</span>
              <span className="papers-next__sub">{[dueText(dueOf(next), day), next.data.nextStep].filter(Boolean).join(' · ')}</span>
            </button>
          ) : (
            <p className="papers-next__title">Todo hecho por ahora</p>
          )}
          {missing.length > 0 && (
            <button className="link-btn papers-next__missing" onClick={() => setStarterOpen(true)}>
              {missing.length === 1 ? 'Falta 1 trámite habitual' : `Faltan ${missing.length} trámites habituales`}: ver y añadir
            </button>
          )}
        </div>
      )}

      {open.filter((p) => p !== next).length > 0 && (
        <Section kicker="Después">
          <ul className="group">
            {open.filter((p) => p !== next).map((p) => (
              <OpenRow key={p.id} p={p} all={procs} due={dueOf(p)} day={day} />
            ))}
          </ul>
        </Section>
      )}

      {(done.length > 0 || notApplicable.length > 0) && (
        <div className="folds papers-folds">
          {done.length > 0 && (
            <Fold title="Hechos" summary={String(done.length)}>
              <ul className="list">
                {done.map((p) => (
                  <DoneRow key={p.id} p={p} />
                ))}
              </ul>
            </Fold>
          )}
          {notApplicable.length > 0 && (
            <Fold title="No os aplican" summary={String(notApplicable.length)}>
              <ul className="list">
                {notApplicable.map((p) => (
                  <DoneRow key={p.id} p={p} />
                ))}
              </ul>
            </Fold>
          )}
        </div>
      )}

      {later.length > 0 && (
        <Section kicker="Si os aplica o cuando haga falta">
          <ul className="list group">
            {later.map((t) => (
              <li key={t.id}>
                <button className="row" onClick={() => void addTemplate(t)}>
                  <span className="row__main">
                    <span className="row__title">
                      <span className="visually-hidden">Añadir </span>
                      {t.title}
                    </span>
                    <span className="row__sub">{firstSentence(t.when)}</span>
                  </span>
                  <Icon name="add" size="md" className="faint" />
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="folds papers-folds">
        <Fold title="Conviene saber" summary={PAPERS_NOTES.length === 1 ? '1 nota' : `${PAPERS_NOTES.length} notas`}>
          {PAPERS_NOTES.map((n) => (
            <div key={n.title} style={{ marginBottom: 12 }}>
              <GuideBlock title={n.title} footer={<GuideSource sources={[{ title: n.source }]} reviewedAt={PROCEDURES_REVIEWED_AT} />}>
                <p style={{ margin: 0 }}>{n.text}</p>
              </GuideBlock>
            </div>
          ))}
        </Fold>
      </div>

      {starterOpen && <StarterSheet open onClose={() => setStarterOpen(false)} templates={[...missing, ...PROCEDURE_TEMPLATES.filter((t) => t.optional && !have.has(t.id)).map(local)]} />}
    </>
  )
}

/** La primera frase de «cuándo», con un solo punto al final (019: «…la mutualidad..»). */
export function firstSentence(when: string): string {
  return when.split('. ')[0].replace(/\.+$/, '') + '.'
}

function dueText(due: string | null | undefined, day: string): string {
  if (!due) return ''
  const d = diffDays(day, due)
  return d < 0 ? `Plazo vencido el ${formatShortDate(due)}` : d === 0 ? 'El plazo acaba hoy' : d === 1 ? 'El plazo acaba mañana' : `El plazo acaba en ${d} días`
}

/** Un trámite abierto, con su plazo en el margen (como la agenda de Hoy). */
function OpenRow({ p, all, due, day }: { p: Entry<'procedure'>; all: Entry<'procedure'>[]; due: string | null | undefined; day: string }) {
  const nav = useNav()
  const child = useChild()
  const blocked = blockedBy(p, all)
  let sub = [statusLabel(p.data, p.data.status), dueText(due, day), p.data.nextStep].filter(Boolean).join(' · ')
  if (blocked.length) sub = `Después de ${blocked.map((b) => templateById(b.data.templateId)?.short ?? b.data.title).join(' y ')}`
  else if (!due && child.data.born === false && p.data.templateId) {
    const t = templateFor(p.data.templateId, homeOf(child))
    if (t?.deadlineDays) sub = `${t.deadlineDays} días desde el nacimiento`
  }
  return (
    <AgendaRow
      date={due && !blocked.length ? due : null}
      today={due === day}
      late={!!due && due < day}
      title={p.data.title}
      detail={sub}
      mark={blocked.length ? <Icon name="lock" size="sm" className="faint" /> : undefined}
      onOpen={() => nav.push(to.entry(p.id))}
    />
  )
}

function DoneRow({ p }: { p: Entry<'procedure'> }) {
  const nav = useNav()
  const files = p.data.files.length
  const sub = [p.data.result, files ? `${files} ${files === 1 ? 'archivo' : 'archivos'}` : null].filter(Boolean).join(' · ')
  return (
    <li>
      <button className={`row proc-row is-${p.data.status}`} onClick={() => nav.push(to.entry(p.id))}>
        <span className="proc-row__mark" aria-hidden>
          {p.data.status === 'hecho' && <Icon name="check" size="sm" />}
        </span>
        <span className="row__main">
          <span className="row__title">{p.data.title}</span>
          {sub && <span className="row__sub">{sub}</span>}
        </span>
        <Icon name="chevron_right" size="md" className="faint" />
      </button>
    </li>
  )
}

function StarterSheet({ open, onClose, templates }: { open: boolean; onClose: () => void; templates: ProcedureTemplate[] }) {
  const child = useChild()
  const { store } = useServices()
  const { toast } = useFeedback()
  const [picked, setPicked] = useState<Set<string>>(() => new Set(templates.filter((t) => !t.optional).map((t) => t.id)))

  async function add() {
    const chosen = templates.filter((t) => picked.has(t.id))
    await store.batch(async (tx) => {
      for (const t of chosen) await store.create({ type: 'procedure', childId: child.id, date: today(), data: procedureFromTemplate(t.id, 'pendiente', homeOf(child)) }, tx)
    }, ['procedure'])
    onClose()
    toast(plural(chosen.length, 'trámite añadido', 'trámites añadidos'))
  }

  const phases = [...new Set(templates.map((t) => t.phase))]
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Trámites habituales"
      full
      footer={
        <button className="btn btn--primary btn--block" disabled={picked.size === 0} onClick={() => void add()}>
          Añadir {plural(picked.size, 'trámite', 'trámites')}
        </button>
      }
    >
      <p className="muted" style={{ marginTop: 0 }}>
        Marcad los que os tocan.
      </p>
      {phases.map((ph) => (
        <div key={ph}>
          <p className="section__kicker" style={{ marginTop: 16 }}>
            {PHASE_LABEL[ph]}
          </p>
          <ul className="list check-list">
            {templates
              .filter((t) => t.phase === ph)
              .map((t) => (
                <li key={t.id}>
                  <label className="check-row check-row--boxed">
                    <input
                      type="checkbox"
                      checked={picked.has(t.id)}
                      onChange={() =>
                        setPicked((s) => {
                          const n = new Set(s)
                          if (n.has(t.id)) n.delete(t.id)
                          else n.add(t.id)
                          return n
                        })
                      }
                    />
                    <span>
                      <span className="row__title">
                        {t.title}
                        {t.optional && <span className="strength strength--orientativo">si aplica</span>}
                      </span>
                      <span className="row__sub">{t.deadlineDays ? `Plazo: ${t.deadlineDays} días desde el nacimiento` : firstSentence(t.when)}</span>
                    </span>
                  </label>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </Sheet>
  )
}

/** Una fila de Documentos: un documento suyo o los archivos de un trámite. */
type DocItem = { kind: 'doc'; e: Entry<'document'> } | { kind: 'proc'; e: Entry<'procedure'> }

function Documents({ docs, procs }: { docs: Entry<'document'>[]; procs: Entry<'procedure'>[] }) {
  const nav = useNav()
  // Los archivos de un trámite (el PDF de la inscripción…) también son documentos suyos (U4-06).
  const fromProcs = procs.filter((p) => p.data.files.length > 0 && p.data.status !== 'no_aplica')
  if (docs.length === 0 && fromProcs.length === 0) {
    return (
      <EmptyState
        icon={<Icon name="badge" size="xl" />}
        title="Sus documentos, siempre a mano"
        text="DNI, tarjeta sanitaria, informes… Fotografiadlos o añadid el PDF."
        action={
          <button className="btn btn--primary" onClick={() => nav.push(to.create('document'))}>
            Añadir documento
          </button>
        }
      />
    )
  }
  const catOf = (it: DocItem): DocumentCategory => {
    const c = it.e.data.category
    return c in DOC_LABEL ? (c as DocumentCategory) : 'otros'
  }
  const items: DocItem[] = [...docs.map((e) => ({ kind: 'doc' as const, e })), ...fromProcs.map((e) => ({ kind: 'proc' as const, e }))]
  const cats = (Object.keys(DOC_LABEL) as DocumentCategory[]).filter((c) => items.some((it) => catOf(it) === c))
  return (
    <>
      {cats.map((c) => (
        <Section key={c} kicker={DOC_LABEL[c]}>
          <ul className="group">
            {items
              .filter((it) => catOf(it) === c)
              .map((it) => (it.kind === 'doc' ? <DocRow key={it.e.id} d={it.e} /> : <ProcFilesRow key={it.e.id} p={it.e} />))}
          </ul>
        </Section>
      ))}
    </>
  )
}

function DocRow({ d }: { d: Entry<'document'> }) {
  const nav = useNav()
  const { data: metas } = useFiles(d.data.files.slice(0, 1))
  const expires = d.data.expiresOn
  const day = useToday()
  const soon = expires && diffDays(day, expires) <= 60
  const sub = [d.data.number, expires ? `${diffDays(day, expires) < 0 ? 'Caducó' : 'Caduca'} el ${formatShortDate(expires)}` : null].filter(Boolean).join(' · ') || `${d.data.files.length} ${d.data.files.length === 1 ? 'archivo' : 'archivos'}`
  return (
    <li>
      <button className="grow" onClick={() => nav.push(to.entry(d.id))}>
        {metas?.[0] ? <Photo file={metas[0]} className="grow__thumb" /> : <span className="grow__icon doc-icon"><Icon name="badge" size="lg" /></span>}
        <span className="grow__main">
          <span className="grow__title doc-title">{d.data.title}</span>
          <span className={`grow__sub ${soon ? 'doc-soon' : ''}`}>{sub}</span>
        </span>
      </button>
    </li>
  )
}

/** Los archivos de un trámite: si es uno, se abre directamente; si son varios, el trámite. */
function ProcFilesRow({ p }: { p: Entry<'procedure'> }) {
  const nav = useNav()
  const services = useServices()
  const { toast } = useFeedback()
  const { data: metas } = useFiles(p.data.files)
  const n = p.data.files.length
  const sub = ['Del trámite', p.data.result, `${n} ${n === 1 ? 'archivo' : 'archivos'}`].filter(Boolean).join(' · ')
  return (
    <li>
      <button className="grow" onClick={() => (n === 1 && metas?.[0] ? void openFile(services, metas[0]).catch((e: unknown) => toast(openFileError(e))) : nav.push(to.entry(p.id)))}>
        {metas?.[0] ? <Photo file={metas[0]} className="grow__thumb" /> : <span className="grow__icon doc-icon"><Icon name="badge" size="lg" /></span>}
        <span className="grow__main">
          <span className="grow__title doc-title">{p.data.title}</span>
          <span className="grow__sub">{sub}</span>
        </span>
      </button>
    </li>
  )
}
