import type { Driver, Row, SqlValue } from './types'

/**
 * Lo que da Android a la página sin pantalla que sincroniza con la app cerrada (D67), en
 * `HeadlessBridge.java`. Todo es síncrono y va en texto (JSON): así lo permite `addJavascriptInterface`.
 */
export interface HeadlessNative {
  /** `kind`: query, run, exec, begin, commit o rollback. Devuelve `{ rows }` o `{ error }`. */
  sql(kind: string, sql: string, params: string): string
  /** Un token de Google Drive sin preguntar nada. `{ token }` o `{ error, code }`. */
  token(force: boolean): string
  /** La cola de toques del widget: `{ taps }`. */
  queue(): string
  ack(ids: string, snapshot: string): void
  /** Si la app está delante (se ha abierto durante la vuelta, D110): entonces lo hace ella. */
  visible?(): boolean
  /** Termina el trabajo; `result` se apunta en el registro de Android. */
  finish(result: string): void
}

/**
 * Driver sobre la misma base de datos SQLite de la app, abierta por Android con la misma biblioteca que
 * el plugin (SQLCipher sin cifrar): dos copias distintas de SQLite en un proceso pueden estropear el
 * archivo al bloquearlo.
 */
export function headlessDriver(native: HeadlessNative): Driver {
  const call = (kind: string, sql = '', params: SqlValue[] = []): Row[] => {
    const out = JSON.parse(native.sql(kind, sql, JSON.stringify(params))) as { rows?: Row[]; error?: string }
    if (out.error) throw new Error(out.error)
    return out.rows ?? []
  }
  return {
    query: async (sql, params) => call('query', sql, params),
    run: async (sql, params) => void call('run', sql, params),
    exec: async (sql) => void call('exec', sql),
    begin: async () => void call('begin'),
    commit: async () => void call('commit'),
    rollback: async () => void call('rollback'),
  }
}
