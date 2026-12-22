import { useState } from 'react'
import { to, type Path } from '../../domain/paths'
import type { Proposal, ProposalType, Redirect, RedirectKind } from '../../domain/spoken'
import { useFeedback } from '../../ui/feedback'
import { Icon } from '../../ui/icons/Icon'
import type { IconName } from '../../ui/icons/names'
import { proposalPath } from '../editor/handoff'
import { useNav } from '../router'
import { PROPOSAL_ICON, ProposalRow } from './ProposalRow'
import { TYPE_CATEGORY } from '../../domain/kinds'
import type { Committed, EntryCard } from './useConversation'

/** Lo que dice el aviso de cada tipo apuntado («3 apuntes en el cuaderno: sueño, alimento, medida»). */
const NOUN: Record<ProposalType, string> = { sleep: 'sueño', food_try: 'alimento', measurement: 'medida', word: 'palabra', milestone: 'hito', note: 'momento' }

/** El aviso de la casa tras «Apuntar». */
export function committedText(types: ProposalType[]): string {
  const n = types.length
  const what = [...new Set(types)].map((t) => NOUN[t]).join(', ')
  return `${n} ${n === 1 ? 'apunte' : 'apuntes'} en el cuaderno: ${what}`
}

/** El aviso tras «Deshacer». */
export const undoneText = (n: number) => (n === 1 ? 'Quitado del cuaderno lo apuntado con esta tarjeta' : `Quitados del cuaderno: los ${n} de esta tarjeta`)

/** El aviso si «Deshacer» ya no encuentra la tarjeta (la conversación se vació): lo apuntado sigue. */
const NOTHING_UNDONE = 'No se ha quitado nada: lo apuntado sigue en el cuaderno, en el Diario.'

/** Adónde lleva cada cosa que no se apunta hablando, y con qué icono (diseno.md §7). */
const GO: Record<RedirectKind, { icon: IconName; go: string }> = {
  vaccine: { icon: 'syringe', go: 'Ir a Vacunas' },
  visit: { icon: 'stethoscope', go: 'Apuntar la visita' },
  appointment: { icon: 'stethoscope', go: 'Apuntar la cita' },
  medication: { icon: 'medication', go: 'Ir a Medicación' },
  dose: { icon: 'medication', go: 'Ir a Medicación' },
  allergy: { icon: 'badge', go: 'Ir a la Ficha' },
  paper: { icon: 'folder', go: 'Ir a Papeles' },
  procedure: { icon: 'folder', go: 'Ir a Papeles' },
  sleep_start: { icon: 'bedtime', go: 'Ir a Hoy' },
  sleep_end: { icon: 'bedtime', go: 'Ir a Hoy' },
  unknown: { icon: 'home', go: 'Ir a Hoy' },
}

/**
 * La tarjeta de apuntar, A · Lista (006 P3; diseno.md §1–§8). Es de la app, no del modelo: opaca, con borde, y dentro
 * una fila por registro como las del Diario, con su casilla. Debajo, el bloque hundido de lo que no se apunta hablando
 * y el pie con «Descartar» y «Apuntar N». Nada se escribe hasta «Apuntar» (H5): marcar, desmarcar, descartar o salir
 * con atrás no tocan el cuaderno. Tras «Apuntar», el aviso de la casa con «Deshacer» (H7) y la tarjeta pasa a
 * «Apuntado en el cuaderno», con una fila por registro que abre su hoja.
 *
 * P4: «Corregir» en cada fila abre el formulario de siempre relleno (`/nuevo/<tipo>?propuesta=<clave>`, `handoff.ts`);
 * lo que se guarda allí queda «Guardado desde su formulario» y sale de «Apuntar». Con solo lo que no se apunta
 * hablando, la tarjeta se titula «No lo apunto» y trae el bloque de adónde ir.
 */
