import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useServices } from '../services'
import { ConnectForm, EXIT_LABEL, syncProblem, useSyncStatus } from '../settings/SyncScreen'
import { META_PASSPHRASE } from '../../store/backup/backup'
import { ChoiceChips, DateField, NumberField, TextField, TimeField } from '../../ui/fields'
import { AttachmentsEditor, IMPORTING_TEXT, isImporting } from '../../ui/photos'
import { birthMeasureError, saveBirth, type BirthForm } from './birth'
import { fromSexChoice, SexChips, type SexChoice } from '../SexChips'
import { listChildren, META_ACTIVE_CHILD } from '../child'
import { HomeField } from '../HomeField'
import { inheritedHome, inheritedTerritory, type PlanId, type Territory } from '../../domain/region'
import { RestoreSheet } from '../settings/BackupScreen'
import { useFeedback } from '../../ui/feedback'
import { today } from '../../domain/dates'
import { openPicker } from '../../ui/filePicker'

/**
 * Primer arranque. En un móvil nuevo de la familia (un iPhone con la web, D39) lo normal es traer su
 * cuaderno de Drive; si no, se crea el perfil (solo el nombre y la fecha son obligatorios).
 */
export function Onboarding() {
  const { sync } = useServices()
  const status = useSyncStatus()
  // En la web (el iPhone) se empieza por traerlo; en Android, por crearlo.
  const [mode, setMode] = useState<'new' | 'connect'>(Capacitor.isNativePlatform() ? 'new' : 'connect')
  if (sync && status?.backend) return <Arriving />
  if (sync && status && mode === 'connect') {
    return (
      <div className="screen onboarding" data-root="false">
        <div className="screen__body">
          <p className="onboarding__kicker">Cuaderno</p>
          <h1 className="onboarding__title">Traer su cuaderno</h1>
          <ConnectForm sync={sync} status={status} firstRun />
          <button className="link-btn onboarding__switch" onClick={() => setMode('new')}>
            Empezar un cuaderno nuevo en este móvil
          </button>
        </div>
      </div>
    )
  }
  return <NewNotebook onConnect={sync ? () => setMode('connect') : undefined} />
}

