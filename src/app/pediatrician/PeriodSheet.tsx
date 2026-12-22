import { formatCompactDate } from '../../domain/dates'
import { visitKindLabel } from '../../domain/kinds'
import type { Entry, IsoDate } from '../../domain/types'
import { DateField } from '../../ui/fields'
import { Icon } from '../../ui/icons/Icon'
import { Sheet } from '../../ui/Sheet'

/** De dónde sale el inicio del periodo (H17). */
export type PeriodChoice = 'visit' | 'birth' | 'other'

/**
 * El periodo de «Para el pediatra» en su hoja (006 P6, diseno.md §16): tres opciones de radio, «Desde la última
 * revisión» (su fecha; desactivada si no hay ninguna revisión ni consulta pasada), «Desde que nació» y «Desde otra
 * fecha», con el campo de fecha de la casa limitado entre el nacimiento y hoy (decidido por la coordinación). Elegir
 * una de las dos primeras cierra la hoja; la tercera la deja abierta con su campo.
 */
export function PeriodSheet({
  open,
  onClose,
  choice,
  visit,
  birth,
  today,
  other,
  onChoose,
  onOther,
}: {
  open: boolean
  onClose: () => void
  choice: PeriodChoice
  visit: Entry<'health'> | null
  birth: IsoDate
  today: IsoDate
  other: IsoDate
  onChoose: (c: PeriodChoice) => void
  onOther: (d: IsoDate) => void
}) {
  const now = new Date(`${today}T12:00:00`)
  const options: { value: PeriodChoice; label: string; sub: string; disabled?: boolean }[] = [
    {
      value: 'visit',
      label: 'Desde la última revisión',
      sub: visit ? `${visit.data.title || visitKindLabel(visit)}, el ${formatCompactDate(visit.date!, now)}` : 'Ninguna apuntada',
      disabled: !visit,
    },
    { value: 'birth', label: 'Desde que nació', sub: `El ${formatCompactDate(birth, now)}` },
    { value: 'other', label: 'Desde otra fecha', sub: choice === 'other' ? `El ${formatCompactDate(other, now)}` : 'A elegir' },
  ]
  return (
    <Sheet open={open} onClose={onClose} title="Desde cuándo" label="Desde cuándo">
      <div className="group picker__list ped-period__list" role="radiogroup" aria-label="Desde cuándo">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === choice}
            disabled={o.disabled}
            className={`picker__opt ${o.value === choice ? 'is-on' : ''}`}
            onClick={() => onChoose(o.value)}
          >
            <span className="picker__main">
              <span className="picker__label">{o.label}</span>
              <span className="picker__sub">{o.sub}</span>
            </span>
            <span className="picker__mark" aria-hidden>
              {o.value === choice && <Icon name="check" size="sm" />}
            </span>
          </button>
        ))}
      </div>
      {choice === 'other' && (
        <div className="ped-period__date">
          <DateField label="Desde el día" value={other} min={birth} max={today} onChange={(v) => v && onOther(v as IsoDate)} />
        </div>
      )}
    </Sheet>
  )
}
