/**
 * La cámara abierta desde un formulario con algo ya escrito (`?formulario=1`) no guarda la foto: se la da al formulario,
 * que sigue debajo. Vive en memoria: si la app se cerró con la cámara abierta ya no hay formulario, y la guarda ella.
 */
let receiver: ((fileId: string) => void) | null = null

export function awaitPhoto(fn: (fileId: string) => void): void {
  receiver = fn
}

export const photoReceiver = () => receiver
