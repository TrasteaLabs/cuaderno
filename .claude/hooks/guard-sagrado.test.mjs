// Pruebas del guardia: `node --test .claude/hooks/`. Cada caso le pasa un evento como el de Claude Code
// por la entrada estándar y mira la salida: 2 bloquea, 0 deja pasar. Lee los archivos reales del proyecto
// y no escribe nada.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const hook = join(here, 'guard-sagrado.mjs')

function run(event) {
  const input = typeof event === 'string' ? event : JSON.stringify(event)
  const r = spawnSync(process.execPath, [hook], { input, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: root } })
  return r.status
}
const shell = (command, tool = 'Bash') => run({ tool_name: tool, tool_input: { command } })
const edit = (file, old_string, new_string, replace_all = false) =>
  run({ tool_name: 'Edit', tool_input: { file_path: join(root, file), old_string, new_string, replace_all } })
const write = (file, content) => run({ tool_name: 'Write', tool_input: { file_path: join(root, file), content } })

const MIGRATE = 'src/store/migrate.ts'
const migrate = readFileSync(join(root, MIGRATE), 'utf8')
const BLOCK = 2
const PASS = 0

test('borrados físicos y tablas fuera desde la terminal', () => {
  assert.equal(shell('sqlite3 cuaderno.db "DELETE FROM records WHERE 1"'), BLOCK)
  assert.equal(shell('sqlite3 cuaderno.db "delete from files"'), BLOCK)
  assert.equal(shell('sqlite3 cuaderno-prueba.db "DELETE FROM records"'), PASS)
  assert.equal(shell('sqlite3 cuaderno.db "DROP TABLE records"'), BLOCK)
  assert.equal(shell('sqlite3 cuaderno.db "DELETE FROM records"', 'PowerShell'), BLOCK)
  assert.equal(shell('sqlite3 cuaderno.db "SELECT count(*) FROM records"'), PASS)
})

test('git push --force, nunca; un push normal, sí', () => {
  assert.equal(shell('git push --force origin main'), BLOCK)
  assert.equal(shell('git push -f'), BLOCK)
  assert.equal(shell('git push --force-with-lease'), BLOCK)
  assert.equal(shell('git push origin +main'), BLOCK)
  assert.equal(shell('git push origin main'), PASS)
  assert.equal(shell('git push origin main && rm -f tmp.txt'), PASS)
  assert.equal(shell('git push origin feature-flags'), PASS)
})

test('la clave de firma y las contraseñas no se leen ni se copian', () => {
  assert.equal(shell('cat ~/.gradle/gradle.properties'), BLOCK)
  assert.equal(shell('cp ~/.cuaderno/cuaderno-release.jks /tmp/'), BLOCK)
  assert.equal(shell('base64 cuaderno-release.jks'), BLOCK)
  assert.equal(shell('cat .env.web.local'), BLOCK)
  assert.equal(shell('Get-Content $HOME\\.gradle\\gradle.properties', 'PowerShell'), BLOCK)
  // Comprobar que existen, o tocar lo que no es secreto, sí.
  assert.equal(shell('ls ~/.cuaderno'), PASS)
  assert.equal(shell('cat android/gradle.properties'), PASS)
  assert.equal(shell('node -e "console.log(process.env.HOME)" > salida.txt'), PASS)
  assert.equal(shell('cd android && ./gradlew assembleRelease -q'), PASS)
})

test('migrate.ts no se cambia desde la terminal, pero se puede leer', () => {
  assert.equal(shell(`sed -i 's/TEXT/BLOB/' ${MIGRATE}`), BLOCK)
  assert.equal(shell(`echo "x" >> ${MIGRATE}`), BLOCK)
  assert.equal(shell('Set-Content src\\store\\migrate.ts "x"', 'PowerShell'), BLOCK)
  assert.equal(shell(`grep -n CREATE ${MIGRATE} 2>/dev/null`), PASS)
  assert.equal(shell(`git diff -- ${MIGRATE}`), PASS)
})

test('una migración publicada no se edita', () => {
  assert.equal(edit(MIGRATE, '    value TEXT NOT NULL\n', '    value TEXT\n'), BLOCK)
  assert.equal(edit(MIGRATE, '  CREATE INDEX files_hlc ON files(hlc);\n', ''), BLOCK)
  const whole = migrate.slice(migrate.indexOf('  // 1:'), migrate.indexOf('\n]\n'))
  assert.equal(edit(MIGRATE, whole, ''), BLOCK)
  assert.equal(write(MIGRATE, migrate.replace('name TEXT NOT NULL', 'name TEXT')), BLOCK)
})

test('añadir una migración al final, sí, con el ancla que sea', () => {
  const added = "  // 2: prueba\n  `ALTER TABLE records ADD COLUMN extra TEXT;`,\n]"
  assert.equal(edit(MIGRATE, '  `,\n]', '  `,\n' + added), PASS)
  assert.equal(edit(MIGRATE, '    value TEXT NOT NULL\n  );\n  `,\n]', '    value TEXT NOT NULL\n  );\n  `,\n' + added), PASS)
  assert.equal(write(MIGRATE, migrate.replace('  `,\n]', '  `,\n' + added)), PASS)
  // El resto del archivo (comentarios, la función) se puede tocar.
  assert.equal(edit(MIGRATE, 'Solo se añaden al final', 'Solo se añaden al final, siempre'), PASS)
})

test('crypto.ts no se reescribe entero', () => {
  assert.equal(write('src/store/backup/crypto.ts', 'export {}\n'), BLOCK)
})

