import { ALARM_SOURCES, ALARMS, type AlarmRule } from '../content/alarms'
import { normalizeText } from '../store/text'

/**
 * Casar una pregunta con las señales de alarma (`src/content/alarms.ts`, H19). Es la app, no el modelo: corre antes
 * de pedir nada al proveedor, sin red, y salta de más mejor que de menos (plan del 005, «Riesgos»).
 *
 * - La pregunta se normaliza (`normalizeText`: minúsculas, sin tildes) y se parte en palabras.
 * - Las temperaturas («38,2», «a 39», «37.8 grados») cuentan como «fiebre» desde 37,5, y además como `temp39` y
 *   `temp40`; una cifra con unidad («38 cm», «40 semanas») no.
 * - Se quitan las erratas más corrientes con un parecido por sonido (b/v, c/z/s, h, ll/y…) y, en raíces de seis
 *   letras o más, una letra cambiada (siete o más, una de más o de menos): con cinco, «salido» casaba con «pálido».
 * - Edad: la de la niña y la que diga la pregunta («y 6 semanas», «mi bebé de 15 días»); una regla con edad salta si
 *   cualquiera de las dos cae en su tramo, y sin ninguna (antes de nacer, sin ficha) salta siempre.
 */

export interface AlarmNotice {
  rule: AlarmRule
  source: { title: string; url: string }
}

/** Parecido por sonido: lo que se confunde al escribir deprisa. Se aplica igual a la pregunta y a las raíces. */
function sound(word: string): string {
  return word
    .replace(/ch/g, '#')
    .replace(/h/g, '')
    .replace(/#/g, 'ch')
    .replace(/v/g, 'b')
    .replace(/w/g, 'b')
    .replace(/ll/g, 'y')
    .replace(/qu/g, 'k')
    .replace(/c([ei])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/g([ei])/g, 'j$1')
    .replace(/m([bp])/g, 'n$1')
    .replace(/(.)\1/g, '$1')
}

/** A distancia de una letra como mucho: cambiada o dos seguidas al revés; con `indel`, también una de más o de menos. */
function near(a: string, b: string, indel: boolean): boolean {
  if (a === b) return true
  if (a.length === b.length) {
    const diff: number[] = []
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff.push(i)
    if (diff.length === 1) return true
    return diff.length === 2 && diff[1] === diff[0] + 1 && a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]]
  }
  if (!indel || Math.abs(a.length - b.length) !== 1) return false
  const [s, l] = a.length < b.length ? [a, b] : [b, a]
  for (let i = 0; i < l.length; i++) if (l.slice(0, i) + l.slice(i + 1) === s) return true
  return false
}

/** Si una palabra de la pregunta casa con una palabra de la raíz (la última, como principio). */
function wordMatches(word: string, root: string, prefix: boolean): boolean {
  if (/\d/.test(root)) return word === root
  if (prefix ? word.startsWith(root) : word === root) return true
  if (root.length < 6) return false
  const indel = root.length >= 7
  if (!prefix) return near(word, root, indel)
  if (near(word.slice(0, root.length), root, false)) return true
  return indel && (near(word.slice(0, root.length - 1), root, true) || near(word.slice(0, root.length + 1), root, true))
}

const UNIT = /^\s*(cm|centimetro|kg|kilo|g\b|gr\b|gramo|ml|cc\b|mililitro|semana|dia|mes|hora|minuto|min\b|ano|anos|%|vez|veces|percentil|toma|biberon|cacito)/

/** «Semana 40» o «percentil 40»: la cifra no es una temperatura. */
const COUNTED = /\b(semanas?|percentil(es)?|p)( el| la| de| del)?\s*$/

