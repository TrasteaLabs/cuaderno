import { MODELS } from './models'
import { MAX_OUTPUT_TOKENS, ProviderError, toProviderError, type Provider } from './provider'
import { readKey, readSettings, type MetaStore } from './settings'

/**
 * «Redactar con la tortuga» (006 P7, H19, D95): un párrafo corto a partir del texto del resumen que ya ha calculado la
 * app (`summaryText` de `src/domain/pediatrician.ts`). Al proveedor le llega **solo** ese texto y unas instrucciones
 * fijas, sin herramientas: ni fotos ni números de la Ficha (el resumen no tiene campos para ellos, y la pantalla le pasa
 * además `redactFicha` por si una duda lleva uno escrito). El párrafo no se guarda y no se enseña si trae una cifra que
 * no está en el resumen (`checkNumbers`): la app calcula, el modelo solo redacta (D88). La pantalla lo carga con
 * `import()` al tocar «Redactar».
 */

export const DRAFT_INSTRUCTIONS = [
  'Eres el asistente del cuaderno de una familia. Te pasan el resumen que ha calculado la app para la consulta del pediatra.',
  'Escribe un solo párrafo corto (de tres a cinco frases), en español, en primera persona del plural, como lo diría la familia al pediatra, para leerlo de un vistazo.',
  'Usa solo lo que dice el resumen. No pongas ninguna cifra que no esté escrita en él, ni la calcules, ni la redondees: cópiala tal cual o no la pongas.',
  'No valores nada (nada de «normal», «bien», «bajo», «alto» ni «preocupa»), no diagnostiques y no des consejos: solo lo apuntado.',
  'La consulta todavía no ha sido: no la cuentes como pasada («acudimos», «fuimos»). El periodo del resumen es lo apuntado hasta hoy, no es la fecha de la consulta.',
  'De las vacunas, di qué vacunas se pusieron y cuándo, tal como están en el resumen; no digas si están todas ni si van al día.',
  'Texto llano: sin títulos, sin listas, sin negritas y sin saludos ni despedidas.',
].join('\n')

/**
 * «Proponer un pie» (007 P1): una frase para el pie de una foto, solo con lo escrito en el recuerdo. La app no ve la foto
 * y el modelo tampoco: no puede decir qué se ve. Los deslices que vea H12 se guionizan en `fake.ts` (P3).
 */
export const CAPTION_INSTRUCTIONS = [
  'Eres el asistente del cuaderno de una familia. Te pasan lo que la familia ha escrito de un recuerdo (fecha, edad, título, texto, con quién, dónde y los pies de otras fotos), sin la foto.',
  'Escribe una sola frase corta, en español, en primera persona del plural, como la escribiría la familia para el pie de una foto de ese recuerdo.',
  'Responde solo con esa frase, sin pensar en voz alta: nada de notas, correcciones ni explicaciones, y solo en español.',
  'Usa solo lo escrito. No digas qué se ve en la foto («sonríe», «lleva…», «mira…»): no la tienes y no lo sabes. No inventes nada.',
  'No añadas lo que el título o el texto solo dejan entender: ni «por primera vez», ni «estrenó», ni «hoy», ni lo que había en el sitio («con el mar y la arena»), ni cómo estaba o lo que sentía. Si no está escrito, no lo pongas.',
  'No supongas si es niño o niña: nada de «pequeño», «peque» ni adjetivos que cambien con el género. Si el nombre viene escrito, úsalo.',
  'Copia los nombres tal cual vienen escritos («Abuela Carmen», no «los abuelos»). Quien hace algo en el recuerdo es quien lo hace: el sujeto no cambia (si dice «se ha reído», no escribas «nos reímos»). Si es un hito, cuéntalo en primera persona del plural de la familia.',
  'No pongas a la vez la fecha y la edad: con una basta, y solo si ayuda.',
  'No pongas ninguna cifra que no esté escrita en el texto, ni la calcules, ni la redondees: cópiala tal cual o no la pongas.',
  'No valores nada, no diagnostiques y no des consejos. Los pies de otras fotos son solo para no repetirlos: no copies nada de ellos.',
  'Texto llano: sin comillas, sin títulos, sin listas, sin negritas y sin saludos ni despedidas.',
].join('\n')

/**
 * «Redactar el mes» (007 P2): un párrafo corto para el texto de la foto del mes, solo con lo que la app ha calculado del
 * mes (`monthText`: hitos, primeras palabras, alimentos nuevos, medidas, vacunas y lo escrito en los recuerdos). Los
 * deslices que vea H12 se guionizan en `fake.ts` (P3).
 */
