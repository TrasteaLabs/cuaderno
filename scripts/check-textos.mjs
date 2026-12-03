// `npm run check:textos` (encargo 013): cuenta las palabras de texto explicativo de la interfaz para que no vuelva a
// crecer. Falla si pasan del tope, que solo puede bajar, como el de `check:tokens`: al quitar texto, se baja
// MAX_WORDS. La regla del texto está en docs/DISENO.md («Cristal en Cuaderno», el texto).
//
// Cuenta, en los .tsx y .ts de src/app (sin tests, `demo` ni `guides`):
//   los párrafos (`<p>`): su texto fijo, con lo que lleva entre llaves (las dos ramas de un `? :` cuentan);
//   las props `sub`, `hint`, `note`, `detail` y `text`, en JSX y en objetos (`confirm({ text })`, tablas de textos).
// Solo los textos de 5 palabras o más: un título corto o una etiqueta no son explicación. Nunca los `aria-*`.
//
// `--detalle` lista los ficheros de más a menos palabras.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

/** Línea base medida el 27/11/2026 en la etiqueta `antes-013`: 5.238 palabras en 346 textos. El 013 la dejó en 2.307 (el 44 %), con «Su desarrollo» fuera del encargo. */
export const BASELINE = 5238
// 021: +46 por Ajustes › Actualizaciones, una pantalla nueva (lo que se baja, el permiso de Android y la privacidad).
export const MAX_WORDS = 2304

const ROOT = 'src/app'
const SKIP_DIRS = ['src/app/demo/', 'src/app/guides/']
const PROPS = new Set(['sub', 'hint', 'note', 'detail', 'text'])
const MIN_WORDS = 5

/** Las palabras de un texto: lo que lleva alguna letra o cifra. */
export const wordsOf = (text) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

/** Los trozos de texto fijo dentro de una expresión: cadenas, plantillas (sin lo de `${}`) y texto JSX. */
function literals(node, out = []) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) out.push(node.text)
  else if (ts.isTemplateExpression(node)) {
    out.push(node.head.text)
    for (const span of node.templateSpans) {
      literals(span.expression, out)
      out.push(span.literal.text)
    }
  } else if (ts.isJsxText(node)) out.push(node.text)
  else if (ts.isJsxAttribute(node)) return out
  // Lo que se compara o indexa no se ve: `x === 'noche'`, `obj['clave']`.
  else if (ts.isBinaryExpression(node) && /^(===|!==|==|!=|in|instanceof)$/.test(node.operatorToken.getText())) return out
  else if (ts.isElementAccessExpression(node) || ts.isCallExpression(node)) {
    // Las llamadas: solo lo que se escribe en sus argumentos de texto (`plural(n, 'siesta', 'siestas')`).
    if (ts.isCallExpression(node)) for (const a of node.arguments) literals(a, out)
    return out
  } else node.forEachChild((c) => void literals(c, out))
  return out
}

/** Los textos explicativos de un fichero: `{ line, words, text }` de cada uno con 5 palabras o más. */
export function countTexts(source, file = 'x.tsx') {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out = []
  const add = (node, pieces) => {
    const text = pieces.join(' ').replace(/\s+/g, ' ').trim()
    const words = wordsOf(text)
    if (words >= MIN_WORDS) out.push({ line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, words, text })
  }
  const visit = (node) => {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'p') {
      add(node, node.children.flatMap((c) => literals(c)))
      return
    }
    // Un punto de una lista: su propio texto; lo que lleve dentro con etiqueta propia (`<p>`, `<Row sub>`) se cuenta aparte.
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'li') {
      add(node, node.children.flatMap((c) => (ts.isJsxElement(c) && /^[a-z]/.test(c.openingElement.tagName.getText()) && !['p', 'ul', 'ol'].includes(c.openingElement.tagName.getText()) ? literals(c) : ts.isJsxText(c) || ts.isJsxExpression(c) ? literals(c) : [])))
      node.children.forEach((c) => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c) ? visit(c) : undefined)
      return
    }
    if (ts.isJsxAttribute(node) && PROPS.has(node.name.getText()) && node.initializer) {
      add(node, literals(node.initializer))
      return
    }
    if (ts.isPropertyAssignment(node) && PROPS.has(node.name.getText().replace(/['"]/g, ''))) {
      add(node, literals(node.initializer))
      return
    }
    node.forEachChild(visit)
  }
  visit(sf)
  return out
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

export function scan(root = ROOT) {
  const files = walk(root)
    .map((p) => relative('.', p).split(sep).join('/'))
    .filter((f) => /\.(tsx?|ts)$/.test(f) && !/\.test\.tsx?$/.test(f) && !SKIP_DIRS.some((d) => f.startsWith(d)))
  return files.map((file) => {
    const texts = countTexts(readFileSync(file, 'utf8'), file)
    return { file, texts, words: texts.reduce((m, t) => m + t.words, 0) }
  })
}

function main() {
  const all = scan()
  const total = all.reduce((m, f) => m + f.words, 0)
  const count = all.reduce((m, f) => m + f.texts.length, 0)
  if (process.argv.includes('--detalle')) {
    for (const f of [...all].sort((a, b) => b.words - a.words).filter((f) => f.words)) console.log(`${String(f.words).padStart(5)}  ${f.file}`)
  }
  console.log(`check:textos: ${total} palabras en ${count} textos explicativos (tope ${MAX_WORDS}; línea base ${BASELINE}).`)
  if (total > MAX_WORDS) {
    console.error(`check:textos: hay ${total - MAX_WORDS} palabras de más. Acortad lo nuevo (docs/DISENO.md, el texto) o, si de verdad hace falta, explicadlo en la revisión.`)
    process.exit(1)
  }
  if (total < MAX_WORDS) console.log(`check:textos: ya se puede bajar MAX_WORDS a ${total} en scripts/check-textos.mjs.`)
}

if (import.meta.url === pathToFileURL(fileURLToPath(import.meta.url)).href && process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main()
