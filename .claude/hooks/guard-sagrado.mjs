// Hook PreToolUse (Edit, Write, Bash, PowerShell): los datos de la familia son sagrados.
// Lee el evento por la entrada estándar y bloquea (salida 2) lo que ninguna sesión debe hacer:
//  - borrados físicos de registros o archivos y DROP TABLE, en la terminal o añadidos al código;
//  - cambios en migraciones ya publicadas (solo se añade al final de MIGRATIONS);
//  - leer, copiar o editar la clave de firma, las contraseñas y las variables locales;
//  - git push --force;
//  - parar, vaciar o desinstalar la app de la familia (com.trastealabs.cuaderno, y com.alvaro.cuaderno, la de antes,
//    con datos reales hasta la mudanza) desde la terminal; «Cuaderno dev» (.dev) sí.
// Lo que bloquea lo explica por la salida de error, que Claude ve. Si el hook no arranca,
// settings.json lleva onFailure: "block": la acción tampoco pasa. Pruebas en guard-sagrado.test.mjs.

import { existsSync, readFileSync } from 'node:fs'

let event = {}
try {
  event = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  // Sin evento legible no se puede decidir: mejor no bloquear que bloquear a ciegas.
  process.exit(0)
}

const tool = event.tool_name ?? ''
const input = event.tool_input ?? {}
const norm = (p) => String(p ?? '').replace(/\\/g, '/')
const lf = (s) => String(s ?? '').replace(/\r\n/g, '\n')
const count = (text, re) => (text.match(re) ?? []).length