test('el código no gana borrados físicos nuevos', () => {
  const app = readFileSync(join(root, 'src/app/App.tsx'), 'utf8')
  const reset = app.split('\n').find((l) => l.includes('DELETE FROM records'))
  assert.ok(reset, 'el reinicio del cuaderno de prueba sigue en App.tsx')
  // Tocar la línea del reinicio sin añadir borrados pasa; añadir otro, no.
  assert.equal(edit('src/app/App.tsx', reset, reset + ' // reinicio'), PASS)
  assert.equal(
    edit('src/store/records.ts', 'export ', "const purge = 'DELETE FROM records WHERE deleted_at IS NOT NULL'\nexport "),
    BLOCK,
  )
  assert.equal(write('src/store/purge.ts', 'export const sql = "DROP TABLE files"\n'), BLOCK)
  assert.equal(write('src/store/purge.test.ts', 'const sql = "DELETE FROM records"\n'), PASS)
})

test('claves y variables locales no se editan', () => {
  assert.equal(write('android/app/cuaderno-release.jks', ''), BLOCK)
  assert.equal(write('.env.web.local', 'X=1'), BLOCK)
  assert.equal(run({ tool_name: 'Edit', tool_input: { file_path: 'C:\\Users\\usuario\\.gradle\\gradle.properties', old_string: 'a', new_string: 'b' } }), BLOCK)
  assert.equal(edit('android/gradle.properties', 'android.useAndroidX=true', 'android.useAndroidX=true\n'), PASS)
})

test('sin evento legible, o con lo que no le toca, deja pasar', () => {
  assert.equal(run('no es json'), PASS)
  assert.equal(run({ tool_name: 'Read', tool_input: { file_path: join(root, MIGRATE) } }), PASS)
  assert.equal(edit(MIGRATE, 'esto no está en el archivo', 'da igual'), PASS)
})

// Encargo 009 (H4, H5, H6): la app de la familia (com.alvaro.cuaderno) no se para, vacía ni desinstala desde la terminal;
// «Cuaderno dev» (com.alvaro.cuaderno.dev) sí. Los comandos son solo texto: nunca se ejecuta adb.
const FAMILY = 'com.alvaro.cuaderno'
const NEW_FAMILY = 'com.trastealabs.cuaderno'
const familyCommands = (app) => [
  `adb shell am force-stop ${app}`,
  `adb shell am kill ${app}`,
  `adb shell pm clear ${app}`,
  `adb shell pm uninstall ${app}`,
  `adb uninstall ${app}`,
  `adb shell run-as ${app} rm -rf files`,
  `adb shell "run-as ${app} sh -c 'cd files; rm -r prueba'"`,
]

test('la app de la familia no se para, vacía ni desinstala desde la terminal', () => {
  for (const cmd of familyCommands(FAMILY)) assert.equal(shell(cmd), BLOCK, cmd)
  // 021: la app nueva también, y la de antes sigue protegida hasta la mudanza.
  for (const cmd of familyCommands(NEW_FAMILY)) assert.equal(shell(cmd), BLOCK, cmd)
  for (const cmd of familyCommands(FAMILY).slice(0, 5)) {
    assert.equal(shell(cmd.replace('adb ', 'adb -s 192.168.1.20:40123 ')), BLOCK, `con -s: ${cmd}`)
  }
  assert.equal(shell(`adb shell "am force-stop ${FAMILY}"`), BLOCK)
  assert.equal(shell(`adb shell "pm clear ${FAMILY}"`), BLOCK)
  assert.equal(shell(`adb -s 192.168.1.20:40123 shell "am force-stop ${FAMILY}"`), BLOCK)
  assert.equal(shell(`adb shell "am force-stop ${FAMILY}"`, 'PowerShell'), BLOCK)
  assert.equal(shell(`adb install -r a.apk && adb shell pm clear ${FAMILY}`), BLOCK)
  assert.equal(shell(`pm uninstall -k --user 0 ${FAMILY}`), BLOCK)
  // El aviso nombra la app de la familia y la de depuración.
  const r = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: `adb uninstall ${FAMILY}` } }),
    encoding: 'utf8',
  })
  assert.match(r.stderr, /app de la familia/)
  assert.match(r.stderr, /com\.trastealabs\.cuaderno\.dev/)
})

test('«Cuaderno dev», instalar encima, abrir y mirar la app de la familia pasan', () => {
  for (const cmd of familyCommands(`${FAMILY}.dev`)) assert.equal(shell(cmd), PASS, cmd)
  assert.equal(shell(`adb shell am force-stop ${FAMILY}.devtools`), PASS)
  assert.equal(shell('adb install -r entregas/Cuaderno-2.7.0.apk'), PASS)
  assert.equal(shell('adb install entregas/Cuaderno-2.7.0.apk'), PASS)
  assert.equal(shell(`adb shell am start -n ${FAMILY}/.MainActivity`), PASS)
  assert.equal(shell(`adb shell pidof ${FAMILY}`), PASS)
  assert.equal(shell(`adb shell pm list packages | grep ${FAMILY}`), PASS)
  assert.equal(shell(`adb shell am force-stop ${FAMILY}.dev && adb shell am start -n ${FAMILY}/.MainActivity`), PASS)
  assert.equal(shell(`adb shell run-as ${FAMILY}.dev rm -rf files`), PASS)
  for (const cmd of familyCommands(`${NEW_FAMILY}.dev`)) assert.equal(shell(cmd), PASS, cmd)
  assert.equal(shell(`adb shell am start -n ${NEW_FAMILY}/.MainActivity`), PASS)
})
