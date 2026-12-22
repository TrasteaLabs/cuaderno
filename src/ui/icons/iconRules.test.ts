/**
 * 003 P2 (H2, puerta 2: la regla estricta). Los iconos van en contorno en reposo y rellenos solo en lo elegido
 * (la pestaña). Y cada glifo, un solo significado: el diccionario de docs/DISENO.md («Iconos: el diccionario»).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TYPE_ICON } from '../icons'
import { ICON_NAMES } from './names'

const SRC = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

const FILES = walk(SRC)
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
  .map((f) => ({ path: relative(SRC, f).split(sep).join('/'), text: readFileSync(f, 'utf8') }))

/**
 * Las etiquetas `<Icon … />`, leídas respetando las llaves: un `>` dentro de `{…}` (una flecha, `a > b`) no cierra la
 * etiqueta (revisión de P2: con una regex, un `filled` tras una flecha se escapaba).
 */
function iconTags(text: string): string[] {
  const out: string[] = []
  for (let at = text.indexOf('<Icon'); at >= 0; at = text.indexOf('<Icon', at + 1)) {
    if (/\w/.test(text[at + 5] ?? '')) continue
    let depth = 0
    for (let i = at + 5; i < text.length; i++) {
      const c = text[i]
      if (c === '{') depth++
      else if (c === '}') depth--
      else if (depth === 0 && c === '>') {
        out.push(text.slice(at, i + 1))
        break
      }
    }
  }
  return out
}

/** Cada `<Icon … />` de la app, con su fichero, su nombre (si va escrito) y cómo lleva `filled`. */
const ICONS = FILES.flatMap(({ path, text }) =>
  iconTags(text).map((tag) => ({
    path,
    name: tag.match(/name="(\w+)"/)?.[1] ?? null,
    filled: tag.match(/\bfilled(?:=\{([^}]*)\})?/)?.[0] ?? null,
    tag: tag.replace(/\s+/g, ' '),
  })),
)

/**
 * Los controles de reproducción y de grabación van rellenos siempre: son el botón (como en M3), no un icono de estado.
 * La regla estricta (diseno.md) habla de los iconos de estado; estos no los nombra.
 */
const CONTROLS = new Set(['play_arrow', 'pause', 'stop', 'mic'])

/** Donde `filled` depende de una condición, y cuál: solo lo elegido. */
const CHOSEN: Record<string, string> = {
  'app/Shell.tsx': 'la pestaña elegida',
  // 006 P5 (diseno.md §9): el `mic` del dictado va en contorno en reposo y relleno escuchando, como lo elegido.
  'app/assistant/MicButton.tsx': 'el dictado escuchando',
}

/** El diccionario: cada glifo de la tabla de la puerta 2, solo en los ficheros de su significado. */
const ONLY_IN: Record<string, { meaning: string; files: string[] }> = {
  menu_book: { meaning: 'el Diario', files: ['app/Shell.tsx', 'app/screens/DiarioScreen.tsx'] },
  photo_album: { meaning: 'los álbumes', files: ['ui/icons.tsx', 'app/albums/AlbumsScreen.tsx', 'app/screens/RecuerdosScreen.tsx'] },
  auto_stories: { meaning: 'las guías', files: ['app/guides/Article.tsx', 'app/guides/Guide.tsx', 'app/food/FeedingScreen.tsx', 'app/assistant/OriginMark.tsx', 'app/sleep/DayPanel.tsx'] },
  photo_frame: { meaning: 'la foto del mes', files: ['ui/icons.tsx', 'app/types/monthly/index.tsx', 'app/memories/MemoryEntry.tsx', 'app/screens/RecuerdosScreen.tsx'] },
  link_off: { meaning: 'un registro que ya no existe (un álbum también lo es)', files: ['app/editor/EditorScreen.tsx', 'app/screens/EntryScreen.tsx', 'app/assistant/CitedRecord.tsx', 'app/albums/AlbumScreen.tsx'] },
  event_upcoming: { meaning: 'lo que llega en Hoy', files: ['app/hoy/useUpcoming.tsx'] },
  grid_view: { meaning: 'su primer mes (una foto cada día)', files: ['ui/icons.tsx', 'app/screens/RecuerdosScreen.tsx'] },
  medication: { meaning: 'la medicación', files: ['ui/icons.tsx', 'app/types/medication/index.tsx', 'app/expediente/HealthSection.tsx', 'app/health/MedicationNow.tsx', 'app/health/MedicationsScreen.tsx', 'app/assistant/EntryProposalCard.tsx'] },
}