export function EntryProposalCard({
  proposal,
  card,
  onToggle,
  onDiscard,
  onCommit,
  onUndo,
  onCorrect,
}: {
  proposal: Proposal
  card: EntryCard
  onToggle(key: string): void
  onDiscard(): void
  onCommit(): Promise<Committed | null>
  onUndo(): Promise<number>
  /** «Corregir» (P4): la clave de `?propuesta=` para el formulario, o `null` si ya no se puede. */
  onCorrect?(key: string): string | null
}) {
  const { toast } = useFeedback()
  const nav = useNav()
  const [failed, setFailed] = useState(false)
  const headId = `proposal-${proposal.id}`

  if (card.status === 'discarded')
    return (
      <p className="chat-note" role="status">
        <Icon name="close" size="sm" />
        Descartado: no se ha apuntado nada.
      </p>
    )

  if (!card.rows.length && !proposal.redirects.length) return null

  if (!card.rows.length)
    return (
      <section className="chat-entries" aria-labelledby={headId} data-proposal>
        <div className="chat-entries__head">
          <h3 className="chat-entries__title" id={headId}>
            No lo apunto
          </h3>
        </div>
        <Redirects list={proposal.redirects} />
      </section>
    )

  // Todo guardado desde su formulario (P4): ya no queda nada que apuntar, así que la tarjeta pasa a «Apuntado».
  const allSaved = card.rows.every((r) => card.saved[r.key])
  if (card.status === 'committed' || allSaved) {
    // Lo apuntado con «Apuntar» y lo guardado desde su formulario, en el orden de las filas: todo abre su hoja.
    const done = card.rows.flatMap((row) => {
      const i = card.keys.indexOf(row.key)
      const id = i >= 0 ? card.ids[i] : card.saved[row.key]
      return id ? [{ row, id }] : []
    })
    const left = card.rows.filter((r) => !card.keys.includes(r.key) && !card.saved[r.key])
    return (
      <section className="chat-entries chat-entries--done" aria-labelledby={headId} data-proposal>
        <div className="chat-entries__head">
          <h3 className="chat-entries__title" id={headId}>
            <Icon name="bookmark" size="sm" />
            Apuntado en el cuaderno{card.at ? ` · ${card.at}` : ''}
          </h3>
        </div>
        <ul className="chat-entries__list">
          {done.map(({ row, id }) => (
            <li key={id}>
              <button type="button" className="chat-linkrow" onClick={() => nav.push(to.entry(id))}>
                <span className={`cat-icon cat-${TYPE_CATEGORY[row.type]} chat-prow__icon`}>
                  <Icon name={PROPOSAL_ICON[row.type]} size="md" />
                </span>
                <span className="chat-linkrow__main">
                  <span className="chat-prow__title">{row.title}</span>
                  <span className="chat-prow__sub">{row.line}</span>
                </span>
                <Icon name="chevron_right" size="md" />
              </button>
            </li>
          ))}
        </ul>
        {left.length > 0 && <p className="chat-entries__left">Sin apuntar: {left.map((r) => r.title).join(', ')}.</p>}
        {proposal.redirects.length > 0 && <Redirects list={proposal.redirects} />}
      </section>
    )
  }

  const saving = card.status === 'saving'
  const marked = card.rows.filter((r) => r.checked && !r.problem && !card.saved[r.key]).length
  const correct = onCorrect
    ? (key: string, type: ProposalType) => {
        const k = onCorrect(key)
        if (k) nav.push(proposalPath(type, k))
      }
    : null
  const commit = async () => {
    setFailed(false)
    try {
      const res = await onCommit()
      if (!res) return
      toast(committedText(res.types), {
        label: 'Deshacer',
        run: () =>
          void onUndo().then(
            // Solo dice «Quitado» si quitó algo: la conversación pudo vaciarse con el aviso aún en pantalla.
            (n) => toast(n ? undoneText(n) : NOTHING_UNDONE),
            (e: unknown) => {
              console.error(e)
              toast('No se han podido quitar. Lo apuntado sigue en el cuaderno; abridlo desde la tarjeta para borrarlo.')
            },
          ),
      })
    } catch (e) {
      console.error(e)
      setFailed(true)
    }
  }

  return (
    <section className="chat-entries" aria-labelledby={headId} aria-busy={saving || undefined} data-proposal>
      <div className="chat-entries__head">
        <h3 className="chat-entries__title" id={headId}>
          Para apuntar en el cuaderno
        </h3>
        <p className="chat-entries__lede">Nada se guarda hasta que toquéis «Apuntar».</p>
      </div>
      <ul className="chat-entries__list">
        {card.rows.map((r) => (
          <ProposalRow
            key={r.key}
            row={r}
            saved={!!card.saved[r.key]}
            disabled={saving}
            onToggle={() => onToggle(r.key)}
            onCorrect={correct ? () => correct(r.key, r.type) : undefined}
          />
        ))}
      </ul>
      {proposal.redirects.length > 0 && <Redirects list={proposal.redirects} />}
      {failed && (
        <p className="chat-entries__error" role="alert">
          <Icon name="error" size="sm" />
          No se ha guardado nada. Probad otra vez.
        </p>
      )}
      <div className="chat-entries__foot">
        {!marked && <span className="chat-entries__hint">Marcad lo que queráis apuntar.</span>}
        <button type="button" className="btn btn--ghost" onClick={onDiscard} disabled={saving}>
          Descartar
        </button>
        <button type="button" className="btn btn--primary chat-entries__commit" onClick={() => void commit()} disabled={!marked || saving}>
          <Icon name="bookmark_add" size="md" />
          {marked ? `Apuntar ${marked}` : 'Apuntar'}
        </button>
      </div>
    </section>
  )
}

/** Lo que no se apunta hablando (H2, H8): su frase y adónde ir, en el bloque hundido. */
function Redirects({ list }: { list: Redirect[] }) {
  const nav = useNav()
  return (
    <ul className="chat-entries__nope">
      {list.map((r, i) => (
        <li key={i}>
          <button type="button" className="chat-linkrow" onClick={() => nav.push(r.path as Path)}>
            <Icon name={GO[r.what].icon} size="md" />
            <span className="chat-linkrow__main">
              <span className="chat-linkrow__text">{r.text}</span>
              <span className="chat-linkrow__go">{GO[r.what].go}</span>
            </span>
            <Icon name="chevron_right" size="md" />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Mientras se prepara (diseno.md, «Estados»): un esqueleto de la tarjeta con tres filas, oculto al lector. */
export function EntryProposalSkeleton() {
  return (
    <section className="chat-entries" aria-hidden="true" data-proposal-skeleton>
      <div className="chat-entries__head">
        <span className="skeleton chat-entries__skel-title" />
      </div>
      <ul className="chat-entries__list">
        {[0, 1, 2].map((i) => (
          <li key={i} className="chat-prow">
            <span className="chat-prow__lead" />
            <span className="skeleton chat-prow__skel-icon" />
            <span className="chat-prow__main">
              <span className="skeleton chat-prow__skel-line" />
              <span className="skeleton chat-prow__skel-line chat-prow__skel-line--long" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