/** Las palabras de la pregunta, con «fiebre», `temp39` y `temp40` donde hay una temperatura. */
function alarmTokens(question: string): string[] {
  // «Uñas» sin la tilde sería «unas»: cuenta como otra parte de la mano.
  const text = normalizeText(question.normalize('NFC').replace(/uñas?/gi, 'dedos'))
  const extra: string[] = []
  // Ni los minutos de una hora («a las 16:40») ni una cifra con su unidad; sí «37'8», «37 y medio» o «38 con 2».
  for (const m of text.matchAll(/(?<![\d.,]|\d:)(3[5-9]|4[0-3])(?:[.,'’´](\d)|\s+(?:y|con)\s+(media|medio|\d(?!\d|\s*(?:semana|dia|mes|hora|ano|min))))?(?!\d|:\d)/g)) {
    if (UNIT.test(text.slice(m.index + m[0].length)) || COUNTED.test(text.slice(0, m.index))) continue
    const tenths = m[2] ?? (m[3]?.startsWith('medi') ? '5' : m[3])
    const value = Number(m[1]) + (tenths ? Number(tenths) / 10 : 0)
    if (value >= 37.5) extra.push('fiebre')
    if (value >= 39) extra.push('temp39')
    if (value >= 40) extra.push('temp40')
  }
  const words = text.split(/[^a-z0-9ñ]+/).filter(Boolean)
  return [...words, ...extra].map(sound)
}

const NUMBERS: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 }
const UNIT_DAYS: Record<string, number> = { dia: 1, dias: 1, semana: 7, semanas: 7, mes: 30, meses: 30 }
/** Lo que va delante cuando la cifra es un plazo y no su edad: «hace 3 días», «lleva 2 semanas», «en 2 meses». */
const NOT_AGE = new Set(['hace', 'lleva', 'llevamos', 'llevo', 'durante', 'desde', 'cada', 'por', 'en', 'dentro', 'unos', 'unas', 'otros', 'otras', 'tras', 'despues', 'ultimos', 'ultimas'])
/** «Fiebre 3 días», «3 días de fiebre»: hasta una semana, lo que dura la fiebre y no la edad. */
const FEVER_DAYS = 7

/** Las edades (en días) que dice la pregunta. */
export function mentionedAgeDays(question: string): number[] {
  const words = normalizeText(question).split(/[^a-z0-9]+/).filter(Boolean)
  const out: number[] = []
  for (let i = 0; i < words.length; i++) {
    if (words[i] === 'recien' && /^nacid/.test(words[i + 1] ?? '')) out.push(0)
    if (/^neonat/.test(words[i])) out.push(0)
    const unit = UNIT_DAYS[words[i + 1] ?? '']
    const n = /^\d+$/.test(words[i]) ? Number(words[i]) : NUMBERS[words[i]]
    if (unit === undefined || n === undefined) continue
    // «5 días de vida» es siempre su edad.
    if (words[i + 2] === 'de' && /^(vida|edad)$/.test(words[i + 3] ?? '')) {
      out.push(n * unit)
      continue
    }
    // «Lleva más de dos días»: el plazo va antes de «más de».
    const before = words[i - 1] === 'de' && /^(mas|menos)$/.test(words[i - 2] ?? '') ? words[i - 3] : words[i - 1]
    if (NOT_AGE.has(before ?? '')) continue
    if (n * unit <= FEVER_DAYS && (before === 'fiebre' || (before !== 'de' && words[i + 2] === 'de' && words[i + 3] === 'fiebre'))) continue
    out.push(n * unit)
  }
  return [...new Set(out)]
}

/** Si casa una raíz (una o varias palabras seguidas) en algún sitio de la pregunta. */
function hasRoot(tokens: string[], root: string): boolean {
  const parts = root.split(' ').map(sound)
  for (let i = 0; i + parts.length <= tokens.length; i++) {
    if (parts.every((p, j) => wordMatches(tokens[i + j], p, j === parts.length - 1))) return true
  }
  return false
}

/** Las palabras sin las frases que no cuentan para esa regla («ya no se despierta por la noche»). */
function without(tokens: string[], phrases: string[]): string[] {
  let text = ` ${tokens.join(' ')} `
  for (const p of phrases) text = text.replaceAll(` ${p.split(' ').map(sound).join(' ')} `, ' ')
  return text.trim().split(' ')
}

function inAge(rule: AlarmRule, ages: number[]): boolean {
  if (rule.maxAgeDays === undefined && rule.minAgeDays === undefined) return true
  if (!ages.length) return true
  return ages.some((d) => (rule.minAgeDays === undefined || d >= rule.minAgeDays) && (rule.maxAgeDays === undefined || d <= rule.maxAgeDays))
}

/** La primera señal que casa (las urgentes van primero en `ALARMS`), o `null`. */
export function matchAlarm(question: string, ageDays: number | null): AlarmNotice | null {
  const all = alarmTokens(question)
  const ages = [...(ageDays === null || ageDays < 0 ? [] : [ageDays]), ...mentionedAgeDays(question)]
  for (const rule of ALARMS) {
    if (!inAge(rule, ages)) continue
    const tokens = rule.except ? without(all, rule.except) : all
    if (!rule.patterns.every((group) => group.some((root) => hasRoot(tokens, root)))) continue
    const s = ALARM_SOURCES[rule.sourceIds[0]]
    return { rule, source: { title: `${s.org}: ${s.title}`, url: s.url } }
  }
  return null
}
