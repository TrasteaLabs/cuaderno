import { Icon } from '../../ui/icons/Icon'
import { useEffect, useState } from 'react'
import { useChild } from '../child'
import { useNav } from '../router'
import { useLive, useServices } from '../services'
import { Sheet } from '../../ui/Sheet'
import { DateField, Fold, Folds } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { haptic } from '../../native/haptics'
import { PageHead, Screen, Section } from '../../ui/Screen'
import { GuideBlock, GuideSource } from '../guides/Guide'
import { ageAt } from '../../domain/age'
import { formatShortDate, today } from '../../domain/dates'
import { AREA_LABEL, AREAS, CHECKPOINTS, checkpointLabel, DEVELOPMENT_DISCLAIMER, DEVELOPMENT_MEANING, DEVELOPMENT_REVIEWED_AT, DEVELOPMENT_SOURCES, doneMap, gendered, isDevelopmentIdea, nextCheckpoint, WHEN_TO_CONSULT } from '../../domain/development'
import type { Entry } from '../../domain/types'
import { ageShort, firstVisual, META_AUTHOR, useFileMap, useMemories } from './parts'
import { useChosenInView } from '../../ui/chipsInView'
import { Row, ThumbRow } from '../../ui/rows'
import { to } from '../../domain/paths'
import { WORD_FROM_MONTHS } from '../../domain/types/word'
import { lastWordLine } from '../../domain/words'
import { bandLabel, bandSources, playBand, PLAY_REVIEWED_AT, type PlayIdea } from '../../domain/play'

/**
 * Su desarrollo (D56): lo que ya hace, con su fecha, y lo que hace la mayoría al llegar a cada edad
 * (CDC), para apuntarlo de un toque cuando lo haga ella. Nada cuenta lo que «falta»: cada niña lleva
 * su ritmo, y la referencia va con su fuente.
 */
