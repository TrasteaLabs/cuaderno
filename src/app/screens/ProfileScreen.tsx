import { useState } from 'react'
import { useChild } from '../child'
import { useAskBeforeLeaving } from '../leaving'
import { useNav, useScreenActive } from '../router'
import { useServices } from '../services'
import { Screen } from '../../ui/Screen'
import { DateField, NumberField, TextField, TimeField, formatDecimal, parseDecimal } from '../../ui/fields'
import { AttachmentsEditor, IMPORTING_TEXT, isImporting } from '../../ui/photos'
import { useFeedback } from '../../ui/feedback'
import type { ChildData } from '../../domain/types'
import { today } from '../../domain/dates'
import { isBirthMeasurement } from '../timeline/buildTimeline'
import { birthMeasureError, birthPhotoOf } from './birth'

/** Datos básicos del perfil y del nacimiento. */
export function ProfileScreen() {
  const child = useChild()
  const nav = useNav()
  const { store } = useServices()
  const { toast } = useFeedback()
  const d = child.data
  const [form, setForm] = useState({
    name: d.name,
    birthDate: d.birthDate,
    birthTime: d.birthTime ?? '',
    birthPlace: d.birthPlace ?? '',
    weight: formatDecimal(d.birthWeightKg, 3),
    length: formatDecimal(d.birthLengthCm, 1),
    head: formatDecimal(d.birthHeadCm, 1),
    photo: d.photoFileId ? [d.photoFileId] : [],
    birthPhoto: birthPhotoOf(d) ? [birthPhotoOf(d)!] : [],
  })
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }))
  const [initial] = useState(form)
  useAskBeforeLeaving(JSON.stringify(form) !== JSON.stringify(initial), useScreenActive())

  async function save() {
    if (!form.name.trim() || !form.birthDate) return toast('Faltan el nombre o la fecha')
    if (d.born !== false && form.birthDate > today()) return toast('Esa fecha aún no ha llegado')
    if (isImporting()) return toast(IMPORTING_TEXT)
    const wrong = birthMeasureError(form)
    if (wrong) return toast(wrong)
    const kg = parseDecimal(form.weight)
    const data: ChildData = {
      ...d,
      name: form.name.trim(),
      birthDate: form.birthDate,
      birthTime: form.birthTime || null,
      birthPlace: form.birthPlace.trim() || undefined,
      birthWeightKg: kg != null && kg > 100 ? kg / 1000 : kg,
      birthLengthCm: parseDecimal(form.length),
      birthHeadCm: parseDecimal(form.head),
      photoFileId: form.photo[0] ?? null,
      // Al guardar, la del nacimiento queda aparte: cambiar la de perfil ya no la toca.
      birthPhotoFileId: d.born === false ? (d.birthPhotoFileId ?? null) : (form.birthPhoto[0] ?? null),
    }
    try {
      await saveProfile(data)
    } catch (e) {
      console.error(e)
      toast('No se ha podido guardar el perfil. Probad otra vez.')
      return
    }
    nav.back()
    toast('Perfil guardado')
  }

  async function saveProfile(data: ChildData) {
    await store.batch(async (tx) => {
      await store.update<'child'>(child.id, { date: form.birthDate, time: form.birthTime || null, data }, tx)
      // Las medidas al nacer viven también como medida (para las curvas): se mantienen sincronizadas.
      const measures = await store.list<'measurement'>({ types: ['measurement'], childId: child.id, from: d.birthDate, to: d.birthDate }, tx)
      const birthM = measures.find((m) => isBirthMeasurement(m, child))
      const values = { weightKg: data.birthWeightKg ?? null, lengthCm: data.birthLengthCm ?? null, headCm: data.birthHeadCm ?? null }
      const any = values.weightKg != null || values.lengthCm != null || values.headCm != null
      if (birthM) {
        if (any) await store.update<'measurement'>(birthM.id, { date: form.birthDate, time: form.birthTime || null, data: { ...birthM.data, ...values } }, tx)
        else await store.markDeleted(birthM.id, tx)
      } else if (any) {
        await store.create({ type: 'measurement', childId: child.id, date: form.birthDate, time: form.birthTime || null, data: { ...values, position: 'lying', note: 'Al nacer' } }, tx)
      }
    }, ['child', 'measurement'])
  }

  return (
    <Screen title={`Perfil de ${d.name}`} actions={<button className="btn btn--primary topbar__save" onClick={() => void save()}>Guardar</button>}>
      <div className="editor">
        <AttachmentsEditor label="Foto de perfil" value={form.photo} onChange={(ids) => set({ photo: ids.slice(-1) })} />
        <TextField label="Nombre" value={form.name} onChange={(name) => set({ name })} />
        <div className="field-row">
          <DateField label="Fecha de nacimiento" value={form.birthDate} onChange={(birthDate) => set({ birthDate })} max={d.born !== false ? today() : undefined} />
          <TimeField label="Hora" value={form.birthTime} onChange={(birthTime) => set({ birthTime })} />
        </div>
        <TextField label="Lugar de nacimiento" value={form.birthPlace} onChange={(birthPlace) => set({ birthPlace })} />
        <div className="field-row field-row--3">
          <NumberField label="Peso al nacer" unit="kg" value={form.weight} onChange={(weight) => set({ weight })} />
          <NumberField label="Longitud" unit="cm" value={form.length} onChange={(length) => set({ length })} />
          <NumberField label="P. craneal" unit="cm" value={form.head} onChange={(head) => set({ head })} />
        </div>
        {d.born !== false && <AttachmentsEditor label="Foto al nacer" value={form.birthPhoto} onChange={(ids) => set({ birthPhoto: ids.slice(-1) })} />}
      </div>
    </Screen>
  )
}
