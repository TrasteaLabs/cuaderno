/**
 * Con qué se maneja la app ahora: el dedo (o el ratón) o el teclado. Lo deja en `<html data-input>` para que el anillo de
 * foco salga solo con teclado (base.css). El WebView de Android lo pintaba al tocar y en lo que recibe el foco por código
 * al abrir y cerrar las capas (layers.ts), como un cuadrado oscuro (2.9.0, en el móvil de pruebas). TalkBack dibuja el suyo.
 */
export function watchInputModality(): () => void {
  const root = document.documentElement
  const pointer = () => {
    root.dataset.input = 'pointer'
  }
  const key = () => {
    root.dataset.input = 'key'
  }
  // Se empieza con el dedo: al abrir, lo que recibe el foco por código no lleva anillo hasta que se use una tecla.
  pointer()
  document.addEventListener('pointerdown', pointer, true)
  document.addEventListener('keydown', key, true)
  return () => {
    document.removeEventListener('pointerdown', pointer, true)
    document.removeEventListener('keydown', key, true)
  }
}
