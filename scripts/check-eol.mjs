// check:eol (encargo 009): el código de src/, scripts/ y .claude/hooks/ va en LF.
// Lee `git ls-files --eol` (columna i/ = índice, w/ = disco) y falla si algún fichero es `crlf` o `mixed`.
// Los binarios (`-text`), `lf`, `none` y vacío pasan. Se ejecuta desde la raíz del repo que haya en cwd.

import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const FOLDERS = ['src', 'scripts', '.claude/hooks']
const BAD = new Set(['crlf', 'mixed'])

/** Las líneas de `git ls-files --eol` con CRLF o mezcla en el índice o en el disco. */
export function eolProblems(output) {
  const problems = []
  for (const line of String(output).split(/\r?\n/)) {
    const m = /^i\/(\S*)\s+w\/(\S*)\s+[^\t]*\t(.+)$/.exec(line)
    if (!m) continue
    const [, index, worktree, path] = m
    if (BAD.has(index) || BAD.has(worktree)) problems.push({ path, index, worktree })
  }
  return problems
}

function main() {
  const r = spawnSync('git', ['ls-files', '--eol', '--', ...FOLDERS], { encoding: 'utf8' })
  if (r.status !== 0) {
    console.error(`check:eol: no pude leer git ls-files --eol: ${r.stderr || r.error}`)
    process.exitCode = 1
    return
  }
  const problems = eolProblems(r.stdout)
  if (problems.length) {
    for (const p of problems) console.error(`check:eol: ${p.path} tiene CRLF (en disco: ${p.worktree}; en git: ${p.index})`)
    console.error('check:eol: ábrelo y guárdalo con Edit, o reescríbelo con Python usando newline=\'\' (y git add).')
    process.exitCode = 1
    return
  }
  const total = r.stdout.split(/\r?\n/).filter(Boolean).length
  console.log(`check:eol: ${total} ficheros en LF.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
