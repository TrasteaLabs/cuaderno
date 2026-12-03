/**
 * Los textos que puede ver quien usa la app (016, el cazador de femeninos): las cadenas, las plantillas y el texto JSX
 * de `src/` (sin tests, `src/dev`, `src/test` ni los datos de demo), las de los JSON de `src/content`, los
 * `<string>` de `strings.xml` y las cadenas de los `.java` de Android. Los comentarios no cuentan: no se ven.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import ts from 'typescript'

export interface VisibleText {
  file: string
  line: number
  text: string
}

const SKIP = ['src/dev/', 'src/test/', 'src/app/demo/']
const isTest = (f: string) => /\.test\.tsx?$/.test(f)

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

/** Cadenas y texto JSX de un fichero TS o TSX, con su línea. */
export function tsTexts(file: string, source: string): VisibleText[] {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind)
  const out: VisibleText[] = []
  const push = (node: ts.Node, text: string) => out.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text })
  const visit = (node: ts.Node) => {
    // Los `import … from '…'` no son texto.
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return
    // Lo que no se ve: tipos (`'nacida' | 'vacia'`), comparaciones (`tab === 'ella'`), `case 'x':` y `obj['x']`.
    if (ts.isLiteralTypeNode(node) || ts.isCaseClause(node) || ts.isElementAccessExpression(node)) {
      if (ts.isCaseClause(node)) node.statements.forEach(visit)
      if (ts.isElementAccessExpression(node)) visit(node.expression)
      return
    }
    if (ts.isBinaryExpression(node) && /^(===|!==|==|!=)$/.test(node.operatorToken.getText(sf))) return
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) push(node, node.text)
    else if (ts.isTemplateExpression(node)) {
      push(node, [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(' … '))
    } else if (ts.isJsxText(node)) {
      if (node.text.trim()) push(node, node.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

/** Las cadenas de un JSON (valores, no claves). */
function jsonTexts(file: string, source: string): VisibleText[] {
  const out: VisibleText[] = []
  const lines = source.split('\n')
  const each = (v: unknown) => {
    if (typeof v === 'string') {
      const i = lines.findIndex((l) => l.includes(JSON.stringify(v).slice(1, -1)))
      out.push({ file, line: i + 1, text: v })
    } else if (Array.isArray(v)) v.forEach(each)
    else if (v && typeof v === 'object') Object.values(v).forEach(each)
  }
  each(JSON.parse(source))
  return out
}

/** `<string name="…">texto</string>` de Android. */
function xmlTexts(file: string, source: string): VisibleText[] {
  return source.split('\n').flatMap((l, i) => [...l.matchAll(/<string[^>]*>([^<]*)<\/string>/g)].map((m) => ({ file, line: i + 1, text: m[1] })))
}

/** Las cadenas entre comillas de un `.java`, fuera de los comentarios de línea. */
function javaTexts(file: string, source: string): VisibleText[] {
  return source.split('\n').flatMap((l, i) => {
    const code = l.replace(/^\s*(\/\/|\*|\/\*).*$/, '')
    return [...code.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => ({ file, line: i + 1, text: m[1] }))
  })
}

export function textsOf(file: string, source: string): VisibleText[] {
  if (/\.tsx?$/.test(file)) return tsTexts(file, source)
  if (file.endsWith('.json')) return jsonTexts(file, source)
  if (file.endsWith('.xml')) return xmlTexts(file, source)
  if (file.endsWith('.java')) return javaTexts(file, source)
  return []
}

/** Todos los ficheros que se revisan, con rutas relativas y `/`. */
export function visibleFiles(root = process.cwd()): string[] {
  const rel = (p: string) => relative(root, p).split(sep).join('/')
  const src = walk(join(root, 'src'))
    .map(rel)
    .filter((f) => /\.(tsx?|json)$/.test(f) && !isTest(f) && !SKIP.some((s) => f.startsWith(s)) && !f.endsWith('.d.ts'))
    // Los JSON de fuera de src/content son de pruebas o configuración; los golden, salidas de tests.
    .filter((f) => !f.endsWith('.json') || f.startsWith('src/content/'))
    // Las tablas de la OMS son números.
    .filter((f) => !/who-(girls|boys)\.json$/.test(f))
  const android = walk(join(root, 'android/app/src/main'))
    .map(rel)
    .filter((f) => /res\/values[^/]*\/strings\.xml$/.test(f) || f.endsWith('.java'))
  return [...src, ...android]
}

export function visibleTexts(root = process.cwd()): VisibleText[] {
  return visibleFiles(root).flatMap((f) => textsOf(f, readFileSync(join(root, f), 'utf8')))
}
