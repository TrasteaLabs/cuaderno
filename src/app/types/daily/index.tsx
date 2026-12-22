import { Icon } from '../../../ui/icons/Icon'
import { useState } from 'react'
import type { FormProps } from '../../editor/forms'
import { awaitPhoto } from '../../memories/cameraReturn'
import { CoverPicker } from '../../memories/CoverPicker'
import { useNav, useParams } from '../../router'
import { useLive } from '../../services'
import { joinTaken, slotFree } from '../onePhoto'
import type { TypeModule } from '../registry'
import { icon, withAuthor } from '../shared'
import { dailyView } from './view'
import { DAILY_DAYS, dateOfDay, dayOfLife } from '../../../domain/daily'
import { formatLongDate, today } from '../../../domain/dates'
import { draftBase, entryDraft } from '../../../domain/draft'
import { to } from '../../../domain/paths'
import { dailySpec } from '../../../domain/types/daily'
import { isVisual } from '../../../store/media'
import { JumpSheet } from '../../../ui/JumpSheet'
import { TextArea } from '../../../ui/fields'
import { AttachmentsEditor, useFiles } from '../../../ui/photos'

/** La foto de un día de su primer mes (U3-05): la del día que toca o la de un día que ya pasó. */
function DailyForm({ draft, setData, setDraft, child }: FormProps<'daily'>) {
  const nav = useNav()
  const params = useParams()
  const n = draft.data.day
  const { data: metas } = useFiles(draft.data.files)
  const visuals = (metas ?? []).filter(isVisual)
  const cover = draft.data.coverFileId && draft.data.files.includes(draft.data.coverFileId) ? draft.data.coverFileId : draft.data.files[0]
  const [jump, setJump] = useState(false)
  // Con algo escrito, el formulario se queda debajo y recibe la foto; si no, la cámara la guarda ella.
  const openCamera = () => {
    if (!draft.data.text?.trim()) return nav.replace(to.camera({ dia: n }))
    awaitPhoto((id) => setData({ files: [id] }))
    nav.push(to.camera({ dia: n, formulario: true }))
  }
  const { data: taken } = useLive(async ({ store }) => new Set((await store.list<'daily'>({ types: ['daily'], childId: child.id })).filter((e) => e.id !== params.id).map((e) => e.data.day)), [child.id, params.id], ['daily'])
  const setDay = (day: number) => {
    setData({ day })
    setDraft({ date: dateOfDay(child.data.birthDate, day) })
  }
  return (
    <>
      <div className="stepper-field">
        <span className="field__label">Día</span>
        <div className="stepper">
          <button type="button" className="icon-btn" aria-label="Día anterior" disabled={n <= 1} onClick={() => setDay(n - 1)}>
            <Icon name="remove" size="md" />
          </button>
          <button type="button" className="stepper__value" aria-haspopup="dialog" aria-label={`Día ${n}. Elegir otro día`} onClick={() => setJump(true)}>
            Día {n}
            <Icon name="expand_more" size="sm" />
          </button>
          <button type="button" className="icon-btn" aria-label="Día siguiente" disabled={n >= DAILY_DAYS || dateOfDay(child.data.birthDate, n + 1) > today()} onClick={() => setDay(n + 1)}>
            <Icon name="add" size="md" />
          </button>
        </div>
        <span className="field__hint">{n === 1 ? `El día que nació, ${formatLongDate(child.data.birthDate)}` : formatLongDate(dateOfDay(child.data.birthDate, n))}</span>
      </div>
      <JumpSheet
        open={jump}
        onClose={() => setJump(false)}
        title="Qué día"
        value={n}
        items={Array.from({ length: DAILY_DAYS }, (_, i) => ({ value: i + 1, label: String(i + 1), name: `Día ${i + 1}`, done: !!taken?.has(i + 1), disabled: dateOfDay(child.data.birthDate, i + 1) > today() }))}
        onPick={setDay}
        legend="Con punto, los días que ya tienen su foto."
      />
      {!params.id && draft.data.files.length === 0 && (
        <button type="button" className="btn btn--secondary btn--block monthly-camera" onClick={openCamera}>
          <Icon name="photo_camera" size="md" /> {n > 1 ? 'Hacerla con el encuadre del día anterior' : 'Hacerla con la cámara'}
        </button>
      )}
      <AttachmentsEditor label="Foto del día" value={draft.data.files} onChange={(files, r) => setData({ files, ...(r && r.from === cover ? { coverFileId: r.to } : {}) })} />
      {visuals.length > 1 && <CoverPicker files={visuals} cover={cover} onChange={(coverFileId) => setData({ coverFileId })} />}
      <TextArea label="Cómo está hoy (opcional)" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} placeholder="Abre los ojos un rato y mueve mucho las manos…" />
    </>
  )
}

export const dailyModule: TypeModule<'daily'> = {
  spec: dailySpec,
  icon,
  view: dailyView,
  editor: {
    Form: DailyForm,
    title: () => 'Foto del día',
    newDraft(params, child) {
      const base = draftBase('daily', params, new Date())
      // Día de vida: el pedido, o el de la fecha; la fecha sigue al día.
      const n = params.day ? Number(params.day) : Math.max(1, dayOfLife(child.data.birthDate, base.date))
      return { ...base, date: dateOfDay(child.data.birthDate, n), time: params.day ? '' : base.time, data: { day: n, files: params.file ? [params.file] : [], text: '' } }
    },
    draftFromEntry: entryDraft,
    enrich: withAuthor,
    merge: joinTaken,
    check: (d, ctx) => slotFree(d, ctx, 'Ese día ya tiene su foto.'),
  },
}
