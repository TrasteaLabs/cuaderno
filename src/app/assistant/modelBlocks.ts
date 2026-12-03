/**
 * El texto del modelo, con el Markdown mínimo que pinta la app (005, arreglos tras H31): negrita y listas. Las
 * instrucciones piden texto llano, pero un modelo a veces escribe `**` o guiones, y la familia los veía tal cual. Todo
 * lo demás se queda en su texto sin las marcas: títulos, cursiva, código y separadores pierden la marca, y un enlace es
 * su nombre con la dirección entre paréntesis, nunca un enlace (H17). Nada de HTML: el resultado son trozos de texto
 * que React pinta como texto.
 */

export interface Span {
  text: string
  strong?: true
}
export type Line = Span[]
/** `start`: el número del primer punto de una lista numerada que no empieza en 1 (una lista partida por una línea). */
export type Block = { kind: 'p'; lines: Line[] } | { kind: 'ul' | 'ol'; items: Line[]; start?: number }

const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/
const HEADING = /^\s*#{1,6}\s+/
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/

/** Lo que no se pinta: enlaces, código, cursiva y las marcas que se queden sueltas. */
function plainInline(s: string): string {
  return s
    .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, '$1 ($2)')
    .replace(/`([^`\n]*)`/g, '$1')
    .replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?![*\w])/g, '$1$2')
    .replace(/(^|[^_\w])_(?!\s)([^_\n]+?)_(?![_\w])/g, '$1$2')
}

/** Una línea en trozos: lo que va entre `**` (o `__`) es negrita; una marca sin pareja, fuera. */
function spans(line: string): Line {
  const parts = line.split(/\*\*|__/)
  // Con un número par de trozos hay una marca sin cerrar (la respuesta aún llega): la última no abre nada.
  const out: Line = []
  parts.forEach((raw, i) => {
    const text = plainInline(raw).replace(/\*\*|__/g, '')
    if (!text) return
    const strong = i % 2 === 1 && i < parts.length - (parts.length % 2 === 0 ? 1 : 0)
    const last = out[out.length - 1]
    if (last && !!last.strong === strong) last.text += text
    else out.push(strong ? { text, strong: true } : { text })
  })
  return out
}

export function modelBlocks(text: string): Block[] {
  const blocks: Block[] = []
  let para: Line[] | null = null
  let list: Extract<Block, { kind: 'ul' | 'ol' }> | null = null
  const end = () => {
    para = null
    list = null
  }
  for (const raw of text.split('\n')) {
    if (!raw.trim() || RULE.test(raw)) {
      end()
      continue
    }
    const bullet = raw.match(BULLET)
    const numbered = bullet ? null : raw.match(NUMBERED)
    if (bullet || numbered) {
      const kind = bullet ? 'ul' : 'ol'
      if (!list || list.kind !== kind) {
        const n = numbered ? Number(numbered[1]) : 1
        list = n > 1 ? { kind, items: [], start: n } : { kind, items: [] }
        blocks.push(list)
      }
      para = null
      const line = spans(bullet ? bullet[1] : numbered![2])
      if (line.length) list.items.push(line)
      continue
    }
    list = null
    const line = spans(raw.replace(HEADING, '').trim())
    if (!line.length) continue
    if (!para) {
      para = []
      blocks.push({ kind: 'p', lines: para })
    }
    para.push(line)
  }
  return blocks.filter((b) => (b.kind === 'p' ? b.lines.length : b.items.length))
}

/** El mismo texto, sin ninguna marca: para lo que no se pinta (y para los tests). */
export function plainModelText(text: string): string {
  return modelBlocks(text)
    .flatMap((b) => (b.kind === 'p' ? b.lines : b.items))
    .map((l) => l.map((s) => s.text).join(''))
    .join('\n')
}
