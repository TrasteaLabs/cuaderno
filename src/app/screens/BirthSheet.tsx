import { useState } from 'react'
import { Sheet } from '../../ui/Sheet'
import { DateField, TimeField } from '../../ui/fields'
import { AttachmentsEditor, IMPORTING_TEXT, isImporting } from '../../ui/photos'
import { useFeedback } from '../../ui/feedback'
import { haptic } from '../../native/haptics'
import { toIsoTime, today } from '../../domain/dates'
import { useChild } from '../child'
import { useServices } from '../services'
import { BirthFields } from './Onboarding'
import { birthMeasureError, saveBirth, type BirthForm } from './birth'

/** «Ha nacido»: se confirma la fecha real y se guardan los datos del nacimiento. */
export function BirthSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const child = useChild()
  const { store } = useServices()
  const { toast } = useFeedback()
  const [f, setF] = useState<BirthForm>(() => ({ date: today(), time: toIsoTime(new Date()), weight: '', length: '', head: '', place: '', photo: [] }))
  const set = (p: Partial<BirthForm>) => setF((x) => ({ ...x, ...p }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const future = f.date > today()

  async function save() {
    if (!f.date || future || saving) return
    const wrong = isImporting() ? IMPORTING_TEXT : birthMeasureError(f)
    if (wrong) return setError(wrong)
    setSaving(true)
    setError(null)
    try {
      await saveBirth(store, child, f)
      haptic('medium')
      onClose()
      toast(`¡Ya está aquí ${child.data.name}!`)
    } catch (e) {
      console.error(e)
      setError('No se ha podido guardar el nacimiento. Probad otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Ha nacido ${child.data.name}`}
      full
      footer={
        <button className="btn btn--primary btn--block" disabled={saving || !f.date || future} onClick={() => void save()}>
          Guardar el nacimiento
        </button>
      }
    >
      <p className="muted" style={{ marginTop: 0 }}>
        Lo que no sepáis, lo completáis luego en su perfil.
      </p>
      <div className="field-row">
        <DateField label="Fecha" value={f.date} onChange={(date) => set({ date })} max={today()} hint={future ? 'Aún no ha llegado' : undefined} />
        <TimeField label="Hora" value={f.time} onChange={(time) => set({ time })} />
      </div>
      <BirthFields value={f} set={set} />
      {error && (
        <p className="field__error editor__error" role="alert">
          {error}
        </p>
      )}
      <AttachmentsEditor label="Su primera foto" value={f.photo} onChange={(ids) => set({ photo: ids.slice(-1) })} />
    </Sheet>
  )
}
