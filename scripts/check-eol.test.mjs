// Pruebas de check-eol.mjs (`node --test scripts/check-eol.test.mjs`). Crean un repo de git
// temporal en os.tmpdir() (nunca dentro de este repo), con ficheros en LF, CRLF y mezclados.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { eolProblems } from './check-eol.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const script = join(here, 'check-eol.mjs')

function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout
}

function put(dir, file, content) {
  const full = join(dir, file)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}

function runCheck(cwd) {
  const r = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' })
  return { code: r.status, out: `${r.stdout}${r.stderr}` }
}

test('eolProblems: cuenta crlf y mixed, no lf, none ni binarios', () => {
  const salida = [
    'i/lf    w/crlf  attr/text eol=lf\tsrc/a.ts',
    'i/-text w/-text attr/-text\tsrc/f.woff2',
    'i/lf    w/lf    attr/text eol=lf\tsrc/b.ts',
    'i/none  w/none  attr/text eol=lf\tsrc/c.json',
    'i/mixed w/mixed attr/\tscripts/d.mjs',
    'i/crlf  w/lf    attr/\t.claude/hooks/e.mjs',
    '',
  ].join('\n')
  assert.deepEqual(eolProblems(salida), [
    { path: 'src/a.ts', index: 'lf', worktree: 'crlf' },
    { path: 'scripts/d.mjs', index: 'mixed', worktree: 'mixed' },
    { path: '.claude/hooks/e.mjs', index: 'crlf', worktree: 'lf' },
  ])
  assert.deepEqual(eolProblems('i/-text w/-text attr/-text\tsrc/f.woff2\n'), [])
  assert.deepEqual(eolProblems(''), [])
})

test('check-eol en un repo temporal: nombra CRLF y mezcla, deja LF, binarios y lo de fuera', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-eol-'))
  try {
    git(dir, 'init', '-q')
    git(dir, 'config', 'user.email', 'prueba@example.com')
    git(dir, 'config', 'user.name', 'Prueba')
    git(dir, 'config', 'core.autocrlf', 'false')
    put(dir, 'src/.gitattributes', '*.woff2 binary\n')
    put(dir, 'src/lf.ts', 'const a = 1\nconst b = 2\n')
    put(dir, 'src/crlf.ts', 'const a = 1\r\nconst b = 2\r\n')
    put(dir, 'src/mixto.ts', 'const a = 1\nconst b = 2\r\n')
    put(dir, 'src/fuente.woff2', Buffer.from([0x77, 0x4f, 0x46, 0x32, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0xff]))
    put(dir, 'docs/fuera.md', '# Fuera\r\ncon CRLF\r\n')
    git(dir, 'add', '-A')
    git(dir, 'commit', '-q', '-m', 'prueba')

    const malo = runCheck(dir)
    assert.equal(malo.code, 1, malo.out)
    assert.match(malo.out, /src\/crlf\.ts/)
    assert.match(malo.out, /src\/mixto\.ts/)
    assert.doesNotMatch(malo.out, /src\/lf\.ts/)
    assert.doesNotMatch(malo.out, /fuente\.woff2/)
    assert.doesNotMatch(malo.out, /docs\/fuera\.md/)

    put(dir, 'src/crlf.ts', 'const a = 1\nconst b = 2\n')
    put(dir, 'src/mixto.ts', 'const a = 1\nconst b = 2\n')
    git(dir, 'add', '-A') // la columna i/ es el índice: también tiene que quedar en LF
    const bueno = runCheck(dir)
    assert.equal(bueno.code, 0, bueno.out)
    assert.match(bueno.out, /ficheros en LF/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
