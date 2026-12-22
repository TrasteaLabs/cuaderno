import { useState } from 'react'
import { type FormProps, WhenRow } from '../../editor/forms'
import { fitToDoses } from '../../health/fitToDoses'
import { MedicationList, medsSummary } from '../../health/MedicationFields'
import { VaccineChecklist } from '../../health/VaccineDosePicker'
import { ContactPicker, lastVisitContact } from '../../papers/ContactPicker'
import { useParams } from '../../router'
import type { SaveCtx, TypeModule } from '../registry'
import { emptyMeasure, icon } from '../shared'
import { healthView } from './view'
import { ageAt } from '../../../domain/age'
import { isAppointment } from '../../../domain/calendar'
import { addDays, today, toIsoDate } from '../../../domain/dates'
import { clean, decimalText, draftBase, entryDraft } from '../../../domain/draft'
import { HEALTH_KIND_LABEL } from '../../../domain/kinds'
import { to } from '../../../domain/paths'
import type { Entry, HealthKind, MeasurementData, MedicationData } from '../../../domain/types'
import { healthSpec } from '../../../domain/types/health'
import { hasMeasure, measurementFromStrings, parseWeight } from '../../../domain/types/measurement'
import { ChoiceChips, DateField, Fold, Folds, formatDecimal, NumberField, TextArea, TextField } from '../../../ui/fields'
import { AttachmentsEditor } from '../../../ui/photos'

/**
 * Por qué se fue al médico (D45): a una revisión, porque está mala o a consultar algo. Lo demás, tras
 * «Más». Una cita no lo pregunta (D49): solo cambiaba el ejemplo del asunto; se elige el día que se va,
 * que es cuando decide qué apuntar. «Medicación» ya no es un tipo de visita: las medicinas van dentro
 * de la visita (o sueltas); las antiguas se siguen mostrando.
 */
const VISIT_KINDS: HealthKind[] = ['revision', 'enfermedad', 'consulta']
const MORE_KINDS: HealthKind[] = ['urgencias', 'prueba', 'ingreso', 'otro']
const kindChip = (k: HealthKind) => (k === 'enfermedad' ? 'Se encuentra mal' : HEALTH_KIND_LABEL[k])

const TITLE: Record<HealthKind, [string, string]> = {
  revision: ['Qué revisión (opcional)', 'Revisión de los 2 meses'],
  enfermedad: ['Qué le pasa', 'Fiebre, tos, mocos…'],
  consulta: ['Qué consultasteis (opcional)', 'Una duda, una erupción…'],
  urgencias: ['Qué le pasaba', 'Fiebre alta, un golpe…'],
  prueba: ['Qué prueba (opcional)', 'Análisis, ecografía…'],
  medicacion: ['Medicamento', 'Medicamento'],
  ingreso: ['Motivo del ingreso', 'Motivo del ingreso'],
  otro: ['Qué es (opcional)', 'Qué es'],
}

/**
 * Cita, revisión o consulta (D44, D45). Si es para más adelante, es una cita: tipo, para qué, cuándo
 * y dónde. Si ya ha pasado, lo esencial a la vista (qué os dijeron) y lo demás plegado. Cuando está
 * mala, el diagnóstico y la medicación, a la vista: las medicinas, con su pauta, avisan de cada toma.
 */
