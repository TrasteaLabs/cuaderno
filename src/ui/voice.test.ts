/**
 * H12: la voz de la casa (encargo 001, P2; Cristal). En el código de la app (sin `src/content/` ni los tests), y también
 * en los comentarios, no aparecen las muletillas que la voz prohíbe ni emojis.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}
const rel = (f: string) => relative(SRC, f).split(sep).join('/')
const FILES = walk(SRC)
  .filter((f) => /\.(tsx?|css|html)$/.test(f))
  .filter((f) => !/\.test\.tsx?$/.test(f) && !rel(f).startsWith('content/') && !rel(f).startsWith('test/'))

/** Lo que la voz de la casa no dice nunca: preguntar si está seguro, «cargando», el «pronto» sin fecha, el «¡Ups». */
const BANNED: [string, RegExp][] = [
  ['¿Estás seguro', /¿Estás segur[oa]/i],
  ['Cargando…', /Cargando(…|\.\.\.)/i],
  ['pronto', /\bpronto\b/i],
  ['¡Ups', /¡Ups/i],
  ['emoji', /\p{Extended_Pictographic}/u],
]

describe('la voz de la casa', () => {
  for (const [what, re] of BANNED) {
    it(`sin «${what}» en src/ (tampoco en los comentarios)`, () => {
      const hits = FILES.flatMap((f) =>
        readFileSync(f, 'utf8')
          .split('\n')
          .flatMap((line, i) => (re.test(line) ? [`${rel(f)}:${i + 1}: ${line.trim().slice(0, 100)}`] : [])),
      )
      expect(hits).toEqual([])
    })
  }
})
