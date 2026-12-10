/**
 * Abre un selector de archivos (`<input type="file">`). Se vacía aquí, antes de abrir, para que elegir dos veces el
 * mismo archivo vuelva a avisar; nunca después de elegir. En Android, vaciarlo con un archivo aún sin leer le quita
 * el permiso de lectura: un vídeo espera a que se elija su fragmento y una copia a que se escriba su frase, y al ir
 * a leerlos ya no se podía («The requested file could not be read»).
 */
export function openPicker(input: HTMLInputElement | null) {
  if (!input) return
  input.value = ''
  input.click()
}