/** Los ficheros donde un glifo va como icono: `<Icon name="x"`, `icon: 'x'` o un valor de los mapas de ui/icons.tsx. */
function usedIn(glyph: string): string[] {
  const re = new RegExp(`name="${glyph}"|icon:\\s*'${glyph}'`)
  const map = new RegExp(`^\\s+\\w+: '${glyph}',`, 'm')
  return FILES.filter((f) => re.test(f.text) || (f.path === 'ui/icons.tsx' && map.test(f.text))).map((f) => f.path)
}

describe('iconos: la regla estricta (003 P2)', () => {
  it('ningún icono va relleno en reposo: `filled` solo en lo elegido (y en los controles de reproducción)', () => {
    const wrong = ICONS.filter((i) => i.filled).filter((i) => {
      if (i.filled === 'filled' || i.filled === 'filled={true}') return !(i.name && CONTROLS.has(i.name))
      return !CHOSEN[i.path]
    })
    expect(wrong.map((i) => `${i.path}: ${i.tag}`)).toEqual([])
  })

  it('los de estado que antes iban rellenos (hito, conseguido, gota, lugar, precaución, bebé, dormida), en contorno', () => {
    const was = new Set(['star', 'check_circle', 'water_drop', 'location_on', 'warning', 'child_care', 'bedtime'])
    expect(ICONS.filter((i) => i.filled && i.name && was.has(i.name)).map((i) => `${i.path}: ${i.tag}`)).toEqual([])
  })

  for (const [glyph, { meaning, files }] of Object.entries(ONLY_IN)) {
    it(`${glyph} solo significa ${meaning}`, () => {
      expect(usedIn(glyph).filter((f) => !files.includes(f))).toEqual([])
      expect(usedIn(glyph).length).toBeGreaterThan(0)
    })
  }

  it('«Este registro ya no existe» va con link_off, no con warning (que es precaución)', () => {
    for (const f of ['app/editor/EditorScreen.tsx', 'app/screens/EntryScreen.tsx']) expect(FILES.find((x) => x.path === f)!.text).not.toMatch(/name="warning"[^>]*\/>[^<]*title="Este registro ya no existe"/)
  })

  it('la medicación y la vacuna no comparten forma: medication y syringe; pill y update ya no están en la fuente', () => {
    expect(TYPE_ICON.medication).toBe('medication')
    expect(TYPE_ICON.dose).toBe('medication')
    expect(TYPE_ICON.vaccine).toBe('syringe')
    expect(ICON_NAMES).not.toContain('pill')
    expect(ICON_NAMES).not.toContain('update')
  })

  it('cada tipo con su glifo del diccionario: álbum, foto del mes y su primer mes no usan el del Diario ni el de las fechas', () => {
    expect(TYPE_ICON.album).toBe('photo_album')
    expect(TYPE_ICON.monthly).toBe('photo_frame')
    expect(TYPE_ICON.daily).toBe('grid_view')
  })

  it('el lector de etiquetas no se corta en una flecha: ve el filled que va detrás', () => {
    expect(iconTags('<Icon name="star" onTap={() => go()} filled />').map((t) => /\bfilled\b/.test(t))).toEqual([true])
    expect(ICONS.length).toBeGreaterThan(200)
  })
})
