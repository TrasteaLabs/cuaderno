import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useChild, useSiblings } from '../child'
import { useLiveOrFail, useServices } from '../services'
import { useNav } from '../router'
import { AddCard, PageHead, Screen, Section } from '../../ui/Screen'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { copyText } from '../../ui/clipboard'
import { Fact, FactList, Row } from '../../ui/rows'
import type { ChildData, FactKind, IdValue } from '../../domain/types'
import { groupContacts, healthContacts } from '../../domain/contacts'
import { fichaIds, idLabels, isHealthCard } from '../../domain/procedures'
import { ContactRow } from '../papers/ContactsScreen'
import { to } from '../../domain/paths'
import { fromSexChoice, SexChips, sexLabel, toSexChoice } from '../SexChips'
import { HomeField } from '../HomeField'
import { homeLabel, homeOf, inheritedHome, saveHome, type Territory } from '../../domain/region'
import { TERRITORY_NAMES } from '../../content/aids'

const factLabel = (kind: FactKind) => (kind === 'alergia' ? 'Alergia' : kind === 'intolerancia' ? 'Intolerancia' : 'Condición')
const FACT_ORDER: FactKind[] = ['alergia', 'intolerancia', 'condicion', 'otro']

/** Ficha: lo que se consulta de pie en un mostrador. */
export function FichaScreen() {
  const child = useChild()
  const nav = useNav()
  const { toast } = useFeedback()
  const [editing, setEditing] = useState(false)
  const d = child.data
  const { data } = useLiveOrFail(
    async ({ store }) => ({
      facts: await store.list<'health_fact'>({ types: ['health_fact'], childId: child.id }),
      // Sus médicos y centros: la escuela infantil no es sanitaria (tarea 12).
      // De la casa (017): los contactos son de todos los hermanos.
      contacts: healthContacts(await store.list<'contact'>({ types: ['contact'], order: 'asc' })),
      procedures: await store.list<'procedure'>({ types: ['procedure'], childId: child.id }),
    }),
    [child.id],
    ['health_fact', 'contact', 'procedure'],
  )
  // Lo escrito en la Ficha y, detrás, los números que dan los trámites terminados (D57).
  const ids = fichaIds(d, data?.procedures ?? [])
  // Las que tiene (alergias, intolerancias y condiciones, por ese orden) y, detrás, las que ya no («· ya no»), como
  // hacía Salud: aquí es donde se consultan y se abren.
  const rank = (f: { data: { status: string; kind: FactKind } }) => (f.data.status === 'activa' ? 0 : 10) + FACT_ORDER.indexOf(f.data.kind)
  const facts = [...(data?.facts ?? [])].sort((a, b) => rank(a) - rank(b))

  const doCopy = async (v: string) => toast((await copyText(v)) ? 'Copiado' : 'No se ha podido copiar')

  return (
    <Screen
      title="Ficha"
      actions={
        <button className="icon-btn" aria-label="Editar ficha" onClick={() => setEditing(true)}>
          <Icon name="edit" size="lg" />
        </button>
      }
    >
      <PageHead title={`Ficha de ${d.name}`} />

      <Section kicker="Identificación">
        {ids.length === 0 ? (
          <AddCard title="Añadid sus números" text={`${homeOf(child).region === 'andalucia' ? 'NUHSA' : 'Tarjeta sanitaria'}, Seguridad Social, DNI…`} onClick={() => setEditing(true)} />
        ) : (
          <FactList label="Identificación">
            {ids.map((id, i) => (
              <Fact
                key={i}
                label={id.label}
                note={
                  id.procedureId && (
                    <button className="link-btn ficha__from" onClick={() => nav.push(to.entry(id.procedureId!))}>
                      Del trámite
                    </button>
                  )
                }
                value={id.value}
                mono
                action={<CopyButton label={id.label} value={id.value} onCopy={doCopy} />}
              />
            ))}
          </FactList>
        )}
      </Section>

      <Section
        kicker="Salud"
        action={
          <button className="link-btn" aria-label="Añadir alergia o condición" onClick={() => nav.push(to.create('health_fact'))}>
            Añadir
          </button>
        }
      >
        {facts.length > 0 && (
          <ul className="list group ficha-facts">
            {facts.map((f) => (
              <Row
                key={f.id}
                icon={<Icon name="warning" size="md" className={f.data.status === 'activa' ? 'ficha-facts__active' : undefined} />}
                title={f.data.title}
                sub={`${factLabel(f.data.kind)}${f.data.status === 'resuelta' ? ' · ya no la tiene' : ''}`}
                onClick={() => nav.push(to.entry(f.id))}
              />
            ))}
          </ul>
        )}
        <FactList label="Salud">
          <Fact label="Sexo" value={sexLabel(d.sex)} quiet={!d.sex} />
          {facts.length === 0 && <Fact label="Alergias" value="Ninguna apuntada" quiet />}
          <Fact label="Grupo sanguíneo" value={d.bloodType || 'Sin indicar'} quiet={!d.bloodType} />
        </FactList>
      </Section>

      <Section
        kicker="Médicos y centros"
        action={
          (data?.contacts.length ?? 0) > 0 && (
            <button className="link-btn" aria-label="Añadir médico o centro" onClick={() => nav.push(to.create('contact'))}>
              Añadir
            </button>
          )
        }
      >
        {(data?.contacts.length ?? 0) === 0 ? (
          <AddCard title="Añadid a su pediatra y su centro de salud" onClick={() => nav.push(to.create('contact'))} />
        ) : (
          groupContacts(data!.contacts).map((g) => (
            <div key={g.title} className="ficha-group">
              <p className="ficha-group__title">{g.title}</p>
              <ul className="list group">
                {g.items.map((c) => (
                  <ContactRow key={c.id} c={c} onOpen={() => nav.push(to.entry(c.id))} />
                ))}
              </ul>
            </div>
          ))
        )}
      </Section>

      <Section kicker="Seguro médico privado">
        {d.insurance?.company || d.insurance?.policy || d.insurance?.memberNumber || d.insurance?.phone ? (
          <FactList label="Seguro médico privado">
            {d.insurance.company && <Fact label="Compañía" value={d.insurance.company} />}
            {d.insurance.policy && <Fact label="Nº de póliza" value={d.insurance.policy} mono action={<CopyButton label="número de póliza" value={d.insurance.policy} onCopy={doCopy} />} />}
            {d.insurance.memberNumber && <Fact label="Nº de tarjeta" value={d.insurance.memberNumber} mono action={<CopyButton label="número de tarjeta" value={d.insurance.memberNumber} onCopy={doCopy} />} />}
            {d.insurance.phone && (
              <Fact
                label="Teléfono"
                value={d.insurance.phone}
                action={
                  <a className="icon-btn contact-row__call" href={`tel:${d.insurance.phone.replace(/\s/g, '')}`} aria-label={`Llamar al ${d.insurance.phone}`}>
                    <Icon name="call" size="md" />
                  </a>
                }
              />
            )}
          </FactList>
        ) : (
          <AddCard title="Añadid su seguro privado" text="Póliza, tarjeta y teléfono." onClick={() => setEditing(true)} />
        )}
      </Section>

      {/* De la casa (018): el mismo en todos los hijos; de él sale su calendario de vacunas. */}
      <Section kicker="Dónde vivís">
        <FactList label="Dónde vivís">
          <Fact label="Comunidad" value={homeLabel(child)} quiet={homeLabel(child) === 'Sin indicar'} />
          {homeOf(child).region === 'pais-vasco' && <Fact label="Territorio histórico" value={territoryLabel(homeOf(child).territory)} quiet={!homeOf(child).territory} />}
        </FactList>
      </Section>

      {editing && <FichaEditor onClose={() => setEditing(false)} />}
    </Screen>
  )
}