function HealthForm({ draft, setData, setDraft }: FormProps<'health'>) {
  const params = useParams()
  const k = draft.data.kind
  // «Apuntar una cita» para hoy sin hora todavía también es una cita.
  const appointment = isAppointment(draft.date, draft.time) || (params.cita === '1' && draft.date === today() && !draft.time)
  const legacyMed = k === 'medicacion'
  const [more, setMore] = useState(MORE_KINDS.includes(k) || legacyMed)
  const base = more ? [...VISIT_KINDS, ...MORE_KINDS] : VISIT_KINDS
  const kinds = base.includes(k) ? base : [...base, k]
  const ill = !appointment && k === 'enfermedad'
  const withDuration = !appointment && (k === 'ingreso' || legacyMed || (k === 'enfermedad' && !!draft.data.endDate))
  const withMeasures = k === 'revision' || k === 'consulta' || k === 'urgencias'
  const withVaccines = k === 'revision' || k === 'consulta'
  const withDiagnosis = k === 'consulta' || k === 'urgencias' || k === 'ingreso'
  // Lo que antes se escribía como «tratamiento» sigue a mano si ya hay algo escrito.
  const withTreatment = withDiagnosis || !!draft.data.treatment
  const meds = draft.medications ?? []
  const m = draft.measurement
  const measures = m ? [m.weight && `${formatDecimal(parseWeight(m.weight))} kg`, m.length && `${m.length} cm`, m.head && `PC ${m.head}`].filter(Boolean).join(' · ') : ''
  const vaccines = (draft.vaccines ?? []).filter((v) => v.name.trim())
  const setM = (patch: Partial<NonNullable<typeof m>>) => setDraft({ measurement: { ...m!, ...patch } })
  const [titleLabel, titlePh] = appointment ? ['Para qué es', 'Revisión de los 2 meses, vacunas…'] : TITLE[k]
  const notes = appointment
    ? { label: 'Notas', ph: 'Qué preguntar, qué llevar…' }
    : k === 'revision' || k === 'consulta'
      ? { label: 'Qué os dijeron', ph: 'Si todo está bien, no hace falta escribir nada' }
      : ill
        ? { label: 'Notas', ph: 'Cómo está, qué vigilar, cuándo volver…' }
        : { label: 'Notas', ph: 'Lo que os dijeron, dudas, cómo estaba…' }

  return (
    <>
      {!appointment && (
        <ChoiceChips
          label="Por qué fuisteis"
          options={[...kinds.map((v) => ({ value: v as string, label: kindChip(v) })), ...(!more ? [{ value: '__more', label: 'Más…' }] : [])]}
          value={k}
          onChange={(v) => {
            if (v === '__more') setMore(true)
            else if (v) setData({ kind: v as HealthKind })
          }}
        />
      )}
      <TextField label={titleLabel} className="input input--title" value={draft.data.title} onChange={(title) => setData({ title })} placeholder={titlePh} />
      <WhenRow draft={draft} setDraft={setDraft as never} label={withDuration ? 'Desde' : appointment ? 'Día' : 'Cuándo'} timeLabel={appointment ? 'Hora' : 'Hora (opcional)'} />
      {withDuration && <DateField label={k === 'enfermedad' ? 'Ya bien desde (opcional)' : 'Hasta (opcional)'} value={draft.data.endDate ?? ''} min={draft.date} onChange={(endDate) => setData({ endDate: endDate || null })} />}
      {!legacyMed && (
        <ContactPicker label="Médico o centro" value={draft.data.contactId ?? null} onChange={(contactId) => setData({ contactId })} place={draft.data.place ?? ''} onPlace={(place) => setData({ place })} />
      )}
      {!appointment && legacyMed && <TextArea label="Dosis y pauta" value={draft.data.treatment ?? ''} onChange={(treatment) => setData({ treatment })} rows={2} />}

      {ill && (
        <>
          <TextField label="Diagnóstico (opcional)" value={draft.data.diagnosis ?? ''} onChange={(diagnosis) => setData({ diagnosis })} placeholder="Lo que dijo el médico: otitis, bronquiolitis…" />
          <div className="field">
            <span className="field__label">Medicación</span>
            <MedicationList value={meds} onChange={(v) => setDraft({ medications: v })} date={draft.date} />
          </div>
        </>
      )}

      <TextArea label={notes.label} value={draft.data.text ?? ''} onChange={(text) => setData({ text })} rows={appointment ? 2 : 3} placeholder={appointment ? 'Qué preguntar, qué llevar…' : notes.ph} />

      {!appointment && !legacyMed && (
        <Folds>
          {withMeasures && m && (
            <Fold title="Medidas" summary={measures || undefined} open={!!measures || (k === 'revision' && !draft.data.title && !draft.data.text)}>
              <div className="field-row field-row--3">
                <NumberField label="Peso" unit="kg" value={m.weight} onChange={(weight) => setM({ weight })} />
                <NumberField label="Longitud" unit="cm" value={m.length} onChange={(length) => setM({ length })} />
                <NumberField label="P. craneal" unit="cm" value={m.head} onChange={(head) => setM({ head })} />
              </div>
            </Fold>
          )}
          {withVaccines && (
            <Fold title="Vacunas puestas" summary={vaccines.length ? vaccines.map((v) => v.name).join(', ') : undefined} open={vaccines.length > 0}>
              <VaccineChecklist at={draft.date} value={draft.vaccines ?? []} onChange={(v) => setDraft({ vaccines: v })} />
            </Fold>
          )}
          {!ill && (
            <Fold title="Medicación" summary={medsSummary(meds)} open={meds.length > 0}>
              <MedicationList value={meds} onChange={(v) => setDraft({ medications: v })} date={draft.date} />
            </Fold>
          )}
          {withTreatment && (
            <Fold title={withDiagnosis ? 'Diagnóstico y otras indicaciones' : 'Otras indicaciones'} summary={draft.data.diagnosis || draft.data.treatment || undefined} open={!!(draft.data.treatment || (withDiagnosis && draft.data.diagnosis))}>
              {withDiagnosis && <TextField label="Diagnóstico" value={draft.data.diagnosis ?? ''} onChange={(diagnosis) => setData({ diagnosis })} />}
              <TextArea label="Indicaciones" value={draft.data.treatment ?? ''} onChange={(treatment) => setData({ treatment })} rows={2} placeholder="Lavados nasales, dieta blanda…" />
            </Fold>
          )}
        </Folds>
      )}

      {!appointment && <AttachmentsEditor label="Informes y fotos" accept="image/*,application/pdf" value={draft.data.files} onChange={(files) => setData({ files })} />}
    </>
  )
}

