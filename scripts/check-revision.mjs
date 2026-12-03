// `node scripts/check-revision.mjs` (paso 1 de la skill `publicar`, no de `npm run check`: un commit no
// debe ponerse rojo en enero por algo ajeno a él). Lee la tabla de `src/content/REVISION.md` y avisa de
// los bloques cuyo mes de revisión ya ha pasado; sale con 1 si hay alguno. Que la tabla diga lo mismo
// que el código lo comprueba `src/content/revision.test.ts`. Con `--hoy AAAA-MM-DD`, otra fecha (para probarlo).

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ROW = /^\| `([a-z-]+)` \| ([^|]+) \| (\d{4}-\d{2}-\d{2}) \| (enero|septiembre|anual) \| (\d{4}-\d{2}) \|/

const arg = process.argv.indexOf('--hoy')
const now = arg > 0 ? process.argv[arg + 1] : new Date().toLocaleDateString('sv-SE')
const month = now.slice(0, 7)

const rows = readFileSync(join(root, 'src/content/REVISION.md'), 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n')
  .map((l) => ROW.exec(l))
  .filter(Boolean)
  .map(([, id, label, reviewedAt, every, next]) => ({ id, label: label.trim(), reviewedAt, every, next }))

if (!rows.length) {
  console.error('check-revision: no se ha encontrado la tabla de src/content/REVISION.md')
  process.exit(1)
}

const due = rows.filter((r) => r.next < month)
if (due.length) {
  console.error(`check-revision: ${due.length === 1 ? 'un bloque ha pasado' : `${due.length} bloques han pasado`} su mes de revisión (hoy, ${now}):`)
  for (const r of due) console.error(`  - ${r.label} (\`${r.id}\`): revisado el ${r.reviewedAt}, tocaba en ${r.next}`)
  console.error('Revisadlos con la skill contenido-con-fuentes (§4) antes de entregar, o decidid con quien mantiene la app entregar igualmente.')
  process.exit(1)
}
const next = rows.map((r) => r.next).sort()[0]
console.log(`check-revision: ${rows.length} bloques al día; la próxima revisión, en ${next}.`)
