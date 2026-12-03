// `npm run check:tokens`: cuenta los valores de diseño escritos a mano fuera de src/ui/tokens.css (encargo 001,
// plan «Qué es un valor a mano»). Falla si pasan del tope, que solo puede bajar, como el de ESLint: al quitar
// alguno, se baja MAX_HAND_VALUES. P7 lo deja en 0.
//
// Cuenta, en los .css de src/ y en los style={{…}} de los .tsx:
//   colores literales (#…, rgb(), hsl(), oklch() y nombres de color; no transparent, currentColor ni inherit);
//   font-family; font-size salvo en em, % o inherit; border-radius salvo 0, 50% o inherit; box-shadow salvo none;
//   duraciones y curvas en transition y animation; backdrop-filter salvo none.
// Excepción en línea: /* token-ok: <porqué> */ en la misma línea o en la de antes; se lista aparte.
//
// Aparte (003 P1), los style={variable} de los .tsx: lo que llevan no se puede leer aquí, así que se cuentan con
// su propio tope, MAX_STYLE_VARS, que también solo puede bajar.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const MAX_HAND_VALUES = 0
export const MAX_STYLE_VARS = 7

const SKIP_FILES = ['src/ui/tokens.css', 'src/ui/fonts.css', 'src/ui/album.css', 'src/app/demo/art.ts', 'src/app/memories/archive.ts', 'src/ui/FoodPicto.tsx']
const SKIP_DIRS = ['src/content/']

// Los nombres de color de CSS (sin transparent ni currentColor, que no cuentan).
const NAMED = 'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
const NAMED_RE = new RegExp(`(?<![\\w-])(?:${NAMED.split(' ').join('|')})(?![\\w-])`, 'i')
const COLOR_FN_RE = /#[0-9a-f]{3,8}(?![\w-])|(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\(/i
const DURATION_RE = /(?<![\w-])\d*\.?\d+m?s(?![\w-])/
const CURVE_RE = /(?<![\w-])(?:cubic-bezier\(|steps\(|ease(?:-in-out|-in|-out)?(?![\w-])|linear(?![\w-]))/

/** Quita los var(…) (con anidados) y los url(…), que nunca son valores a mano. */
function stripRefs(value) {
  let v = value.replace(/url\([^)]*\)/g, ' ')
  let prev
  do {
    prev = v
    v = v.replace(/var\([^()]*\)/g, ' ')
  } while (v !== prev)
  return v
}

/** Qué tipo de valor a mano es una declaración (null si ninguno). */
function kindOf(prop, value) {
  const p = prop.toLowerCase()
  const raw = value.trim()
  const v = stripRefs(raw).trim()
  if (/^(inherit|initial|unset|revert)$/i.test(raw)) return null
  if (p === 'font-family') return /^var\([^)]*\)$/.test(raw) ? null : 'letra'
  if (p === 'font') return v && !/^(inherit)$/.test(v) ? 'letra' : null
  if (p === 'font-size') return /\d(?:px|rem|pt|vw|vh|cqw|ch)\b/.test(v) || /^\d+$/.test(v) ? 'letra' : null
  if (/^border(-(top|bottom)-(left|right))?-radius$/.test(p)) {
    const rest = v.split(/[\s/]+/).filter(Boolean).filter((t) => !/^(0|0px|50%|calc\(|\)|-|\+|\*)$/.test(t))
    return rest.length ? 'radio' : null
  }
  if (p === 'box-shadow') return v && v !== 'none' ? 'sombra' : null
  if (p === 'backdrop-filter' || p === '-webkit-backdrop-filter') return v && v !== 'none' ? 'desenfoque' : null
  if (/^(transition|animation)(-duration|-delay|-timing-function)?$/.test(p)) {
    if (DURATION_RE.test(v.replace(/(?<![\w-])0m?s(?![\w-])/g, ' '))) return 'tiempo'
    if (CURVE_RE.test(v)) return 'curva'
  }
  if (COLOR_FN_RE.test(v) || NAMED_RE.test(v)) return 'color'
  return null
}

const lineAt = (text, index) => text.slice(0, index).split('\n').length
const camelToKebab = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())

/** Las líneas con una excepción `token-ok`. */
export function tokenOkLines(source) {
  const lines = new Set()
  source.split('\n').forEach((l, i) => {
    if (/token-ok:/.test(l)) lines.add(i + 1)
  })
  return lines
}

