/**
 * El cazador de femeninos fijos (016). Cuaderno es para una niña, un niño o un bebé del que no se dice el sexo: ningún
 * texto que se vea (pantallas, contenido, asistente, widget y notificaciones) puede dar por hecho que es niña. Lo que
 * va por la ayuda de género (`gendered`, con sus marcas `o/a` y `{niña|niño|neutro}`) se quita antes de buscar.
 *
 * Si te frena: escribe el texto en neutro («Sigue durmiendo», «al bebé») o pásalo por `gendered`. Una excepción solo si
 * la palabra no habla del bebé (una cosa femenina), con su porqué.
 */
import { describe, expect, it } from 'vitest'
import { textsOf, visibleTexts, type VisibleText } from './test/visibleTexts'
import { DAY_PHRASES, LATER_PHRASES, MONTH_PHRASES, OPENING_PHRASES, phrase } from './content/albumFrases'

/** Formas femeninas que, en Cuaderno, casi siempre hablan del bebé. Con límites de palabra. */
const WORDS = [
  'ella',
  'niña',
  'niñas',
  'hija',
  'hijas',
  'nacida',
  'nacidas',
  'dormida',
  'dormidas',
  'dormidita',
  'bienvenida',
  'contenta',
  'cansada',
  'tranquila',
  'sentada',
  'tumbada',
  'recostada',
  'erguida',
  'levantada',
  'agarrada',
  'querida',
  'enferma',
  'decaída',
  'adormilada',
  'somnolienta',
  'vigilada',
  'vacunada',
  'empadronada',
  'inscrita',
  'matriculada',
  'despierta',
  'despiertita',
  'sola',
  'solita',
  'aventurera',
  'exploradora',
  'curiosa',
  'preciosa',
  'guapa',
  'malita',
  'pequeñita',
  'mayorcita',
  // Con un verbo, el pronombre del bebé: «acostarla», «despertarla».
  'acostarla',
  'abrigarla',
  'envolverla',
  'despertarla',
  'forzarla',
  'recogerla',
  'llevarla',
  'golpearla',
  'pasarla',
  'cogerla',
  'bañarla',
  'vestirla',
  'dormirla',
  'calmarla',
  'sentarla',
  'tumbarla',
  'vacunarla',
  'pesarla',
  'medirla',
  'empadronarla',
  'inscribirla',
  'incluirla',
  'identificadla',
]
/** Frases: «la notáis», «la envolvéis»; «está mala», «está lista» (el sustantivo «lista» no). */
const PHRASES = [String.raw`la (?:notáis|envolvéis|acostáis|cogéis|dejáis|dejéis|despertáis|vestís|bañáis|tumbáis|ponéis|llevéis|lleváis)`, String.raw`(?:está|esté|estar) (?:mala|lista)`, 'Mirar juntas', String.raw`(?:la|una) bebé`]

const L = String.raw`\p{L}`
export const FEMININE = new RegExp(`(?<!${L})(?:${[...WORDS, ...PHRASES].join('|')})(?!${L})`, 'giu')

/** Donde la palabra no habla del bebé. Cada una con su porqué. */
const EXCEPTIONS: { re: RegExp; why: string }[] = [
  { re: /\buna sola\b/giu, why: 'una cantidad: «una sola vez», «una sola frase»' },
  { re: /se (?:recarga|pondrá al día|reanudará|reintentará) sola/giu, why: 'la app o la sincronización' },
  { re: /La app enseña sola/gu, why: 'la app' },
  { re: /dar sola a cucharadas/giu, why: 'un alimento (las cremas de frutos secos)' },
  { re: /(?<!\p{L})(?:se|no) despierta(?!\p{L})/giu, why: 'el verbo despertarse, que no lleva género' },
  { re: /despierta cada/giu, why: 'el verbo, «se despierta cada 1-3 horas»' },
  { re: /incluirla en la declaración/giu, why: 'la ayuda, en la declaración de la renta' },
  { re: /hijo o (?:una )?hija/giu, why: 'habla de los dos: «por cada hijo o hija»' },
  { re: /de una niña, en femenino|«ella»/gu, why: 'la regla del asistente que dice cómo hablar de cada uno' },
  { re: /solo si ella fallece|pagáis por ella|Seguridad Social por ella|persona (?:contratada|desempleada)[^.]*inscrita/giu, why: 'la madre, la guardería o la persona contratada, no el bebé' },
  { re: /cabeza levantada/giu, why: 'la cabeza' },
  { re: /rutina tranquila/giu, why: 'la rutina' },
  { re: /niñas? o niños?|niños? o niñas?/giu, why: 'pregunta o habla de los dos: «¿Es niña o niño?», «cada niño o niña»' },
  { re: /https:\/\/\S+/gu, why: 'un enlace oficial: la dirección es la que publica su organismo («…con-hijas-o-hijos»)' },
]

/** Las marcas de la ayuda de género: lo que lleva ya habla bien a los tres. */
const MARKS = [/\{[^{}|]*\|[^{}|]*(?:\|[^{}]*)?\}/g, /\p{L}+o\/a(?!\p{L})/gu]

/** Un identificador (`recien-nacida`, `come-sola`): no se ve, es una clave. */
const isKey = (t: string) => /^\/?[a-z0-9]+(?:[-_:/][a-z0-9]+)+$/.test(t)