export function DevelopmentScreen() {
  const child = useChild()
  const nav = useNav()
  const birth = child.data.birthDate
  const sex = child.data.sex
  const { data: entries } = useMemories()
  const files = useFileMap(entries)
  const milestones = (entries ?? []).filter((e): e is Entry<'milestone'> => e.type === 'milestone')
  const done = doneMap(milestones)
  const ageMonths = child.data.born === false ? 0 : ageAt(birth, today()).months
  const [months, setMonths] = useState(() => nextCheckpoint(ageMonths).months)
  const checkpoint = CHECKPOINTS.find((c) => c.months === months) ?? nextCheckpoint(ageMonths)
  const ages = useChosenInView<HTMLDivElement>(checkpoint.months)
  const recent = [...milestones].reverse()
  // Los apuntados como hito antes de D56 que no son del desarrollo (el primer baño, los abuelos…).
  const others = milestones.filter((m) => !isDevelopmentIdea(m.data.suggestionId))
  // Las fuentes de lo que se ve: la lista de los CDC, el estudio que la revisó y la de «cuándo consultar».
  const used = new Set([...checkpoint.sources, 'zubler-2022', ...(WHEN_TO_CONSULT?.sources ?? [])])
  // Apuntar se hace en una hoja, aquí mismo (SU-09); el formulario entero, solo si se quieren fotos.
  const [quick, setQuick] = useState<{ id: string; title: string } | null>(null)
  const add = (id: string, title: string) => setQuick({ id, title })
  const { data: words } = useLive(({ store }) => store.list<'word'>({ types: ['word'], childId: child.id }), [child.id], ['word'])
  const born = child.data.born !== false
  // Lo que tiene pantalla propia, desde la edad en que se ofrece en «+» o en cuanto haya uno.
  // Las ideas de juego de su tramo de ahora (no el de la edad siguiente): no salen antes de nacer, desde los 3 años ni sin ideas.
  const band = born ? playBand(ageMonths) : null
  const showWords = born && (ageMonths >= WORD_FROM_MONTHS || !!words?.length)

  return (
    <Screen title="Su desarrollo" actions={<button className="btn btn--primary topbar__save" onClick={() => nav.push(to.create('milestone'))}>Apuntar</button>}>
      <PageHead title="Su desarrollo" />
      {/* Su etapa primero (015): tres ideas a la vista y el resto plegado, cada una tal cual la da su fuente. */}
      {band && band.ideas.length > 0 && (
        <GuideBlock title="Ideas para jugar" footer={<GuideSource sources={bandSources(band)} reviewedAt={PLAY_REVIEWED_AT} />}>
          <p className="field__hint">Para su edad, {bandLabel(band)}. Ideas de las guías, no una lista que cumplir.</p>
          <PlayIdeas ideas={band.ideas.slice(0, PLAY_VISIBLE)} sex={sex} />
          {band.ideas.length > PLAY_VISIBLE && (
            <Fold title="Más ideas" summary={`${band.ideas.length - PLAY_VISIBLE} más`}>
              <PlayIdeas ideas={band.ideas.slice(PLAY_VISIBLE)} sex={sex} />
            </Fold>
          )}
        </GuideBlock>
      )}

      <Section kicker={`Al llegar a los ${checkpointLabel(checkpoint.months)}`}>
        <div ref={ages} className="chips chips--scroll dev-ages" role="radiogroup" aria-label="Edad">
          {CHECKPOINTS.map((c) => (
            <button key={c.months} type="button" className="chip" role="radio" aria-checked={c.months === checkpoint.months} onClick={() => setMonths(c.months)}>
              {checkpointLabel(c.months)}
            </button>
          ))}
        </div>
        <p className="field__hint dev-meaning">Tocad lo que haga para apuntarlo.</p>
        {AREAS.map((area) => {
          const items = checkpoint.items.filter((i) => i.area === area)
          if (!items.length) return null
          return (
            <div key={area} className="dev-area">
              <h3 className="dev-area__title">{AREA_LABEL[area]}</h3>
              <ul className="group">
                {items.map((i) => {
                  const text = gendered(i.text, sex)
                  const m = done.get(i.id)
                  return (
                    <li key={i.id}>
                      <button className={`dev-item ${m ? 'is-done' : ''}`} onClick={() => (m ? nav.push(to.entry(m.id)) : add(i.id, text))} aria-label={m ? `${text}: lo hizo el ${formatShortDate(m.date!)}` : `${text}: apuntar que lo hace`}>
                        <span className="dev-item__text">{text}</span>
                        {m ? (
                          <span className="dev-item__done">
                            <Icon name="check_circle" size="md" /> {formatShortDate(m.date!)}
                          </span>
                        ) : (
                          <Icon name="add" size="md" className="dev-item__add" />
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
        <Folds>
          <Fold title="Qué es esta lista" summary="Ver">
            <p className="dev-guide">{DEVELOPMENT_MEANING}</p>
          </Fold>
        </Folds>
      </Section>

      <Section kicker="Lo que ya hace">
        {entries && recent.length === 0 ? (
          <p className="muted dev-empty">Cuando haga algo nuevo, tocadlo en la lista o con «Apuntar».</p>
        ) : (
          <ul className="group">
            {recent.map((m) => (
              <ThumbRow
                key={m.id}
                file={firstVisual(m, files)}
                icon={<Icon name="star" size="lg" />}
                title={m.data.title}
                sub={[m.date && formatShortDate(m.date), ageShort(birth, m.date)].filter(Boolean).join(' · ')}
                onClick={() => nav.push(to.entry(m.id))}
              />
            ))}
          </ul>
        )}
        {others.length > 0 && <p className="field__hint dev-hint">Las primeras veces (su primer baño, conocer a los abuelos) van mejor en Momentos: abrid el hito y pasadlo.</p>}
      </Section>

      {/* Lo que tiene pantalla propia: sus palabras desde los 9 meses. */}
      {showWords && (
        <Section kicker="Más de su desarrollo">
          <ul className="group list">
            {showWords && <Row icon={<Icon name="chat" size="lg" />} title="Sus palabras" sub={words ? lastWordLine(words) : undefined} onClick={() => nav.push(to.words())} />}
          </ul>
        </Section>
      )}

      <GuideBlock footer={<GuideSource sources={DEVELOPMENT_SOURCES.filter((src) => used.has(src.id))} reviewedAt={DEVELOPMENT_REVIEWED_AT} />}>
        <p className="dev-guide">{DEVELOPMENT_DISCLAIMER}</p>
        {WHEN_TO_CONSULT && <p className="dev-guide">{WHEN_TO_CONSULT.text}</p>}
      </GuideBlock>
      <QuickMilestone idea={quick} onClose={() => setQuick(null)} />
    </Screen>
  )
}

/** Las ideas de juego que se ven sin abrir nada; las demás, en «Más ideas». */
const PLAY_VISIBLE = 3

function PlayIdeas({ ideas, sex }: { ideas: PlayIdea[]; sex: Parameters<typeof gendered>[1] }) {
  return (
    <ul className="dev-play">
      {ideas.map((i) => (
        <li key={i.id}>
          {gendered(i.text, sex)}
          {i.strength === 'orientativo' && <span className="art-orient"> · orientativo</span>}
        </li>
      ))}
    </ul>
  )
}

/** Un hito de las listas, apuntado en el sitio: qué día lo hizo y listo; con fotos, el formulario. */
function QuickMilestone({ idea, onClose }: { idea: { id: string; title: string } | null; onClose: () => void }) {
  const child = useChild()
  const nav = useNav()
  const { store } = useServices()
  const { toast } = useFeedback()
  const [date, setDate] = useState(today())
  useEffect(() => setDate(today()), [idea?.id])
  async function save() {
    if (!idea) return
    const author = (await store.getMeta(META_AUTHOR)) ?? undefined
    await store.create({ type: 'milestone', childId: child.id, date, data: { title: idea.title, files: [], suggestionId: idea.id, ...(author ? { author } : {}) } })
    haptic()
    toast(`Apuntado: ${idea.title.charAt(0).toLowerCase()}${idea.title.slice(1)}`)
    onClose()
  }
  return (
    <Sheet
      open={!!idea}
      onClose={onClose}
      title={idea?.title}
      footer={
        <button type="button" className="btn btn--primary btn--block" disabled={!date} onClick={() => void save()}>
          Apuntarlo
        </button>
      }
    >
      <DateField label="Qué día" value={date} onChange={setDate} max={today()} min={child.data.birthDate} />
      <button
        type="button"
        className="link-btn"
        onClick={() => {
          if (!idea) return
          onClose()
          nav.push(to.create('milestone', { suggestion: idea.id, title: idea.title, date }))
        }}
      >
        Con fotos o cómo fue
      </button>
    </Sheet>
  )
}