const PHYSICAL_DELETE = /\bDELETE\s+FROM\s+["'`]?(records|files)\b/gi
const DROP_TABLE = /\bDROP\s+TABLE\b/gi
const SECRET_IN_COMMAND = /\.(jks|keystore)\b|[\\/~]\.cuaderno\b|\.gradle[\\/]gradle\.properties|(^|[\s/\\'"=])\.env(\.[\w.-]+)?\b/i
const READS_OR_MOVES =
  /\b(cat|type|cp|copy|mv|move|rm|del|sed|awk|head|tail|less|more|grep|rg|strings|xxd|base64|curl|wget|scp|tee|keytool|openssl|Get-Content|Set-Content|Add-Content|Copy-Item|Move-Item|Remove-Item|Out-File)\b|>/i
const SECRET_FILE = /\.(jks|keystore)$|\/\.cuaderno\/|\/\.gradle\/gradle\.properties$|\/\.env(\.[\w.-]+)?$/i
const PROTECTED_SOURCE = /src[\\/]store[\\/](migrate|backup[\\/]crypto)\.ts/
// Las dos apps con datos reales (021): la de antes, hasta la mudanza (022), y la nueva. Sus «.dev», no.
const FAMILY_APP = /\bcom\.(?:alvaro|trastealabs)\.cuaderno(?![\w.-])/
const RUN_AS_FAMILY = /\brun-as\s+com\.(?:alvaro|trastealabs)\.cuaderno(?![\w.-])/
const SHELL_WRITE =
  /\b(sed|perl)\s+(-\w+\s+)*-i|\btee\b|Set-Content|Add-Content|Out-File|WriteAllText|writeFileSync|writeFile\(|\b(cp|mv|rm|Copy-Item|Move-Item|Remove-Item)\b|>{1,2}\s*["']?[^\s"'|;&]*(migrate|crypto)\.ts/i

function block(reason) {
  process.stderr.write(`[guard-sagrado] ${reason}\n`)
  process.exit(2)
}

/** Cada orden de la línea por separado: `git push origin main && rm -f x` no es un push forzado. */
function pushesForce(cmd) {
  return cmd
    .split(/&&|\|\||[;|\n]/)
    .some((part) => /\bgit\s+push\b/.test(part) && /\s(--force(-with-lease)?\b|-f\b|\+\S)/.test(part))
}

/** Parar, vaciar o desinstalar la app de la familia (nombre exacto: `.dev`, `.devtools` y `cuadernos` no casan). */
function touchesFamilyApp(cmd) {
  const stops = cmd
    .split(/&&|\|\||[;|\n]/)
    .some(
      (part) =>
        FAMILY_APP.test(part) &&
        (/\bam\s+(force-stop|kill)\b/.test(part) || /\bpm\s+(clear|uninstall)\b/.test(part) || /\badb\b.*\buninstall\b/.test(part)),
    )
  // Sobre el comando entero, para que `sh -c 'cd files; rm …'` no lo esquive.
  return stops || (RUN_AS_FAMILY.test(cmd) && /\brm\b/.test(cmd))
}

/** Las cadenas de la lista MIGRATIONS, en orden, o null si no se reconoce la lista. */
function migrationsIn(text) {
  const start = text.search(/\bconst\s+MIGRATIONS\b[^=]*=\s*\[/)
  if (start < 0) return null
  let i = text.indexOf('[', text.indexOf('=', start)) + 1
  const out = []
  while (i < text.length) {
    const c = text[i]
    if (c === ']') return out
    if (c === '/' && text[i + 1] === '/') {
      i = text.indexOf('\n', i)
      if (i < 0) return null
      continue
    }
    if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2)
      if (i < 0) return null
      i += 2
      continue
    }
    if (c === '`' || c === "'" || c === '"') {
      let j = i + 1
      while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1
      if (j >= text.length) return null
      out.push(text.slice(i + 1, j))
      i = j + 1
      continue
    }
    i++
  }
  return null
}

/** El archivo tal como quedaría tras la edición, o null si el Edit no encaja (fallará por sí solo). */
function contentAfter(before) {
  if (tool === 'Write') return lf(input.content)
  const oldText = lf(input.old_string)
  const newText = lf(input.new_string)
  if (!oldText) return before === '' ? newText : null
  if (!before.includes(oldText)) return null
  return input.replace_all ? before.split(oldText).join(newText) : before.replace(oldText, () => newText)
}

function checkMigrations(before, after) {
  const published = migrationsIn(before)
  const next = migrationsIn(after)
  if (!published) block('No reconozco la lista MIGRATIONS de migrate.ts tal como está: revísala a mano antes de seguir.')
  if (!next) block('Tras esta edición no se reconoce la lista MIGRATIONS de migrate.ts: las migraciones solo se añaden al final, sin cambiar su forma.')
  const changed = published.findIndex((m, i) => next[i] !== m)
  if (changed >= 0) block(`Esa edición cambia o quita la migración ${changed + 1}, ya publicada. Solo se añade una migración nueva al final de MIGRATIONS.`)
}

if (tool === 'Bash' || tool === 'PowerShell') {
  const cmd = String(input.command ?? '')
  if (count(cmd, PHYSICAL_DELETE) > 0 && !/cuaderno-prueba/i.test(cmd))
    block('Borrado físico de registros o archivos: en Cuaderno el borrado es siempre lógico (deleted_at). Si es el cuaderno de prueba, que el comando lo diga (cuaderno-prueba).')
  if (count(cmd, DROP_TABLE) > 0) block('DROP TABLE no se hace nunca: las migraciones solo añaden al final.')
  if (pushesForce(cmd)) block('git push --force reescribiría main: no se hace. Crea un commit nuevo.')
  if (SECRET_IN_COMMAND.test(cmd) && READS_OR_MOVES.test(cmd))
    block('Ese comando toca la clave de firma, las contraseñas o las variables locales: eso lo hace a mano quien mantiene la app.')
  if (PROTECTED_SOURCE.test(cmd) && SHELL_WRITE.test(cmd))
    block('migrate.ts y crypto.ts no se cambian desde la terminal: usa Edit, que este hook puede comprobar.')
  if (touchesFamilyApp(cmd))
    block('Eso para, vacía o desinstala la app de la familia (com.trastealabs.cuaderno o la de antes, com.alvaro.cuaderno), con sus datos reales. Para probar, usa com.trastealabs.cuaderno.dev (Cuaderno dev).')
  process.exit(0)
}

if (tool === 'Edit' || tool === 'Write') {
  const path = norm(input.file_path)
  if (SECRET_FILE.test(path)) block(`No se editan claves, contraseñas ni variables locales desde Claude (${path}).`)
  if (/src\/store\/backup\/crypto\.ts$/.test(path) && tool === 'Write')
    block('crypto.ts no se reescribe entero: cada cambio en el cifrado va con Edit, un test de compatibilidad con paquetes antiguos y una decisión en DECISIONES.')

  const before = existsSync(path) ? lf(readFileSync(path, 'utf8')) : ''
  const after = contentAfter(before)
  if (after === null) process.exit(0)

  if (/src\/store\/migrate\.ts$/.test(path)) checkMigrations(before, after)
  const isCode = /\/(src|scripts|android\/app\/src)\//.test(path) && /\.(tsx?|[cm]?js|java|kt|sql)$/.test(path) && !/\.test\.[cm]?[jt]sx?$/.test(path)
  if (isCode && (count(after, PHYSICAL_DELETE) > count(before, PHYSICAL_DELETE) || count(after, DROP_TABLE) > count(before, DROP_TABLE)))
    block('Esa edición añade un borrado físico (DELETE de records o files, o DROP TABLE). En Cuaderno el borrado es lógico (deleted_at) y las migraciones solo añaden. Si de verdad hace falta, pregunta.')
  process.exit(0)
}

process.exit(0)
