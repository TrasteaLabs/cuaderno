import initSqlJs from 'sql.js'
// Vite empaqueta el .wasm de la versión instalada: siempre coincide con el código de sql.js.
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { sqljsDriver } from './sqljsDriver'
import type { Driver } from './types'

/**
 * Driver para el navegador (desarrollo y futura versión web): SQLite en WebAssembly (sql.js)
 * y el archivo de la base de datos guardado en IndexedDB tras cada escritura.
 */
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

/** `name` = base de datos (`cuaderno` o `cuaderno-prueba`); se guarda como `<name>.sqlite`. */
export async function webDriver(name = 'cuaderno'): Promise<Driver> {
  const key = `${name}.sqlite`
  const SQL = await initSqlJs({ locateFile: () => wasmUrl })
  const driver = sqljsDriver(SQL, await load(key))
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
  return {
    ...driver,
    afterWrite() {
      dirty = true
      clearTimeout(timer)
      timer = setTimeout(() => void saveNow().catch(() => undefined), 150)
    },
    async flush() {
      clearTimeout(timer)
      await saving
      if (dirty) await saveNow()
    },
  }
}
