import type { Db, Row, SqlValue } from './db/types'
import { HlcClock } from './hlc'
import { collectStrings, normalizeText } from './text'
import type { AnyEntry, DataByType, Entry, FileMeta, IsoDate, IsoTime, RecordType } from '../domain/types'

export interface NewEntry<K extends RecordType> {
  id?: string
  type: K
  childId?: string | null
  parentId?: string | null
  date?: IsoDate | null
  time?: IsoTime | null
  data: DataByType[K]
}

export interface ListQuery {
  types?: RecordType[]
  childId?: string
  parentId?: string | null
  /** Incluidos ambos extremos. */
  from?: IsoDate
  to?: IsoDate
  /** Texto libre: todas las palabras deben aparecer. */
  search?: string
  /** Solo registros sin padre (los hijos se muestran dentro del padre). */
  topLevel?: boolean
  /** Hijos de cualquiera de estos registros. */
  parentIn?: string[]
  /** Mismo día y mes (`MM-DD`), de cualquier año («Tal día como hoy»). */
  monthDay?: string
  order?: 'asc' | 'desc'
  limit?: number
  offset?: number
  includeDeleted?: boolean
}

export type ChangeListener = (types: Set<RecordType | 'file'>) => void

const newId = () => crypto.randomUUID()

function rowToEntry(row: Row): Entry {
  return {
    id: row.id as string,
    type: row.type as RecordType,
    childId: (row.child_id as string) ?? null,
    parentId: (row.parent_id as string) ?? null,
    date: (row.date as string) ?? null,
    time: (row.time as string) ?? null,
    data: JSON.parse(row.data as string),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    deletedAt: (row.deleted_at as string) ?? null,
    hlc: row.hlc as string,
    device: row.device as string,
  } as Entry
}

function rowToFile(row: Row): FileMeta {
  return {
    id: row.id as string,
    mime: row.mime as string,
    name: row.name as string,
    ext: row.ext as string,
    size: Number(row.size ?? 0),
    width: row.width == null ? null : Number(row.width),
    height: row.height == null ? null : Number(row.height),
    hasThumb: Number(row.has_thumb) === 1,
    takenAt: (row.taken_at as string) ?? null,
    createdAt: row.created_at as string,
    deletedAt: (row.deleted_at as string) ?? null,
    hlc: row.hlc as string,
    device: row.device as string,
  }
}

const RECORD_COLUMNS =
  'id, type, child_id, parent_id, date, time, data, search, created_at, updated_at, deleted_at, hlc, device'

/**
 * Almacén de registros. Toda la app lee y escribe a través de aquí; nadie toca SQL fuera.
 * Notifica los cambios por tipo para que las pantallas se refresquen solas.
 */
export class Store {
  private listeners = new Set<ChangeListener>()
  readonly clock: HlcClock
  readonly db: Db
  readonly device: string
  private readonly now: () => Date

  constructor(db: Db, device: string, now: () => Date = () => new Date()) {
    this.db = db
    this.device = device
    this.now = now
    this.clock = new HlcClock(device, () => this.now().getTime())
  }

  /** Recupera el reloj tras reiniciar: nunca se emiten marcas anteriores a las ya guardadas. */
  async init(): Promise<void> {
    const rows = await this.db.query<{ hlc: string }>(
      'SELECT MAX(hlc) AS hlc FROM (SELECT MAX(hlc) AS hlc FROM records UNION ALL SELECT MAX(hlc) FROM files)',
    )
    if (rows[0]?.hlc) this.clock.observe(rows[0].hlc)
  }

