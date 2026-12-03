import { to } from '../../domain/paths'
import { Icon } from '../../ui/icons/Icon'
import { AlarmNotice } from './AlarmNotice'
import { CitedRecord } from './CitedRecord'
import { EntryProposalCard, EntryProposalSkeleton } from './EntryProposalCard'
import { FactProposal } from './FactProposal'
import { FichaCard } from './FichaCard'
import { ModelText } from './ModelText'
import { OriginMark } from './OriginMark'
import { PhotoCard } from './PhotoCard'
import { SpeakButton } from './SpeakButton'
import { ProblemCard, type Problem } from './ProblemCard'
import { useNav } from '../router'
import type { Committed, Turn } from './useConversation'

/** Lo que dice la conversación mientras `propose_entries` prepara la tarjeta (el mismo texto que su `status`). */
export const PROPOSING_STATUS = 'Preparando lo que habéis dicho'

/** Las acciones de la tarjeta de apuntar de esta respuesta (006 P3), por id de propuesta. */
export interface ProposalActions {
  toggle(proposalId: string, key: string): void
  discard(proposalId: string): void
  commit(proposalId: string): Promise<Committed | null>
  undo(proposalId: string): Promise<number>
  /** «Corregir» (006 P4): la clave de `?propuesta=` para el formulario. Sin ella, la tarjeta no ofrece «Corregir». */
  correct?(proposalId: string, key: string): string | null
}

const NO_ACTIONS: ProposalActions = { toggle: () => undefined, discard: () => undefined, commit: async () => null, undo: async () => 0 }

/**
 * Una respuesta del hilo (diseno.md › «La conversación», en este orden): el aviso de alarma, la tarjeta local de la
 * Ficha (llega antes que el modelo: arreglos tras H31), el texto del modelo, las tarjetas (registros citados, fotos), la
 * marca de origen, «Guardada en Dudas», «¿Lo apunto?» y, al pie, «Leer en voz alta» (006 P8, `SpeakButton`). Sin burbuja, sobre el fondo opaco. Del texto del modelo la
 * app solo pinta negrita y listas (`ModelText`); el HTML es texto y una dirección que escriba no es un enlace: los
 * únicos enlaces son las fuentes de la app (H17). Lo que propone apuntar sale en la tarjeta de apuntar (006 P3,
 * `EntryProposalCard`), de la app y no del modelo, y mientras se prepara, su esqueleto. «Prepárame lo del pediatra» (006 P6) trae una fila
 * que lleva a «Para el pediatra»: el resumen lo hace la app, no el modelo.
 */
export function Answer({
  turn,
  provider,
  childName,
  onRetry,
  onSettings,
  onAcceptFact,
  onDeclineFact,
  onReading,
  proposalActions = NO_ACTIONS,
}: {
  turn: Turn
  provider: string
  childName: string
  onRetry(): void
  onSettings(): void
  onAcceptFact(): void
  onDeclineFact(): void
  /** Mientras se lee la respuesta en voz alta (006 P8): la pantalla pone a hablar a la tortuga del campo. */
  onReading?(on: boolean): void
  proposalActions?: ProposalActions
}) {
  const busy = turn.phase === 'thinking' || turn.phase === 'speaking'
  const cut = turn.phase === 'stopped' || turn.error === 'cut'
  const problem = turn.phase === 'error' && !cut && turn.error !== 'aborted' ? (turn.error as Problem | null) : null
  const records = turn.cards.filter((c) => c.kind === 'record')
  const photos = turn.cards.filter((c) => c.kind === 'photo')
  const pediatrician = turn.cards.some((c) => c.kind === 'pediatrician')
  return (
    <div className="chat-answer" aria-busy={busy || undefined}>
      {turn.alarm && <AlarmNotice alarm={turn.alarm} />}
      {turn.phase === 'thinking' && (
        <p className="chat-status" role="status">
          {turn.status ?? 'Leyendo vuestra pregunta'}
        </p>
      )}
      {/* La tarjeta local de la Ficha llega antes que el modelo y va encima de su texto (H28; H31 pregunta 13). */}
      {turn.ficha.map((c, i) => (
        <FichaCard key={i} card={c} childName={childName} />
      ))}
      <ModelText text={turn.text} className="chat-text" />
      {turn.phase === 'thinking' && turn.status === PROPOSING_STATUS && !turn.proposals.length && <EntryProposalSkeleton />}
      {turn.proposals.map((p) =>
        turn.entries[p.id] ? (
          <EntryProposalCard
            key={p.id}
            proposal={p}
            card={turn.entries[p.id]}
            onToggle={(key) => proposalActions.toggle(p.id, key)}
            onDiscard={() => proposalActions.discard(p.id)}
            onCommit={() => proposalActions.commit(p.id)}
            onUndo={() => proposalActions.undo(p.id)}
            onCorrect={proposalActions.correct ? (key) => proposalActions.correct!(p.id, key) : undefined}
          />
        ) : null,
      )}
      {records.length > 0 && (
        <ul className="list group chat-records">
          {records.map((c) => (
            <CitedRecord key={c.id} id={c.id} />
          ))}
        </ul>
      )}
      {photos.map((c) => (
        <PhotoCard key={c.fileId} card={c} />
      ))}
      {pediatrician && <PediatricianCard />}
      {problem && <ProblemCard kind={problem} provider={provider} onRetry={onRetry} onSettings={onSettings} />}
      {cut && (
        <>
          <OriginMark marks={[]} cut />
          <div className="btn-row">
            <button type="button" className="btn btn--secondary" onClick={onRetry}>
              Reintentar
            </button>
          </div>
        </>
      )}
      {turn.phase === 'done' && turn.origin && <OriginMark marks={turn.origin} />}
      {turn.phase === 'done' && turn.saved && (
        <p className="chat-note">
          <Icon name="help" size="sm" />
          Guardada en Dudas
        </p>
      )}
      {turn.phase === 'done' && turn.fact && <FactProposal text={turn.fact.text} state={turn.fact.state} onAccept={onAcceptFact} onDecline={onDeclineFact} />}
      {/* Leer en voz alta (006 P8, H15): al pie de la respuesta, a la derecha; solo con la respuesta hecha. */}
      {turn.phase === 'done' && <SpeakButton text={turn.text} onReading={onReading} />}
    </div>
  )
}

/** La fila que abre «Para el pediatra» (006 P6, H16): una sola por respuesta, aunque la herramienta llegue dos veces. */
function PediatricianCard() {
  const nav = useNav()
  return (
    <ul className="list group chat-records">
      <li>
        <button type="button" className="row chat-record cat-health" onClick={() => nav.push(to.pediatrician())}>
          <span className="cat-icon">
            <Icon name="stethoscope" size="lg" />
          </span>
          <span className="row__main">
            <span className="row__title">Para el pediatra</span>
            <span className="row__sub">Lo calcula la app con lo apuntado</span>
          </span>
          <Icon name="chevron_right" size="md" />
        </button>
      </li>
    </ul>
  )
}
