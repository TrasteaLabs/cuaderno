import { Icon } from '../../ui/icons/Icon'
import { ideaSource } from '../../domain/development'
import { to } from '../../domain/paths'
import { Row } from '../../ui/rows'
import { Section } from '../../ui/Screen'
import { useNav } from '../router'

/**
 * «Su desarrollo» (H, D68): una idea de la lista de los CDC que viene, aún sin apuntar, con la lista de la que
 * sale. No es una tarea ni una valoración: si ya lo hace, se apunta como hito con la idea ya elegida.
 */
export function DevelopmentBlock({ idea }: { idea: { id: string; title: string } }) {
  const nav = useNav()
  return (
    <Section kicker="Su desarrollo">
      <ul className="list group">
        <Row
          cat="memory"
          icon={<Icon name="star" size="lg" />}
          title={idea.title}
          sub={`${ideaSource(idea.id) ?? 'Una idea para su edad'} · si ya lo hace, apuntadlo`}
          onClick={() => nav.push(to.create('milestone', { suggestion: idea.id, title: idea.title }))}
        />
      </ul>
    </Section>
  )
}
