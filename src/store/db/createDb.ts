import type { Db, Driver, Row, SqlValue } from './types'

export interface CreateDbOptions {
  /**
   * Cuánto puede esperar una operación detrás de una transacción antes de cancelarse. Es la red
   * de seguridad contra bloqueos: si el código de una transacción consulta la base de datos sin
   * usar `tx`, esa consulta espera a la transacción y la transacción a ella, para siempre.
   */
  waitMs?: number
}

export class DbBusyError extends Error {
  constructor() {
    super('La base de datos lleva demasiado tiempo ocupada; se ha cancelado la operación.')
    this.name = 'DbBusyError'
  }
}

/**
 * Envuelve un driver con una cola: las operaciones se ejecutan de una en una y una
 * transacción bloquea al resto hasta terminar. Así dos pantallas que escriben a la vez
 * no pueden intercalar sentencias dentro de una transacción ajena.
 */
export function createDb(driver: Driver, { waitMs = 20_000 }: CreateDbOptions = {}): Db {
  let queue: Promise<unknown> = Promise.resolve()
  let inTransaction = false

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const behindTransaction = inTransaction
    let state: 'waiting' | 'running' | 'cancelled' = 'waiting'
    const run = () => {
      // Si se canceló mientras esperaba, no se ejecuta (quien la pidió ya recibió el error).
      if (state === 'cancelled') return Promise.reject(new DbBusyError())
      state = 'running'
      return task()
    }
    const result = queue.then(run, run)
    queue = result.catch(() => undefined)
    if (!behindTransaction) return result

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (state !== 'waiting') return
        state = 'cancelled'
        const error = new DbBusyError()
        console.error(error)
        reject(error)
      }, waitMs)
      result.then(
        (v) => {
          clearTimeout(timer)
          resolve(v)
        },
        (e) => {
          clearTimeout(timer)
          reject(e)
        },
      )
    })
  }

  const isWrite = (sql: string) => !/^\s*(select|pragma|with\s[\s\S]*?\sselect)\b/i.test(sql)

  const db: Db = {
    query: <T = Row>(sql: string, params: SqlValue[] = []) =>
      enqueue(() => driver.query(sql, params) as Promise<T[]>),
    run: (sql, params = []) =>
      enqueue(async () => {
        await driver.run(sql, params)
        if (isWrite(sql)) driver.afterWrite?.()
      }),
    exec: (sql) =>
      enqueue(async () => {
        await driver.exec(sql)
        driver.afterWrite?.()
      }),
    transaction: (fn) =>
      enqueue(async () => {
        await driver.begin()
        inTransaction = true
        // Dentro de la transacción se usa el driver directamente: la cola ya está tomada.
        // Todo lo que se lea o escriba dentro tiene que ir por `tx`, nunca por `db`.
        const tx: Db = {
          query: <T = Row>(sql: string, params: SqlValue[] = []) => driver.query(sql, params) as Promise<T[]>,
          run: (sql, params = []) => driver.run(sql, params),
          exec: (sql) => driver.exec(sql),
          transaction: (inner) => inner(tx),
        }
        try {
          const value = await fn(tx)
          await driver.commit()
          driver.afterWrite?.()
          return value
        } catch (error) {
          await driver.rollback()
          throw error
        } finally {
          inTransaction = false
        }
      }),
    // Detrás de lo que esté en la cola: lo escrito antes de llamarla queda guardado.
    flush: () => enqueue(async () => driver.flush?.()),
    close: driver.close && (() => enqueue(() => driver.close!())),
  }
  return db
}
