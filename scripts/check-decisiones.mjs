// `node scripts/check-decisiones.mjs` (dentro de `npm run check`): las decisiones viven en
// `docs/decisiones/<tema>.md` y `docs/DECISIONES.md` es su índice. Comprueba que los dos lados tienen
// las mismas decisiones, numeradas de la D1 a la mayor sin huecos ni repetidas; que cada línea del
// índice enlaza al archivo donde está la decisión, con el mismo título que su encabezado (un cambio de
// estado no deja el índice atrás); y que todo enlace relativo de `docs/decisiones/` existe en disco.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const docs = join(root, 'docs')
const dir = join(docs, 'decisiones')
const errors = []

const HEADING = /^## D(\d+)\. (.+)$/
const INDEX_LINE = /^- \[D(\d+)\. (.+)\]\((decisiones\/[^)]+)\)$/
const LINK = /\]\(([^)\s]+)\)/g

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n').split('\n')

/** Cada número con sus apariciones: [{ file, title }]. */
function collect(entries) {
  const byNumber = new Map()
  for (const [n, where] of entries) byNumber.set(n, [...(byNumber.get(n) ?? []), where])
  return byNumber
}

function checkSequence(byNumber, side) {
  for (const [n, list] of byNumber) if (list.length > 1) errors.push(`${side}: D${n} aparece ${list.length} veces (${list.map((w) => w.file).join(', ')}).`)
  const max = Math.max(0, ...byNumber.keys())
  for (let n = 1; n <= max; n++) if (!byNumber.has(n)) errors.push(`${side}: falta la D${n} (la mayor es la D${max}).`)
}

const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).sort() : []
if (!files.length) errors.push('No hay ningún archivo en docs/decisiones/.')

const headings = []
for (const file of files) {
  const lines = read(join(dir, file))
  for (const line of lines) {
    const m = HEADING.exec(line)
    if (m) headings.push([Number(m[1]), { file: `decisiones/${file}`, title: m[2] }])
    for (const [, target] of line.matchAll(LINK)) {
      if (/^[a-z]+:/i.test(target) || target.startsWith('#')) continue
      const path = target.split('#')[0]
      if (!existsSync(join(dir, path))) errors.push(`decisiones/${file}: el enlace «${target}» no existe en disco.`)
    }
  }
}

const index = []
for (const line of read(join(docs, 'DECISIONES.md'))) {
  const m = INDEX_LINE.exec(line)
  if (m) index.push([Number(m[1]), { file: m[3], title: m[2] }])
}

const inFiles = collect(headings)
const inIndex = collect(index)
checkSequence(inFiles, 'docs/decisiones')
checkSequence(inIndex, 'El índice')

for (const [n, [where]] of inFiles) {
  const line = inIndex.get(n)?.[0]
  if (!line) errors.push(`D${n} (${where.file}) no tiene línea en el índice.`)
  else if (line.file !== where.file) errors.push(`El índice enlaza la D${n} a ${line.file}, pero está en ${where.file}.`)
  else if (line.title !== where.title) errors.push(`El título de la D${n} no coincide:\n  índice:     ${line.title}\n  encabezado: ${where.title}`)
}
for (const [n, [line]] of inIndex) if (!inFiles.has(n)) errors.push(`El índice tiene la D${n} (${line.file}), pero no está en ningún archivo.`)

if (errors.length) {
  console.log(`Decisiones: ${errors.length} problemas.\n- ${errors.join('\n- ')}`)
  process.exitCode = 1
} else console.log(`Decisiones: ${inFiles.size} en ${files.length} archivos, todas en el índice.`)
