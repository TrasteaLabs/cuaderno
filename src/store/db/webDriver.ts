import initSqlJs from 'sql.js'
// Vite empaqueta el .wasm de la versión instalada: siempre coincide con el código de sql.js.
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { idbDriver } from './idbDriver'
import type { Driver } from './types'

/** Driver para el navegador (desarrollo y versión web): SQLite en WebAssembly (sql.js), guardado en IndexedDB. */
export async function webDriver(name = 'cuaderno'): Promise<Driver> {
  return idbDriver(await initSqlJs({ locateFile: () => wasmUrl }), name)
}
