import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { createDb } from '../store/db/createDb'
import { sqljsDriver } from '../store/db/sqljsDriver'
import { migrate } from '../store/migrate'
import { Store } from '../store/records'

let SQL: SqlJsStatic | undefined

/** Almacén en memoria (sql.js) para tests. `now` permite controlar el reloj. */
export async function memoryStore(device = 'dev-a', now?: () => Date): Promise<Store> {
  SQL ??= await initSqlJs()
  const db = createDb(sqljsDriver(SQL))
  await migrate(db)
  const store = new Store(db, device, now)
  await store.init()
  return store
}

/** Reloj manual para tests. */
export function manualClock(start = '2026-03-01T10:00:00.000Z') {
  let t = new Date(start).getTime()
  return {
    now: () => new Date(t),
    advance(ms: number) {
      t += ms
    },
    set(iso: string) {
      t = new Date(iso).getTime()
    },
  }
}