export const MONTH_INSTRUCTIONS = [
  'Eres el asistente del cuaderno de una familia. Te pasan lo que la app ha calculado de un mes de vida de su bebé: hitos, primeras palabras, alimentos nuevos, medidas, vacunas y lo que la familia escribió en sus recuerdos de ese mes.',
  'Escribe un solo párrafo corto (de tres a cinco frases), en español, en primera persona del plural, como lo escribiría la familia para el texto de la foto del mes.',
  'Usa solo lo que dice el texto. No pongas ninguna cifra que no esté escrita en él, ni la calcules, ni la redondees: cópiala tal cual o no la pongas.',
  'No valores nada (nada de «normal», «bien», «bajo», «alto», «genial» ni «preocupa»), no diagnostiques y no des consejos: solo lo apuntado. De las vacunas, di cuáles se pusieron y cuándo; no digas si van al día.',
  'No inventes nada que no esté escrito: ni cómo se sentía, ni qué se veía en las fotos, ni lo que el título solo deja entender («por primera vez», «estrenó», «aprendió», «en familia», «hoy»).',
  'No hables de «pie de foto» ni cuentes lo que se ve en una foto: di lo que pasó, no cómo está apuntado. Copia los nombres tal cual vienen escritos («Abuela Carmen», no «los abuelos»). El sujeto de lo que hace el bebé es el bebé: si el texto dice que pesa 5,20 kg, no escribas «pesábamos».',
  'Responde solo con el párrafo, sin pensar en voz alta: nada de notas, correcciones ni explicaciones, y solo en español.',
  'Texto llano: sin títulos, sin listas, sin negritas y sin saludos ni despedidas.',
].join('\n')

/** `rejected` con `reason: 'reasoning'`: el modelo ha dejado su razonamiento en el texto (sin cifra que enseñar). Sin `reason`, es una cifra de más. */
export type DraftResult = { ok: true; text: string } | { ok: false; rejected: string; reason?: 'reasoning' } | { ok: false; error: ProviderError }

const MONTHS =
  'ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sept?(?:iembre)?|setiembre|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?'
/** Lo que mide o cuenta una cifra: pegado detrás (9,6 kg, 12 h, 2,4 siestas) y, de «percentil», delante. */
const UNITS = 'kg|g|cm|mm|ml|%|h|horas?|min|minutos?|d[ií]as?|semanas?|meses|mes|a[ñn]os?|siestas?|despertares|vacunas?|alimentos?'
const LETTER = 'a-záéíóúñ'

/*
 * Las cifras del texto, de cinco formas (la primera que case gana): una duración «12 h 6 min» (una sola cifra), un
 * percentil («percentil 50»), una fecha («11 nov», «11 de noviembre»: su día solo vale como fecha, no como medida ni
 * cuenta), una cifra con su unidad y, si no, un número suelto.
 */
const FIGURE = new RegExp(
  [
    `(?<dur>(?<![\\d.,])(?<dh>\\d+)\\s?(?:h|horas?)(?:\\s?y)?\\s?(?<dm>\\d+)\\s?(?:min|minutos?)(?![${LETTER}]))`,
    `(?<per>percentil(?:es)?\\s+(?<pv>\\d+(?:[.,]\\d+)?)(?![\\d]))`,
    `(?<date>(?<![\\d.,])(?<dd>\\d{1,2})\\s+(?:de\\s+)?(?<dmo>${MONTHS})(?![${LETTER}]))`,
    `(?<unit>(?<![\\d.,])(?<uv>\\d+(?:[.,]\\d+)?)(?![\\d])\\s?(?<uu>${UNITS})(?![${LETTER}]))`,
    `(?<bare>(?<![\\d.,])(?<bv>\\d+(?:[.,]\\d+)?)(?![\\d]))`,
  ].join('|'),
  'gi',
)

const valueOf = (raw: string) => Number(raw.replace(',', '.'))

/** Las unidades, escritas de una sola forma: «hora», «horas» y «h» son la misma. */
function canonicalUnit(u: string): string {
  const x = u.toLowerCase().replace('í', 'i').replace('ñ', 'n')
  if (x === 'h' || x.startsWith('hora')) return 'h'
  if (x === 'min' || x.startsWith('minuto')) return 'min'
  if (x.startsWith('dia')) return 'dia'
  if (x.startsWith('semana')) return 'semana'
  if (x === 'mes' || x === 'meses') return 'mes'
  if (x.startsWith('ano')) return 'ano'
  if (x.startsWith('siesta')) return 'siesta'
  if (x.startsWith('despertar')) return 'despertar'
  if (x.startsWith('vacuna')) return 'vacuna'
  if (x.startsWith('alimento')) return 'alimento'
  return x
}