  subscribe(listener: ChangeListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  emit(types: Iterable<RecordType | 'file'>) {
    const set = new Set(types)
    if (set.size === 0) return
    for (const l of this.listeners) l(set)
  }

  // ── Registros ────────────────────────────────────────────────────────────

  async get<K extends RecordType>(id: string, tx?: Db): Promise<Entry<K> | null> {
    const rows = await (tx ?? this.db).query(`SELECT ${RECORD_COLUMNS} FROM records WHERE id = ?`, [id])
    return rows[0] ? (rowToEntry(rows[0]) as Entry<K>) : null
  }

  async list<K extends RecordType = RecordType>(q: ListQuery = {}, tx?: Db): Promise<RecordType extends K ? AnyEntry[] : Entry<K>[]> {
    const where: string[] = []
    const params: SqlValue[] = []
    if (!q.includeDeleted) where.push('deleted_at IS NULL')
    if (q.types?.length) {
      where.push(`type IN (${q.types.map(() => '?').join(',')})`)
      params.push(...q.types)
    }
    if (q.childId) {
      where.push('child_id = ?')
      params.push(q.childId)
    }
    if (q.parentId !== undefined) {
      if (q.parentId === null) where.push('parent_id IS NULL')
      else {
        where.push('parent_id = ?')
        params.push(q.parentId)
      }
    }
    if (q.topLevel) where.push('parent_id IS NULL')
    if (q.parentIn) {
      if (q.parentIn.length === 0) return [] as never
      where.push(`parent_id IN (${q.parentIn.map(() => '?').join(',')})`)
      params.push(...q.parentIn)
    }
    if (q.from) {
      where.push('date >= ?')
      params.push(q.from)
    }
    if (q.to) {
      where.push('date <= ?')
      params.push(q.to)
    }
    if (q.monthDay) {
      where.push('substr(date, 6, 5) = ?')
      params.push(q.monthDay)
    }
    if (q.search) {
      for (const word of normalizeText(q.search).split(' ').filter(Boolean)) {
        where.push(`search LIKE ? ESCAPE '\\'`)
        params.push(`%${word.replace(/[\\%_]/g, (c) => '\\' + c)}%`)
      }
    }
    const dir = q.order === 'asc' ? 'ASC' : 'DESC'
    let sql = `SELECT ${RECORD_COLUMNS} FROM records`
    if (where.length) sql += ` WHERE ${where.join(' AND ')}`
    sql += ` ORDER BY date ${dir}, COALESCE(time, '') ${dir}, created_at ${dir}`
    if (q.limit) sql += ` LIMIT ${Math.floor(q.limit)} OFFSET ${Math.floor(q.offset ?? 0)}`
    const rows = await (tx ?? this.db).query(sql, params)
    return rows.map(rowToEntry) as never
  }

  /** Registros principales y, a continuación, sus hijos (para mostrarlos agrupados). */
  async listWithChildren(q: ListQuery): Promise<AnyEntry[]> {
    const top = await this.list({ ...q, topLevel: true })
    const kids = await this.list({ parentIn: top.map((e) => e.id) })
    return [...top, ...kids]
  }

  /** Cuántos registros casan, sin traerlos: los mismos filtros que `list` para tipos, niña, rango y nivel. */
  async count(q: Pick<ListQuery, 'types' | 'childId' | 'from' | 'to' | 'topLevel'> = {}, tx?: Db): Promise<number> {
    const params: SqlValue[] = []
    let sql = 'SELECT COUNT(*) AS n FROM records WHERE deleted_at IS NULL'
    if (q.types?.length) {
      sql += ` AND type IN (${q.types.map(() => '?').join(',')})`
      params.push(...q.types)
    }
    if (q.childId) {
      sql += ' AND child_id = ?'
      params.push(q.childId)
    }
    if (q.topLevel) sql += ' AND parent_id IS NULL'
    if (q.from) {
      sql += ' AND date >= ?'
      params.push(q.from)
    }
    if (q.to) {
      sql += ' AND date <= ?'
      params.push(q.to)
    }
    const rows = await (tx ?? this.db).query<{ n: number }>(sql, params)
    return Number(rows[0]?.n ?? 0)
  }

  /** Crea un registro nuevo. */
  async create<K extends RecordType>(input: NewEntry<K>, tx?: Db): Promise<Entry<K>> {
    const nowIso = this.now().toISOString()
    const entry: Entry<K> = {
      id: input.id ?? newId(),
      type: input.type,
      childId: input.childId ?? null,
      parentId: input.parentId ?? null,
      date: input.date ?? null,
      time: input.time ?? null,
      data: input.data,
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
      hlc: this.clock.tick(),
      device: this.device,
    }
    await this.write(entry, tx ?? this.db)
    if (!tx) this.emit([entry.type])
    return entry
  }

  /** Actualiza campos de un registro existente (data se reemplaza entera si se pasa). */
  async update<K extends RecordType>(
    id: string,
    patch: Partial<Pick<Entry<K>, 'date' | 'time' | 'data' | 'childId' | 'parentId'>>,
    tx?: Db,
  ): Promise<Entry<K>> {
    const current = await this.getIn<K>(id, tx ?? this.db)
    if (!current) throw new Error('El registro no existe')
    const next: Entry<K> = {
      ...current,
      ...patch,
      updatedAt: this.now().toISOString(),
      hlc: this.clock.tick(),
      device: this.device,
    }
    await this.write(next, tx ?? this.db)
    if (!tx) this.emit([next.type])
    return next
  }

  /** Borrado lógico. Los hijos (medidas de una revisión…) se borran con el padre. */
  async remove(id: string): Promise<void> {
    const types = new Set<RecordType>()
    await this.db.transaction(async (tx) => {
      const nowIso = this.now().toISOString()
      const targets = [id, ...(await tx.query<{ id: string }>('SELECT id FROM records WHERE parent_id = ? AND deleted_at IS NULL', [id])).map((r) => r.id)]
      for (const target of targets) {
        const e = await this.getIn(target, tx)
        if (!e || e.deletedAt) continue
        types.add(e.type)
        await this.write({ ...e, deletedAt: nowIso, updatedAt: nowIso, hlc: this.clock.tick(), device: this.device }, tx)
      }
    })
    this.emit(types)
  }

  /** Borrado lógico de un solo registro dentro de una transacción (sin notificar). */
  async markDeleted(id: string, tx: Db): Promise<void> {
    const e = await this.getIn(id, tx)
    if (!e || e.deletedAt) return
    const nowIso = this.now().toISOString()
    await this.write({ ...e, deletedAt: nowIso, updatedAt: nowIso, hlc: this.clock.tick(), device: this.device }, tx)
  }

  /** Deshace un borrado lógico (y el de sus hijos borrados a la vez). */
  async restore(id: string): Promise<void> {
    const types = new Set<RecordType>()
    await this.db.transaction(async (tx) => {
      const e = await this.getIn(id, tx)
      if (!e?.deletedAt) return
      const children = (await tx.query(`SELECT ${RECORD_COLUMNS} FROM records WHERE parent_id = ? AND deleted_at = ?`, [id, e.deletedAt])).map(rowToEntry)
      for (const target of [e, ...children]) {
        types.add(target.type)
        await this.write({ ...target, deletedAt: null, updatedAt: this.now().toISOString(), hlc: this.clock.tick(), device: this.device }, tx)
      }
    })
    this.emit(types)
  }

  /** Ejecuta varias escrituras atómicamente y notifica al final. */
  async batch<T>(fn: (tx: Db) => Promise<T>, types: RecordType[]): Promise<T> {
    const result = await this.db.transaction(fn)
    this.emit(types)
    return result
  }

  private async getIn<K extends RecordType>(id: string, db: Db): Promise<Entry<K> | null> {
    const rows = await db.query(`SELECT ${RECORD_COLUMNS} FROM records WHERE id = ?`, [id])
    return rows[0] ? (rowToEntry(rows[0]) as Entry<K>) : null
  }

  /** Escribe la fila tal cual (inserta o reemplaza). Lo usa también la fusión. */
  async write(e: Entry, db: Db = this.db): Promise<void> {
    await db.run(
      `INSERT OR REPLACE INTO records (${RECORD_COLUMNS}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        e.id,
        e.type,
        e.childId,
        e.parentId,
        e.date,
        e.time,
        JSON.stringify(e.data),
        normalizeText(collectStrings(e.data).join(' ')),
        e.createdAt,
        e.updatedAt,
        e.deletedAt,
        e.hlc,
        e.device,
      ],
    )
  }

  // ── Archivos (metadatos; el contenido lo gestiona FileStore) ───────────────

  async getFile(id: string): Promise<FileMeta | null> {
    const rows = await this.db.query('SELECT * FROM files WHERE id = ?', [id])
    return rows[0] ? rowToFile(rows[0]) : null
  }

  async getFiles(ids: string[]): Promise<FileMeta[]> {
    if (ids.length === 0) return []
    const rows = await this.db.query(`SELECT * FROM files WHERE id IN (${ids.map(() => '?').join(',')})`, ids)
    const byId = new Map(rows.map((r) => [r.id as string, rowToFile(r)]))
    return ids.map((id) => byId.get(id)).filter((f): f is FileMeta => !!f)
  }

  async listFiles(includeDeleted = false): Promise<FileMeta[]> {
    const rows = await this.db.query(`SELECT * FROM files${includeDeleted ? '' : ' WHERE deleted_at IS NULL'}`)
    return rows.map(rowToFile)
  }

  /**
   * Registros y fichas de archivos (también los borrados) con marca posterior a `hlc`, por el índice de `hlc`: lo
   * cambiado desde la última vuelta, sin recorrer el cuaderno entero (027).
   */
  async changedSince(hlc: string): Promise<{ records: Entry[]; files: FileMeta[] }> {
    const records = (await this.db.query(`SELECT ${RECORD_COLUMNS} FROM records WHERE hlc > ? ORDER BY hlc`, [hlc])).map(rowToEntry)
    const files = (await this.db.query('SELECT * FROM files WHERE hlc > ? ORDER BY hlc', [hlc])).map(rowToFile)
    return { records, files }
  }

  /** La marca más alta del cuaderno (registros y archivos), o '' si está vacío. */
  async maxHlc(): Promise<string> {
    const rows = await this.db.query<{ h: string | null }>('SELECT MAX(h) AS h FROM (SELECT MAX(hlc) AS h FROM records UNION ALL SELECT MAX(hlc) AS h FROM files)')
    return rows[0]?.h ?? ''
  }

  /** Si algún registro (también los borrados) usa el archivo `id` (027): sin cargar todos los registros. */
  async usesFile(id: string): Promise<boolean> {
    const rows = await this.db.query<{ n: number }>("SELECT EXISTS (SELECT 1 FROM records WHERE data LIKE ? ESCAPE '\\') AS n", [`%"${id.replace(/[\\%_]/g, (c) => `\\${c}`)}"%`])
    return !!rows[0]?.n
  }

  async addFile(meta: Omit<FileMeta, 'createdAt' | 'deletedAt' | 'hlc' | 'device'>): Promise<FileMeta> {
    const full: FileMeta = {
      ...meta,
      createdAt: this.now().toISOString(),
      deletedAt: null,
      hlc: this.clock.tick(),
      device: this.device,
    }
    await this.writeFile(full)
    return full
  }

  /**
   * Borrado lógico de un archivo (Almacenamiento, U2-04): deja de ir en las copias. Sus bytes se
   * quedan en el móvil, como todo lo borrado.
   */
  async removeFile(id: string): Promise<void> {
    const f = await this.getFile(id)
    if (!f || f.deletedAt) return
    await this.writeFile({ ...f, deletedAt: this.now().toISOString(), hlc: this.clock.tick(), device: this.device })
    this.emit(['file'])
  }

  /** Deshace el borrado de un archivo que un registro vivo usa: marca nueva, para que también vuelva en el otro móvil. */
  async reviveFile(id: string): Promise<void> {
    const f = await this.getFile(id)
    if (!f?.deletedAt) return
    await this.writeFile({ ...f, deletedAt: null, hlc: this.clock.tick(), device: this.device })
    this.emit(['file'])
  }

  async writeFile(f: FileMeta, db: Db = this.db): Promise<void> {
    await db.run(
      `INSERT OR REPLACE INTO files (id, mime, name, ext, size, width, height, has_thumb, taken_at, created_at, deleted_at, hlc, device)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [f.id, f.mime, f.name, f.ext, f.size, f.width, f.height, f.hasThumb ? 1 : 0, f.takenAt, f.createdAt, f.deletedAt, f.hlc, f.device],
    )
  }

  // ── Ajustes locales (no se sincronizan) ───────────────────────────────────

  async getMeta(key: string): Promise<string | null> {
    const rows = await this.db.query<{ value: string }>('SELECT value FROM meta WHERE key = ?', [key])
    return rows[0]?.value ?? null
  }

  async setMeta(key: string, value: string | null): Promise<void> {
    if (value === null) await this.db.run('DELETE FROM meta WHERE key = ?', [key])
    else await this.db.run('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value])
  }
}
