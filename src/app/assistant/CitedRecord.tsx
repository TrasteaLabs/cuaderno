import { Icon } from '../../ui/icons/Icon'
import { iconFor } from '../../ui/icons'
import { formatShortDate } from '../../domain/dates'
import { summarize, TYPE_CATEGORY } from '../../domain/kinds'
import { to } from '../../domain/paths'
import type { AnyEntry } from '../../domain/types'
import { useNav } from '../router'
import { useLive } from '../services'

/**
 * Un registro que cita la respuesta (H16): una fila de lista agrupada en cristal, con el icono de su categoría, su
 * titular, su fecha y `chevron_right`; abre la hoja del registro. Si ya no existe (se borró después de la respuesta),
 * la misma fila con `link_off` y «Este registro ya no existe», sin acción: la conversación no se rompe.
 */
export function CitedRecord({ id }: { id: string }) {
  const nav = useNav()
  const { data, loading } = useLive(async ({ store }) => ((await store.get(id)) ?? null) as AnyEntry | null, [id], 'all')
  if (loading && data === undefined) return <li className="chat-record--wait" aria-hidden="true" />
  if (!data || data.deletedAt) {
    return (
      <li>
        <div className="row chat-record">
          <span className="cat-icon cat-none">
            <Icon name="link_off" size="lg" />
          </span>
          <span className="row__main">
            <span className="row__title">Este registro ya no existe</span>
            <span className="row__sub">Se eliminó después de la respuesta</span>
          </span>
        </div>
      </li>
    )
  }
  const { title, subtitle } = summarize(data)
  const sub = [data.date ? formatShortDate(data.date) : null, subtitle].filter(Boolean).join(' · ')
  return (
    <li>
      <button type="button" className={`row chat-record cat-${TYPE_CATEGORY[data.type]}`} onClick={() => nav.push(to.entry(id))}>
        <span className="cat-icon">
          <Icon name={iconFor(data)} size="lg" />
        </span>
        <span className="row__main">
          <span className="row__title">{title}</span>
          {sub && <span className="row__sub">{sub}</span>}
        </span>
        <Icon name="chevron_right" size="md" />
      </button>
    </li>
  )
}
