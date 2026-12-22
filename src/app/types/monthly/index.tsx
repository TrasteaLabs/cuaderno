import { Icon } from '../../../ui/icons/Icon'
import { useMemo, useRef, useState } from 'react'
import { redactFicha } from '../../../assistant/ficha'
import { useSecretValues } from '../../assistant/useSecretValues'
import { useAssistant } from '../../assistant/AssistantContext'
import { AiMark } from '../../assistant/AiMark'
import type { FormProps } from '../../editor/forms'
import { awaitPhoto } from '../../memories/cameraReturn'
import { CoverPicker } from '../../memories/CoverPicker'
import { MemoryDraft } from '../../memories/MemoryDraft'
import { useNav, useParams } from '../../router'
import { useLive } from '../../services'
import { memoryView } from '../memoryView'
import { joinTaken, slotFree } from '../onePhoto'
import type { TypeModule } from '../registry'
import { icon, withAuthor } from '../shared'
import { ageAt, monthBirthday } from '../../../domain/age'
import { formatLongDate, today } from '../../../domain/dates'
import { draftBase, entryDraft } from '../../../domain/draft'
import { monthLabel } from '../../../domain/memories'
import { monthChips, monthFacts, monthText } from '../../../domain/memoryDraft'
import { to } from '../../../domain/paths'
import { monthlySpec } from '../../../domain/types/monthly'
import type { Entry } from '../../../domain/types'
import { isVisual } from '../../../store/media'
import { JumpSheet } from '../../../ui/JumpSheet'
import { DateField, TextArea } from '../../../ui/fields'
import { AttachmentsEditor, useFiles } from '../../../ui/photos'

/**
 * «Redactar el mes» (007 P2): bajo el texto, con lo apuntado de ese mes (las funciones de sus pantallas, `monthFacts`) y la
 * marca de «Redactado por IA» mientras el texto sea el de la propuesta sin tocar (en estado del formulario: no va al registro).
 * Sin el asistente encendido o con la foto «Solo para nosotros», no existe y no carga nada.
 */
function MonthDraft({ child, month, text, setText }: { child: Entry<'child'>; month: number; text: string; setText: (t: string) => void }) {
  const { settings } = useAssistant()
  if (!settings?.enabled) return null
  return <MonthDraftBody child={child} month={month} text={text} setText={setText} />
}

function MonthDraftBody({ child, month, text, setText }: { child: Entry<'child'>; month: number; text: string; setText: (t: string) => void }) {
  const params = useParams()
  const [open, setOpen] = useState(false)
  const [used, setUsed] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const { data: lists } = useLive(
    async ({ store }) => {
      const childId = child.id
      return {
        measurements: await store.list<'measurement'>({ types: ['measurement'], childId, order: 'asc' }),
        vaccines: await store.list<'vaccine'>({ types: ['vaccine'], childId, order: 'asc' }),
        foodTries: await store.list<'food_try'>({ types: ['food_try'], childId, order: 'asc' }),
        words: await store.list<'word'>({ types: ['word'], childId, order: 'asc' }),
        memories: await store.list({ types: ['note', 'milestone', 'daily'], childId, order: 'asc' }),
      }
    },
    [child.id],
    ['measurement', 'vaccine', 'food_try', 'word', 'note', 'milestone', 'daily'],
  )
  const secret = useSecretValues()
  const draft = useMemo(() => {
    if (!lists || !secret) return null
    const facts = monthFacts({ child, month, selfId: params.id ?? null, ...lists, now: new Date() })
    return { text: facts.empty ? null : redactFicha(monthText(facts, child), secret), chips: monthChips(facts) }
  }, [lists, secret, child, month, params.id])
  // Hasta saber qué hay apuntado no se enseña nada: un «este mes aún no tiene nada» de mentira parpadearía.
  if (!draft) return null
  return (
    <div ref={box}>
      {used !== null && used === text && <AiMark />}
      <MemoryDraft
        kind="month"
        text={draft.text}
        chips={draft.chips}
        value={text}
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        onUse={(t) => {
          setText(t)
          setUsed(t)
          box.current?.parentElement?.querySelector('textarea')?.focus()
        }}
      />
    </div>
  )
}

