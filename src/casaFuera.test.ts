import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { HOME_WORDS, homeWords, wordHash } from './test/casa'
import pending from './test/casaPendiente.json'

/**
 * Nada de esta casa en lo que irá al repo público (021): todo el árbol de git, no solo `src/` (también `docs/`,
 * `scripts/`, `.claude/`, `android/` y la raíz). Falla con un nombre de la familia o su pueblo (`test/casa.ts`), el
 * correo personal, una ruta de este PC, el identificador viejo fuera de la protección del hook, el proyecto de
 * Firebase de casa, un identificador de cliente de Google o el móvil de casa. Las imágenes no se leen: se miran.
 */

// `docs/encargos/` es la carpeta de trabajo del método (planes y entregas de cada encargo). Los de antes del corte
// del repo público (el 021 y el 022, con nombres de casa) se quedan en el repo privado: el corte deja fuera la carpeta
// entera (022). Desde el corte, los encargos nuevos viven en el repo público y el cazador los mira como todo lo demás:
// sus planes y entregas hablan de «quien mantiene la app» y de «la familia», sin nombres (los de casa, en CLAUDE.local.md).
const PRIVATE = ['docs/encargos/021-app-abierta/', 'docs/encargos/022-publica-y-mudanza/']
// Los dos cazadores escriben lo que cazan (con palabras públicas: las de la firma).
const HUNTERS = ['src/casaFuera.test.ts', 'src/textosCasa.test.ts']
const BINARY = /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|otf|pdf|jks|keystore|mp4|webm|bin|jar|gz|zip)$/i

