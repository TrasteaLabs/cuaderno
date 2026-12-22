import { Capacitor } from '@capacitor/core'
import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite'
import type { Driver, Row, SqlValue } from './types'

const shared = new Map<string, Promise<Driver>>()

/**
 * Driver sobre @capacitor-community/sqlite (SQLite nativo de Android). En el navegador se usa
 * webDriver (sql.js + IndexedDB). Una sola conexión por base de datos y proceso: si el WebView se
 * recarga, la conexión nativa sigue abierta y se reutiliza (o se reabre si quedó en mal estado).
 * `name` separa bases de datos: el cuaderno real es `cuaderno`; el de prueba, `cuaderno-prueba`.
 */
export async function capacitorDriver(name = 'cuaderno'): Promise<Driver> {
  // En la web no se comparte: cada apertura lee lo guardado y reserva el cuaderno para su pestaña.
  if (!Capacitor.isNativePlatform()) return (await import('./webDriver')).webDriver(name)
  let p = shared.get(name)
  if (!p) {
    p = open(name).catch((e) => {
      shared.delete(name)
      throw e
    })
    shared.set(name, p)
  }
  return p
}

/**
 * Un solo SQLiteConnection para todas las bases de datos. Con uno por base de datos, la
 * comprobación de consistencia del segundo no conoce la conexión del primero, la da por huérfana
 * y el plugin cierra todas las conexiones nativas: el otro cuaderno se quedaba sin conexión.
 */
let sqlite: SQLiteConnection | null = null
/** Las aperturas van de una en una (comparten el diccionario de conexiones). */
let opening: Promise<unknown> = Promise.resolve()

function connect(name: string): Promise<SQLiteDBConnection> {
  const task = opening.then(async () => {
    if (!sqlite) {
      sqlite = new SQLiteConnection(CapacitorSQLite)
      // Primera apertura del proceso JS: cierra las conexiones nativas huérfanas de una carga
      // anterior del WebView (aún no hay ninguna conexión nuestra que se pueda llevar por delante).
      await sqlite.checkConnectionsConsistency().catch(() => undefined)
    }
    const conn = (await sqlite.isConnection(name, false)).result
      ? await sqlite.retrieveConnection(name, false)
      : await create(sqlite, name)
    if (!(await conn.isDBOpen()).result) await conn.open()
    await conn.execute('PRAGMA foreign_keys = ON;', false)
    return conn
  })
  opening = task.catch(() => undefined)
  return task
}

async function create(sqlite: SQLiteConnection, name: string): Promise<SQLiteDBConnection> {
  try {
    return await sqlite.createConnection(name, false, 'no-encryption', 1, false)
  } catch {
    // Conexión nativa huérfana: se cierra y se vuelve a crear.
    await sqlite.closeConnection(name, false).catch(() => undefined)
    await CapacitorSQLite.closeConnection({ database: name, readonly: false }).catch(() => undefined)
    return sqlite.createConnection(name, false, 'no-encryption', 1, false)
  }
}

const lostConnection = (e: unknown) => /no available connection|not opened|database not open/i.test(String((e as Error)?.message ?? e))

async function open(name: string): Promise<Driver> {
  let conn = await connect(name)
  let inTransaction = false

  /**
   * Red de seguridad: si la conexión nativa desaparece (la cerró el plugin o el sistema), se
   * reabre y se repite la operación una vez. Dentro de una transacción no: se perdería a medias.
   */
  async function call<T>(fn: (c: SQLiteDBConnection) => Promise<T>): Promise<T> {
    try {
      return await fn(conn)
    } catch (e) {
      if (inTransaction || !lostConnection(e)) throw e
      console.error(e)
      if (sqlite) await sqlite.closeConnection(name, false).catch(() => undefined)
      conn = await connect(name)
      return fn(conn)
    }
  }

  return {
    async query(sql: string, params: SqlValue[]) {
      const res = await call((c) => c.query(sql, params))
      return (res.values ?? []) as Row[]
    },
    async run(sql: string, params: SqlValue[]) {
      await call((c) => c.run(sql, params, false))
    },
    async exec(sql: string) {
      await call((c) => c.execute(sql, false))
    },
    async begin() {
      await call((c) => c.beginTransaction())
      inTransaction = true
    },
    async commit() {
      try {
        await conn.commitTransaction()
      } finally {
        inTransaction = false
      }
    },
    async rollback() {
      try {
        await conn.rollbackTransaction()
      } finally {
        inTransaction = false
      }
    },
  }
}
