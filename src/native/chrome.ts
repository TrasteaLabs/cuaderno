import { Capacitor } from '@capacitor/core'

/** Ajustes de la ventana nativa (teclado). Sin efecto en el navegador. */
export async function applyNativeChrome() {
  if (!Capacitor.isNativePlatform()) return
  try {
    const { Keyboard, KeyboardResize } = await import('@capacitor/keyboard')
    await Keyboard.setResizeMode({ mode: KeyboardResize.Native })
  } catch {
    // Plugin no disponible: se usa el comportamiento por defecto.
  }
}