/** Claves de una palabra que no se ven, por fichero: la cadena entera, tal cual. */
const KEYS: Record<string, { files: string[]; why: string }> = {
  ella: { files: ['src/app/router.tsx', 'src/app/resume.ts', 'src/app/Shell.tsx'], why: 'el id de la pestaña del bebé (`Tab`)' },
  nacida: { files: ['src/app/App.tsx', 'src/app/settings/DemoScreen.tsx'], why: 'el estado del cuaderno de prueba (`DemoStage`)' },
  despierta: { files: ['src/app/sleep/SleepScreen.tsx'], why: 'la clave de una cifra del sueño' },
  sola: { files: ['src/content/guides/feeding.ts'], why: 'el id de un apartado de la guía' },
  sentada: { files: ['src/content/guides/feeding.ts'], why: 'el nombre de un dibujo de la guía' },
  acostarla: { files: ['src/content/guides/sleep.ts'], why: 'el id de un apartado de la guía' },
  'Es niña.': { files: ['src/assistant/context.ts'], why: 'lo que dice la Ficha, para el asistente' },
  Niña: { files: ['src/app/SexChips.tsx'], why: 'la opción de elegir niña (y cómo lo dice la Ficha)' },
}

export function feminineIn(text: string, file = ''): string[] {
  if (isKey(text) || KEYS[text]?.files.includes(file)) return []
  let t = text
  for (const m of MARKS) t = t.replace(m, ' ')
  for (const e of EXCEPTIONS) t = t.replace(e.re, ' ')
  return [...t.matchAll(FEMININE)].map((m) => m[0])
}


const hits = (texts: VisibleText[]) => texts.flatMap((t) => feminineIn(t.text, t.file).map((w) => `${t.file}:${t.line} «${w}» en «${t.text.trim().slice(0, 90)}»`))

// Recorre todo `src` dos veces: con el PC cargado pasa de 5 s.
describe('el cazador de femeninos fijos (016)', { timeout: 30_000 }, () => {
  it('caza lo que promete', () => {
    for (const t of ['Sigue dormida', 'Está DORMIDA', 'Nace la niña', 'Nuestra hija', 'con ella', 'Recién nacida', 'Cómo acostarla', 'se sienta sola', 'Si la notáis enferma', 'Ya está despierta', 'Tiempo despierta', 'cómo saber si está lista', 'Está mala', 'Bienvenida, pequeña', '¡Qué contenta!', 'acostarla con sueño pero aún despierta', 'Informe de alta de la bebé', 'una bebé de meses']) {
      expect(feminineIn(t), t).not.toEqual([])
    }
  })

  it('no caza lo que no habla del bebé, ni lo que va por la ayuda de género', () => {
    for (const t of ['Sigue durmiendo', 'botella', 'Nada que hacer', 'una sola vez', 'Escribe una sola frase', 'La app se recarga sola en unos segundos', 'Se despierta a menudo', 'no despierta', 'Hay una lista', 'Lo apuntado, en lista', 'Parece contento/a', 'Sigue {dormida|dormido|durmiendo}', 'recien-nacida', 'come-sola', 'Fruta pequeña y redonda', 'Manzana sola', 'Encima de la estrella', 'https://www.euskadi.eus/ayudas-a-familias-con-hijas-o-hijos/']) {
      if (t === 'Manzana sola') continue // «sola» con una cosa: no se distingue sin contexto; sale como femenino y se reescribe
      expect(feminineIn(t), t).toEqual([])
    }
  })

  it('lee los textos de verdad: TS, TSX, JSON, strings.xml y Java, sin comentarios', () => {
    expect(textsOf('a.tsx', '// dormida\nconst a = <p>Sigue dormida</p>\n').map((t) => t.text)).toEqual(['Sigue dormida'])
    expect(textsOf('a.ts', "/* nacida */ const b = `Lleva ${n} dormida`").map((t) => t.text.trim())).toEqual(['Lleva  …  dormida'])
    expect(textsOf('a.json', '{"t": "Está dormida", "n": 3}').map((t) => t.text)).toEqual(['Está dormida'])
    expect(textsOf('strings.xml', '<string name="a">Dormida</string>').map((t) => t.text)).toEqual(['Dormida'])
    expect(textsOf('A.java', '  // "dormida"\n  String s = "Sigue dormida";').map((t) => t.text)).toEqual(['Sigue dormida'])
    const all = visibleTexts()
    expect(all.some((t) => t.file.endsWith('strings.xml'))).toBe(true)
    expect(all.some((t) => t.file.endsWith('SleepWidget.java'))).toBe(true)
    expect(all.some((t) => t.file.startsWith('src/content/') && t.file.endsWith('.json'))).toBe(true)
  })

  it('ningún texto visible da por hecho que es niña', () => {
    // Las frases de los álbumes van por pares [niña, niño, sin sexo]: las mira el test de abajo, con `phrase()`.
    const all = visibleTexts().filter((t) => t.file !== 'src/content/albumFrases.ts')
    expect(hits(all)).toEqual([])
  })

  it('las frases de los álbumes hablan bien a los tres: la de niña, la de niño y la de sin sexo', () => {
    const tables = [...MONTH_PHRASES, ...LATER_PHRASES, ...DAY_PHRASES, ...Object.values(OPENING_PHRASES)]
    expect(tables.some((p) => typeof p !== 'string')).toBe(true)
    for (const p of tables) {
      expect(feminineIn(phrase(p, 'm')), String(p)).toEqual([])
      expect(feminineIn(phrase(p, null)), String(p)).toEqual([])
      if (typeof p !== 'string') expect(phrase(p, 'f')).toBe(p[0])
    }
  })
})
