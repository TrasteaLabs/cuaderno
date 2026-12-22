import type { ReactNode } from 'react'
import { Icon } from '../../ui/icons/Icon'
import { PageHead, Screen, Section } from '../../ui/Screen'
import { useChild } from '../child'
import { useNav } from '../router'
import { useLiveOrFail } from '../services'
import { GuideBlock, GuideRow, GuideSource } from '../guides/Guide'
import sleepContent from '../../content/sleep.json'
import { articleForAge, CONSULTAR_SUENO, DORMIR_SEGURO, RUTINAS, SLEEP_AGE_ARTICLES } from '../../content/guides'
import { addDays, diffDays, today } from '../../domain/dates'
import { to } from '../../domain/paths'
import { sleepRhythm } from '../../domain/sleepRhythm'
import { guideForAge, sourcesOf } from './ageGuide'
import { HoursRange } from './HoursRange'

const GUIDE_ICON: Record<string, ReactNode> = {
  'dormir-seguro': <Icon name="verified_user" size="lg" />,
  rutinas: <Icon name="wb_twilight" size="lg" />,
  'consultar-sueno': <Icon name="stethoscope" size="lg" />,
}

/**
 * Guía de sueño (D29, D115): lo general para su edad, aparte de lo apuntado, como la de alimentación. La referencia de
 * horas con su rango encima y las guías: dormir seguro, cómo duerme a su edad, rutinas y cuándo consultar.
 */
export function SleepGuideScreen() {
  const child = useChild()
  const nav = useNav()
  const day = today()
  const born = child.data.born !== false
  const ageDays = born ? diffDays(child.data.birthDate, day) : -1
  const months = born ? ageDays / 30.4375 : -1
  const hours = guideForAge(Math.max(0, months))?.totalHours ?? null
  const from = addDays(day, -23)
  const { data } = useLiveOrFail(({ store }) => store.list<'sleep'>({ types: ['sleep'], childId: child.id, from }), [child.id, from], ['sleep'])
  const rhythm = born && data ? sleepRhythm(data, day, ageDays) : null
  const age = articleForAge(SLEEP_AGE_ARTICLES, months)

  return (
    <div className="sleep-scope" data-night>
      <Screen title="Guía de sueño">
        <PageHead title="Guía de sueño" sub="Información general, no sustituye a su pediatra." />

        {hours && (
          <Section kicker="Horas de sueño a su edad">
            <GuideBlock footer={<GuideSource sources={sourcesOf(hours.sources)} reviewedAt={sleepContent.reviewedAt} />}>
              <HoursRange min={hours.min} max={hours.max} rhythm={rhythm} name={child.data.name} day={day} />
            </GuideBlock>
          </Section>
        )}

        <Section kicker="Guías">
          <ul className="list">
            {[DORMIR_SEGURO, age, RUTINAS, CONSULTAR_SUENO].map((a) => (
              <GuideRow key={a.id} article={a} tone="sleep" thumb={GUIDE_ICON[a.id] ?? <Icon name="nights_stay" size="lg" />} onOpen={() => nav.push(to.guide(a.id))} />
            ))}
          </ul>
        </Section>

        <Section kicker="Otras edades">
          <div className="chips">
            {SLEEP_AGE_ARTICLES.filter((a) => a.id !== age.id).map((a) => (
              <button key={a.id} className="chip" onClick={() => nav.push(to.guide(a.id))}>
                {a.kicker.split(' · ').pop()}
              </button>
            ))}
          </div>
        </Section>
      </Screen>
    </div>
  )
}
