import { Icon } from '../../ui/icons/Icon'
import { dismissKeys, ideaReasonText, type FoodIdea } from '../../domain/foodIdea'
import type { IsoDate } from '../../domain/types'
import { to } from '../../domain/paths'
import { Row } from '../../ui/rows'
import { Section } from '../../ui/Screen'
import { dismissIdea } from '../food/foodReminders'
import { useNav } from '../router'
import { useServices } from '../services'
import { useChild } from '../child'
import type { TodayData } from './useTodayFacts'

/** Ideas para su etapa (MEJ-09): medir, la guía antes de empezar a comer y el alimento para probar. Ideas, no tareas. */
export function IdeasBlock({ ideas, day }: { ideas: TodayData['ideas']; day: IsoDate }) {
  const nav = useNav()
  const { store } = useServices()
  const child = useChild()
  const food = ideas.food
  const dismiss = async (i: FoodIdea) => {
    await dismissIdea(store, child.id, dismissKeys(i), 'otra', day)
    store.emit(['food_try'])
  }
  return (
    <Section kicker="Ideas para su etapa">
      <ul className="list group ideas">
        {food && <FoodIdeaRow idea={food} onOpen={() => nav.push(to.food(food.food.id))} onDismiss={() => void dismiss(food)} />}
        {ideas.suggestions.map((sg) => (
          <Row
            key={sg.id}
            cat={sg.kind}
            icon={sg.kind === 'growth' ? <Icon name="straighten" size="lg" /> : sg.kind === 'food' ? <Icon name="restaurant" size="lg" /> : <Icon name="star" size="lg" />}
            title={sg.title}
            sub={sg.detail}
            onClick={() => nav.push(sg.path)}
          />
        ))}
      </ul>
    </Section>
  )
}

/**
 * Una idea de alimento (D26, D28): se abre su ficha al tocarla; «Otra idea» la cambia y la aparta dos
 * semanas. No es una tarea: si no se hace nada, no se acumula nada.
 */
function FoodIdeaRow({ idea, onOpen, onDismiss }: { idea: FoodIdea; onOpen: () => void; onDismiss: () => void }) {
  return (
    <li className="idea-food">
      <button className="row cat-food" onClick={onOpen}>
        <span className="cat-icon">
          <Icon name="restaurant" size="lg" />
        </span>
        <span className="row__main">
          <span className="row__title">Para probar: {idea.food.name.toLowerCase()}</span>
          <span className="row__sub">{ideaReasonText(idea)} · cómo ofrecérselo, en su ficha</span>
        </span>
        <Icon name="chevron_right" size="md" className="row__chevron" />
      </button>
      <div className="idea-food__actions">
        <button className="link-btn" onClick={onDismiss}>
          Otra idea
        </button>
      </div>
    </li>
  )
}
