import type { SqlJsStatic } from 'sql.js'
import { lockNotebook } from './notebookLock'
import { sqljsDriver } from './sqljsDriver'
import type { Driver } from './types'

/** El archivo de la base de datos de la web, guardado entero en IndexedDB tras cada escritura. */
const IDB_NAME = 'cuaderno'
const STORE = 'files'

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function load(key: string): Promise<Uint8Array | undefined> {
  const db = await idb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(key)
    req.onsuccess = () => resolve(req.result as Uint8Array | undefined)
    req.onerror = () => reject(req.error)
  })
}

async function save(key: string, data: Uint8Array): Promise<void> {
  const db = await idb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(data, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

/**
 * `name` = base de datos (`cuaderno` o `cuaderno-prueba`); se guarda como `<name>.sqlite`. Solo una pestaña a la vez
 * (`NotebookOpenError`): se reserva antes de leer lo guardado y se suelta al cerrar.
 */
export async function idbDriver(SQL: SqlJsStatic, name: string): Promise<Driver> {
  const key = `${name}.sqlite`
  const release = await lockNotebook(name)
  const driver = await load(key).then((data) => sqljsDriver(SQL, data)).catch((e: unknown) => {
    release()
    throw e
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  // Si hay algo escrito que aún no está en IndexedDB: `flush` sin nada pendiente no escribe (otra pestaña puede
  // haber guardado después lo suyo, y una copia vieja de esta lo pisaría).
  let dirty = false
  // El último guardado en marcha: `flush` lo espera, y si falla, lo escrito vuelve a quedar pendiente.
  let saving: Promise<void> = Promise.resolve()
  const saveNow = () => {
    dirty = false
    const p = save(key, driver.raw.export()).catch((e: unknown) => {
      dirty = true
      throw e
    })
    saving = p.catch(() => undefined)
    return p
  }
  const flush = async () => {
    clearTimeout(timer)
    await saving
    if (dirty) await saveNow()
  }
  let released = false
  const leave = async () => {
    await flush()
    released = true
    release()
  }
  // El navegador puede guardar la página al salir de ella (a Google, por ejemplo) y devolverla tal cual al volver atrás:
  // se suelta el cuaderno, que si no la siguiente no podría abrirlo, y al volver se lee de nuevo lo guardado.
  const onHide = (e: PageTransitionEvent) => {
    if (e.persisted) void leave().catch((err: unknown) => console.error(err))
  }
  const onShow = (e: PageTransitionEvent) => {
    if (e.persisted) location.reload()
  }
  window.addEventListener('pagehide', onHide)
  window.addEventListener('pageshow', onShow)
  return {
    ...driver,
    afterWrite() {
      if (released) return
      dirty = true
      clearTimeout(timer)
      timer = setTimeout(() => void saveNow().catch(() => undefined), 150)
    },
    flush,
    async close() {
      await leave()
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
      driver.raw.close()
    },
  }
}
