/**
 * H3: todo texto da 4,5:1 o más sobre su cristal y sobre la escena, en sus extremos (todos los tonos a la
 * croma máxima y la luminosidad más desfavorable de la banda), en claro, oscuro, trabajo y noche.
 * Lee los valores de verdad de tokens.css.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, over, parseColor, type Rgba } from './contrast'
import { SCENE_BANDS, fromOklch } from './scene/sceneColors'

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Las declaraciones del primer bloque cuyo selector empieza exactamente así. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector + ' {')
  if (start < 0) throw new Error(`No encuentro el bloque ${selector}`)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
  const out: Record<string, string> = {}
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim()
  return out
}

const LIGHT = block(':root')
const DARK = { ...LIGHT, ...block(":root[data-theme='dark']") }
const WORK = block("[data-scene='work']")
const NIGHT = block('[data-night]')

function color(vars: Record<string, string>, name: string): Rgba {
  let v = vars[name]
  for (let i = 0; i < 5 && v?.startsWith('var('); i++) v = vars[v.slice(4, -1).trim()]
  const c = v ? parseColor(v) : null
  if (!c) throw new Error(`${name} no es un color: ${vars[name]}`)
  return c
}

const rgb = ([r, g, b]: readonly [number, number, number]): Rgba => ({ r, g, b, a: 1 })

/** Un token de porcentaje (`18%`) como fracción. */
function pct(vars: Record<string, string>, name: string): number {
  const v = vars[name]
  if (!v?.endsWith('%')) throw new Error(`${name} no es un porcentaje: ${v}`)
  return parseFloat(v) / 100
}

/** `color-mix(in srgb, a p, b)`, como el navegador: con la opacidad premultiplicada. */
function mix(a: Rgba, b: Rgba, p: number): Rgba {
  const alpha = a.a * p + b.a * (1 - p)
  if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 }
  const ch = (x: number, y: number) => (x * a.a * p + y * b.a * (1 - p)) / alpha
  return { r: ch(a.r, b.r), g: ch(a.g, b.g), b: ch(a.b, b.b), a: alpha }
}

/** Los colores extremos de la escena en un tema: cada tono a la croma máxima, en los dos bordes de la banda, y la base. */
function sceneExtremes(theme: 'light' | 'dark'): Rgba[] {
  const band = SCENE_BANDS[theme]
  const out: Rgba[] = []
  for (let deg = 0; deg < 360; deg += 5) {
    const h = (deg * Math.PI) / 180
    for (const l of band.l) out.push(rgb(fromOklch([l, band.cMax, h])))
    out.push(rgb(fromOklch([band.baseL, band.baseC, h])))
  }
  return out
}

/** El cielo del sueño (maqueta: degradado de --night a --night-deep con el resplandor arriba). */
function nightSky(): Rgba[] {
  const top = color(LIGHT, '--night')
  const deep = color(LIGHT, '--night-deep')
  const glow = { ...color(LIGHT, '--night-glow'), a: 0.38 }
  return [top, deep, parseColor('#141936')!, over(glow, top)]
}

const TEXTS = ['--ink', '--ink-2', '--ink-3', '--link', '--today'] as const
const MIN = 4.5

function worst(text: Rgba, backgrounds: Rgba[]): number {
  return Math.min(...backgrounds.map((bg) => contrast(text, bg)))
}

function glassOver(vars: Record<string, string>, scene: Rgba[]): Rgba[] {
  return scene.flatMap((bg) => [over(color(vars, '--glass-1'), bg), over(color(vars, '--glass-2'), bg)])
}