/** Guarda con la visita sus medidas, vacunas y medicinas; las que se quitan, borrado lógico. */
async function saveVisitChildren({ store, tx, child, saved: visit, draft, existingChildren }: SaveCtx<'health'>) {
  const base = { childId: child.id, parentId: visit.id, date: visit.date, time: visit.time }
  // Medidas
  const m = measurementFromStrings(draft.measurement ?? emptyMeasure())
  const existingM = existingChildren.find((c) => c.type === 'measurement')
  const age = ageAt(child.data.birthDate, visit.date!)
  const mData: MeasurementData = { ...m, position: age.months < 24 ? 'lying' : 'standing' }
  if (hasMeasure(m)) {
    if (existingM) await store.update(existingM.id, { ...base, data: mData }, tx)
    else await store.create({ type: 'measurement', ...base, data: mData }, tx)
  } else if (existingM) {
    await store.markDeleted(existingM.id, tx)
  }
  // Vacunas
  const keep = new Set<string>()
  for (const v of (draft.vaccines ?? []).filter((x) => x.name.trim())) {
    const vData = { name: v.name.trim(), doseIds: v.doseIds, lot: v.lot.trim() || undefined, place: visit.data.place || undefined, files: [] }
    if (v.id) {
      keep.add(v.id)
      const prev = existingChildren.find((c) => c.id === v.id) as Entry<'vaccine'> | undefined
      await store.update(v.id, { ...base, data: { ...prev?.data, ...vData, files: prev?.data.files ?? [] } }, tx)
    } else {
      await store.create({ type: 'vaccine', ...base, data: vData }, tx)
    }
  }
  // Medicinas (D45): cada una con su primera toma.
  for (const line of (draft.medications ?? []).filter((l) => l.data.name.trim())) {
    const data = clean({ ...line.data, ...(line.data.everyHours ? {} : { minHours: line.data.minHours ?? null }) }) as MedicationData
    const fields = { childId: child.id, parentId: visit.id, date: line.date, time: line.data.everyHours ? line.time || null : null, data }
    if (line.id) {
      keep.add(line.id)
      const prev = existingChildren.find((c) => c.id === line.id) as Entry<'medication'> | undefined
      const saved = await store.update<'medication'>(line.id, fields, tx)
      if (prev) await fitToDoses(store, tx, prev, saved)
    } else {
      await store.create({ type: 'medication', ...fields }, tx)
    }
  }
  for (const c of existingChildren) {
    if ((c.type === 'vaccine' || c.type === 'medication') && !keep.has(c.id)) await store.markDeleted(c.id, tx)
  }
}

export const healthModule: TypeModule<'health'> = {
  spec: healthSpec,
  icon,
  view: healthView,
  capture: {
    appointment: {
      icon: 'calendar_add_on',
      label: 'Cita',
      sub: 'Pediatra, vacunas, matrona…',
      cat: 'health',
      target: (c) => to.create('health', { kind: 'revision', cita: true, date: addDays(c.day, 1) }),
    },
    visit: { icon: 'medical_services', label: 'Visita al médico', tileLabel: 'Visita al mé­dico', sub: 'Revisión, enfermedad o consulta', cat: 'health', target: () => to.create('health') },
  },
  editor: {
    Form: HealthForm,
    // «Apuntar una cita» para hoy sin hora todavía también es una cita.
    title: (d, params) => (isAppointment(d.date, d.time) || (params.cita === '1' && d.date === toIsoDate(new Date()) && !d.time) ? 'Nueva cita' : 'Visita al médico'),
    newDraft: (params) => ({
      ...draftBase('health', params, new Date()),
      // «Apuntar una cita» desde la ficha de un médico lo trae ya elegido.
      data: { kind: (params.kind as HealthKind) ?? 'consulta', title: '', text: '', place: '', files: [], diagnosis: '', treatment: '', contactId: params.contact ?? null },
      measurement: emptyMeasure(),
      vaccines: [],
      medications: [],
    }),
    draftFromEntry(e, children) {
      const draft = entryDraft(e)
      const m = children.find((c) => c.type === 'measurement') as Entry<'measurement'> | undefined
      draft.measurement = m ? { id: m.id, weight: decimalText(m.data.weightKg), length: decimalText(m.data.lengthCm), head: decimalText(m.data.headCm) } : emptyMeasure()
      draft.vaccines = (children.filter((c) => c.type === 'vaccine') as Entry<'vaccine'>[]).map((v) => ({ id: v.id, name: v.data.name, doseIds: v.data.doseIds, lot: v.data.lot ?? '' }))
      draft.medications = (children.filter((c) => c.type === 'medication') as Entry<'medication'>[])
        .sort((x, y) => x.createdAt.localeCompare(y.createdAt))
        .map((m) => ({ id: m.id, date: m.date ?? draft.date, time: m.time ?? '', data: structuredClone(m.data) }))
      return draft
    },
    saveChildren: saveVisitChildren,
    // Una visita o cita nueva, con el médico de la última (D49): casi siempre es el mismo.
    async enrich(d, { store, child }) {
      if (d.data.contactId) return d
      const contactId = await lastVisitContact(store, child.id)
      return contactId ? { ...d, data: { ...d.data, contactId } } : d
    },
  },
}
