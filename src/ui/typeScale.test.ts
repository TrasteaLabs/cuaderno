/**
 * La letra de Material 3 (encargo 002, H1-H3; inventario L1-L17). La escala de `tokens.css` es la de M3 en px de CSS
 * (= dp), con los valores de la maqueta aprobada (encargo 002):
 * nada de los tamaños de iOS (17/22, 15/20, 13/18) ni de sus pesos (590, 510).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
const rel = (f: string) => relative(SRC, f).split(sep).join('/')
const FILES = walk(SRC).filter((f) => /\.(css|tsx?)$/.test(f) && !/\.test\.tsx?$/.test(f))
const CSS = FILES.filter((f) => f.endsWith('.css') && !f.endsWith('album.css'))
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '')
const tokens = strip(readFileSync(join(SRC, 'ui/tokens.css'), 'utf8'))
const root = tokens.match(/:root\s*\{([\s\S]*?)\n\}/)![1]

/** El valor de un token de `:root`, tal cual. */
const raw = (name: string) => root.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim()
/** --big-k tal como lo calcula tokens.css: 1 a letra normal y menos con el zoom de la letra del sistema. */
const bigK = (z: number) => Math.max(0.5, 1 - 0.5 * (z - 1)) / z
/**
 * Lo que se ve, en px, con el zoom `z` de la letra del sistema (el WebView multiplica el tamaño escrito por `z`).
 * `1rem` = 16 px; lo de más de 16 va como `calc(1rem + <n>rem * var(--big-k))`.
 */
function px(name: string, z = 1): number {
  const v = raw(name)
  const big = v?.match(/^calc\(1rem \+ ([\d.]+)rem \* var\(--big-k\)\)$/)
  const plain = v?.match(/^([\d.]+)rem$/)
  if (!big && !plain) throw new Error(`${name} no es un tamaño en rem: ${v}`)
  const written = big ? 16 + parseFloat(big[1]) * 16 * bigK(z) : parseFloat(plain![1]) * 16
  return Math.round(written * z * 100) / 100
}
const fw = (name: string) => Number(raw(name)?.replace(/^var\((--[\w-]+)\)$/, (_, t) => raw(t) ?? ''))

// Rol: tamaño / línea / peso. Los de M3; donde manda la maqueta o la casa, va dicho.
const SCALE: [string, number, number, number][] = [
  ['display-l', 57, 64, 300], // M3 57/64; las cifras finas son de la casa
  ['display-m', 45, 52, 400], // la cifra destacada (L10)
  ['display-s', 36, 44, 400],
  ['headline-l', 32, 40, 700], // los títulos grandes (un mes, Tendencias); la negrita es de la casa (L7)
  ['headline-m', 28, 36, 700], // el título de pantalla (L7)
  ['headline-s', 24, 32, 500], // el título de un diálogo
  ['title-l', 22, 28, 500], // la barra superior y la hoja (L6, L9)
  ['title-m', 16, 24, 600], // las secciones, a 600 como en la maqueta (L8)
  ['title-s', 14, 20, 500],
  ['body-l', 16, 24, 400], // titular de fila, campos (L2)
  ['body-m', 14, 20, 400], // apoyo, línea de datos (L3)
  ['body-s', 12, 16, 400], // pie, ayuda (L4)
  ['label-l', 14, 20, 500], // botones y chips (L5)
  ['label-m', 12, 16, 500], // la barra de pestañas (L12)
  ['label-s', 11, 16, 500],
]

