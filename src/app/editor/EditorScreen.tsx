import { Icon } from '../../ui/icons/Icon'
import { useEffect, useId, useRef, useState } from 'react'
import { useChild } from '../child'
import { useNav, useParams, useScreenActive } from '../router'
import { useServices } from '../services'
import { EmptyState, Screen } from '../../ui/Screen'
import { useFeedback } from '../../ui/feedback'
import { haptic } from '../../native/haptics'
import type { DataByType, Entry, RecordType } from '../../domain/types'
import { draftFromEntry, newDraft, type Draft } from './drafts'
import { GoneError, saveDraft, validate } from './save'
import { useAskBeforeLeaving } from '../leaving'
import { attachGeo } from '../memories/geo'
import { purgeUnusedIn } from '../storage/storage'
import { to } from '../../domain/paths'
import { moduleOf } from '../types/registry'
import { onSaved, takeDraft } from './handoff'
import { IMPORTING_TEXT, isImporting, isRecording } from '../../ui/photos'

/**
 * Crear (`/nuevo/:type`) o editar (`/editar/:id`) un registro. Con `?propuesta=<clave>` (006 P4, «Corregir» en la
 * tarjeta de apuntar), el borrador inicial es el de esa fila (`handoff.ts`) y, al guardar con el guardado de siempre,
 * se avisa a la tarjeta. Sin borrador para esa clave, abre vacío como siempre.
 */