function MonthlyForm({ draft, setData, setDraft, child }: FormProps<'monthly'>) {
  const nav = useNav()
  const params = useParams()
  const m = draft.data.month
  const birthday = monthBirthday(child.data.birthDate, m)
  // No se elige un mes que aún no ha llegado.
  const current = Math.max(0, ageAt(child.data.birthDate, today()).months)
  const { data: metas } = useFiles(draft.data.files)
  const visuals = (metas ?? []).filter(isVisual)
  const cover = draft.data.coverFileId && draft.data.files.includes(draft.data.coverFileId) ? draft.data.coverFileId : draft.data.files[0]
  const [jump, setJump] = useState(false)
  const [openedOn] = useState(draft.date)
  // Con algo escrito, el formulario se queda debajo y recibe la foto; si no, la cámara la guarda ella.
  const openCamera = () => {
    if (!draft.data.text?.trim() && draft.date === openedOn) return nav.replace(to.camera({ mes: m }))
    awaitPhoto((id) => setData({ files: [id] }))
    nav.push(to.camera({ mes: m, formulario: true }))
  }
  const { data: taken } = useLive(async ({ store }) => new Set((await store.list<'monthly'>({ types: ['monthly'], childId: child.id })).filter((e) => e.id !== params.id).map((e) => e.data.month)), [child.id, params.id], ['monthly'])
  return (
    <>
      <div className="stepper-field">
        <span className="field__label">Mes</span>
        <div className="stepper">
          <button type="button" className="icon-btn" aria-label="Mes anterior" disabled={m <= 0} onClick={() => setData({ month: m - 1 })}>
            <Icon name="remove" size="md" />
          </button>
          <button type="button" className="stepper__value" aria-haspopup="dialog" aria-label={`${m === 0 ? 'Primeros días' : `${m} ${m === 1 ? 'mes' : 'meses'}`}. Elegir otro mes`} onClick={() => setJump(true)}>
            {m === 0 ? 'Primeros días' : `${m} ${m === 1 ? 'mes' : 'meses'}`}
            <Icon name="expand_more" size="sm" />
          </button>
          <button type="button" className="icon-btn" aria-label="Mes siguiente" disabled={m >= current} onClick={() => setData({ month: m + 1 })}>
            <Icon name="add" size="md" />
          </button>
        </div>
        <span className="field__hint">{m === 0 ? `Nació el ${formatLongDate(child.data.birthDate)}` : `Cumple ${m} ${m === 1 ? 'mes' : 'meses'} el ${formatLongDate(birthday)}`}</span>
      </div>
      <JumpSheet
        open={jump}
        onClose={() => setJump(false)}
        title="Qué mes"
        value={m}
        items={Array.from({ length: Math.max(12, current + 1, m + 1) }, (_, n) => ({ value: n, label: String(n), name: n === 0 ? 'Primeros días' : `${n} ${n === 1 ? 'mes' : 'meses'}`, done: !!taken?.has(n), disabled: n > current }))}
        onPick={(month) => setData({ month })}
        legend="Con punto, los meses que ya tienen su foto."
      />
      {!params.id && m > 0 && draft.data.files.length === 0 && (
        <button type="button" className="btn btn--secondary btn--block monthly-camera" onClick={openCamera}>
          <Icon name="photo_camera" size="md" /> Hacerla con el encuadre del mes anterior
        </button>
      )}
      <AttachmentsEditor label="Foto del mes" value={draft.data.files} onChange={(files, r) => setData({ files, ...(r && r.from === cover ? { coverFileId: r.to } : {}) })} />
      {visuals.length > 1 && <CoverPicker files={visuals} cover={cover} onChange={(coverFileId) => setData({ coverFileId })} />}
      <DateField label="Fecha de la foto" value={draft.date} onChange={(date) => setDraft({ date })} />
      <TextArea label="Cómo está este mes (opcional)" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} placeholder="Lo que hace, lo que le gusta, cómo es ahora…" />
      {!draft.data.private && <MonthDraft child={child} month={m} text={draft.data.text ?? ''} setText={(text) => setData({ text })} />}
    </>
  )
}

export const monthlyModule: TypeModule<'monthly'> = {
  spec: monthlySpec,
  icon,
  view: memoryView<'monthly'>(),
  timeline: { special: () => true },
  capture: {
    monthly: {
      icon: 'photo_frame',
      label: 'Foto del mes',
      sub: (c) => (c.born ? monthlySub(c.ageMonths) : undefined),
      cat: 'memory',
      target: (c) => (c.born ? to.month(c.ageMonths) : to.create('monthly')),
    },
  },
  editor: {
    Form: MonthlyForm,
    title: () => 'Foto del mes',
    newDraft(params, child) {
      const base = draftBase('monthly', params, new Date())
      const months = params.month ? Number(params.month) : Math.max(0, ageAt(child.data.birthDate, base.date).months)
      // `file`: la foto elegida de la galería al ir a hacer la foto del mes (D47).
      return { ...base, data: { month: months, files: params.file ? [params.file] : [], text: '' } }
    },
    draftFromEntry: entryDraft,
    enrich: withAuthor,
    merge: joinTaken,
    check: (d, ctx) => slotFree(d, ctx, 'Ese mes ya tiene su foto.'),
  },
}

/** La foto del mes que toca, dicha como se dice: «recién nacida», «su primer mes», «sus 2 meses». */
function monthlySub(months: number): string {
  if (months === 0) return 'La de sus primeros días'
  const which = months === 1 ? 'su primer mes' : `sus ${monthLabel(months)}`
  return `La de ${which}, con el encuadre del mes anterior`
}