describe('la escala de M3 (H1)', () => {
  it.each(SCALE)('%s: %i/%i a %i', (role, size, line, weight) => {
    expect(px(`--fs-${role}`)).toBe(size)
    expect(px(`--lh-${role}`)).toBe(line)
    expect(fw(`--fw-${role}`)).toBe(weight)
  })

  it('su nombre (DM Serif) a 40/44, el mismo en Hoy y en Lucía (L18)', () => {
    expect(px('--fs-name')).toBe(40)
    expect(px('--lh-name')).toBe(44)
    const hoy = strip(readFileSync(join(SRC, 'app/hoy/hoy.css'), 'utf8'))
    const rows = strip(readFileSync(join(SRC, 'ui/rows.css'), 'utf8'))
    expect(rows).toMatch(/\.tab-header--hero \.tab-header__title\s*\{[^}]*font-size:\s*var\(--fs-name\)/)
    expect(hoy).not.toMatch(/font-size:\s*var\(--fs-display-s\)/)
  })

  it('el botón grande, 16 (L5)', () => {
    expect(px('--fs-label-xl')).toBe(16)
  })

  it('sin los alias de Salvia ni los pesos de Apple (590, 510) en src/', () => {
    expect(tokens).not.toMatch(/--fs-(xs|sm|md|lg|xl|2xl|3xl|display):/)
    const hits = FILES.flatMap((f) => {
      const s = strip(readFileSync(f, 'utf8'))
      const out: string[] = []
      if (/(font-weight|fontWeight|--fw-[\w-]+)['"]?:\s*['"]?(590|510)\b/.test(s)) out.push(`${rel(f)}: 590/510`)
      if (/var\(--fs-(xs|sm|md|lg|xl|2xl|3xl|display)\)/.test(s)) out.push(`${rel(f)}: alias de Salvia`)
      return out
    })
    expect(hits).toEqual([])
  })

  it('los pesos escritos son los de la escala: 300, 400, 500, 600 o 700 (L13)', () => {
    const odd = CSS.flatMap((f) =>
      [...strip(readFileSync(f, 'utf8')).replace(/@font-face\s*\{[^}]*\}/g, '').matchAll(/font-weight:\s*([^;]+);/g)]
        .map((m) => m[1].trim())
        .filter((w) => !/^(var\(--fw-[\w-]+\)|[3-7]00|normal|inherit)$/.test(w))
        .map((w) => `${rel(f)}: ${w}`),
    )
    expect(odd).toEqual([])
  })

  it('el espaciado entre letras, 0 (L16): ningún letter-spacing fuera de los iconos y los display', () => {
    const hits = CSS.filter((f) => !f.endsWith('icons.css')).flatMap((f) =>
      [...strip(readFileSync(f, 'utf8')).matchAll(/letter-spacing:\s*([^;]+);/g)].filter((m) => !['0', 'var(--ls-display)'].includes(m[1].trim())).map((m) => `${rel(f)}: ${m[1]}`),
    )
    expect(hits).toEqual([])
  })

  // Cristal 1.6 (encargo 012): −0,02 em en los display (36 o más), solo en las reglas que los usan.
  it('los display van a −0,02 em (--ls-display), y solo ellos', () => {
    expect(strip(readFileSync(join(SRC, 'ui/tokens.css'), 'utf8'))).toMatch(/--ls-display:\s*-0\.02em;/)
    const rules = CSS.flatMap((f) => [...strip(readFileSync(f, 'utf8')).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ f: rel(f), sel: m[1].trim(), body: m[2] })))
    const display = rules.filter((r) => /font-size:\s*var\(--fs-display-[lms]\)/.test(r.body))
    expect(display.length).toBeGreaterThan(0)
    for (const r of display) expect(r.body, `${r.f} ${r.sel}`).toMatch(/letter-spacing:\s*var\(--ls-display\)/)
    for (const r of rules.filter((x) => /var\(--ls-display\)/.test(x.body))) expect(r.body, `${r.f} ${r.sel}`).toMatch(/font-size:\s*var\(--fs-display-[lms]\)/)
  })
})

describe('los campos, nunca por debajo de 16 (H2, L15: Safari amplía la página con menos)', () => {
  it('toda regla de input, select, textarea o .input lleva 16 px o más', () => {
    const low: string[] = []
    for (const f of CSS) {
      for (const m of strip(readFileSync(f, 'utf8')).matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        const sel = m[1].trim()
        // Los campos por su etiqueta y por su clase (`.input`, `.input--title`, `.field__input`, `.search-field__input`…).
        if (!/(^|[\s,>+~(])(input|select|textarea)(?![\w-])|\.input(?![\w-])|\.input--|__input(?![\w-])/.test(sel)) continue
        if (/::?placeholder|type=['"]?(range|checkbox|radio|file|color)/.test(sel)) continue
        const fs = m[2].match(/font-size:\s*([^;]+)/)?.[1].trim()
        if (!fs || fs === 'inherit' || /^[\d.]+em$/.test(fs) && parseFloat(fs) >= 1) continue
        const t = fs.match(/^var\((--fs-[\w-]+)\)$/)?.[1]
        if (!t || px(t) < 16) low.push(`${rel(f)}: ${sel} → ${fs}`)
      }
    }
    expect(low).toEqual([])
  })
})

describe('la letra del sistema grande (H3, L17)', () => {
  it('--big-k es el de este test y vale 1 a letra normal', () => {
    expect(raw('--big-k')).toBe('calc(max(0.5, 1 - 0.5 * (var(--text-zoom) - 1)) / var(--text-zoom))')
    expect(raw('--text-zoom')).toBe('1')
    expect(bigK(1)).toBe(1)
  })

  it('todo lo de más de 16 va por --big-k; el cuerpo y lo menor crecen enteros', () => {
    for (const [role, size] of SCALE) {
      const v = raw(`--fs-${role}`)!
      if (size > 16) expect(`${role}: ${v}`).toMatch(/--big-k/)
      else expect(`${role}: ${v}`).not.toMatch(/--big-k/)
    }
    expect(px('--fs-body-l', 2)).toBe(32)
  })

  it.each([1.3, 1.6, 2])('con la letra al %s, la escala no invierte su orden y el título sigue por encima del cuerpo', (z) => {
    const sizes = SCALE.map(([role]) => [role, px(`--fs-${role}`, z)] as const).sort((a, b) => px(`--fs-${a[0]}`) - px(`--fs-${b[0]}`))
    for (let i = 1; i < sizes.length; i++) expect(sizes[i][1], `${sizes[i][0]} frente a ${sizes[i - 1][0]}`).toBeGreaterThanOrEqual(sizes[i - 1][1])
    expect(px('--fs-title-l', z)).toBeGreaterThan(px('--fs-body-l', z))
    expect(px('--fs-name', z)).toBeGreaterThan(px('--fs-headline-m', z))
  })

  it('al 200 %, lo de 32 o más no pasa de 1,3 veces', () => {
    for (const [role, size] of SCALE.filter(([, s]) => s >= 32)) expect(px(`--fs-${role}`, 2) / size, role).toBeLessThanOrEqual(1.3)
    expect(px('--fs-name', 2) / 40).toBeLessThanOrEqual(1.3)
  })
})