const PATTERNS: [string, RegExp][] = [
  ['ruta del PC', /[A-Za-z]:[\\/]+Users[\\/]|\/c\/Users\//i],
  ['correo personal', /[\w.+-]+@(?:gmail|hotmail|outlook|icloud)\.com/i],
  ['cliente de Google', /\d{6,}-[a-z0-9]{20,}\.apps\.googleusercontent\.com/],
  ['el móvil de casa', /\bOppo\b|Find X8/],
]

/** Lo que sí puede ir, con su porqué: se quita de la línea antes de buscar. */
const ALLOWED: { files: (f: string) => boolean; text: string; why: string }[] = [
  {
    files: (f) => f.startsWith('src/app/settings/'),
    text: 'Hecho por Álvaro García · Córdoba',
    why: 'la firma del estudio en Acerca de: quien hace la app, no la familia que la usa',
  },
  {
    files: (f) => ['.claude/hooks/guard-sagrado.mjs', '.claude/hooks/guard-sagrado.test.mjs', 'CLAUDE.md', '.claude/rules/android-nativo.md', '.claude/skills/pruebas-en-movil/SKILL.md'].includes(f) || f.startsWith('docs/decisiones/'),
    text: 'com.alvaro.cuaderno',
    why: 'la app de antes sigue instalada con datos reales hasta la mudanza (022): el hook y las reglas la protegen, y las decisiones cuentan el cambio de identificador',
  },
  {
    files: (f) => f === '.claude/hooks/guard-sagrado.mjs',
    text: '(?:alvaro|trastealabs)',
    why: 'la misma protección, escrita como expresión regular para las dos apps',
  },
  {
    files: (f) => f === '.claude/hooks/guard-sagrado.test.mjs',
    text: 'C:\\\\Users\\\\usuario',
    why: 'una ruta de Windows inventada: el hook tiene que reconocer el gradle.properties de cualquier usuario',
  },
  {
    files: (f) => f === '.claude/settings.json',
    text: 'becario@alvaro',
    why: 'el nombre del plugin del método en su catálogo: sin él no se carga',
  },
  {
    files: (f) => f.startsWith('src/'),
    text: 'cheque-bebe-cordoba',
    why: 'el id de una ayuda retirada: puede estar en los trámites que una familia ya apuntó, y lo guardado no se renombra',
  },
  ...['Córdoba', 'cordoba', 'CORDOBA'].map((text) => ({
    files: (f: string) =>
      ['src/content/ayudas/retiradas.ts', 'src/app/papers/AidsTab.test.tsx', 'src/domain/aids.test.ts', 'docs/decisiones/papeles.md'].includes(f) ||
      f.startsWith('docs/investigacion/ayudas'),
    text,
    why: 'el Cheque Bebé del Ayuntamiento de Córdoba, una ayuda real ya retirada (019): su contenido, su investigación con fuentes, su decisión y los tests que comparan con su texto',
  })),
]

export function leaks(file: string, text: string): string[] {
  const allowed = ALLOWED.filter((a) => a.files(file))
  return text.split('\n').flatMap((raw, i) => {
    const line = allowed.reduce((l, a) => l.split(a.text).join(' '), raw)
    const found = [...homeWords(line).map(() => 'palabra de casa'), ...PATTERNS.filter(([, re]) => re.test(line)).map(([what]) => what)]
    return found.length ? [`${file}:${i + 1} (${[...new Set(found)].join(', ')})`] : []
  })
}

const tree = () =>
  execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split('\0')
    .filter((f) => f && !HUNTERS.includes(f) && !BINARY.test(f) && !PRIVATE.some((p) => f.startsWith(p)))

describe('Lo de casa fuera del repo (021)', { timeout: 60_000 }, () => {
  it('caza lo que promete', () => {
    const sample = [
      'Hecho por Álvaro · Córdoba',
      "appId: 'com.alvaro.cuaderno'",
      'C:\\Users\\alguien\\x',
      'cd /c/Users/alguien',
      'escribe a alguien.mas@gmail.com',
      ['123456789012', 'abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com'].join('-'),
      'probado en el Oppo',
      'Anabel y Alvarez, de Cordobilla',
      'hola@trastealabs.com · OPPO con ColorOS · TU-ID.apps.googleusercontent.com',
    ].join('\n')
    expect(leaks('x.md', sample).map((l) => l.replace(/ \(.*/, ''))).toEqual(['x.md:1', 'x.md:2', 'x.md:3', 'x.md:4', 'x.md:5', 'x.md:6', 'x.md:7'])
    // La firma y el identificador viejo solo donde tienen su porqué.
    expect(leaks('src/app/settings/SettingsScreen.tsx', "<p>Hecho por Álvaro García · Córdoba</p>")).toEqual([])
    expect(leaks('src/app/settings/SettingsScreen.tsx', '<p>Hecho por Álvaro</p>')).toHaveLength(1)
    expect(leaks('.claude/hooks/guard-sagrado.mjs', "const FAMILY = 'com.alvaro.cuaderno'")).toEqual([])
    expect(leaks('src/sync/x.ts', "const FAMILY = 'com.alvaro.cuaderno'")).toHaveLength(1)
    // Las huellas: sin tildes ni mayúsculas, una palabra entera, y una palabra cualquiera se caza si está en la lista.
    expect(HOME_WORDS).toHaveLength(6)
    expect(wordHash('ÁLVARO')).toBe(wordHash('alvaro'))
    expect(homeWords('la zarzamora y la mora', [wordHash('zarzamora')])).toEqual(['zarzamora'])
  })

  it('solo se salta los encargos de antes del corte (022): uno nuevo se mira', () => {
    expect(PRIVATE.every((p) => /^docs\/encargos\/02[12]-[a-z-]+\/$/.test(p))).toBe(true)
    const skipped = (f: string) => PRIVATE.some((p) => f.startsWith(p))
    expect(skipped('docs/encargos/022-publica-y-mudanza/plan.md')).toBe(true)
    expect(skipped('docs/encargos/023-lo-que-sea/plan.md')).toBe(false)
  })

  it('el árbol que se publicará no lleva nada de casa (lo pendiente de limpiar, solo baja)', () => {
    const files = tree()
    expect(files.length).toBeGreaterThan(500)
    const byFile = new Map<string, string[]>()
    for (const f of files) {
      const found = leaks(f, readFileSync(f, 'utf8'))
      if (found.length) byFile.set(f, found)
    }
    const known = new Set<string>(pending)
    // Un fichero nuevo con algo de casa: ahí está el fallo.
    expect([...byFile].filter(([f]) => !known.has(f)).flatMap(([, l]) => l)).toEqual([])
    // Un fichero de la lista que ya está limpio (o ya no está): fuera de la lista.
    expect([...known].filter((f) => !byFile.has(f))).toEqual([])
  })
})