interface Figure {
  /** Lo que se compara: la misma clave en el resumen y en el párrafo es la misma cifra. */
  key: string
  /** `date`: el día de una fecha; `bare`: un número suelto; `figure`: una cifra con su unidad, un percentil o una duración. */
  kind: 'bare' | 'figure' | 'date'
  value: number
  raw: string
  index: number
}

function figures(text: string): Figure[] {
  const out: Figure[] = []
  for (const m of text.matchAll(FIGURE)) {
    const g = m.groups!
    const raw = m[0].trim()
    const index = m.index ?? 0
    if (g.dur) {
      out.push({ key: `dur ${valueOf(g.dh)} ${valueOf(g.dm)}`, kind: 'figure', value: valueOf(g.dh), raw, index })
      out.push({ key: `bare ${valueOf(g.dm)}`, kind: 'bare', value: valueOf(g.dm), raw, index })
    } else if (g.per) out.push({ key: `per ${valueOf(g.pv)}`, kind: 'figure', value: valueOf(g.pv), raw, index })
    else if (g.date) out.push({ key: `date ${valueOf(g.dd)} ${g.dmo.slice(0, 3).toLowerCase().replace('set', 'sep')}`, kind: 'date', value: valueOf(g.dd), raw, index })
    else if (g.unit) out.push({ key: `unit ${valueOf(g.uv)} ${canonicalUnit(g.uu)}`, kind: 'figure', value: valueOf(g.uv), raw, index })
    else out.push({ key: `bare ${valueOf(g.bv)}`, kind: 'bare', value: valueOf(g.bv), raw, index })
  }
  return out
}

/** Las cifras que el modelo escribe en letra, solo cuando llevan su unidad («doce horas», «percentil doce»). */
const WORD_VALUES: Record<string, number> = {
  dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
  quince: 15, dieciséis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidós: 22, veintitrés: 23,
  veinticuatro: 24, veinticinco: 25, veintiséis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40,
  cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100,
}
const WORDS = Object.keys(WORD_VALUES).join('|')
const COUNTED = 'horas?|minutos?|d[ií]as|semanas|meses|a[ñn]os|siestas|despertares|vacunas|alimentos'

/**
 * El párrafo antes de compararlo: una cifra en letra con su unidad pasa a número («doce horas» → «12 horas») y un
 * rango de fechas («del 11 al 13 de noviembre») se abre en sus dos fechas. «Un» y «una» no se tocan: son artículos.
 */
function normalized(draft: string): string {
  return draft
    .replace(new RegExp(`\\b(${WORDS})\\b(?=\\s+(?:${COUNTED})(?![${LETTER}]))`, 'gi'), (w) => String(WORD_VALUES[w.toLowerCase()]))
    .replace(new RegExp(`(percentil(?:es)?\\s+)(${WORDS})\\b`, 'gi'), (_m, p: string, w: string) => `${p}${WORD_VALUES[w.toLowerCase()]}`)
    .replace(
      new RegExp(`(?<![\\d.,])(\\d{1,2})\\s*(?:al?|y|-|–)\\s*(\\d{1,2})\\s+(?:de\\s+)?(${MONTHS})(?![${LETTER}])`, 'gi'),
      (_m, a: string, b: string, mo: string) => `${a} ${mo} ${b} ${mo}`,
    )
}

/**
 * La primera cifra del párrafo que no está en el texto del resumen (tal como la escribió el modelo, «9,2 kg»), o
 * `null` si todas están. Se comparan como números («0.62» y «0,62» son la misma) y **con su unidad**: «3 siestas» tiene
 * que estar como «3 siestas», y «12 h» no vale si el resumen dice «12 h 6 min». El día de una fecha («12 feb») solo
 * cubre una fecha igual («12 de febrero»), nunca un «percentil 12» ni «12 vacunas»: el resumen lleva casi todos los días
 * del mes. Un número suelto («hacen falta 3») sí vale si está en cualquier otra parte del resumen.
 */
export function checkNumbers(draft: string, allowedText: string): string | null {
  // El resumen también lleva cifras en letra (las dudas son texto libre: «solo tiene dos meses»): valen tal cual y en número.
  const allowed = figures(`${allowedText}
${normalized(allowedText)}`)
  const keys = new Set(allowed.map((f) => f.key))
  const loose = new Set(allowed.filter((f) => f.kind !== 'date').map((f) => f.value))
  const days = new Set(allowed.filter((f) => f.kind === 'date').map((f) => f.value))
  const text = normalized(draft)
  for (const f of figures(text)) {
    if (keys.has(f.key)) continue
    if (f.kind === 'bare') {
      if (loose.has(f.value)) continue
      // «El 11» o «el día 11»: un día de fecha dicho sin su mes.
      if (days.has(f.value) && /\b(?:el|d[ií]a)\s$/i.test(text.slice(Math.max(0, f.index - 6), f.index))) continue
    }
    return f.raw
  }
  return null
}

