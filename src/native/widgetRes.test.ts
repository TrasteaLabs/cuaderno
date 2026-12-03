import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// El widget del sueño (H9): sus colores salen todos de colors_widget.xml, como en la app salen de tokens.css.
const RES = 'android/app/src/main/res'
const files = [
  ...readdirSync(`${RES}/layout`).filter((f) => f.startsWith('widget_sleep')).map((f) => `${RES}/layout/${f}`),
  ...readdirSync(`${RES}/drawable`).filter((f) => f.startsWith('widget_')).map((f) => `${RES}/drawable/${f}`),
]
const colors = readFileSync(`${RES}/values/colors_widget.xml`, 'utf8')
const defined = new Set([...colors.matchAll(/<color name="([^"]+)"/g)].map((m) => m[1]))

describe('Recursos del widget del sueño', () => {
  it('están sus cuatro tamaños y sus fondos', () => {
    expect(files.filter((f) => f.includes('/layout/')).map((f) => f.split('/').pop()).sort()).toEqual(
      expect.arrayContaining(['widget_sleep.xml', 'widget_sleep_mini.xml', 'widget_sleep_strip.xml', 'widget_sleep_wide.xml']),
    )
    expect(files.some((f) => f.endsWith('widget_bg.xml'))).toBe(true)
  })

  it.each(files)('%s no lleva colores sueltos', (f) => {
    const src = readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
    expect(src.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([])
  })

  it.each(files)('%s solo usa colores que existen en colors_widget.xml', (f) => {
    const used = [...readFileSync(f, 'utf8').matchAll(/@color\/([a-z0-9_]+)/g)].map((m) => m[1])
    for (const c of used) expect(defined.has(c), `${f}: @color/${c}`).toBe(true)
  })

  it('ningún XML de res lleva «--» en un comentario (rompe la compilación de Android)', () => {
    const all = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(`${dir}/${e.name}`) : e.name.endsWith('.xml') ? [`${dir}/${e.name}`] : []))
    const bad = all(RES).filter((f) => [...readFileSync(f, 'utf8').matchAll(/<!--([\s\S]*?)-->/g)].some((m) => m[1].includes('--')))
    expect(bad).toEqual([])
  })

  it('los colores del widget son los de la noche de tokens.css', () => {
    const tokens = readFileSync('src/ui/tokens.css', 'utf8')
    const token = (name: string) => tokens.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`))?.[1].toUpperCase()
    const color = (name: string) => colors.match(new RegExp(`name="${name}">#(?:[0-9A-F]{2})?([0-9A-F]{6})<`))?.[1]
    expect(`#${color('widget_bg')}`).toBe(token('night'))
    expect(`#${color('widget_bg_deep')}`).toBe(token('night-deep'))
    expect(`#${color('widget_ink')}`).toBe(token('night-ink'))
    expect(`#${color('widget_glow')}`).toBe(token('night-glow'))
    expect(`#${color('widget_star')}`).toBe(token('night-star'))
  })

  // 003 P4 (H6): en el cuadrado con dos botones (un despertar de la noche), el primero rozaba el reloj. ColorOS da al
  // 2×2 148 dp de alto (001 P8, medido en el móvil de pruebas). Lo visible entonces: la etiqueta, el reloj grande y los dos
  // botones. La altura de cada línea de texto es una estimación (sp por 1,35 con el relleno de la fuente, por 1,2 sin
  // él): el test pide 4 dp de aire entre el reloj y el primer botón.
  it('en el 2×2 con dos botones, el primero no roza el reloj', () => {
    const xml = readFileSync(`${RES}/layout/widget_sleep.xml`, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
    const node = (id: string) => xml.match(new RegExp(`<\\w+(?:(?!/>|<\\w)[\\s\\S])*?android:id="@\\+id/${id}"[\\s\\S]*?/>`))?.[0] ?? ''
    const dp = (src: string, attr: string) => Number(src.match(new RegExp(`android:${attr}="(\\d+)(?:dp|sp)"`))?.[1] ?? 0)
    const root = xml.slice(xml.indexOf('<LinearLayout'), xml.indexOf('>', xml.indexOf('<LinearLayout')))
    const label = dp(node('widget_label'), 'textSize') * 1.35
    const chrono = node('widget_big_chrono')
    const clock = dp(chrono, 'textSize') * 1.2 + dp(chrono, 'layout_marginTop')
    const b1 = node('widget_btn1')
    const b2 = node('widget_btn2')
    const buttons = dp(b1, 'layout_height') + dp(b2, 'layout_marginTop') + dp(b2, 'layout_height')
    const used = dp(root, 'paddingTop') + dp(root, 'paddingBottom') + label + clock + buttons
    expect(148 - used).toBeGreaterThanOrEqual(4)
  })
})
