import { type FormProps, usePhotoDateSuggestion, WhenRow } from '../../editor/forms'
import { captionsAfter, MemoryExtras } from '../../memories/memoryFields'
import { useParams } from '../../router'
import { memoryView } from '../memoryView'
import type { TypeModule } from '../registry'
import { icon, withAuthor } from '../shared'
import { addMonths, formatLongDate, today } from '../../../domain/dates'
import { draftBase, entryDraft } from '../../../domain/draft'
import { gendered } from '../../../domain/gender'
import { isSealed } from '../../../domain/memories'
import { to } from '../../../domain/paths'
import type { MemoryFields } from '../../../domain/types'
import { noteSpec } from '../../../domain/types/note'
import { DateField, TextArea, TextField } from '../../../ui/fields'
import { AttachmentsEditor } from '../../../ui/photos'

/**
 * Momento o carta. Son recuerdos distintos (U3-03): el momento no se puede convertir en carta desde su
 * formulario; la carta tiene su propia entrada en «Apuntar».
 */
function NoteForm({ draft, setData, setDraft, child }: FormProps<'note'>) {
  const params = useParams()
  const { onFilesAdded, banner } = usePhotoDateSuggestion(draft, setDraft as never)

  if (draft.data.letter) return <LetterForm draft={draft} setData={setData} setDraft={setDraft} child={child} />

  // Título y texto directamente, sin sugerencias (U3-01).
  return (
    <>
      <TextField label="Título" className="input input--title" value={draft.data.title ?? ''} onChange={(title) => setData({ title })} placeholder="Su primer baño en la bañera grande…" />
      <TextArea label="¿Qué ha pasado?" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} placeholder="Contadlo con vuestras palabras" rows={4} />
      <AttachmentsEditor label="Fotos, vídeo y sonido" media autoRecord={params.audio === '1'} value={draft.data.files} onChange={(files, r) => setData({ files, ...captionsAfter(draft.data, files, r) })} onFilesAdded={onFilesAdded} />
      {banner}
      <WhenRow draft={draft} setDraft={setDraft as never} />
      <MemoryExtras data={draft.data} setData={setData as (p: Partial<MemoryFields>) => void} entry={{ type: draft.type, date: draft.date }} />
    </>
  )
}

/** Carta para ella: firmada, con una foto si se quiere y, si se quiere, cerrada hasta un día (D32). */
function LetterForm({ draft, setData, setDraft, child }: FormProps<'note'>) {
  const at18 = addMonths(child.data.birthDate, 18 * 12)
  const openOn = draft.data.openOn ?? null
  // Una carta ya abierta antes de su fecha, con otra fecha (o sin ella), deja de estarlo: vale lo que se elige ahora.
  const setOpenOn = (day: string | null) => setData({ openOn: day, ...(draft.data.openedEarly && day !== openOn ? { openedEarly: null } : {}) })
  const mode: 'ya' | '18' | 'otro' = !openOn ? 'ya' : openOn === at18 ? '18' : 'otro'
  return (
    <>
      <TextField label="Título (opcional)" className="input input--title" value={draft.data.title ?? ''} onChange={(title) => setData({ title })} placeholder="Para cuando seas mayor" />
      <TextArea label="La carta" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} placeholder={gendered('{Querida|Querido|Hola}…', child.data.sex)} rows={12} className="input input--letter" />
      <AttachmentsEditor label="Una foto (opcional)" value={draft.data.files} onChange={(files) => setData({ files })} />
      <div className="field">
        <span className="field__label">¿Cuándo puede leerla?</span>
        <div className="chips" role="radiogroup" aria-label="Cuándo puede leerla">
          <button type="button" className="chip" role="radio" aria-checked={mode === 'ya'} onClick={() => setOpenOn(null)}>
            Cuando quiera
          </button>
          <button type="button" className="chip" role="radio" aria-checked={mode === '18'} onClick={() => setOpenOn(at18)}>
            A sus 18 años
          </button>
          <button type="button" className="chip" role="radio" aria-checked={mode === 'otro'} onClick={() => setOpenOn(mode === 'otro' ? openOn : addMonths(today(), 12 * 5))}>
            Otro día
          </button>
        </div>
        {/* Una carta ya abierta conserva su fecha pasada: con `min` de hoy, el «Guardar» (de envío) no dejaría editarla (014). */}
        {mode === 'otro' && <DateField label="Se abre el" value={openOn ?? ''} onChange={(v) => setOpenOn(v || null)} min={openOn && openOn < today() ? undefined : today()} />}
        {openOn && <span className="field__hint">Hasta el {formatLongDate(openOn)} se verá el sobre, no el texto. Se puede abrir antes, con confirmación.</span>}
      </div>
      <WhenRow draft={draft} setDraft={setDraft as never} label="Escrita el" />
    </>
  )
}

export const noteModule: TypeModule<'note'> = {
  spec: noteSpec,
  icon,
  view: memoryView<'note'>({ editable: (e, day) => !isSealed(e, day) }),
  // Las cartas, destacadas y con su primera línea en letra de carta.
  timeline: { special: (e) => !!e.data.letter, letter: (e) => !!e.data.letter },
  capture: {
    photo: { icon: 'photo_camera', label: 'Foto o momento', tileLabel: 'Foto o mo­mento', cat: 'memory', target: () => to.create('note') },
    letter: { icon: 'mail', label: 'Una carta', sub: 'Para cuando crezca', cat: 'memory', target: () => to.create('note', { letter: true }) },
    voice: { icon: 'mic', label: 'Su voz', sub: 'Su risa, sus palabras', cat: 'memory', target: () => to.create('note', { audio: true }) },
  },
  editor: {
    Form: NoteForm,
    title: (d) => (d.data.letter ? 'Nueva carta' : 'Nuevo momento'),
    newDraft: (params) => ({
      ...draftBase('note', params, new Date()),
      data: {
        text: '',
        files: [],
        letter: params.letter === '1',
        title: params.birthday ? params.birthday === '1' ? 'Para tu primer año' : `Para tus ${params.birthday} años` : params.audio === '1' ? 'Su voz' : (params.title ?? ''),
      },
    }),
    draftFromEntry: entryDraft,
    enrich: withAuthor,
  },
}