/** Conectado, a la espera de que llegue su ficha desde Drive. */
function Arriving() {
  const { sync, store } = useServices()
  const status = useSyncStatus()
  const err = status?.error
  const wrongPass = err?.code === 'clave' || err?.code === 'frase'
  const first = err ? syncProblem(err).exits[0] : undefined
  // Conectado y ya sincronizado, sin ningún niño en la carpeta.
  const empty = !err && !status?.running && !!status?.lastAt
  // Aún no hay cuaderno en este móvil: volver atrás no pierde nada, y la frase se vuelve a pedir.
  const back = async () => {
    if (wrongPass) await store.setMeta(META_PASSPHRASE, null)
    await sync?.disconnect()
  }
  return (
    <div className="screen onboarding" data-root="false">
      <div className="screen__body">
        <p className="onboarding__kicker">Cuaderno</p>
        <h1 className="onboarding__title">{err || empty ? 'No ha llegado su cuaderno' : 'Trayendo su cuaderno…'}</h1>
        {!empty && (
          <p className="page-subtitle" role={err ? 'alert' : 'status'}>
            {/* En el alta no hay «Copia de seguridad» todavía: la frase se corrige con el botón de abajo. */}
            {err ? `${syncProblem(err).title}. ${wrongPass ? 'Poned la del otro móvil.' : syncProblem(err).help}` : (status?.progress?.label ?? 'Buscando la carpeta en Drive…')}
            {!err && status?.progress && status.progress.total > 0 ? ` ${status.progress.done} de ${status.progress.total}` : ''}
          </p>
        )}
        {err &&
          (wrongPass ? (
            <button className="btn btn--primary btn--block" onClick={() => void back()}>
              Escribir otra frase de paso
            </button>
          ) : (
            <>
              {/* Aquí aún no hay cuaderno: otra cuenta es volver atrás, y nunca se crea una carpeta desde este móvil. */}
              {first === 'reconectar' || first === 'reintentar' ? (
                <button className="btn btn--primary btn--block" onClick={() => void (first === 'reconectar' ? sync?.connect().catch(() => undefined) : sync?.sync())}>
                  {EXIT_LABEL[first]}
                </button>
              ) : null}
              <button className={first === 'otra-cuenta' ? 'btn btn--primary btn--block' : 'link-btn onboarding__switch'} onClick={() => void back()}>
                {first === 'otra-cuenta' ? EXIT_LABEL[first] : 'Volver atrás'}
              </button>
            </>
          ))}
        {empty && (
          <>
            <p className="muted">Aún no hay ningún cuaderno en Drive. Conectad primero el móvil que lo tiene.</p>
            <button className="link-btn onboarding__switch" onClick={() => void back()}>
              Volver atrás
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function NewNotebook({ onConnect }: { onConnect?: () => void }) {
  return (
    <div className="screen onboarding" data-root="false">
      <div className="screen__body">
        <p className="onboarding__kicker">Cuaderno</p>
        <h1 className="onboarding__title">Empecemos su cuaderno</h1>
        <p className="page-subtitle">Lo que apuntéis se guarda en este móvil.</p>
        <ChildForm submit="Crear el cuaderno" />
        {onConnect && (
          <button className="link-btn onboarding__switch" onClick={onConnect}>
            ¿Ya tenéis su cuaderno en otro móvil? Traerlo de Drive
          </button>
        )}
        <FromBackup />
      </div>
    </div>
  )
}

/**
 * Traer el cuaderno de una copia cifrada sin crear antes un niño (la mudanza desde la app antigua, 022): la app
 * nueva no ve la carpeta de Drive de la antigua, pero sí su copia. Al llegar el niño, la app pasa sola a Hoy.
 */
function FromBackup() {
  const { toast } = useFeedback()
  const pick = useRef<HTMLInputElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const [file, setFile] = useState<File | null>(null)
  // Al volver del selector del sistema (WebView de Android) el foco puede quedar en <body>: la hoja lo devuelve aquí.
  const close = () => {
    setFile(null)
    back.current?.focus()
  }
  return (
    <>
      <button ref={back} className="link-btn onboarding__switch" onClick={() => openPicker(pick.current)}>
        ¿Tenéis una copia de su cuaderno? Traerla
      </button>
      <input
        ref={pick}
        type="file"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) setFile(f)
        }}
      />
      {file && (
        <RestoreSheet
          file={file}
          defaultPass=""
          onClose={close}
          onDone={(msg) => {
            close()
            toast(msg)
          }}
        />
      )}
    </>
  )
}

/**
 * Los datos de un niño nuevo (o de dos gemelos o mellizos, 017): nombre, si ha nacido, niña/niño/sin decirlo y la
 * fecha; nacido, la hora, una foto y, si se quiere, los datos al nacer. Lo usan el primer arranque y «Añadir otro
 * hijo» (`AddChildScreen`). Con gemelos, el segundo lleva su nombre y su sexo; la fecha y la hora son las mismas, y
 * la foto y las medidas al nacer de cada uno se ponen después en su perfil.
 *
 * Crea los `child`. Sin `onCreated` (el primer arranque), deja abierto el primero en este móvil antes de escribirlos:
 * así quien relee al llegar el niño nuevo ya lo encuentra. Con `onCreated`, recibe sus ids y decide él. `room`: cuántos
 * caben aún en el cuaderno (`MAX_CHILDREN`). `onDirty` dice si ya hay algo puesto, para preguntar antes de salir.
 *
 * Dónde vivís (018): el primer arranque lo pregunta (se puede saltar: sin decirlo, el calendario común); un hijo
 * añadido hereda el de sus hermanos, leído del almacén al guardar.
 */
export function ChildForm({ submit, onCreated, onDirty, room = Infinity }: { submit: string; onCreated?: (ids: string[]) => void; onDirty?: (dirty: boolean) => void; room?: number }) {
  const { store } = useServices()
  const [name, setName] = useState('')
  const [twins, setTwins] = useState(false)
  const [name2, setName2] = useState('')
  const [born, setBorn] = useState<'si' | 'no' | null>(null)
  const [sex, setSex] = useState<SexChoice | null>(null)
  const [sex2, setSex2] = useState<SexChoice | null>(null)
  const [date, setDate] = useState('')
  const [birth, setBirth] = useState<Omit<BirthForm, 'date'>>({ time: '', weight: '', length: '', head: '', place: '', photo: [] })
  const [showBirth, setShowBirth] = useState(false)
  const [home, setHome] = useState<PlanId | ''>('')
  const [terr, setTerr] = useState<Territory | ''>('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (p: Partial<typeof birth>) => setBirth((b) => ({ ...b, ...p }))
  // Lo ya escrito si algo falla a medias: al reintentar no se crean otra vez los niños (ni su parto dos veces).
  const written = useRef<{ ids: string[]; births: Set<string> } | null>(null)

  const dirty = twins || born !== null || sex !== null || [name, name2, date, birth.time, birth.weight, birth.length, birth.head, birth.place].some((v) => v.trim() !== '') || birth.photo.length > 0
  useEffect(() => onDirty?.(dirty), [onDirty, dirty])

  const full = room < (twins ? 2 : 1)
  const future = born === 'si' && date > today()
  const valid = name.trim() !== '' && born !== null && sex !== null && /^\d{4}-\d{2}-\d{2}$/.test(date) && !future && (!twins || (name2.trim() !== '' && sex2 !== null))

  async function create() {
    if (!valid || saving || full || !sex) return
    const wrong = born !== 'si' || twins ? null : isImporting() ? IMPORTING_TEXT : birthMeasureError(birth)
    setError(wrong)
    if (wrong) return
    setSaving(true)
    try {
      const kids = [{ id: crypto.randomUUID(), name, sex }, ...(twins && sex2 ? [{ id: crypto.randomUUID(), name: name2, sex: sex2 }] : [])]
      if (!written.current) {
        const siblings = onCreated ? await listChildren(store) : []
        const plan: PlanId = onCreated ? inheritedHome(siblings) : home || 'comun'
        // El territorio histórico (019), solo en el País Vasco: el elegido o el de sus hermanos.
        const foral = plan !== 'pais-vasco' ? undefined : onCreated ? inheritedTerritory(siblings) : terr || undefined
        if (!onCreated) await store.setMeta(META_ACTIVE_CHILD, kids[0].id)
        await store.batch(async (tx) => {
          for (const k of kids) {
            const photo = born === 'si' && !twins ? (birth.photo[0] ?? null) : null
            await store.create(
              {
                id: k.id,
                type: 'child',
                childId: k.id,
                date,
                data: { name: k.name.trim(), sex: fromSexChoice(k.sex), born: born === 'si', birthDate: date, ids: [], vaccinePlan: plan, ...(foral ? { foralTerritory: foral } : {}), photoFileId: photo },
              },
              tx,
            )
          }
        }, ['child'])
        written.current = { ids: kids.map((k) => k.id), births: new Set() }
      }
      const { ids, births } = written.current
      if (born === 'si') {
        // Con gemelos, la foto y las medidas al nacer son de uno solo: se ponen después en el perfil de cada uno.
        const form = twins ? { ...birth, weight: '', length: '', head: '', place: '', photo: [] } : birth
        for (const id of ids) {
          if (births.has(id)) continue
          const child = await store.get<'child'>(id)
          if (child) await saveBirth(store, child, { ...form, date })
          births.add(id)
        }
      }
      onCreated?.(ids)
    } catch (e) {
      console.error(e)
      setError('No se ha guardado.')
      setSaving(false)
    }
  }

  // Lleno (`MAX_CHILDREN`): solo se dice, sin un formulario que no se puede enviar.
  if (room <= 0)
    return (
      <p className="muted" role="note">
        El cuaderno ya tiene el máximo de hijos.
      </p>
    )

  return (
    <>
      <TextField label="¿Cómo se llama?" value={name} onChange={setName} autoComplete="off" autoCapitalize="words" placeholder="Nombre" />
      <ChoiceChips
        label="¿Ha nacido ya?"
        options={[
          { value: 'no', label: 'Todavía no' },
          { value: 'si', label: 'Sí' },
        ]}
        value={born}
        onChange={setBorn}
      />

      {born !== null && <SexChips value={sex} onChange={setSex} unborn={born === 'no'} />}

      {born !== null && (
        <ChoiceChips
          label={born === 'no' ? '¿Esperáis gemelos o mellizos?' : '¿Son gemelos o mellizos?'}
          options={[
            { value: 'no', label: 'No' },
            { value: 'si', label: 'Sí, dos' },
          ]}
          value={twins ? 'si' : 'no'}
          onChange={(v) => setTwins(v === 'si')}
        />
      )}

      {twins && born !== null && (
        <div className="onboarding__birth">
          <TextField label={born === 'no' ? '¿Cómo se llama el otro bebé?' : '¿Cómo se llama el otro?'} value={name2} onChange={setName2} autoComplete="off" autoCapitalize="words" placeholder="Nombre" />
          <SexChips value={sex2} onChange={setSex2} unborn={born === 'no'} label="¿Y es niña o niño?" />
        </div>
      )}

      {born === 'no' && <DateField label="Fecha prevista de parto" value={date} onChange={setDate} />}

      {born === 'si' && (
        <>
          <div className="field-row">
            <DateField label="Fecha de nacimiento" value={date} onChange={setDate} max={today()} hint={future ? 'Aún no ha llegado' : undefined} />
            <TimeField label="Hora (opcional)" value={birth.time} onChange={(time) => set({ time })} />
          </div>
          {/* Con gemelos, la foto y los datos al nacer de cada uno van después en su perfil. */}
          {!twins && (
            <>
              <AttachmentsEditor label="Una foto suya (opcional)" value={birth.photo} onChange={(ids) => set({ photo: ids.slice(-1) })} />
              {!showBirth ? (
                <button className="link-btn" onClick={() => setShowBirth(true)}>
                  + Añadir datos del nacimiento (peso, longitud…)
                </button>
              ) : (
                <BirthFields value={birth} set={set} />
              )}
            </>
          )}
        </>
      )}

      {!onCreated && born !== null && <HomeField label="¿Dónde vivís? (opcional)" value={home} onChange={setHome} hint="Vacunas, ayudas y trámites." territory={terr} onTerritory={setTerr} />}

      <div className="onboarding__gap" />
      {full && room > 0 && (
        <p className="muted" role="note">
          Solo se puede añadir uno más.
        </p>
      )}
      {error && (
        <p className="onboarding__error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn--primary btn--block" disabled={!valid || saving || full} onClick={() => void create()}>
        {submit}
      </button>
    </>
  )
}

export function BirthFields({ value, set }: { value: Omit<BirthForm, 'date'>; set: (p: Partial<Omit<BirthForm, 'date'>>) => void }) {
  return (
    <div className="onboarding__birth">
      <p className="section__kicker">Al nacer</p>
      <div className="field-row field-row--3">
        <NumberField label="Peso" unit="kg" value={value.weight} onChange={(weight) => set({ weight })} placeholder="3,25" />
        <NumberField label="Longitud" unit="cm" value={value.length} onChange={(length) => set({ length })} placeholder="49,5" />
        <NumberField label="P. craneal" unit="cm" value={value.head} onChange={(head) => set({ head })} placeholder="34" />
      </div>
      <TextField label="Lugar" value={value.place} onChange={(place) => set({ place })} placeholder="Hospital, ciudad…" />
    </div>
  )
}