const CASES: { name: string; vars: Record<string, string>; scene: Rgba[]; onScene: boolean }[] = [
  { name: 'claro', vars: LIGHT, scene: sceneExtremes('light'), onScene: true },
  { name: 'oscuro', vars: DARK, scene: sceneExtremes('dark'), onScene: true },
  { name: 'trabajo · claro', vars: { ...LIGHT, ...WORK }, scene: sceneExtremes('light'), onScene: true },
  { name: 'trabajo · oscuro', vars: { ...DARK, ...WORK }, scene: sceneExtremes('dark'), onScene: true },
  // La noche lleva su propio cielo; su texto va sobre su cristal (el sueño nunca pone texto directo en la escena)
  { name: 'noche · claro', vars: { ...LIGHT, ...NIGHT }, scene: nightSky(), onScene: false },
  { name: 'noche · oscuro', vars: { ...DARK, ...NIGHT }, scene: nightSky(), onScene: false },
]

describe('contraste de los tokens (H3)', () => {
  for (const c of CASES) {
    describe(c.name, () => {
      const glass = glassOver(c.vars, c.scene)
      for (const t of TEXTS) {
        it(`${t} da ${MIN}:1 o más sobre su cristal${c.onScene ? ' y sobre la escena' : ''}`, () => {
          const text = color(c.vars, t)
          expect(worst(text, glass)).toBeGreaterThanOrEqual(MIN)
          if (c.onScene) expect(worst(text, c.scene)).toBeGreaterThanOrEqual(MIN)
        })
      }
      it('el texto de la acción principal', () => {
        expect(contrast(color(c.vars, '--on-action'), color(c.vars, '--action'))).toBeGreaterThanOrEqual(MIN)
      })
      // 013: el aviso con «Deshacer» va en el relleno de las hojas sobre el papel, con su tinta, y «Deshacer», en la
      // acción principal. El cronómetro olvidado del bloque del sueño, en el opaco de la noche con su tinta.
      it('el texto del aviso y su «Deshacer», sobre su relleno opaco', () => {
        const sheet = over(color(c.vars, '--sheet'), color(c.vars, '--paper'))
        expect(contrast(color(c.vars, '--ink'), sheet)).toBeGreaterThanOrEqual(MIN)
        expect(contrast(color(c.vars, '--ink-2'), sheet)).toBeGreaterThanOrEqual(MIN)
        expect(contrast(color(c.vars, '--on-action'), color(c.vars, '--action'))).toBeGreaterThanOrEqual(MIN)
        // El cronómetro olvidado: --surface-raised (de noche, --night-3), opaco.
        for (const t of ['--ink', '--ink-2'] as const) expect(contrast(color(c.vars, t), color(c.vars, '--surface-raised')), t).toBeGreaterThanOrEqual(MIN)
      })
    })
  }

  // P4 (ESTADO.md, «antes de P4»): el resto del texto de los componentes, sobre su superficie.
  const BASES: { name: string; vars: Record<string, string>; scene: Rgba[] }[] = [
    { name: 'claro', vars: LIGHT, scene: sceneExtremes('light') },
    { name: 'oscuro', vars: DARK, scene: sceneExtremes('dark') },
    { name: 'trabajo · claro', vars: { ...LIGHT, ...WORK }, scene: sceneExtremes('light') },
    { name: 'trabajo · oscuro', vars: { ...DARK, ...WORK }, scene: sceneExtremes('dark') },
  ]
  const CATS = ['memory', 'health', 'growth', 'food', 'sleep', 'papers'] as const
  /** Una superficie (opaca o no) sobre todos los extremos de la escena. */
  const surface = (vars: Record<string, string>, name: string, scene: Rgba[]) => scene.map((bg) => over(color(vars, name), bg))

  for (const b of BASES) {
    describe(`componentes · ${b.name}`, () => {
      const glass = glassOver(b.vars, b.scene)
      for (const t of ['--accent-text', '--danger'] as const) {
        it(`${t} sobre su cristal`, () => {
          expect(worst(color(b.vars, t), glass)).toBeGreaterThanOrEqual(MIN)
        })
      }
      // 005 P6: el aviso de alarma de la conversación, en --ink sobre --danger-soft (opaco), con su icono en --danger.
      it('el aviso de alarma: --ink sobre --danger-soft', () => {
        const bg = surface(b.vars, '--danger-soft', b.scene)
        expect(worst(color(b.vars, '--ink'), bg)).toBeGreaterThanOrEqual(MIN)
        expect(worst(color(b.vars, '--danger'), bg)).toBeGreaterThanOrEqual(3)
      })
      // 005 P6: las marcas de origen y el campo de la conversación (sobre el papel de la pantalla de trabajo).
      it('las marcas de origen y el campo: --link sobre --guide-bg, --ink-2 sobre --ink-wash, --ink-3 sobre --field-fill', () => {
        const paper = surface(b.vars, '--paper', b.scene)
        // --ink-wash y --field-fill son color-mix de --ink (8 % y 4 %) en tokens.css: aquí, la tinta con esa opacidad.
        const wash = (pct: number): Rgba => ({ ...color(b.vars, '--ink'), a: pct / 100 })
        expect(worst(color(b.vars, '--guide-ink'), paper.map((p) => over(color(b.vars, '--guide-bg'), p)))).toBeGreaterThanOrEqual(MIN)
        expect(worst(color(b.vars, '--link'), paper.map((p) => over(color(b.vars, '--guide-bg'), p)))).toBeGreaterThanOrEqual(MIN)
        expect(worst(color(b.vars, '--ink-2'), paper.map((p) => over(wash(8), p)))).toBeGreaterThanOrEqual(MIN)
        expect(worst(color(b.vars, '--ink-3'), paper.map((p) => over(wash(4), p)))).toBeGreaterThanOrEqual(MIN)
      })
      // 006 P3: la tarjeta de apuntar es opaca (--surface): su texto, su enlace y lo que no cuadra (--danger, con icono);
      // y el bloque hundido de lo que no se apunta (--paper-sunk).
      it('la tarjeta de apuntar: --ink, --ink-2, --link y --danger sobre --surface y --link sobre --paper-sunk', () => {
        const card = surface(b.vars, '--surface', b.scene)
        for (const t of ['--ink', '--ink-2', '--link', '--danger'] as const) expect(worst(color(b.vars, t), card), t).toBeGreaterThanOrEqual(MIN)
        const sunk = surface(b.vars, '--paper-sunk', b.scene)
        for (const t of ['--ink', '--ink-2', '--link'] as const) expect(worst(color(b.vars, t), sunk), t).toBeGreaterThanOrEqual(MIN)
      })
      for (const s of ['--opaque', '--sheet'] as const) {
        it(`el texto sobre ${s} (hojas, diálogos, avisos)`, () => {
          const bg = surface(b.vars, s, b.scene)
          for (const t of [...TEXTS, '--accent-text', '--danger']) expect(worst(color(b.vars, t), bg), t).toBeGreaterThanOrEqual(MIN)
        })
      }
      it('cada categoría, sobre su pastilla y sobre el cristal', () => {
        for (const c of CATS) {
          const text = color(b.vars, `--c-${c}`)
          const soft = glass.map((g) => over(color(b.vars, `--c-${c}-soft`), g))
          expect(worst(text, soft), `--c-${c} sobre --c-${c}-soft`).toBeGreaterThanOrEqual(MIN)
          expect(worst(text, glass), `--c-${c} sobre el cristal`).toBeGreaterThanOrEqual(MIN)
        }
      })
      // 003 P2 (puerta 2): los chips y las losetas de Apuntar, en cristal de su color. Su texto va en --ink.
      it('el texto de un chip sobre su cristal de color (tinte sobre la base, sobre la escena)', () => {
        for (const c of CATS) {
          const tint = mix(color(b.vars, `--c-${c}`), color(b.vars, '--tint-base'), pct(b.vars, '--chip-tint'))
          const bgs = b.scene.flatMap((s) => [over(tint, s), over(color(b.vars, '--tint-sheen'), over(tint, s))])
          expect(worst(color(b.vars, '--ink'), bgs), `chip ${c}`).toBeGreaterThanOrEqual(MIN)
        }
      })
      it('el texto de una loseta sobre su cristal de color (tinte sobre --surface, con y sin brillo)', () => {
        const surfaceBg = color(b.vars, '--surface')
        for (const c of CATS) {
          const cat = color(b.vars, `--c-${c}`)
          const bgs = [pct(b.vars, '--tile-tint'), pct(b.vars, '--tile-tint-low')].flatMap((p) => {
            const tinted = over({ ...cat, a: p }, surfaceBg)
            return [tinted, over(color(b.vars, '--tint-sheen'), tinted)]
          })
          expect(worst(color(b.vars, '--ink'), bgs), `loseta ${c}`).toBeGreaterThanOrEqual(MIN)
        }
      })
      it('con «reducir transparencia», el texto de un chip sobre su tinte puesto en --opaque', () => {
        for (const c of CATS) {
          const opaque = b.scene.map((s) => over(color(b.vars, '--opaque'), s))
          const bgs = opaque.map((o) => over(mix(color(b.vars, `--c-${c}`), color(b.vars, '--opaque'), pct(b.vars, '--chip-tint')), o))
          expect(worst(color(b.vars, '--ink'), bgs), `chip ${c}`).toBeGreaterThanOrEqual(MIN)
        }
      })
      it('el icono de una loseta (su --cat) se distingue de su pastilla: 3:1, lo que pide un elemento que no es texto', () => {
        const surfaceBg = color(b.vars, '--surface')
        for (const c of CATS) {
          const cat = color(b.vars, `--c-${c}`)
          const pill = over({ ...cat, a: pct(b.vars, '--tile-icon-tint') }, surfaceBg)
          for (const bg of [pill, over(color(b.vars, '--tint-sheen'), pill)]) expect(contrast(cat, bg), `icono ${c}`).toBeGreaterThanOrEqual(3)
        }
      })
      it('--accent-text sobre --accent-soft', () => {
        const soft = glass.map((g) => over(color(b.vars, '--accent-soft'), g))
        expect(worst(color(b.vars, '--accent-text'), soft)).toBeGreaterThanOrEqual(MIN)
      })
      it('la guía general: su texto y su rótulo sobre --guide-bg', () => {
        const bg = surface(b.vars, '--guide-bg', b.scene)
        expect(worst(color(b.vars, '--guide-ink'), bg)).toBeGreaterThanOrEqual(MIN)
        expect(worst(color(b.vars, '--ink-3'), bg)).toBeGreaterThanOrEqual(MIN)
      })
    })
  }

  // P7: lo que va sobre una foto (visor, cámara, recortar, insignias). La foto puede ser blanca: el blanco se lee
  // sobre el velo puesto encima de un blanco puro.
  it('--photo-ink sobre los velos de la foto, en el peor caso (foto blanca)', () => {
    const white = rgb([255, 255, 255])
    const ink = color(LIGHT, '--photo-ink')
    expect(contrast(ink, over(color(LIGHT, '--photo-veil'), white))).toBeGreaterThanOrEqual(MIN)
    expect(contrast(ink, over(color(LIGHT, '--photo-veil-strong'), white))).toBeGreaterThanOrEqual(MIN)
  })

  // 003 P1 (H5): el zoom elegido de la cámara, con sus tokens. Va sobre la pastilla (--photo-veil) puesta encima de la
  // foto, que puede ser blanca o negra.
  it('el zoom elegido de la cámara se lee sobre su pastilla, con la foto blanca o negra', () => {
    const ink = color(LIGHT, '--camera-zoom-on-ink')
    const bg = color(LIGHT, '--camera-zoom-on-bg')
    for (const photo of [rgb([255, 255, 255]), rgb([0, 0, 0])]) {
      expect(contrast(ink, over(bg, over(color(LIGHT, '--photo-veil'), photo)))).toBeGreaterThanOrEqual(MIN)
    }
  })

  // 003 P4 (fila 62): sobre algo negro, el círculo oscuro del elegido no se distingue de la pastilla; el aro de su
  // color, sí (3:1, lo que pide lo que no es texto). El aro va por dentro: se mide contra el círculo con la foto
  // blanca o negra, y contra la pastilla con la negra (con la blanca ya se distingue el círculo oscuro).
  it('el aro del objetivo elegido de la cámara se ve con la foto blanca o negra', () => {
    const ring = color(LIGHT, '--camera-zoom-on-ink')
    const pillOn = (photo: ReturnType<typeof rgb>) => over(color(LIGHT, '--photo-veil'), photo)
    for (const photo of [rgb([255, 255, 255]), rgb([0, 0, 0])]) {
      expect(contrast(ring, over(color(LIGHT, '--camera-zoom-on-bg'), pillOn(photo)))).toBeGreaterThanOrEqual(3)
    }
    expect(contrast(ring, pillOn(rgb([0, 0, 0])))).toBeGreaterThanOrEqual(3)
  })

  // 003 P2 (revisión): el bloque de cada categoría solo lleva lo que depende de --cat. Al crearlo se coló dentro
  // --halo-now, que dejó de existir en :root y el punto de «ahora» de las guías perdió su halo.
  it('el bloque :where(.cat-*) solo declara --cat-*, y los halos siguen en :root', () => {
    const cats = block(':where(.cat-memory, .cat-health, .cat-growth, .cat-food, .cat-sleep, .cat-papers)')
    expect(Object.keys(cats).filter((k) => !k.startsWith('--cat-'))).toEqual([])
    const shared = block(':where(:root, [data-night])')
    for (const h of ['--halo-edge', '--halo-ink', '--halo-paper', '--halo-chosen', '--halo-now']) expect(shared[h], h).toBeDefined()
  })

  // 003 P2: durmiendo, la loseta del sueño en cristal de noche (de --night-2 a --night-3, con su brillo).
  it('la loseta del sueño durmiendo: --night-ink sobre su cristal de noche', () => {
    const ink = color(LIGHT, '--night-ink')
    const sheen = color(LIGHT, '--night-tile-sheen')
    for (const n of ['--night-2', '--night-3']) {
      const bg = color(LIGHT, n)
      expect(contrast(ink, bg)).toBeGreaterThanOrEqual(MIN)
      expect(contrast(ink, over(sheen, bg))).toBeGreaterThanOrEqual(MIN)
    }
  })

  // 011 (Cristal 1.4, §2.3 y §5): los huecos que el mapa encontró sin medir.
  describe('Cristal 1.4 (011)', () => {
    /** La escena «trabajo» sobre su propio fondo: el papel con el velo del acento arriba (`--scene-work`). */
    const workScene = (vars: Record<string, string>): Rgba[] => {
      const paper = color(vars, '--paper')
      return [paper, mix(color(vars, '--accent'), paper, 0.1)]
    }
    const THEMES = [
      { name: 'claro', vars: LIGHT, scene: sceneExtremes('light') },
      { name: 'oscuro', vars: DARK, scene: sceneExtremes('dark') },
    ]
    /**
     * Donde va el texto de la noche: su cristal, su hoja y .tcard__box (--night-2 al 82 %) sobre el cielo; con `tile`,
     * también la loseta del sueño de Hoy durmiendo (de --night-2 a --night-3, con su brillo arriba), donde van las
     * etiquetas en --night-ink-2.
     */
    const NIGHT_BGS = (tile = false): Rgba[] => {
      const sky = nightSky()
      const vars = { ...LIGHT, ...NIGHT }
      const tiles = ['--night-2', '--night-3'].flatMap((n) => [color(LIGHT, n), over(color(LIGHT, '--night-tile-sheen'), color(LIGHT, n))])
      return [
        ...glassOver(vars, sky),
        ...sky.map((s) => over(color(vars, '--sheet'), s)),
        ...sky.map((s) => over({ ...color(LIGHT, '--night-2'), a: 0.82 }, s)),
        ...(tile ? tiles : []),
      ]
    }

    for (const th of THEMES) {
      describe(th.name, () => {
        const work = { ...th.vars, ...WORK }
        it('el texto sobre la escena «trabajo» y sobre su cristal (el papel de --scene-work)', () => {
          const scene = workScene(work)
          const bgs = [...scene, ...glassOver(work, scene)]
          for (const t of TEXTS) expect(worst(color(work, t), bgs), t).toBeGreaterThanOrEqual(MIN)
        })
        it('el texto sobre el cristal de los controles (--glass-ctl-1/2), sobre la escena de foto y la de trabajo', () => {
          const scenes = [...th.scene, ...workScene(work)]
          const bgs = scenes.flatMap((s) => [over(color(th.vars, '--glass-ctl-1'), s), over(color(th.vars, '--glass-ctl-2'), s)])
          for (const t of ['--ink', '--ink-2', '--ink-3', '--link', '--accent-text'] as const) expect(worst(color(th.vars, t), bgs), t).toBeGreaterThanOrEqual(MIN)
        })
        it('cada --c-* como texto fuera de su pastilla: sobre la escena, la de trabajo y --surface', () => {
          const scenes = [...th.scene, ...workScene(work)]
          const bgs = [...scenes, ...scenes.map((s) => over(color(th.vars, '--surface'), s))]
          for (const c of ['memory', 'health', 'growth', 'food', 'sleep', 'papers']) {
            expect(worst(color(th.vars, `--c-${c}`), bgs), `--c-${c}`).toBeGreaterThanOrEqual(MIN)
          }
        })
        // Textos atenuados con opacity (--fade-text): la unidad de una cifra (.figure__unit) y el tamaño en un chip
        // de Almacenamiento (.storage__chip-size), los dos en --ink. (.iron-mark, que nadie usaba, salió en el 011.)
        it('los textos atenuados con opacity siguen dando 4,5:1', () => {
          const scenes = [...th.scene, ...workScene(work)]
          const bgs = [...glassOver(th.vars, th.scene), ...glassOver(work, workScene(work)), ...scenes.map((s) => over(color(th.vars, '--surface'), s))]
          const faded = (name: string, a: number): Rgba => ({ ...color(th.vars, name), a: color(th.vars, name).a * a })
          const read = (fg: Rgba) => Math.min(...bgs.map((bg) => contrast(over(fg, bg), bg)))
          expect(read(faded('--ink', pct(th.vars, '--fade-text'))), '.figure__unit y .storage__chip-size').toBeGreaterThanOrEqual(MIN)
        })
        it('el aro de foco (--focus) da 3:1 contra el cristal, el de los controles y la escena', () => {
          const scenes = [...th.scene, ...workScene(work)]
          const bgs = [
            ...scenes,
            ...glassOver(th.vars, th.scene),
            ...glassOver(work, workScene(work)),
            ...scenes.flatMap((s) => [over(color(th.vars, '--glass-ctl-1'), s), over(color(th.vars, '--glass-ctl-2'), s)]),
            ...scenes.map((s) => over(color(th.vars, '--sheet'), s)),
          ]
          expect(worst(color(th.vars, '--focus'), bgs)).toBeGreaterThanOrEqual(3)
        })
      })
    }

    // Las gráficas del sueño (§4): sus dos colores y los tonos por orden de la siesta se distinguen de su fondo
    // (.tcard__box: --night-2 al 82 % sobre el cielo), 3:1, lo que pide lo que no es texto.
    it('los colores de las gráficas del sueño, 3:1 sobre su tarjeta', () => {
      const box = nightSky().map((s) => over({ ...color(LIGHT, '--night-2'), a: 0.82 }, s))
      const nap = color(LIGHT, '--night-seg-nap')
      const bg2 = color(LIGHT, '--night-2')
      const tones: [string, Rgba][] = [
        ['noche', color(LIGHT, '--night-seg-night')],
        ['siesta', nap],
        ...(['--chart-tone-2', '--chart-tone-3', '--chart-tone-4'] as const).map((t): [string, Rgba] => [t, mix(nap, bg2, pct(LIGHT, t))]),
      ]
      for (const [name, c] of tones) expect(worst(c, box), name).toBeGreaterThanOrEqual(3)
    })

    describe('noche', () => {
      for (const th of THEMES) {
        const night = { ...th.vars, ...NIGHT }
        it(`el texto de las gráficas del sueño (--night-ink-2 y --night-ink-3) · ${th.name}`, () => {
          expect(worst(color(night, '--night-ink-2'), NIGHT_BGS(true)), '--night-ink-2').toBeGreaterThanOrEqual(MIN)
          expect(worst(color(night, '--night-ink-3'), NIGHT_BGS()), '--night-ink-3').toBeGreaterThanOrEqual(MIN)
        })
        it(`--accent-text y --danger dentro de la noche · ${th.name}`, () => {
          for (const t of ['--accent-text', '--danger']) expect(worst(color(night, t), NIGHT_BGS()), t).toBeGreaterThanOrEqual(MIN)
        })
        it(`el aro de foco dentro de la noche · ${th.name}`, () => {
          const bgs = [...NIGHT_BGS(true), ...nightSky().flatMap((s) => [over(color(night, '--glass-ctl-1'), s), over(color(night, '--sheet'), s)])]
          expect(worst(color(night, '--focus'), bgs)).toBeGreaterThanOrEqual(3)
        })
      }
    })
  })

  it('el bloque oscuro del sistema y el elegido a mano son iguales', () => {
    const media = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'))
    const sys = media.slice(media.indexOf('{', media.indexOf(":root:not([data-theme='light'])")) + 1, media.indexOf('}'))
    const decl = (s: string) => [...s.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => `${m[1]}:${m[2].trim()}`).sort()
    const manual = css.slice(css.indexOf(":root[data-theme='dark'] {"))
    expect(decl(sys)).toEqual(decl(manual.slice(manual.indexOf('{') + 1, manual.indexOf('}'))))
  })

  // 005 P5: la tortuga no es texto, pero tiene que verse: su silueta, 3:1 o más (lo que pide un elemento que no es
  // texto) sobre el papel, el cristal, la tarjeta del sueño de Hoy y la de /sueno (.tcard__box), en los dos temas.
  // Sus colores son color-mix de tokens de :root (y de cada bloque oscuro); dentro de [data-night] heredan los del
  // tema, así que se calculan siempre con las variables del tema, no con las de la noche.
  describe('la tortuga (005)', () => {
    /** Un valor de color con var() y color-mix(in srgb, …) anidados, como lo calcula el navegador. */
    function resolve(vars: Record<string, string>, value: string, depth = 0): Rgba {
      if (depth > 12) throw new Error(`Demasiado anidado: ${value}`)
      const v = value.trim()
      const ref = /^var\((--[\w-]+)\)$/.exec(v)
      if (ref) {
        if (!(ref[1] in vars)) throw new Error(`No existe ${ref[1]}`)
        return resolve(vars, vars[ref[1]], depth + 1)
      }
      if (v.startsWith('color-mix(')) {
        const inner = v.slice('color-mix('.length, -1)
        // Parte por las comas de primer nivel.
        const parts: string[] = []
        let level = 0
        let cur = ''
        for (const ch of inner) {
          if (ch === '(') level++
          if (ch === ')') level--
          if (ch === ',' && level === 0) {
            parts.push(cur)
            cur = ''
          } else cur += ch
        }
        parts.push(cur)
        expect(parts[0].trim()).toBe('in srgb')
        const side = (p: string) => {
          const m = /^(.*?)(?:\s+(\d+(?:\.\d+)?)%)?$/.exec(p.trim())!
          return { color: resolve(vars, m[1], depth + 1), pct: m[2] === undefined ? null : parseFloat(m[2]) / 100 }
        }
        const a = side(parts[1])
        const b = side(parts[2])
        const p = a.pct ?? (b.pct === null ? 0.5 : 1 - b.pct)
        return mix(a.color, b.color, p)
      }
      const c = parseColor(v)
      if (!c) throw new Error(`No es un color: ${v}`)
      return c
    }
    const DARK_SYS = (() => {
      const media = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'))
      const body = media.slice(media.indexOf('{', media.indexOf(":root:not([data-theme='light'])")) + 1, media.indexOf('}'))
      return { ...LIGHT, ...Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])) }
    })()
    const TOKENS = ['--turtle-skin', '--turtle-skin-hi', '--turtle-skin-lo', '--turtle-shell', '--turtle-shell-hi', '--turtle-shell-lo', '--turtle-rim', '--turtle-cream', '--turtle-cheek', '--turtle-eye', '--turtle-shine', '--turtle-shade']

    it('sus doce colores están en claro y en los dos bloques oscuros, y son color-mix o var() de tokens existentes', () => {
      const dark = block(":root[data-theme='dark']")
      for (const t of TOKENS) {
        expect(LIGHT[t], `${t} en claro`).toBeDefined()
        expect(dark[t], `${t} en oscuro`).toBeDefined()
        expect(DARK_SYS[t], `${t} en el oscuro del sistema`).toBe(dark[t])
        for (const v of [LIGHT[t], dark[t]]) expect(v, t).toMatch(/^(color-mix\(in srgb,|var\(--)/)
        // Ningún color escrito a mano dentro de la mezcla.
        for (const v of [LIGHT[t], dark[t]]) expect(v.replace(/var\(--[\w-]+\)|in srgb/g, ''), t).not.toMatch(/#|rgb|hsl|oklch/)
      }
      expect(LIGHT['--turtle-perch']).toBe('64px')
      expect(LIGHT['--turtle-sink']).toBe('4px')
      expect(css).not.toContain('--turtle-clear')
      // La noche no los redefine: dentro de [data-night] conserva los del tema.
      for (const t of TOKENS) expect(NIGHT[t], t).toBeUndefined()
    })

    const THEMES = [
      { name: 'claro', vars: LIGHT, scene: sceneExtremes('light') },
      { name: 'oscuro', vars: DARK, scene: sceneExtremes('dark') },
    ]
    for (const th of THEMES) {
      it(`su silueta da 3:1 o más sobre el papel, el cristal y las tarjetas del sueño · ${th.name}`, () => {
        const v = th.vars
        // El contorno de la cabeza y las aletas: el degradado de la piel acaba en --turtle-skin-lo, con su borde
        // (.t-edge, del mismo color); en oscuro la piel es la clara. Cuenta el que más separa de cada fondo.
        const outline = [resolve(v, 'var(--turtle-skin)'), resolve(v, 'var(--turtle-skin-lo)')]
        const sil = (bg: Rgba) => Math.max(...outline.map((o) => contrast(o, bg)))
        const night = { ...v, ...NIGHT }
        const backgrounds: [string, Rgba[]][] = [
          ['el papel', [color(v, '--paper')]],
          ['el cristal', glassOver(v, th.scene)],
          ['el cristal de trabajo', glassOver({ ...v, ...WORK }, th.scene)],
          // El bloque del sueño de Hoy, durmiendo: su loseta de noche (de --night-2 a --night-3), y despierto, su cristal de noche.
          ['la tarjeta del sueño de Hoy', [color(LIGHT, '--night-2'), color(LIGHT, '--night-3'), ...glassOver(night, nightSky())]],
          // .tcard__box de /sueno: --night-2 al 82 % sobre el cielo de la noche.
          ['.tcard__box', nightSky().map((sky) => over({ ...color(LIGHT, '--night-2'), a: 0.82 }, sky))],
        ]
        for (const [name, bgs] of backgrounds) {
          const worstCase = Math.min(...bgs.map(sil))
          expect(worstCase, `${name}: ${worstCase.toFixed(2)}`).toBeGreaterThanOrEqual(3)
        }
      })
    }
  })
})
