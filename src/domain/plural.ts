/** «1 mes», «3 meses»: la cifra con su nombre en singular o en plural. */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const AND = new Intl.ListFormat('es', { type: 'conjunction' })
/** «fotos, vídeos y grabaciones». */
export const joinAnd = (parts: string[]) => AND.format(parts)
