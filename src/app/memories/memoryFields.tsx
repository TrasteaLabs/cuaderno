import { Icon } from '../../ui/icons/Icon'
import { useRef, useState } from 'react'
import { useLive } from '../services'
import { useChild } from '../child'
import { Fold, TextField } from '../../ui/fields'
import { OptionSheet, PickRow } from '../../ui/picker'

export { Fold }
import { Photo, useFiles } from '../../ui/photos'
import { knownPeople, knownPlaces, MEMORY_TYPES } from '../../domain/memories'
import { schoolNames } from '../../domain/contacts'
import type { Geo, IsoDate, MemoryFields } from '../../domain/types'
import { captionFacts, captionText } from '../../domain/memoryDraft'
import { redactFicha } from '../../assistant/ficha'
import { useSecretValues } from '../assistant/useSecretValues'
import { AiMark } from '../assistant/AiMark'
import { MemoryDraft } from './MemoryDraft'
import { currentGeo } from '../../native/location'
import { placeName } from '../../native/place'
import { isVisual } from '../../store/media'

/** Quién apunta desde este móvil: se elige una vez y se recuerda (D32). */
export function AuthorPicker({ value, onChange, compact = false }: { value: string | null; onChange: (v: string) => void; compact?: boolean }) {
  const [other, setOther] = useState(false)
  const [text, setText] = useState('')
  const options = ['Mamá', 'Papá']
  const custom = value && !options.includes(value) ? value : null
  return (
    <div className={compact ? 'author-pick author-pick--compact' : 'author-pick'}>
      <div className="chips" role="group" aria-label="Quién lo apunta">
        {[...options, ...(custom ? [custom] : [])].map((o) => (
          <button key={o} type="button" className="chip" aria-pressed={value === o} onClick={() => onChange(o)}>
            {o}
          </button>
        ))}
        <button type="button" className="chip" aria-pressed={other} onClick={() => setOther((x) => !x)}>
          Otra persona
        </button>
      </div>
      {other && (
        <div className="author-pick__other">
          <TextField label="Nombre" value={text} onChange={setText} placeholder="Abuela Carmen" />
          <button
            type="button"
            className="btn btn--secondary"
            disabled={!text.trim()}
            onClick={() => {
              onChange(text.trim())
              setOther(false)
            }}
          >
            Usar
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * «Con quién» (D49): una hoja con las personas de otros recuerdos, de las más repetidas a las menos, y
 * un campo para añadir a alguien nuevo. Se marcan varias y se cierra con «Listo».
 */
function PeopleSheet({ open, onClose, value, onChange }: { open: boolean; onClose: () => void; value: string[]; onChange: (v: string[]) => void }) {
  const child = useChild()
  const { data: known } = useLive(async ({ store }) => knownPeople(await store.list({ types: MEMORY_TYPES, childId: child.id })), [child.id], MEMORY_TYPES)
  const [text, setText] = useState('')
  const options = [...new Set([...(known ?? []), 'Papá', 'Mamá', ...value])].map((p) => ({ value: p, label: p }))
  const add = () => {
    const t = text.trim()
    if (t && !value.includes(t)) onChange([...value, t])
    setText('')
  }
  return (
    <OptionSheet
      open={open}
      onClose={onClose}
      title="Con quién"
      multiple
      options={options}
      value={value}
      onChange={(p) => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p])}
      after={
        <div className="author-pick__other picker__add">
          <TextField
            label="Añadir a alguien"
            value={text}
            onChange={setText}
            placeholder="Tía Marta"
            autoCapitalize="words"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
          />
          <button type="button" className="btn btn--secondary" disabled={!text.trim()} onClick={add}>
            Añadir
          </button>
        </div>
      }
    />
  )
}

/** Lo que hace falta saber del recuerdo para proponer un pie (007 P1): su tipo y su fecha. Sin él, no hay botones. */
export interface MemoryEntryInfo {
  type: 'note' | 'milestone'
  date: IsoDate
}
type CaptionData = MemoryFields & { title?: string; text?: string; files: string[] }

/**
 * Pie de cada foto (también es su texto alternativo para TalkBack). Con el asistente encendido y el recuerdo no privado,
 * cada foto tiene «Proponer un pie» (007 P1): un solo bloque abierto a la vez y, tras «Usar», la marca de IA bajo su campo
 * mientras el texto sea el de la propuesta. La marca vive aquí, en el formulario: nunca en el registro.
 */
function CaptionsField({ files, value, onChange, entry, data }: { files: string[]; value: Record<string, string>; onChange: (v: Record<string, string>) => void; entry?: MemoryEntryInfo; data?: CaptionData }) {
  const { data: loaded } = useFiles(files)
  const child = useChild()
  const [openId, setOpenId] = useState<string | null>(null)
  const [used, setUsed] = useState<Record<string, string>>({})
  const rows = useRef(new Map<string, HTMLElement | null>())
  const secret = useSecretValues()
  const visuals = (loaded ?? []).filter(isVisual)
  if (!visuals.length) return null
  const canDraft = !!entry && !!data && !data.private && !!secret
  return (
    <div className="captions">
      {visuals.map((f, i) => {
        const facts = canDraft ? captionFacts({ name: child.data.name, birth: child.data.birthDate, type: entry.type, date: entry.date, data, fileId: f.id }) : null
        const text = facts ? redactFicha(captionText(facts), secret!) : null
        const current = value[f.id] ?? ''
        return (
          <div key={f.id} className="captions__item" ref={(el) => void rows.current.set(f.id, el)}>
            <div className="captions__row">
              <Photo file={f} className="captions__thumb" />
              <TextField label={`Pie de la ${visuals.length > 1 ? `foto ${i + 1}` : 'foto'}`} value={current} onChange={(t) => onChange({ ...value, [f.id]: t })} placeholder="Qué se ve, dónde estabais…" />
            </div>
            {used[f.id] !== undefined && used[f.id] === current && <AiMark />}
            {canDraft && (
              <MemoryDraft
                kind="caption"
                text={text}
                value={current}
                open={openId === f.id}
                onOpen={() => setOpenId(f.id)}
                onClose={() => setOpenId((id) => (id === f.id ? null : id))}
                onUse={(t) => {
                  onChange({ ...value, [f.id]: t })
                  setUsed((u) => ({ ...u, [f.id]: t }))
                  rows.current.get(f.id)?.querySelector('input')?.focus()
                }}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

/**
 * «Dónde» con el botón de ubicación (U4-01): toma dónde estáis ahora (la precisa) y pone el nombre del
 * sitio, que se puede cambiar. Aunque no se toque, al guardar un recuerdo de hoy se guarda igual (D35).
 */
const PLACE_TYPES = [...MEMORY_TYPES, 'contact' as const]

function PlaceField({ place, geo, setData }: { place: string; geo: Geo | null; setData: (p: Partial<MemoryFields>) => void }) {
  const child = useChild()
  const [state, setState] = useState<'idle' | 'busy' | 'fail'>('idle')
  // Los sitios de otras veces, con un toque (D49), y la escuela guardada, para las incidencias.
  const { data: known } = useLive(
    async ({ store }) => knownPlaces(await store.list({ types: MEMORY_TYPES, childId: child.id }), schoolNames(await store.list<'contact'>({ types: ['contact'] }))),
    [child.id],
    PLACE_TYPES,
  )
  const recent = (known ?? []).filter((p) => p.toLocaleLowerCase('es') !== place.trim().toLocaleLowerCase('es')).slice(0, 5)
  async function here() {
    setState('busy')
    const g = await currentGeo()
    if (!g) return setState('fail')
    const name = await placeName(g)
    setData({ geo: g, ...(name ? { place: name } : {}) })
    setState('idle')
  }
  return (
    <div className="field">
      {/* El pliegue ya se llama «Dónde»: la etiqueta, solo para TalkBack. */}
      <label className="visually-hidden" htmlFor="place-input">
        Dónde
      </label>
      <div className="place-field">
        <input id="place-input" className="input" value={place} onChange={(e) => setData({ place: e.target.value })} placeholder="Casa de los abuelos, la playa de…" />
        <button type="button" className="icon-btn place-field__here" onClick={() => void here()} disabled={state === 'busy'} aria-label="Usar dónde estoy ahora">
          {state === 'busy' ? <Icon name="progress_activity" size="lg" className="spin" /> : <Icon name="my_location" size="lg" />}
        </button>
      </div>
      {state === 'fail' ? (
        <span className="field__hint">No se ha podido saber dónde estáis. Revisad que la ubicación del móvil está encendida.</span>
      ) : geo ? (
        <span className="field__hint place-field__saved">
          <Icon name="location_on" size="sm" /> Con su ubicación ·{' '}
          <button type="button" className="link-btn" onClick={() => setData({ geo: null })}>
            Quitarla
          </button>
        </span>
      ) : null}
      {recent.length > 0 && (
        <div className="place-field__recent" role="group" aria-label="Sitios de otras veces">
          <span className="field__hint">Otras veces</span>
          <div className="chips">
            {recent.map((p) => (
              <button key={p} type="button" className="chip chip--sm" onClick={() => setData({ place: p, ...(geo ? { geo: null } : {}) })}>
                {p}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Los pies tras recortar una foto (el suyo pasa a la nueva) o quitarla (se va con ella). Al añadir, nada: no cambian. */
export function captionsAfter(data: { files: string[]; captions?: Record<string, string> }, files: string[], replaced?: { from: string; to: string }): Pick<MemoryFields, 'captions'> {
  if (!data.captions || (!replaced && files.length >= data.files.length)) return {}
  const kept = Object.entries(data.captions).map(([id, t]) => [id === replaced?.from ? replaced.to : id, t] as const)
  return { captions: Object.fromEntries(kept.filter(([id]) => files.includes(id))) }
}

/** Los campos comunes, en una superficie: con quién (en una hoja), dónde y el pie de cada foto. */
export function MemoryExtras({ data, setData, entry }: { data: CaptionData; setData: (p: Partial<MemoryFields>) => void; entry?: MemoryEntryInfo }) {
  const people = data.people ?? []
  const captions = data.captions ?? {}
  const withCaption = data.files.filter((id) => captions[id]).length
  const [peopleOpen, setPeopleOpen] = useState(false)
  return (
    <div className="folds">
      <PickRow title="Con quién" summary={people.length ? people.join(', ') : undefined} onOpen={() => setPeopleOpen(true)} />
      <PeopleSheet open={peopleOpen} onClose={() => setPeopleOpen(false)} value={people} onChange={(v) => setData({ people: v })} />
      <Fold title="Dónde" summary={data.place || (data.geo ? 'Con su ubicación' : undefined)} open={!!data.place}>
        <PlaceField place={data.place ?? ''} geo={data.geo ?? null} setData={setData} />
      </Fold>
      {data.files.length > 0 && (
        <Fold title="Pie de cada foto" summary={withCaption ? `${withCaption} con pie` : undefined}>
          <CaptionsField files={data.files} value={captions} onChange={(v) => setData({ captions: v })} entry={entry} data={data} />
        </Fold>
      )}
    </div>
  )
}
