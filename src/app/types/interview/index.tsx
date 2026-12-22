import { Icon } from '../../../ui/icons/Icon'
import { useLayoutEffect, useRef, useState } from 'react'
import { type FormProps, WhenRow } from '../../editor/forms'
import { memoryView } from '../memoryView'
import type { TypeModule } from '../registry'
import { icon, withAuthor } from '../shared'
import { draftBase, entryDraft } from '../../../domain/draft'
import { plural } from '../../../domain/plural'
import { interviewSpec } from '../../../domain/types/interview'
import { INTERVIEW_QUESTIONS } from '../../../content/memoryPrompts'
import { TextArea } from '../../../ui/fields'
import { AudioPlayer, Recorder, useFiles } from '../../../ui/photos'

/** Entrevista de cumpleaños: cada pregunta con su respuesta escrita o grabada (D32). */
function InterviewForm({ draft, setData, setDraft, child }: FormProps<'interview'>) {
  const age = draft.data.age
  const [recordingFor, setRecordingFor] = useState<string | null>(null)
  const answerOf = (id: string) => draft.data.answers.find((a) => a.questionId === id)
  // Las de ahora: una grabación acaba cuando ya se ha seguido escribiendo en otras.
  const answers = useRef(draft.data.answers)
  useLayoutEffect(() => {
    answers.current = draft.data.answers
  })
  const setAnswer = (id: string, patch: { text?: string; audioFileId?: string | null }) => {
    const rest = answers.current.filter((a) => a.questionId !== id)
    const next = { questionId: id, ...answers.current.find((a) => a.questionId === id), ...patch }
    setData({ answers: [...rest, next] })
  }
  const audioIds = draft.data.answers.map((a) => a.audioFileId).filter((x): x is string => !!x)
  const { data: audios } = useFiles(audioIds)
  return (
    <>
      <div className="stepper-field">
        <span className="field__label">Cumpleaños</span>
        <div className="stepper">
          <button type="button" className="icon-btn" aria-label="Un año menos" disabled={age <= 1} onClick={() => setData({ age: age - 1 })}>
            <Icon name="remove" size="md" />
          </button>
          <span className="stepper__value">{plural(age, 'año', 'años')}</span>
          <button type="button" className="icon-btn" aria-label="Un año más" onClick={() => setData({ age: age + 1 })}>
            <Icon name="add" size="md" />
          </button>
        </div>
      </div>
      <p className="quiet-note">{child.data.name} responde; vosotros escribís.</p>
      {INTERVIEW_QUESTIONS.map((q) => {
        const a = answerOf(q.id)
        const audio = a?.audioFileId ? audios?.find((f) => f.id === a.audioFileId) : null
        return (
          <div key={q.id} className="interview-field">
            <TextArea label={q.text} value={a?.text ?? ''} onChange={(text) => setAnswer(q.id, { text })} rows={2} />
            {audio ? (
              <div className="interview-field__audio">
                <AudioPlayer file={audio} label="su respuesta" />
                <button type="button" className="icon-btn" aria-label="Quitar la grabación" onClick={() => setAnswer(q.id, { audioFileId: null })}>
                  <Icon name="close" size="md" />
                </button>
              </div>
            ) : recordingFor === q.id ? (
              <Recorder
                onCancel={() => setRecordingFor(null)}
                onRecorded={(f) => {
                  setRecordingFor((now) => (now === q.id ? null : now))
                  setAnswer(q.id, { audioFileId: f.id })
                }}
              />
            ) : (
              <button type="button" className="link-btn" onClick={() => setRecordingFor(q.id)}>
                Grabar su respuesta
              </button>
            )}
          </div>
        )
      })}
      <WhenRow draft={draft} setDraft={setDraft as never} noTime />
    </>
  )
}

export const interviewModule: TypeModule<'interview'> = {
  spec: interviewSpec,
  icon,
  view: memoryView<'interview'>(),
  editor: {
    Form: InterviewForm,
    title: () => 'Entrevista de cumpleaños',
    newDraft: (params) => ({ ...draftBase('interview', params, new Date()), time: '', autoTime: false, data: { age: Number(params.age ?? 3), answers: [], files: [] } }),
    draftFromEntry: entryDraft,
    enrich: withAuthor,
  },
}