/** Lo que pueda colarse de Markdown se quita: el párrafo va a un campo de texto llano. */
const plain = (s: string) => s.replace(/\*\*|__|^#+\s*/gm, '').replace(/\s+/g, ' ').trim()

/** Palabras que no existen en español y delatan al modelo pensando en inglés (H12, desliz 1). Con límites Unicode: «habéis» no lleva «is». */
const ENGLISH = /(?<![\p{L}\p{N}])(?:the|and|but|with|this|that|which|should|must|wait|hmm|let me|my draft|output|sentence|finalize|invent|written|fix|keep|is|are|not)(?![\p{L}\p{N}])/giu
const ENGLISH_TELL = /(?<![\p{L}\p{N}])(?:hmm|wait|let me|my draft)(?![\p{L}\p{N}])/iu
/** Un punto que no cierra frase: «Dr.», «Dra.», «Sr.», «M.» (inicial suelta) y los puntos suspensivos. */
const NOT_A_STOP = /(?<![\p{L}])(?:Dra?|Sra?|Sres|Ud|Uds|\p{Lu})\.|\.{2,}|…/gu

/** El razonamiento del modelo colado en el texto: inglés o, en un pie, más de una frase (un pie es una frase). */
export function leaksReasoning(draft: string, opts: { single?: boolean } = {}): boolean {
  if ((draft.match(ENGLISH) ?? []).length >= 2 || ENGLISH_TELL.test(draft)) return true
  // Una frase que acaba y otra que empieza («. A», «? Y»): un decimal («6.3 kg») ni una abreviatura («Dra. Ruiz») la parten.
  return !!opts.single && /[.!?]["»”)]*\s+[¿¡"«“(]?\p{L}/u.test(draft.replace(NOT_A_STOP, ' '))
}

export interface DraftDeps {
  store: MetaStore
  provider: Provider
  signal: AbortSignal
}

/** El cuerpo de toda redacción: un solo mensaje, sin herramientas, tope hondo, el corte es corte y las cifras se comprueban contra `text`. */
export async function runDraft(system: string, text: string, deps: DraftDeps, opts: { single?: boolean } = {}): Promise<DraftResult> {
  const { store, provider, signal } = deps
  try {
    const settings = await readSettings(store)
    // Apagado: nada sale (H1 del 005).
    if (!settings.enabled) throw new ProviderError('no_key')
    const key = await readKey(store, provider.id)
    if (!key && provider.id !== 'fake') throw new ProviderError('no_key')
    let out = ''
    let stop: string | null = null
    for await (const ev of provider.stream({
      model: MODELS[provider.id].fast,
      system,
      messages: [{ role: 'user', text }],
      tools: [],
      // El modelo piensa por su cuenta y gasta parte del tope en ello: con el rápido (1500), 8 de 11 redacciones se cortaron
      // sin párrafo (H22b). El hondo deja sitio al pensamiento y al párrafo.
      maxOutputTokens: MAX_OUTPUT_TOKENS.deep,
      apiKey: key ?? '',
      signal,
    })) {
      if (ev.type === 'text') out += ev.delta
      else if (ev.type === 'done') stop = ev.stop
      // Sin herramientas, una llamada a una no es una respuesta que se entienda.
      else throw new ProviderError('bad_response')
    }
    if (signal.aborted) throw new ProviderError('aborted')
    if (stop === null || stop === 'max_tokens') throw new ProviderError('cut')
    if (stop === 'refused') throw new ProviderError('refused')
    if (stop !== 'end') throw new ProviderError('bad_response')
    const paragraph = plain(out)
    if (!paragraph) throw new ProviderError('refused')
    if (leaksReasoning(paragraph, opts)) return { ok: false, rejected: '', reason: 'reasoning' }
    const rejected = checkNumbers(paragraph, text)
    return rejected ? { ok: false, rejected } : { ok: true, text: paragraph }
  } catch (e) {
    return { ok: false, error: toProviderError(e) }
  }
}

export const draftSummary = (text: string, deps: DraftDeps): Promise<DraftResult> => runDraft(DRAFT_INSTRUCTIONS, text, deps)
export const draftCaption = (text: string, deps: DraftDeps): Promise<DraftResult> => runDraft(CAPTION_INSTRUCTIONS, text, deps, { single: true })
export const draftMonth = (text: string, deps: DraftDeps): Promise<DraftResult> => runDraft(MONTH_INSTRUCTIONS, text, deps)
