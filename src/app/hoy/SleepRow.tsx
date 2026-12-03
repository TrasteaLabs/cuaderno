import { Icon } from '../../ui/icons/Icon'
import { formatCompactDate } from '../../domain/dates'
import type { IsoDate } from '../../domain/types'
import { to } from '../../domain/paths'
import { Row } from '../../ui/rows'
import { useNav } from '../router'

/**
 * El sueño cuando ya no es el destacado (H): una fila discreta que lleva a «Sueño de hoy». No insiste:
 * dice desde cuándo no se apunta y nada más.
 */
export function SleepRow({ lastDate }: { lastDate: IsoDate | null }) {
  const nav = useNav()
  return (
    <ul className="list group">
      <Row
        cat="sleep"
        icon={<Icon name="bed" size="lg" />}
        title="Apuntar el sueño"
        sub={lastDate ? `Sin sueño apuntado desde el ${formatCompactDate(lastDate)}` : undefined}
        onClick={() => nav.push(to.sleepToday())}
      />
    </ul>
  )
}
