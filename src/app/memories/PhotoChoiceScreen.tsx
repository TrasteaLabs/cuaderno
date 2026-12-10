import { openPicker } from '../../ui/filePicker'
import { Icon } from '../../ui/icons/Icon'
import { useRef, useState } from 'react'
import { useChild } from '../child'
import { useServices } from '../services'
import { useNav, useParams } from '../router'
import { Screen } from '../../ui/Screen'
import { useFeedback } from '../../ui/feedback'
import { importFile } from '../../store/media'
import { formatLongDate, toIsoDate } from '../../domain/dates'
import { monthLabel, monthRange } from '../../domain/memories'
import { dateOfDay } from '../../domain/daily'
import { to } from '../../domain/paths'
import { photoTitle } from './photoTitle'

/**
 * La foto del día o del mes (D47): antes de abrir la cámara, elegir cómo. «Hacerla ahora» abre la
 * cámara de la app con la foto anterior encima; «Elegir de la galería» abre la galería y lleva al
 * formulario con esa foto, para recortarla o escribir algo antes de guardar.
 */
export function PhotoChoiceScreen() {
  const child = useChild()
  const nav = useNav()
  const params = useParams()
  const services = useServices()
  const { toast } = useFeedback()
  const pick = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const dia = params.dia != null ? Number(params.dia) : null
  const mes = Number(params.mes ?? 0)
  const title = photoTitle(mes, dia, child.data.sex)
  const when = dia != null ? formatLongDate(dateOfDay(child.data.birthDate, dia)) : mes <= 0 ? `Nació el ${formatLongDate(child.data.birthDate)}` : `Cumple ${monthLabel(mes)} el ${formatLongDate(monthRange(child.data.birthDate, mes).from)}`
  const camera = to.camera(dia != null ? { dia } : { mes })

  async function chosen(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const meta = await importFile(services.store, services.files, file)
      if (dia != null) {
        nav.replace(to.create('daily', { day: dia, file: meta.id }))
      } else {
        // La fecha de la foto, si cae dentro de su mes; si no, el día que cumple.
        const range = monthRange(child.data.birthDate, mes)
        const taken = meta.takenAt ? toIsoDate(new Date(meta.takenAt)) : null
        const date = taken && taken >= range.from && taken <= range.to ? taken : range.from
        nav.replace(to.create('monthly', { month: mes, date, file: meta.id }))
      }
    } catch (e) {
      console.error(e)
      toast(`No se pudo añadir «${file.name}»`)
      setBusy(false)
    }
  }

  return (
    <Screen title="">
      <h1 className="page-title">{title}</h1>
      <p className="page-subtitle">{when}</p>
      <ul className="list hub photo-choice">
        <li>
          <button className="row hub__row cat-memory" onClick={() => nav.replace(camera)} disabled={busy}>
            <span className="cat-icon">
              <Icon name="photo_camera" size="lg" />
            </span>
            <span className="row__main">
              <span className="row__title">Hacerla ahora</span>
              {(dia != null ? dia > 1 : mes > 0) && <span className="row__sub">Con la foto anterior encima</span>}
            </span>
            <Icon name="chevron_right" size="md" className="faint" />
          </button>
        </li>
        <li>
          <button className="row hub__row cat-memory" onClick={() => openPicker(pick.current)} disabled={busy}>
            <span className="cat-icon">
              <Icon name="photo_library" size="lg" />
            </span>
            <span className="row__main">
              <span className="row__title">{busy ? 'Preparando la foto…' : 'Elegir de la galería'}</span>            </span>
            <Icon name="chevron_right" size="md" className="faint" />
          </button>
        </li>
      </ul>
      <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => void chosen(e.target.files?.[0])} />
    </Screen>
  )
}
