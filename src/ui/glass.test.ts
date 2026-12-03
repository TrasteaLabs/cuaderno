/**
 * H3: nunca cristal sobre cristal, y el desenfoque solo en lo quieto con contenido detrás (D82, decisión 1 del
 * plan): la barra de pestañas y la del sueño. Se lee el código: qué clases son cristal lo dice glass.css.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const SRC = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const rel = (p: string) => relative(SRC, p).replaceAll('\\', '/')
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

const files = walk(SRC)
const tsx = files.filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx'))
const cssFiles = files.filter((f) => f.endsWith('.css'))
const glassCss = strip(readFileSync(join(SRC, 'ui/glass.css'), 'utf8'))

/** Las clases que glass.css viste de cristal (las del primer bloque, el material). */
const GLASS_CLASSES = (() => {
  const head = glassCss.slice(0, glassCss.indexOf('{'))
  return head.split(',').map((s) => s.trim().replace(/^\./, ''))
})()

/** Las clases literales de un atributo className (cadena o plantilla; lo dinámico, por sus trozos fijos). */
function classesOf(attr: ts.JsxAttribute): string[] {
  const init = attr.initializer
  if (!init) return []
  const text = ts.isStringLiteral(init) ? init.text : init.getText()
  return text.split(/[\s`'"{}$()?:|&+]+/).filter(Boolean)
}

/** Cada elemento JSX con su clase de cristal, y si tiene un antepasado de cristal en el mismo fichero. */
function nestedGlass(file: string, text = readFileSync(file, 'utf8')): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out: string[] = []
  const visit = (node: ts.Node, inside: string | null) => {
    let here = inside
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const cls = node.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === 'className')
      const glass = cls ? classesOf(cls).find((c) => GLASS_CLASSES.includes(c)) : undefined
      if (glass) {
        const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1
        if (inside) out.push(`${rel(file)}:${line} .${glass} dentro de ${inside}`)
        here = `.${glass} (l. ${line})`
      }
    }
    // Los hijos de un elemento cuelgan de su JsxElement; el cristal del de apertura vale para ellos.
    if (ts.isJsxElement(node)) {
      visit(node.openingElement, inside)
      const cls = node.openingElement.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === 'className')
      const glass = cls ? classesOf(cls).find((c) => GLASS_CLASSES.includes(c)) : undefined
      const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1
      for (const child of node.children) visit(child, glass ? `.${glass} (l. ${line})` : inside)
      return
    }
    ts.forEachChild(node, (c) => visit(c, here))
  }
  visit(source, null)
  return out
}

// Recorre todos los .tsx con el compilador de TypeScript: con el PC cargado pasó de 5 s (012).
describe('cristal (H3)', { timeout: 20000 }, () => {
  it('glass.css define el material, el desenfoque y el opaco', () => {
    expect(GLASS_CLASSES).toContain('glass')
    expect(glassCss).toMatch(/\.glass--blur\s*\{[^}]*backdrop-filter:\s*var\(--glass-blur\)/)
    expect(glassCss).toMatch(/\.glass--blur\s*\{[^}]*-webkit-backdrop-filter:\s*var\(--glass-blur\)/)
    expect(glassCss).toMatch(/\.glass--opaque\s*\{[^}]*backdrop-filter:\s*none/)
  })

  // Encargo 004: fuera la barra del sueño; el desenfoque queda solo en la barra de pestañas.
  it('.glass--blur solo en la barra de pestañas', () => {
    const users = tsx.filter((f) => readFileSync(f, 'utf8').includes('glass--blur')).map(rel).sort()
    expect(users).toEqual(['app/Shell.tsx'])
    const shell = readFileSync(join(SRC, 'app/Shell.tsx'), 'utf8')
    expect(shell).toMatch(/<nav [^>]*className="nav glass glass--blur"/)
  })

  it('ningún otro CSS desenfoca: backdrop-filter solo en glass.css', () => {
    // tokens.css solo lo nombra en su @supports (si no hay desenfoque, todo opaco).
    const blurring = cssFiles.filter((f) => !f.endsWith('tokens.css')).filter((f) => /(?<![\w-])backdrop-filter\s*:\s*(?!none)/.test(strip(readFileSync(f, 'utf8')))).map(rel)
    expect(blurring).toEqual(['ui/glass.css'])
  })

  it('ningún .glass dentro de otro en los componentes', () => {
    expect(tsx.flatMap((f) => nestedGlass(f))).toEqual([])
  })

  it('el detector ve un cristal dentro de otro, también a varios niveles', () => {
    const inner = GLASS_CLASSES.at(-1)
    const text = `export const X = () => <div className="glass"><section><ul className={\`${inner} x\`} /></section></div>`
    expect(nestedGlass(join(SRC, 'ui/X.tsx'), text)).toEqual([`ui/X.tsx:1 .${inner} dentro de .glass (l. 1)`])
    expect(nestedGlass(join(SRC, 'ui/X.tsx'), `export const X = () => <><div className="glass" /><div className="glass" /></>`)).toEqual([])
  })
})
