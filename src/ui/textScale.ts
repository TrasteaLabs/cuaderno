/**
 * La letra del sistema, para el CSS: `data-text="m" | "l" | "xl"` en <html>.
 *
 * En Android, la letra grande del sistema llega al WebView como zoom de texto: la letra crece, pero nada más; los
 * `rem` y los `em` de los anchos, los huecos y las consultas de contenedor o de medios siguen como a tamaño normal
 * (comprobado en el emulador con la letra al 200 %: letra de 30 px y 9 em = 135 px), así que el CSS no tiene cómo
 * saberlo. Aquí se lee el tamaño de la letra de <html> (16 px a tamaño normal, 32 con el zoom al 200 %) y se apunta
 * su tramo; las reglas que cambian la composición con la letra grande lo usan además de sus consultas de contenedor
 * (que sí ven el zoom de página de Safari o del navegador). Al cambiar la letra del sistema, Android vuelve a crear
 * la actividad y la página se carga de nuevo; en el navegador, un testigo de 1 rem observado avisa del cambio.
 */

export type TextStep = 'm' | 'l' | 'xl'

/** El tramo de un tamaño de letra de <html>: normal hasta el 110 %, grande hasta el 160 %, muy grande desde ahí. */
export function textStep(rootPx: number): TextStep {
  const scale = rootPx / 16
  return scale >= 1.6 ? 'xl' : scale >= 1.1 ? 'l' : 'm'
}

function rootFontPx(doc: Document): number {
  const v = getComputedStyle(doc.documentElement).fontSize
  // En el navegador siempre llega en px; jsdom deja el porcentaje tal cual.
  return v.endsWith('%') ? (16 * parseFloat(v)) / 100 : parseFloat(v) || 16
}

/** Pone `data-text` en <html> y lo mantiene al día: en el navegador, un testigo de 1 rem observado avisa si la letra cambia. */
export function watchTextScale(doc: Document = document): () => void {
  const update = () => {
    const px = rootFontPx(doc)
    const step = textStep(px)
    if (doc.documentElement.dataset.text !== step) doc.documentElement.dataset.text = step
    // El zoom de la letra, para que lo grande no pase de 1,3 veces (--big-text en tokens.css; encargo 002, L17).
    const zoom = String(Math.round((px / 16) * 100) / 100)
    if (doc.documentElement.style.getPropertyValue('--text-zoom') !== zoom) doc.documentElement.style.setProperty('--text-zoom', zoom)
  }
  update()
  if (typeof ResizeObserver === 'undefined') return () => undefined
  const probe = doc.createElement('span')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText = 'position:absolute;top:0;left:0;width:1rem;height:0;visibility:hidden;pointer-events:none'
  doc.body.appendChild(probe)
  const ro = new ResizeObserver(update)
  ro.observe(probe)
  return () => {
    ro.disconnect()
    probe.remove()
  }
}
