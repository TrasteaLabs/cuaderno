/**
 * La clave del proveedor (H4): una vez pegada solo se enseña su final, y se quita de cualquier texto que vaya a
 * un mensaje de error o a la consola.
 */

export const keyTail = (key: string): string => key.slice(-4)

export const maskKey = (key: string): string => `····${keyTail(key)}`

/** Quita todas las apariciones de la clave de un texto. */
export function scrubKey(text: string, key: string | null | undefined): string {
  if (!key) return text
  return text.split(key).join('[clave]')
}
