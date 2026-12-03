import type { ChildData } from './types'

export type Sex = ChildData['sex']

/**
 * La única ayuda de género de la app (016). Lo primero es escribir en neutro («Sigue durmiendo», «lleva 1 h
 * durmiendo»); esta ayuda es para donde el neutro queda forzado. Dos marcas, que se pueden mezclar:
 *
 * - `o/a` al final de una palabra (la de las listas de desarrollo): «contento/a» → «contenta» con una niña,
 *   «contento» con un niño y, sin sexo, se queda «contento/a».
 * - `{niña|niño|neutro}`: la forma de cada caso, entera. «{ella|él|el bebé}», «{la|lo|le}». Sin la tercera, sin sexo
 *   se usa «niño/niña» unidos con barra («{hija|hijo}» → «hijo/hija»).
 *
 * El test cazador (`src/textosGenero.test.ts`) quita estas marcas antes de buscar femeninos fijos: lo que pasa por
 * aquí ya habla bien a los tres.
 */
export function gendered(text: string, sex: Sex | undefined): string {
  return text
    .replace(/\{([^{}|]*)\|([^{}|]*)(?:\|([^{}]*))?\}/g, (_, f: string, m: string, n: string | undefined) => (sex === 'f' ? f : sex === 'm' ? m : (n ?? `${m}/${f}`)))
    .replace(/([a-záéíóúñ]+)o\/a\b/gi, (whole: string, stem: string) => (sex === 'f' ? `${stem}a` : sex === 'm' ? `${stem}o` : whole))
}

/** Lo mismo, para una tabla de formas: `bySex(sex, { f: 'Nace', m: 'Nace', n: 'Nace' })`. */
export function bySex<T>(sex: Sex | undefined, forms: { f: T; m: T; n: T }): T {
  return sex === 'f' ? forms.f : sex === 'm' ? forms.m : forms.n
}
