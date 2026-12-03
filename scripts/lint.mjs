// `npm run lint`: pasa ESLint y resume. Los errores salen enteros; los avisos, contados por regla, para
// no llenar la salida (el detalle, con `npx eslint .`). Falla si hay errores o si los avisos pasan del
// tope, que solo puede bajar: al arreglar alguno, se baja MAX_WARNINGS (ver eslint.config.js).

import { ESLint } from 'eslint'

const MAX_WARNINGS = 59

const eslint = new ESLint()
const results = await eslint.lintFiles(['.'])
const errors = results.reduce((n, r) => n + r.errorCount + r.fatalErrorCount, 0)
const byRule = new Map()
for (const r of results) for (const m of r.messages) if (m.severity === 1) byRule.set(m.ruleId, (byRule.get(m.ruleId) ?? 0) + 1)
const warnings = [...byRule.values()].reduce((a, b) => a + b, 0)

if (errors) process.stdout.write((await eslint.loadFormatter('stylish')).format(ESLint.getErrorResults(results)))
const detail = [...byRule].map(([rule, n]) => `${n} ${rule}`).join(', ')
console.log(`ESLint: ${errors} errores y ${warnings} avisos (tope ${MAX_WARNINGS})${detail ? `: ${detail}` : ''}.`)
if (warnings > MAX_WARNINGS) console.log('Hay avisos nuevos: arréglalos (`npx eslint .` los enseña con su línea).')
else if (warnings < MAX_WARNINGS) console.log(`Han bajado: pon MAX_WARNINGS = ${warnings} en scripts/lint.mjs.`)
if (errors || warnings > MAX_WARNINGS) process.exitCode = 1
