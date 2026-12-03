import { Icon } from '../../ui/icons/Icon'
import { formatAge } from '../../domain/age'
import { altText, memoryFiles, yearsAgoLabel, type PastMemory } from '../../domain/memories'
import { to } from '../../domain/paths'
import { isVisual } from '../../store/media'
import { useFiles } from '../../ui/photos'
import { ThumbRow } from '../../ui/rows'
import { Section } from '../../ui/Screen'
import { memoryTitle } from '../memories/parts'
import { useNav } from '../router'

/** «Tal día como hoy» (D32): lo de hace un año o más, el mismo día, con su foto si la tiene. Su detalle sube desde abajo (D83). */
export function PastBlock({ past, birth }: { past: PastMemory; birth: string }) {
  const nav = useNav()
  const { data: files } = useFiles(memoryFiles(past.entry))
  const visual = (files ?? []).find((f) => isVisual(f)) ?? null
  const date = past.entry.date
  // Su edad entonces o, si fue antes de nacer (una ecografía), eso.
  const when = date ? (date >= birth ? formatAge(birth, date) : 'antes de nacer') : null
  return (
    <Section kicker="Tal día como hoy">
      <ul className="group">
        <ThumbRow
          file={visual}
          icon={<Icon name="star" size="lg" />}
          title={memoryTitle(past.entry)}
          alt={visual ? altText(past.entry, visual.id, birth) : undefined}
          sub={when ? `${yearsAgoLabel(past.yearsAgo)} · ${when}` : yearsAgoLabel(past.yearsAgo)}
          onClick={() => nav.push(to.entry(past.entry.id))}
        />
      </ul>
    </Section>
  )
}