/** Los valores a mano de un fichero (sin los que llevan `token-ok`). */
export function countHandValues(source, file) {
  const ok = tokenOkLines(source)
  const allowed = (line) => ok.has(line) || ok.has(line - 1)
  const out = []
  if (file.endsWith('.css')) {
    // Comentarios fuera, conservando los saltos de línea para no mover los números.
    const text = source.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    for (const m of text.matchAll(/(?<=[{;\s])(-{0,2}[a-zA-Z][\w-]*)\s*:\s*([^;{}]+)(?=[;}])/g)) {
      const kind = kindOf(m[1], m[2])
      const line = lineAt(text, m.index)
      if (kind && !allowed(line)) out.push({ line, kind, text: `${m[1]}: ${m[2].trim().replace(/\s+/g, ' ')}` })
    }
  } else if (file.endsWith('.tsx')) {
    let at = source.indexOf('style={{')
    while (at >= 0) {
      let i = at + 'style={{'.length
      let depth = 2
      while (i < source.length && depth > 0) {
        if (source[i] === '{') depth++
        else if (source[i] === '}') depth--
        i++
      }
      const body = source.slice(at + 'style={{'.length, i - 2)
      const base = at + 'style={{'.length
      for (const m of body.matchAll(/([A-Za-z]+)\s*:\s*('[^']*'|"[^"]*"|`[^`]*`|-?\d*\.?\d+)/g)) {
        const prop = camelToKebab(m[1])
        let value = m[2].replace(/^['"`]|['"`]$/g, '')
        if (/^-?\d*\.?\d+$/.test(value) && /^(font-size|border-radius)$/.test(prop)) value = value === '0' ? '0' : `${value}px`
        const kind = kindOf(prop, value)
        const line = lineAt(source, base + m.index)
        if (kind && !allowed(line)) out.push({ line, kind, text: `${m[1]}: ${m[2]}` })
      }
      at = source.indexOf('style={{', i)
    }
  }
  return out
}

/** Las líneas con un `style={x}` cuyo valor no es un objeto escrito ahí (`style={{…}}`), sin contar los comentarios. */
export function countStyleVars(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(?<![:'"`\w])\/\/[^\n]*/g, (c) => ' '.repeat(c.length)) // no el // de una URL
  return [...text.matchAll(/(?<![\w.])style=\{(?!\{)/g)].map((m) => lineAt(text, m.index))
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

function main() {
  const root = join(fileURLToPath(new URL('.', import.meta.url)), '..')
  const files = walk(join(root, 'src'))
    .map((f) => relative(root, f).split(sep).join('/'))
    .filter((f) => /\.(css|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f))
    .filter((f) => !SKIP_FILES.includes(f) && !SKIP_DIRS.some((d) => f.startsWith(d)))
  let total = 0
  const byFile = []
  const exceptions = []
  for (const f of files) {
    const source = readFileSync(join(root, f), 'utf8')
    const found = countHandValues(source, f)
    total += found.length
    if (found.length) {
      const kinds = {}
      for (const x of found) kinds[x.kind] = (kinds[x.kind] ?? 0) + 1
      byFile.push([f, found.length, kinds])
    }
    for (const line of tokenOkLines(source)) exceptions.push(`${f}:${line} ${source.split('\n')[line - 1].match(/token-ok:\s*([^*}]*)/)?.[1]?.trim() ?? ''}`)
  }
  byFile.sort((a, b) => b[1] - a[1])
  const styleVars = files.filter((f) => f.endsWith('.tsx')).flatMap((f) => countStyleVars(readFileSync(join(root, f), 'utf8')).map((l) => `${f}:${l}`))
  if (process.argv.includes('--detalle')) {
    for (const f of files) for (const x of countHandValues(readFileSync(join(root, f), 'utf8'), f)) console.log(`${f}:${x.line} [${x.kind}] ${x.text}`)
  } else {
    for (const [f, n, kinds] of byFile) console.log(`  ${String(n).padStart(4)}  ${f}  (${Object.entries(kinds).map(([k, v]) => `${v} ${k}`).join(', ')})`)
  }
  if (exceptions.length) console.log(`Excepciones token-ok (${exceptions.length}):\n${exceptions.map((e) => '  ' + e).join('\n')}`)
  console.log(`check:tokens: ${total} valores a mano (tope ${MAX_HAND_VALUES}).`)
  if (total > MAX_HAND_VALUES) console.log('Hay valores a mano nuevos: pásalos a tokens (`node scripts/check-tokens.mjs --detalle` los enseña con su línea).')
  else if (total < MAX_HAND_VALUES) console.log(`Han bajado: pon MAX_HAND_VALUES = ${total} en scripts/check-tokens.mjs.`)
  if (process.argv.includes('--detalle')) for (const s of styleVars) console.log(`${s} [style={variable}]`)
  console.log(`check:tokens: ${styleVars.length} style={variable} (tope ${MAX_STYLE_VARS}).`)
  if (styleVars.length > MAX_STYLE_VARS) console.log('Hay style={variable} nuevos: pásalos a clases o a style={{…}} con tokens (`--detalle` los enseña).')
  else if (styleVars.length < MAX_STYLE_VARS) console.log(`Han bajado: pon MAX_STYLE_VARS = ${styleVars.length} en scripts/check-tokens.mjs.`)
  if (total > MAX_HAND_VALUES || styleVars.length > MAX_STYLE_VARS) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
