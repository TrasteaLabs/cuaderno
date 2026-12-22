import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useChild } from '../child'
import { useNav } from '../router'
import { EmptyState, PageHead, Screen } from '../../ui/Screen'
import { AudioPlayer } from '../../ui/photos'
import { ageAt } from '../../domain/age'
import { addMonths, formatLongDate, formatShortDate, today } from '../../domain/dates'
import { INTERVIEW_FROM_AGE } from '../../domain/memories'
import { INTERVIEW_QUESTIONS } from '../../content/memoryPrompts'
import type { Entry } from '../../domain/types'
import { plural } from '../../domain/plural'
import { useFileMap, useMemories } from './parts'
import { ThumbRow } from '../../ui/rows'
import { to } from '../../domain/paths'

/** Entrevistas de cumpleaños (D32): las mismas preguntas cada año y cómo cambian sus respuestas. */
export function InterviewsScreen() {
  const child = useChild()
  const nav = useNav()
  const birth = child.data.birthDate
  const years = ageAt(birth, today()).years
  const { data: entries } = useMemories()
  const files = useFileMap(entries)
  const interviews = (entries ?? []).filter((e): e is Entry<'interview'> => e.type === 'interview').sort((a, b) => a.data.age - b.data.age)
  const [qid, setQid] = useState(INTERVIEW_QUESTIONS[2].id)
  const canStart = years >= INTERVIEW_FROM_AGE && !interviews.some((i) => i.data.age === years)
  const answered = INTERVIEW_QUESTIONS.filter((q) => interviews.some((i) => i.data.answers.some((a) => a.questionId === q.id && (a.text || a.audioFileId))))

  return (
    <Screen title="">
      <PageHead title="Entrevistas de cumpleaños" />

      {canStart && (
        <button className="btn btn--primary btn--block" onClick={() => nav.push(to.create('interview', { age: years }))}>
          <Icon name="mic" size="md" /> Hacer la de sus {plural(years, 'año', 'años')}
        </button>
      )}
      {years < INTERVIEW_FROM_AGE && interviews.length === 0 && (
        <EmptyState icon={<Icon name="mic" size="xl" />} title={`La primera, a los ${INTERVIEW_FROM_AGE} años`} text={`El ${formatLongDate(addMonths(birth, INTERVIEW_FROM_AGE * 12))}`} />
      )}

      {interviews.length > 0 && (
        <ul className="group interview-list">
          {[...interviews].reverse().map((i) => (
            <ThumbRow
              key={i.id}
              icon={<Icon name="mic" size="lg" />}
              title={i.data.age === 1 ? 'Su primer año' : `Sus ${i.data.age} años`}
              sub={`${i.date ? formatShortDate(i.date) : ''} · ${plural(i.data.answers.filter((a) => a.text || a.audioFileId).length, 'respuesta', 'respuestas')}`}
              onClick={() => nav.push(to.entry(i.id))}
            />
          ))}
        </ul>
      )}

      {answered.length > 0 && interviews.length > 0 && (
        <section className="section" aria-labelledby="ent-cambio">
          <h2 id="ent-cambio" className="section__kicker">
            Cómo han cambiado sus respuestas
          </h2>
          <div className="chips chips--scroll" role="group" aria-label="Pregunta">
            {answered.map((q) => (
              <button key={q.id} className="chip" aria-pressed={q.id === qid} onClick={() => setQid(q.id)}>
                {q.short}
              </button>
            ))}
          </div>
          <p className="interview-q">{INTERVIEW_QUESTIONS.find((q) => q.id === qid)?.text}</p>
          <ul className="group">
            {interviews.map((i) => {
              const a = i.data.answers.find((x) => x.questionId === qid)
              const audio = a?.audioFileId ? files.get(a.audioFileId) : null
              return (
                <li key={i.id} className="answer-row">
                  <span className="answer-row__age">{plural(i.data.age, 'año', 'años')}</span>
                  <span className="answer-row__main">
                    <span className="answer-row__text">{a?.text || (audio ? '' : 'Sin responder')}</span>
                    {audio && <AudioPlayer file={audio} label={`su respuesta ${i.data.age === 1 ? 'al primer año' : `a los ${i.data.age} años`}`} />}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </Screen>
  )
}