/** Copiar un número: un botón de icono al lado del valor. */
function CopyButton({ label, value, onCopy }: { label: string; value: string; onCopy: (v: string) => Promise<void> }) {
  return (
    <button className="icon-btn" aria-label={`Copiar ${label}`} onClick={() => void onCopy(value)}>
      <Icon name="content_copy" size="md" />
    </button>
  )
}

function FichaEditor({ onClose }: { onClose: () => void }) {
  const child = useChild()
  const { store } = useServices()
  const d = child.data
  // Etiquetas habituales donde viven (se pueden escribir otras).
  const suggestions = idLabels(homeOf(child).region)
  const [ids, setIds] = useState<IdValue[]>(d.ids.length ? d.ids : [{ label: suggestions[0], value: '' }])
  const [blood, setBlood] = useState(d.bloodType ?? '')
  const [sex, setSex] = useState(toSexChoice(d.sex))
  const { children } = useSiblings()
  const [home, setHome] = useState(inheritedHome([child]))
  const terrNow: Territory | '' = homeOf(child).territory ?? ''
  const [terr, setTerr] = useState<Territory | ''>(terrNow)
  const [ins, setIns] = useState({ company: d.insurance?.company ?? '', policy: d.insurance?.policy ?? '', memberNumber: d.insurance?.memberNumber ?? '', phone: d.insurance?.phone ?? '' })

  async function save() {
    const data: ChildData = {
      ...d,
      ids: ids.map((i) => ({ label: i.label.trim(), value: i.value.trim() })).filter((i) => i.label && i.value),
      sex: fromSexChoice(sex),
      bloodType: blood.trim() || undefined,
      insurance: ins.company || ins.policy || ins.memberNumber || ins.phone ? { ...d.insurance, company: ins.company.trim() || undefined, policy: ins.policy.trim() || undefined, memberNumber: ins.memberNumber.trim() || undefined, phone: ins.phone.trim() || undefined } : undefined,
    }
    await store.update<'child'>(child.id, { data })
    // Dónde vivís es de la casa, y lo escribe `saveHome` en todos (un cuaderno de antes, sin tocarlo, sigue sin valor,
    // que es Andalucía): si ha cambiado, o si algún hermano quedó con otro (dos móviles a la vez).
    const changed = home !== inheritedHome([child]) || (home === 'pais-vasco' && terr !== terrNow)
    const diverged = children.some((c) => c.data.vaccinePlan !== d.vaccinePlan || c.data.foralTerritory !== d.foralTerritory)
    if (changed || diverged) await saveHome(store, home, home === 'pais-vasco' ? terr || null : null)
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title="Editar ficha" full footer={<button className="btn btn--primary btn--block" onClick={() => void save()}>Guardar</button>}>
      <p className="section__kicker">Identificación</p>
      {ids.map((id, i) => (
        <div key={i} className="id-edit">
          <div style={{ flex: 1 }}>
            <input className="input id-edit__label" list="id-labels" value={id.label} onChange={(e) => setIds(ids.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label="Qué número es" />
            <input className="input mono" value={id.value} placeholder="Número" onChange={(e) => setIds(ids.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} aria-label="Número" />
          </div>
          <button type="button" className="icon-btn" aria-label="Quitar" onClick={() => setIds(ids.filter((_, j) => j !== i))}>
            <Icon name="delete" size="md" />
          </button>
        </div>
      ))}
      <datalist id="id-labels">
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <button type="button" className="link-btn" onClick={() => setIds([...ids, { label: suggestions.find((s) => !ids.some((i) => i.label === s || (isHealthCard(s) && isHealthCard(i.label)))) ?? '', value: '' }])}>
        + Otro número
      </button>

      <p className="section__kicker" style={{ marginTop: 24 }}>
        Salud
      </p>
      <SexChips label="Sexo" value={sex} onChange={setSex} unborn={d.born === false} />
      <TextField label="Grupo sanguíneo" value={blood} onChange={setBlood} placeholder="Si lo sabéis" />

      <p className="section__kicker" style={{ marginTop: 24 }}>
        Seguro médico privado
      </p>
      <TextField label="Compañía" value={ins.company} onChange={(company) => setIns({ ...ins, company })} placeholder="Si tenéis seguro privado" />
      <div className="field-row">
        <TextField label="Nº de póliza" value={ins.policy} onChange={(policy) => setIns({ ...ins, policy })} />
        <TextField label="Nº de tarjeta" value={ins.memberNumber} onChange={(memberNumber) => setIns({ ...ins, memberNumber })} />
      </div>
      <TextField label="Teléfono de atención" value={ins.phone} onChange={(phone) => setIns({ ...ins, phone })} inputMode="tel" />

      <p className="section__kicker" style={{ marginTop: 24 }}>
        Dónde vivís
      </p>
      <HomeField label="Comunidad" value={home} onChange={setHome} hint={children.length > 1 ? 'Para todos vuestros hijos.' : undefined} territory={terr} onTerritory={setTerr} />
    </Sheet>
  )
}

function territoryLabel(t: Territory | null): string {
  return t ? TERRITORY_NAMES[t] : 'Sin indicar'
}
