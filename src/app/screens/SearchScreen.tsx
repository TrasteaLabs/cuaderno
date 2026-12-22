import { Icon } from '../../ui/icons/Icon'
import { useDeferredValue, useState } from 'react'
import { useChild } from '../child'
import { useLive } from '../services'
import { buildTimeline } from '../timeline/buildTimeline'
import { TimelineMonths } from '../timeline/TimelineMonths'
import { Screen, EmptyState } from '../../ui/Screen'

/** Búsqueda en todo el cuaderno (sin tildes ni mayúsculas, todas las palabras). */
export function SearchScreen() {
  const child = useChild()
  const [q, setQ] = useState('')
  const query = useDeferredValue(q.trim())
  const { data } = useLive(
    async ({ store }) => {
      if (query.length < 2) return null
      const [own, contacts] = await Promise.all([store.list({ search: query, childId: child.id, limit: 200 }), store.list({ types: ['contact'], search: query })])
      // Los contactos son de la casa (017): también los apuntados con un hermano.
      return [...own.filter((e) => e.type !== 'contact'), ...contacts]
    },
    [query, child.id],
    // Busca en todo y solo vive abierta: `'all'` a propósito.
    'all',
  )
  // Registros que no son del Diario (contactos, alimentos personalizados…) se buscan aparte.
  const months = data ? buildTimeline(data.filter((e) => e.type !== 'child' && e.type !== 'food' && e.type !== 'album'), [], null, null) : []

  return (
    <Screen
      title={
        <div className="search-field search-field--bar">
          <Icon name="search" size="md" className="faint" />
          <input className="search-field__input" placeholder="Buscar en el cuaderno" value={q} onChange={(e) => setQ(e.target.value)} autoFocus enterKeyHint="search" aria-label="Buscar" />
        </div>
      }
    >
      {query.length < 2 ? (
        <p className="muted search-hint">Buscad por título, nota o documento: «fiebre», «DNI».</p>
      ) : data && months.length === 0 ? (
        <EmptyState icon={<Icon name="search" size="xl" />} title="Sin resultados" text={`Nada contiene «${query}».`} />
      ) : (
        <TimelineMonths months={months} birth={child.data.birthDate} />
      )}
    </Screen>
  )
}
