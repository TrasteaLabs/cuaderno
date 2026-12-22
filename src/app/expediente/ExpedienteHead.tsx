import { Icon } from '../../ui/icons/Icon'
import { formatAgeOrExpected, monthProgress } from '../../domain/age'
import { diffDays, formatLongDate } from '../../domain/dates'
import { to } from '../../domain/paths'
import { fichaIds, isHealthCard, type FichaId } from '../../domain/procedures'
import type { Entry, IsoDate } from '../../domain/types'
import { copyText } from '../../ui/clipboard'
import { keep } from '../../ui/text'
import { useFeedback } from '../../ui/feedback'
import { TabHeader } from '../../ui/TabHeader'
import { ProfilePhoto } from '../ProfilePhoto'
import { useNav } from '../router'
import { useLive } from '../services'
import { TurtlePerch } from '../assistant/TurtlePerch'

export interface HeadData {
  /** Sus números: los de la Ficha y, detrás, los que dan los trámites terminados (D57). */
  ids: FichaId[]
  /** Las alergias que tiene ahora, para la línea roja de debajo. */
  allergies: Entry<'health_fact'>[]
}

/** Lo que va bajo su nombre: sus números y sus alergias. `null` mientras carga; `'error'` si no se ha podido leer. */
export function useHeadData(child: Entry<'child'>): HeadData | 'error' | null {
  const { data, error } = useLive(
    async ({ store }) => {
      const [facts, procedures] = await Promise.all([store.list<'health_fact'>({ types: ['health_fact'], childId: child.id }), store.list<'procedure'>({ types: ['procedure'], childId: child.id })])
      return { facts, procedures }
    },
    [child.id],
    ['health_fact', 'procedure'],
  )
  if (error && data === undefined) return 'error'
  if (!data) return null
  return { ids: fichaIds(child.data, data.procedures), allergies: data.facts.filter((f) => f.data.status === 'activa' && f.data.kind === 'alergia') }
}

/**
 * Su cabecera (N1, D68): la foto delante, como en una tarjeta de identidad (y, como en Hoy, abre su perfil),
 * su nombre, su edad con el día en que nació y el engranaje de Ajustes. La foto la lee `ProfilePhoto` (archivos), con
 * el anillo de lo que lleva del mes (encargo 001; aquí quieto: el arranque es de Hoy).
 */
export function ExpedienteHead({ child, day }: { child: Entry<'child'>; day: IsoDate }) {
  const nav = useNav()
  const d = child.data
  const age = formatAgeOrExpected(d, day)
  // Antes de nacer, desde la víspera la primera línea ya habla de la fecha prevista (formatExpected): la segunda, solo la fecha.
  const born = d.born === false ? (diffDays(day, d.birthDate) <= 1 ? '' : 'Fecha prevista: ') : 'Nació el '
  return (
    <TabHeader
      hero
      asideFirst
      className="expediente__head"
      title={d.name}
      sub={
        <>
          {keep(age)}{' '}
          <span className="expediente__born">{keep(`${born}${formatLongDate(d.birthDate)}`)}</span>
        </>
      }
      actions={
        <button className="icon-btn" aria-label="Ajustes" onClick={() => nav.push(to.settings)}>
          <Icon name="settings" size="lg" />
        </button>
      }
      aside={<ProfilePhoto progress={d.born === false ? undefined : monthProgress(d.birthDate, day)} />}
    />
  )
}

/** «NUHSA (tarjeta sanitaria)» → «NUHSA». */
const shortLabel = (label: string) => label.replace(/\s*\(.*\)$/, '')

/**
 * Lo que se pregunta en un mostrador, en una sola tarjeta: su número (el de la tarjeta sanitaria o el primero que haya), que abre la
 * Ficha, con «Copiar» al lado (dos botones hermanos, nunca uno dentro de otro) y, debajo, sus alergias en rojo. Sin
 * números, un solo botón a la Ficha.
 */
export function IdsCard({ ids, allergies }: { ids: FichaId[]; allergies: Entry<'health_fact'>[] }) {
  const nav = useNav()
  const { toast } = useFeedback()
  const id = ids.find((i) => isHealthCard(i.label)) ?? ids[0]
  const label = id && shortLabel(id.label)
  const copy = async (value: string) => toast((await copyText(value)) ? 'Copiado' : 'No se ha podido copiar')
  return (
    // La tortuga (005) se apoya en esta tarjeta, a la izquierda y en espejo: «Copiar» ocupa su esquina derecha.
    <TurtlePerch screen="expediente">
      <div className="expediente__card">
        <div className="expediente__ids">
          <button className="expediente__id" onClick={() => nav.push(to.ficha)}>
            {id ? (
              <span className="expediente__id-text">
                <span className="expediente__id-label">{label} · ver su ficha</span>{' '}
                <span className="expediente__id-value mono" translate="no">
                  {id.value}
                </span>
              </span>
            ) : (
              <span className="expediente__id-text">Su ficha · añadid sus números</span>
            )}
            <Icon name="chevron_right" size="md" className="row__chevron" />
          </button>
          {id && (
            <button className="expediente__copy" aria-label={`Copiar ${/^tarjeta/i.test(label) ? 'la' : 'el'} ${label}`} onClick={() => void copy(id.value)}>
              <Icon name="content_copy" size="md" />
              Copiar
            </button>
          )}
        </div>
        {allergies.length > 0 && (
          <p className="expediente__allergies" role="note">
            Alergias: {allergies.map((a) => a.data.title).join(', ')}
          </p>
        )}
      </div>
    </TurtlePerch>
  )
}
