import { useId } from 'react'
import { Sheet } from './Sheet'

export interface JumpItem {
  value: number
  /** Lo que se lee en la celda: «12», «RN», «ene». */
  label: string
  /** Lo que se oye: «12 meses», «enero de 2027». */
  name: string
  /** Con punto (ya tiene su foto); `doneLabel` dice qué significa al lector de pantalla. */
  done?: boolean
  disabled?: boolean
}

/**
 * Saltar a un día o un mes sin pulsar «+» muchas veces (D49): una cuadrícula, con punto los que ya tienen
 * foto. Con `value`, es una elección (el mes de una foto); sin él, botones para ir a uno (el Diario). Con
 * `groups`, una cuadrícula por grupo con su rótulo (los meses, por año). `current` marca el de ahora, en melocotón
 * como «hoy» (tras bajar años en el Diario, es por donde se vuelve).
 */
export function JumpSheet({
  open,
  onClose,
  title,
  items,
  value,
  onPick,
  legend,
  doneLabel = 'ya tiene foto',
  groups,
  current,
}: {
  open: boolean
  onClose: () => void
  title: string
  items: JumpItem[]
  value?: number
  onPick: (n: number) => void
  legend?: string
  doneLabel?: string
  groups?: { label: string; values: number[] }[]
  current?: number
}) {
  const id = useId()
  const choice = value !== undefined
  const cell = (it: JumpItem) => (
    <button
      key={it.value}
      type="button"
      role={choice ? 'radio' : undefined}
      aria-checked={choice ? it.value === value : undefined}
      aria-current={it.value === current ? 'date' : undefined}
      aria-label={`${it.name}${it.done ? `, ${doneLabel}` : ''}`}
      disabled={it.disabled && it.value !== value}
      className={`jump__cell ${it.value === value ? 'is-on' : ''} ${it.value === current ? 'is-now' : ''}`}
      onClick={() => {
        onPick(it.value)
        onClose()
      }}
    >
      {it.label}
      {it.done && <span className="jump__dot" aria-hidden />}
    </button>
  )
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {groups ? (
        <div role={choice ? 'radiogroup' : 'group'} aria-label={title}>
          {groups.map((g, i) => (
            <div key={g.label} role="group" aria-labelledby={`${id}-${i}`} className="jump-group">
              <p id={`${id}-${i}`} className="jump-group__label">
                {g.label}
              </p>
              <div className="jump">{items.filter((it) => g.values.includes(it.value)).map(cell)}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="jump" role={choice ? 'radiogroup' : 'group'} aria-label={title}>
          {items.map(cell)}
        </div>
      )}
      {legend && <p className="field__hint">{legend}</p>}
    </Sheet>
  )
}
