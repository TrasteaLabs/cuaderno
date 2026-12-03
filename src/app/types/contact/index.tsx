import { useState } from 'react'
import type { FormProps } from '../../editor/forms'
import { CenterField } from '../../papers/ContactPicker'
import { useParams } from '../../router'
import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { contactView } from './view'
import { CENTER_ROLES, contactKind, type ContactKind, PERSON_ROLES, SCHOOL_ROLE, type Sector, SECTOR_LABEL } from '../../../domain/contacts'
import { draftBase, entryDraft } from '../../../domain/draft'
import type { ContactData } from '../../../domain/types'
import { contactSpec } from '../../../domain/types/contact'
import { ChoiceChips, Fold, Folds, TextArea, TextField } from '../../../ui/fields'

const CENTER_ROLES_NEW = ['Centro de salud', 'Hospital', 'Urgencias', 'Clínica o consulta']

export function ContactForm({ draft, setData }: FormProps<'contact'>) {
  const params = useParams()
  const c = draft.data
  const kind = contactKind(c)
  const roles: readonly string[] = kind === 'persona' ? PERSON_ROLES : CENTER_ROLES
  // «Otro»: se escribe libremente qué es (se guarda tal cual en `role`).
  const [custom, setCustom] = useState(() => c.role !== '' && !roles.includes(c.role))
  const changeKind = (k: ContactKind) => {
    if (k === kind) return
    setCustom(false)
    setData(kindChange(k, c))
  }
  if (kind === 'escuela') return <SchoolFields data={c} setData={setData} onKind={changeKind} />
  return (
    <>
      <KindChips value={kind} onChange={changeKind} />
      <TextField
        label={kind === 'persona' ? 'Nombre' : 'Nombre del centro'}
        value={c.name}
        onChange={(name) => setData({ name })}
        autoCapitalize="words"
        placeholder={kind === 'persona' ? 'Por ejemplo, Adela Torres' : 'Por ejemplo, Centro de Salud Levante'}
      />
      <ChoiceChips
        label={kind === 'persona' ? 'Qué es' : 'Qué tipo de centro'}
        options={[...roles.map((r) => ({ value: r, label: r })), { value: '__otro', label: 'Otro' }]}
        value={custom ? '__otro' : c.role}
        onChange={(role) => {
          if (!role) return
          if (role === '__otro') {
            setCustom(true)
            setData({ role: '', specialty: undefined })
          } else {
            setCustom(false)
            setData({ role, specialty: role === 'Especialista' ? c.specialty : undefined })
          }
        }}
      />
      {custom && <TextField label={kind === 'persona' ? 'Qué profesional es' : 'Qué es'} value={c.role} onChange={(role) => setData({ role })} placeholder={kind === 'persona' ? 'Fisioterapeuta, logopeda…' : 'Farmacia, laboratorio…'} />}
      {c.role === 'Especialista' && <TextField label="Especialidad" value={c.specialty ?? ''} onChange={(specialty) => setData({ specialty })} placeholder="Dermatología, cardiología…" />}
      <ChoiceChips
        label="Sanidad"
        options={(Object.keys(SECTOR_LABEL) as Sector[]).map((s) => ({ value: s, label: SECTOR_LABEL[s] }))}
        value={c.sector ?? null}
        onChange={(sector) => setData({ sector: sector ?? undefined })}
        allowNone
      />
      <TextField label="Teléfono" value={draft.data.phone ?? ''} onChange={(phone) => setData({ phone })} inputMode="tel" />
      <Folds>
        <Fold title="Más datos" summary={[c.center, c.address, c.email].filter(Boolean).join(' · ') || undefined} open={!!(c.center || c.address || c.email || c.text)}>
          {kind === 'persona' && <CenterField centerId={c.centerId} center={c.center ?? ''} exclude={params.id} onChange={(v) => setData(v)} />}
          <TextField label="Dirección" value={draft.data.address ?? ''} onChange={(address) => setData({ address })} />
          <TextField label="Email" value={draft.data.email ?? ''} onChange={(email) => setData({ email })} inputMode="email" />
          <TextArea label="Notas" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} rows={2} placeholder="Horario, cómo pedir cita…" />
        </Fold>
      </Folds>
    </>
  )
}

function KindChips({ value, onChange }: { value: ContactKind; onChange: (k: ContactKind) => void }) {
  return (
    <ChoiceChips
      label="Es"
      options={[
        { value: 'persona', label: 'Una persona' },
        { value: 'centro', label: 'Un centro' },
        { value: 'escuela', label: 'Una escuela infantil' },
      ]}
      value={value}
      onChange={(k) => k && onChange(k)}
    />
  )
}

/** Al cambiar de tipo, el rol del nuevo; la escuela no es sanitaria ni tiene «Dónde atiende». */
function kindChange(k: ContactKind, c: ContactData): Partial<ContactData> {
  const role = k === 'persona' ? PERSON_ROLES[0] : k === 'centro' ? CENTER_ROLES[0] : SCHOOL_ROLE
  const person = k === 'persona'
  return { kind: k, role, specialty: undefined, sector: k === 'escuela' ? undefined : c.sector, center: person ? c.center : '', centerId: person ? c.centerId : null }
}

/**
 * La escuela infantil (tarea 12): el nombre, el teléfono y las notas a la vista (su tutor o tutora,
 * el horario…), sin sanidad ni tipos que elegir; el rol es fijo.
 */
function SchoolFields({ data: c, setData, onKind }: { data: ContactData; setData: (p: Partial<ContactData>) => void; onKind: (k: ContactKind) => void }) {
  return (
    <>
      <KindChips value="escuela" onChange={onKind} />
      <TextField label="Nombre de la escuela" value={c.name} onChange={(name) => setData({ name })} autoCapitalize="words" placeholder="Por ejemplo, EI Los Olivos" />
      <TextField label="Teléfono" value={c.phone ?? ''} onChange={(phone) => setData({ phone })} inputMode="tel" />
      <TextArea label="Notas" value={c.text ?? ''} onChange={(text) => setData({ text })} rows={3} placeholder="Su tutora, el horario, quién puede ir a buscarle…" />
      <Folds>
        <Fold title="Más datos" summary={[c.address, c.email].filter(Boolean).join(' · ') || undefined} open={!!(c.address || c.email)}>
          <TextField label="Dirección" value={c.address ?? ''} onChange={(address) => setData({ address })} />
          <TextField label="Email" value={c.email ?? ''} onChange={(email) => setData({ email })} inputMode="email" />
        </Fold>
      </Folds>
    </>
  )
}

export const contactModule: TypeModule<'contact'> = {
  spec: contactSpec,
  icon,
  view: contactView,
  editor: {
    Form: ContactForm,
    title: (d) => (contactKind(d.data) === 'escuela' ? SCHOOL_ROLE : 'Médico o centro'),
    newDraft: (params) => ({
      ...draftBase('contact', params, new Date()),
      data: { name: '', role: params.role ?? 'Pediatra', kind: params.role === SCHOOL_ROLE ? 'escuela' : params.role && CENTER_ROLES_NEW.includes(params.role) ? 'centro' : 'persona', center: '', phone: '', address: '', email: '', text: '' },
    }),
    draftFromEntry: entryDraft,
  },
}
