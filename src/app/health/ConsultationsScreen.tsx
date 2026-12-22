import { Icon } from '../../ui/icons/Icon'
import { useChild } from '../child'
import { useLiveOrFail } from '../services'
import { useNav } from '../router'
import { EmptyState, Screen } from '../../ui/Screen'
import { buildTimeline } from '../timeline/buildTimeline'
import { TimelineMonths } from '../timeline/TimelineMonths'
import { today } from '../../domain/dates'
import { to } from '../../domain/paths'

/**
 * Todas las consultas y acontecimientos, con lo que se hizo en cada una. Se abre desde su expediente
 * (Expediente › Consultas); sin ninguna, dice dónde empieza su historial, como hacía Salud.
 */
export function ConsultationsScreen() {
  const child = useChild()
  const nav = useNav()
  const { data } = useLiveOrFail(
    ({ store }) => store.list({ types: ['health', 'vaccine', 'measurement'], childId: child.id, to: today() }),
    [child.id],
    ['health', 'vaccine', 'measurement', 'file'],
  )
  // Las vacunas y medidas sueltas tienen sus propias pantallas: aquí solo las de una visita.
  const events = (data ?? []).filter((e) => e.type === 'health' || e.parentId)
  return (
    <Screen
      title="Consultas"
      actions={
        <button className="icon-btn" aria-label="Apuntar una visita al médico" onClick={() => nav.push(to.create('health'))}>
          <Icon name="add" size="lg" />
        </button>
      }
    >
      <h1 className="page-title">Consultas</h1>
      {data && events.length === 0 ? (
        <EmptyState
          icon={<Icon name="medical_services" size="xl" />}
          title="Su historial empieza aquí"
          text="Revisiones, medicinas e informes, con lo que os dijeron."
          action={
            <button className="btn btn--primary" onClick={() => nav.push(to.create('health'))}>
              Apuntar una visita
            </button>
          }
        />
      ) : (
        <TimelineMonths months={buildTimeline(events, [], null, null)} birth={child.data.birthDate} />
      )}
    </Screen>
  )
}
