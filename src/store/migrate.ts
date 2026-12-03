import type { Db } from './db/types'

/**
 * Migraciones del esquema SQL. Solo se añaden al final; nunca se editan las ya publicadas.
 * Los campos de cada tipo de registro viven en `data` (JSON) y evolucionan en TypeScript.
 */
const MIGRATIONS: string[] = [
  // 1: registros, archivos y ajustes locales
  `
  CREATE TABLE records (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    child_id TEXT,
    parent_id TEXT,
    date TEXT,
    time TEXT,
    data TEXT NOT NULL,
    search TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    hlc TEXT NOT NULL,
    device TEXT NOT NULL
  );
  CREATE INDEX records_type_date ON records(type, date);
  CREATE INDEX records_child_date ON records(child_id, date);
  CREATE INDEX records_parent ON records(parent_id);
  CREATE INDEX records_hlc ON records(hlc);

  CREATE TABLE files (
    id TEXT PRIMARY KEY,
    mime TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    ext TEXT NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    width INTEGER,
    height INTEGER,
    has_thumb INTEGER NOT NULL DEFAULT 0,
    taken_at TEXT,
    created_at TEXT NOT NULL,
    deleted_at TEXT,
    hlc TEXT NOT NULL,
    device TEXT NOT NULL
  );
  CREATE INDEX files_hlc ON files(hlc);

  CREATE TABLE meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
]

export const SCHEMA_VERSION = MIGRATIONS.length

export async function migrate(db: Db): Promise<void> {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)')
  const rows = await db.query<{ version: number }>('SELECT version FROM schema_version')
  const current = rows[0]?.version ?? 0
  if (current > MIGRATIONS.length) {
    throw new Error(
      `Los datos son de una versión más nueva de la app (esquema ${current}). Actualiza la app antes de abrirlos.`,
    )
  }
  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.transaction(async (tx) => {
      await tx.exec(MIGRATIONS[v])
      await tx.run('DELETE FROM schema_version')
      await tx.run('INSERT INTO schema_version (version) VALUES (?)', [v + 1])
    })
  }
}
