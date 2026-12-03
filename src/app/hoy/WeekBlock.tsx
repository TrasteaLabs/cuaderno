import { ageAt } from '../../domain/age'
import { formatCompactDate } from '../../domain/dates'
import type { IsoDate } from '../../domain/types'
import { to } from '../../domain/paths'
import { Photo } from '../../ui/photos'
import { Section } from '../../ui/Screen'
import { firstVisual, memoryTitle } from '../memories/parts'
import { useNav } from '../router'
import type { TodayData } from './useTodayFacts'

/**
 * «Esta semana» (H): sus fotos y vídeos de los últimos siete días, sin pedir nada. Las tres más recientes:
 * cuando el sueño ya no es el destacado, ocupan su sitio en un mosaico (la última en grande, del alto del
 * bloque del sueño); si no, tres miniaturas después de lo próximo. El resto, en su mes. Cada una abre su recuerdo,
 * que sube desde abajo (D83).
 */
export function WeekBlock({ week, birth, day, featured }: { week: TodayData['week']; birth: IsoDate; day: IsoDate; featured: boolean }) {
  const nav = useNav()
  const shown = week.entries.slice(0, 3)
  return (
    <Section
      kicker="Esta semana"
      action={
        <button className="link-btn" onClick={() => nav.push(to.month(ageAt(birth, day).months))}>
          Ver el mes
        </button>
      }
    >
      <ul className={featured ? 'hoy-week hoy-week--featured' : 'hoy-week'} data-count={shown.length}>
        {shown.map((e) => (
          <li key={e.id}>
            <button className="hoy-week__item" onClick={() => nav.push(to.entry(e.id))} aria-label={`${memoryTitle(e)}, ${formatCompactDate(e.date!)}`}>
              <Photo file={firstVisual(e, week.files)} className="hoy-week__photo" />
            </button>
          </li>
        ))}
      </ul>
    </Section>
  )
}
