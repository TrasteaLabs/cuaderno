import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { short, sources, SRC } from '../test/imports'

/**
 * 005 P4 (H26) y 006 P3 (H6): el asistente no tiene otra forma de escribir en el cuaderno que los tres caminos de
 * `writes.ts`: guardar una duda, apuntar un hecho aceptado y apuntar lo confirmado en la tarjeta (`commitProposal`,
 * con su «Deshacer», `undoCommitted`, el único borrado, lógico y solo de lo que acaba de crear). Ningún otro fichero de `src/assistant/` ni de `src/app/assistant/` llama a
 * `create`, `update`, `remove`, `batch`, `write` (ni a las demás escrituras del almacén), y solo `settings.ts` toca
 * `meta`, con sus claves `assistant_*`. Las herramientas reciben un `ReadStore`, así que escribir ahí ni compila.
 */

const ASSISTANT = join(SRC, 'assistant')
const APP_ASSISTANT = join(SRC, 'app', 'assistant')
const WRITES = join(ASSISTANT, 'writes.ts')
const SETTINGS = join(ASSISTANT, 'settings.ts')
// El cuaderno inventado de los tests: escribe para montar los datos, y solo lo cargan tests (lo comprueba el último).
const TEST_NOTEBOOK = join(ASSISTANT, 'testNotebook.ts')

const STORE_WRITES = /\.\s*(create|update|remove|batch|write|markDeleted|restore|addFile|removeFile|setFileTakenAt|purge\w*)\s*(<[^>]*>)?\s*\(/g
const META_WRITE = /\bsetMeta\b/g

const files = [...sources(ASSISTANT), ...sources(APP_ASSISTANT)]
const calls = (re: RegExp) =>
  files.flatMap((f) => {
    const text = readFileSync(f, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
    return [...text.matchAll(re)].map((m) => ({ file: f, what: m[1] ?? m[0] }))
  })

// Lee todo `src/` de forma síncrona: con el PC cargado pasó de 5 s (014).
describe('Lo único que escribe el asistente (H26)', { timeout: 20000 }, () => {
  it('hay ficheros que mirar, y writes.ts es uno', () => {
    expect(files.length).toBeGreaterThan(10)
    expect(files).toContain(WRITES)
  })

  it('solo writes.ts llama a create, update, remove, batch o write', () => {
    const wrong = calls(STORE_WRITES)
      .filter((c) => c.file !== WRITES && c.file !== TEST_NOTEBOOK)
      .map((c) => `${short(c.file)} → ${c.what}`)
    expect(wrong).toEqual([])
  })

  it('writes.ts solo crea, agrupa en un batch y borra (lógico) en undoCommitted: ni actualiza ni toca meta', () => {
    const own = calls(STORE_WRITES).filter((c) => c.file === WRITES).map((c) => c.what)
    expect([...new Set(own)].sort()).toEqual(['batch', 'create', 'markDeleted'])
    expect(readFileSync(WRITES, 'utf8')).not.toMatch(META_WRITE)
  })

  it('los tres caminos: saveQuestion, acceptFact y commitProposal crean; solo undoCommitted llama a markDeleted', () => {
    const text = readFileSync(WRITES, 'utf8')
    const body = (name: string) => {
      const start = text.indexOf(`export async function ${name}(`)
      expect(start, name).toBeGreaterThan(-1)
      const next = text.indexOf('\nexport ', start + 1)
      return text.slice(start, next === -1 ? undefined : next)
    }
    for (const name of ['saveQuestion', 'acceptFact', 'commitProposal']) {
      expect(body(name), name).toMatch(/\.create\s*(<[^>]*>)?\s*\(/)
      expect(body(name), name).not.toMatch(/\.markDeleted\s*\(/)
    }
    expect(body('commitProposal')).toMatch(/\.batch\s*\(/)
    expect(body('undoCommitted')).toMatch(/\.markDeleted\s*\(/)
    expect(body('undoCommitted')).not.toMatch(/\.create\s*(<[^>]*>)?\s*\(/)
    expect(text.match(/\.markDeleted\s*\(/g)).toHaveLength(1)
  })

  it('solo settings.ts llama a setMeta, y solo con sus claves assistant_*', () => {
    const wrong = calls(META_WRITE)
      .filter((c) => c.file !== SETTINGS)
      .map((c) => short(c.file))
    expect(wrong).toEqual([])
    const text = readFileSync(SETTINGS, 'utf8')
    // Las claves que escribe salen todas de su tabla `K` o de `keyName`…
    const targets = [...text.matchAll(/setMeta\(\s*([^,]+),/g)].map((m) => m[1].trim())
    expect(targets.length).toBeGreaterThan(0)
    for (const t of targets) expect(t).toMatch(/^(K\.\w+|keyName\(\w+\))$/)
    // …y las dos empiezan por assistant_.
    const table = text.match(/const K = \{([\s\S]*?)\} as const/)?.[1] ?? ''
    const values = [...table.matchAll(/:\s*'([^']+)'/g)].map((m) => m[1])
    expect(values.length).toBeGreaterThan(0)
    for (const v of values) expect(v).toMatch(/^assistant_/)
    expect(text).toMatch(/const keyName = \(p: ProviderId\) => `assistant_key_\$\{p\}`/)
  })

  it('el cuaderno inventado de los tests no lo carga nada de la app', () => {
    // Ningún fichero que no sea un test lo importa (así no lo alcanza nada de la app, ni de lejos).
    const wrong = sources(SRC)
      .filter((f) => f !== TEST_NOTEBOOK && /['"][./]+(?:assistant\/)?testNotebook['"]/.test(readFileSync(f, 'utf8')))
      .map(short)
    expect(wrong).toEqual([])
  })
})
