/** Copia un texto (un número de la Ficha, el NUHSA del expediente). `false` si el sistema no lo deja. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
