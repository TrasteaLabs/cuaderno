// Hook PostToolUse (Edit, Write), en segundo plano con asyncRewake: tras editar un .ts o .tsx de src/
// que no sea un test, pasa los tipos y, si hay errores, despierta a Claude (salida 2) con solo las
// primeras líneas, para que no lea un log entero. En este equipo `tsc -b` tarda unos 15 s, así que no
// frena cada edición: espera un momento y, si llega otra edición, deja que la compruebe esa. No deshace nada.

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

let event = {}
try {
  event = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}

const path = String(event.tool_input?.file_path ?? '').replace(/\\/g, '/')
// Los tests se escriben antes que el código (TDD): sus errores de tipos son de esperar.
if (!/\/src\/.*\.tsx?$/.test(path) || /\.test\.tsx?$/.test(path)) process.exit(0)

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const tmp = join(cwd, 'node_modules', '.tmp')
mkdirSync(tmp, { recursive: true })
const stamp = join(tmp, 'claude-tipos.stamp')
const me = `${process.pid}-${Date.now()}`
const latest = () => {
  try {
    return readFileSync(stamp, 'utf8')
  } catch {
    return ''
  }
}

writeFileSync(stamp, me)
await sleep(3000)
if (latest() !== me) process.exit(0)

const tsc = join(cwd, 'node_modules', 'typescript', 'bin', 'tsc')
const args = ['-b', '--pretty', 'false']
const r = existsSync(tsc)
  ? spawnSync(process.execPath, [tsc, ...args], { cwd, encoding: 'utf8', timeout: 110_000 })
  : spawnSync('npx', ['tsc', ...args], { cwd, shell: true, encoding: 'utf8', timeout: 110_000 })
// Si hubo otra edición mientras tanto, la comprobación que vale es la suya.
if (latest() !== me) process.exit(0)

const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
// La app y los tests son dos proyectos que incluyen los mismos archivos: cada error saldría dos veces.
const errors = [...new Set(out.split(/\r?\n/).filter((l) => /error TS\d+/.test(l)))]
if (errors.length === 0) process.exit(0)

const shown = errors.slice(0, 12).join('\n')
const more = errors.length > 12 ? `\n… y ${errors.length - 12} más` : ''
process.stderr.write(`[tipos] ${errors.length} error(es) de tipos tras editar ${path}:\n${shown}${more}\n`)
process.exit(2)
