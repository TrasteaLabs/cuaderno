import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { diffDays, formatLongDate, today } from '../../domain/dates'
import { BirthSheet } from '../screens/BirthSheet'

/** Aún no ha nacido: la fecha prevista y «Ha nacido», que abre la hoja del nacimiento. */
export function ExpectingCard({ due }: { due: string }) {
  const [open, setOpen] = useState(false)
  // A partir de una semana antes de la fecha prevista, el botón pasa a primer plano.
  const soon = diffDays(today(), due) <= 7
  return (
    <div>
      <div className="expecting glass cat-memory">
        <span className="cat-icon">
          <Icon name="child_care" size="lg" />
        </span>
        <div className="expecting__text">
          <span className="expecting__title">Fecha prevista: {formatLongDate(due)}</span>
          <span className="expecting__sub">Cuando nazca, guardad aquí la hora, el peso y su primera foto.</span>
        </div>
      </div>
      <button className={`btn ${soon ? 'btn--primary' : 'btn--secondary'} btn--block expecting__born`} onClick={() => setOpen(true)}>
        Ha nacido
      </button>
      {open && <BirthSheet open={open} onClose={() => setOpen(false)} />}
    </div>
  )
}
