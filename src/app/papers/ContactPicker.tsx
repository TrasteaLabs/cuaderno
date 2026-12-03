import { Icon } from '../../ui/icons/Icon'
import { useEffect, useRef, useState } from 'react'
import { useLive } from '../services'
import { useNav } from '../router'
import { TextField } from '../../ui/fields'
import { OptionSheet, PickerAction, PickField, type PickOption } from '../../ui/picker'
import { centerOf, contactKind, contactLabel, groupContacts, healthContacts } from '../../domain/contacts'
import { today } from '../../domain/dates'
import type { Store } from '../../store/records'
import { to } from '../../domain/paths'

/**
 * Médico o centro (D44, D49): una línea con el elegido y, al tocarla, una hoja con todos, agrupados
 * como en la Ficha (sanidad pública, privada; dentro, personas antes que centros). Al final, «Otro
 * sitio» para escribirlo y «Guardar uno nuevo», que vuelve con el nuevo ya elegido. Sin contactos
 * guardados, el campo de texto va directamente. La escuela infantil no se ofrece: no es sanitaria.
 */
export function ContactPicker({ label, value, onChange, place, onPlace }: { label: string; value: string | null; onChange: (id: string | null) => void; place: string; onPlace: (v: string) => void }) {
  const nav = useNav()
  // De la casa (017): los contactos son de todos los hermanos.
  const { data: contacts } = useLive(async ({ store }) => healthContacts(await store.list<'contact'>({ types: ['contact'], order: 'asc' })), [], ['contact'])
  const [other, setOther] = useState(!value && !!place)
  const [open, setOpen] = useState(false)
  // Al volver de «Guardar uno nuevo», se elige el que se acaba de guardar.
  const before = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!before.current || !contacts) return
    const added = contacts.find((c) => !before.current!.has(c.id))
    if (added) {
      before.current = null
      setOther(false)
      onChange(added.id)
    }
  }, [contacts, onChange])

  if (contacts && contacts.length === 0) {
    return (
      <div className="field">
        <TextField label={label} value={place} onChange={onPlace} placeholder="Centro de salud, hospital…" />
        <button type="button" className="link-btn" onClick={() => nav.push(to.create('contact'))}>
          + Guardar su pediatra o centro para la próxima vez
        </button>
      </div>
    )
  }

  const chosen = contacts?.find((c) => c.id === value) ?? null
  const options: PickOption[] = groupContacts(contacts ?? []).flatMap((g) =>
    g.items.map((c) => ({ value: c.id, label: c.data.name, sub: contactLabel(c.data, { sector: false }) || (contactKind(c.data) === 'centro' ? 'Centro' : undefined), group: g.sector === 'privada' ? 'Sanidad privada' : g.title })),
  )
  return (
    <>
      <PickField
        label={label}
        value={chosen ? chosen.data.name : other ? 'Otro sitio' : null}
        sub={chosen ? contactLabel(chosen.data) : null}
        placeholder="Elegir médico o centro"
        onOpen={() => setOpen(true)}
      />
      {other && !value && <TextField label="Dónde" value={place} onChange={onPlace} placeholder="Clínica, hospital, farmacia…" autoFocus={!place} />}
      <OptionSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Médico o centro"
        options={options}
        value={value}
        onChange={(id) => {
          setOther(false)
          onChange(id)
        }}
        after={
          <div className="picker__actions">
            <PickerAction
              icon={<Icon name="location_on" size="md" />}
              label="Otro sitio"
              sub="Escribir dónde, sin guardarlo"
              onClick={() => {
                setOther(true)
                onChange(null)
                setOpen(false)
              }}
            />
            <PickerAction
              icon={<Icon name="add" size="md" />}
              label="Guardar un médico o centro nuevo"
              onClick={() => {
                before.current = new Set((contacts ?? []).map((c) => c.id))
                setOpen(false)
                nav.push(to.create('contact'))
              }}
            />
            {(value || other) && (
              <PickerAction
                icon={<Icon name="close" size="md" />}
                label="Ninguno"
                onClick={() => {
                  setOther(false)
                  onChange(null)
                  onPlace('')
                  setOpen(false)
                }}
              />
            )}
          </div>
        }
      />
    </>
  )
}

/**
 * El médico o centro de la última visita (D49), para dar por hecho que la siguiente es con el mismo:
 * casi siempre es su pediatra. Primero lo ya pasado; si no hay, la cita más próxima.
 */
export async function lastVisitContact(store: Store, childId: string): Promise<string | null> {
  const visits = await store.list<'health'>({ types: ['health'], childId, order: 'desc' })
  const withContact = visits.filter((v) => v.data.contactId)
  const day = today()
  const id = (withContact.find((v) => v.date! <= day) ?? withContact[withContact.length - 1])?.data.contactId
  // Que siga guardado: si se borró, no se propone.
  const contact = id ? await store.get(id) : null
  return contact && !contact.deletedAt ? contact.id : null
}

/**
 * Dónde atiende una persona (D58): uno de los centros guardados (y entonces su ficha lleva al centro)
 * o, con «Otro sitio», escrito a mano como antes.
 */
export function CenterField({ centerId, center, exclude, onChange }: { centerId: string | null | undefined; center: string; exclude?: string; onChange: (v: { centerId: string | null; center: string }) => void }) {
  // De la casa (017): los contactos son de todos los hermanos.
  const { data: contacts } = useLive(({ store }) => store.list<'contact'>({ types: ['contact'], order: 'asc' }), [], ['contact'])
  const centers = (contacts ?? []).filter((c) => contactKind(c.data) === 'centro' && c.id !== exclude)
  const [open, setOpen] = useState(false)
  const chosen = centerOf({ name: '', role: '', centerId, center }, centers)
  const [other, setOther] = useState(!chosen && !!center)
  if (contacts && centers.length === 0) return <TextField label="Dónde atiende" value={center} onChange={(v) => onChange({ centerId: null, center: v })} />
  return (
    <>
      <PickField label="Dónde atiende" value={chosen ? chosen.data.name : other ? 'Otro sitio' : null} sub={chosen ? contactLabel(chosen.data, { sector: false }) : null} placeholder="Elegir el centro" onOpen={() => setOpen(true)} />
      {other && !chosen && <TextField label="Dónde" value={center} onChange={(v) => onChange({ centerId: null, center: v })} placeholder="Clínica, hospital…" autoFocus={!center} />}
      <OptionSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Dónde atiende"
        options={centers.map((c) => ({ value: c.id, label: c.data.name, sub: contactLabel(c.data, { sector: false }) || undefined }))}
        value={chosen?.id ?? null}
        onChange={(id) => {
          setOther(false)
          onChange({ centerId: id, center: centers.find((c) => c.id === id)?.data.name ?? '' })
        }}
        after={
          <div className="picker__actions">
            <PickerAction
              icon={<Icon name="location_on" size="md" />}
              label="Otro sitio"
              sub="Escribirlo, sin elegir un centro guardado"
              onClick={() => {
                setOther(true)
                onChange({ centerId: null, center: chosen ? '' : center })
                setOpen(false)
              }}
            />
          </div>
        }
      />
    </>
  )
}
