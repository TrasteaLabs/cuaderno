import initSqlJs from 'sql.js'
import { describe, expect, it } from 'vitest'
import { createDb, DbBusyError } from './createDb'
import { sqljsDriver } from './sqljsDriver'

async function db(waitMs: number) {
  const SQL = await initSqlJs()
  const d = createDb(sqljsDriver(SQL), { waitMs })
  await d.exec('CREATE TABLE t (v INTEGER)')
  return d
}

describe('Cola de la base de datos', () => {
  it('si una transacción consulta sin usar tx, falla con un error en vez de bloquear la app para siempre', async () => {
    const d = await db(50)
    await expect(
      d.transaction(async (tx) => {
        await tx.run('INSERT INTO t VALUES (1)')
        await d.query('SELECT * FROM t') // error de programación: debería ser tx.query
      }),
    ).rejects.toBeInstanceOf(DbBusyError)
    // Se deshace la transacción y la base de datos sigue funcionando.
    expect(await d.query('SELECT * FROM t')).toEqual([])
    await d.run('INSERT INTO t VALUES (2)')
    expect(await d.query('SELECT v FROM t')).toEqual([{ v: 2 }])
  })

  it('las operaciones que esperan a una transacción normal se ejecutan al terminar', async () => {
    const d = await db(1000)
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const tx = d.transaction(async (t) => {
      await t.run('INSERT INTO t VALUES (1)')
      await gate
    })
    const read = d.query('SELECT v FROM t')
    release()
    await tx
    expect(await read).toEqual([{ v: 1 }])
  })
})