export function EditorScreen() {
  const params = useParams()
  const child = useChild()
  const nav = useNav()
  const { store, files } = useServices()
  const { toast } = useFeedback()
  const [state, setState] = useState<{ draft: Draft; existing: Entry | null; children: Entry[]; initial: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [missing, setMissing] = useState(false)
  const active = useScreenActive()
  const formId = useId()
  const saveBusy = useRef(false)
  const stateRef = useRef(state)
  stateRef.current = state
  // El borrador de «Corregir» se recoge una sola vez: en una ref, para que el doble efecto de StrictMode no lo pierda.
  const handed = useRef<Draft | null | undefined>(undefined)

  // Al salir (guardado o descartado), lo elegido aquí que no ha quedado en ningún registro se borra ya:
  // fotos de un formulario descartado o quitadas al editar (D36).
  useEffect(
    () => () => {
      const s = stateRef.current
      if (s) void purgeUnusedIn(store, files, [JSON.parse(s.initial), s.draft]).catch((e) => console.error(e))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al salir de la pantalla; lo último se lee por stateRef
    [],
  )

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (params.id) {
        const existing = await store.get(params.id)
        // Borrado (aquí o en el otro móvil) o inexistente: guardarlo conservaría la lápida y lo escrito se perdería.
        if (!existing || existing.deletedAt) {
          if (!cancelled) setMissing(true)
          return
        }
        const children = await store.list({ parentId: existing.id })
        const draft = draftFromEntry(existing, children)
        if (!cancelled) setState({ draft, existing, children, initial: JSON.stringify(draft) })
      } else {
        // Lo que se rellena solo (la firma en los recuerdos, el médico de la última visita) lo dice su tipo.
        if (handed.current === undefined) handed.current = params.propuesta ? takeDraft(params.propuesta) : null
        const fresh = handed.current?.type === params.type ? structuredClone(handed.current) : newDraft(params.type as RecordType, params, child)
        const enrich = moduleOf(fresh.type).editor?.enrich
        const draft = enrich ? await enrich(fresh, { store, child, existing: null }) : fresh
        if (!cancelled) setState({ draft, existing: null, children: [], initial: JSON.stringify(draft) })
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- el borrador se monta al cambiar de registro o de tipo, no con cada cambio de la niña, del almacén o de los parámetros
  }, [params.id, params.type])

  const dirty = !!state && JSON.stringify(state.draft) !== state.initial
  // Evita perder lo escrito por un «atrás» accidental.
  useAskBeforeLeaving(dirty && !saving, active)

  if (missing) return <Screen title=""><EmptyState icon={<Icon name="link_off" size="xl" />} title="Este registro ya no existe" /></Screen>
  // Mientras se arma el borrador (lee el almacén): su título y la forma de los campos, no una hoja vacía que se llena a
  // mitad de subir (014, inventario).
  if (!state) return editorSkeleton(params.id ? 'Editar' : provisionalTitle(params, child))
  const { draft } = state
  const editor = moduleOf(draft.type).editor
  if (!editor) return <Screen title="No editable">Este tipo de registro no se puede editar aquí.</Screen>
  const { Form } = editor

  const setDraft = (patch: Partial<Draft>) => setState((s) => (s ? { ...s, draft: { ...s.draft, ...patch } } : s))
  const setData = (patch: Partial<DataByType[RecordType]>) => setState((s) => (s ? { ...s, draft: { ...s.draft, data: { ...s.draft.data, ...patch } as never } } : s))

  async function save() {
    if (!state || saving || saveBusy.current) return
    // Se mira el almacén antes de guardar: un segundo toque entretanto no guarda dos veces.
    saveBusy.current = true
    try {
      await write(state)
    } finally {
      saveBusy.current = false
    }
  }

  async function write(state: NonNullable<typeof stateRef.current>) {
    // Con un vídeo a medio preparar se guardaría sin él, y parecería que no se ha subido.
    if (isRecording()) return setError('Parad la grabación antes de guardar.')
    if (isImporting()) return setError(IMPORTING_TEXT)
    // Lo mínimo, y lo que su tipo compruebe con el almacén (que un sueño no choque con otro).
    let draft = state.draft
    let existing = state.existing
    try {
      const joined = existing ? null : await editor?.merge?.(draft, { store, child, existing })
      if (joined) ({ draft, existing } = joined)
      let err = validate(draft)
      if (!err && editor?.check) err = await editor.check(draft, { store, child, existing })
      setError(err)
      if (err) return
      setSaving(true)
      const id = await saveDraft(store, child, draft, existing, state.children)
      // Dónde se hizo (D35), en segundo plano: guardar no espera a la ubicación. Si se ha unido a uno de antes, no es de hoy.
      void attachGeo(store, id, draft, !existing)
      editor?.afterSave?.({ store, child })
      // Solo si abrió con el borrador de la fila: con la clave ya usada (volver con «adelante») abre vacío y no avisa.
      if (!state.existing && params.propuesta && handed.current) onSaved(params.propuesta, id)
      haptic()
      nav.back()
      if (!state.existing) {
        toast('Guardado', { label: 'Ver', opens: true, run: () => nav.push(to.entry(id)) })
      }
    } catch (e) {
      console.error(e)
      setError(
        e instanceof GoneError
          ? 'Se ha borrado en el otro móvil mientras lo editabais, así que no se ha guardado encima. Lo escrito sigue aquí: copiad lo que queráis conservar y apuntadlo de nuevo.'
          : 'No se ha podido guardar. Probad otra vez.',
      )
      setSaving(false)
    }
  }

  const title = state.existing ? 'Editar' : editor.title(draft, params)

  return (
    <Screen
      title={title}
      actions={
        // Un solo «Guardar» (014): el de la barra, que va pegada arriba y se ve siempre, también con el teclado abierto.
        // Es el botón del formulario (`form`), así que Intro en un campo también guarda.
        <button type="submit" form={formId} className="btn btn--primary topbar__save" disabled={saving}>
          Guardar
        </button>
      }
    >
      <form
        id={formId}
        className="editor"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Form draft={draft} setData={setData} setDraft={setDraft} child={child} existing={state.existing} />
        {error && (
          <p className="field__error editor__error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Screen>
  )
}

/** El título de un formulario nuevo antes de tener su borrador (el mismo que tendrá: sale del tipo y los parámetros). */
function provisionalTitle(params: Record<string, string>, child: Entry<'child'>): string {
  try {
    const editor = moduleOf(params.type as RecordType).editor
    return editor ? editor.title(newDraft(params.type as RecordType, params, child), params) : ''
  } catch {
    return ''
  }
}

/** Devuelve la misma <Screen> que el formulario (no un componente aparte): al llegar el borrador, React conserva la
 * barra con su título en vez de montarla de nuevo. */
function editorSkeleton(title: string) {
  return (
    <Screen title={title}>
      <div className="editor editor--skeleton" role="status" aria-busy="true" aria-label="Abriendo">
        {[0, 1, 2].map((i) => (
          <div key={i} className="field" aria-hidden="true">
            <span className="skeleton editor__skel-label" />
            <span className="skeleton editor__skel-input" />
          </div>
        ))}
      </div>
    </Screen>
  )
}
