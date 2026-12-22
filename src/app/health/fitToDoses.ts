import { givenDoses, rescheduled } from '../../domain/medication'
import type { Entry } from '../../domain/types'
import type { Db } from '../../store/db/types'
import type { Store } from '../../store/records'

/** Al corregir una medicina (en su formulario o en el de su visita), su horario se ajusta a las tomas ya dadas. */
export async function fitToDoses(store: Store, tx: Db, prev: Entry<'medication'>, saved: Entry<'medication'>): Promise<void> {
  const doses = givenDoses(await store.list<'dose'>({ types: ['dose'], parentId: saved.id }, tx))
  const data = rescheduled(prev, saved, doses, new Date())
  if (data !== saved.data) await store.update<'medication'>(saved.id, { data }, tx)
}
