/**
 * El viaje de una foto entre su miniatura y el visor (D64), como en Fotos de iOS: la foto del visor
 * se encoge sobre la miniatura (escala uniforme) y se recorta a su caja, así que parece la misma foto
 * que crece o vuelve a su sitio.
 */

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Dónde queda una foto de esa proporción (ancho / alto) encajada entera en la caja (`object-fit: contain`). */
export function containBox(box: Box, aspect: number): Box {
  const width = Math.min(box.width, box.height * aspect)
  const height = width / aspect
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height }
}

/** Sin recorte: el valor final de `clip-path`, con la misma forma para que se pueda interpolar. */
export const NO_CLIP = 'inset(0px 0px 0px 0px round 0px)'

/**
 * Cómo colocar el área del visor (`stage`, a pantalla completa, con la foto centrada y encajada) para
 * que su foto tape exactamente la miniatura (`thumb`, la caja que se ve, con su radio): un
 * `transform` desde el centro del área y un `clip-path` en sus coordenadas sin transformar.
 */
export function flight(stage: Box, aspect: number, thumb: Box, radius = 0): { transform: string; clip: string } {
  const img = containBox(stage, aspect)
  // Como `object-fit: cover` dentro de la miniatura: la foto la llena y lo que sobra se recorta.
  const s = Math.max(thumb.width / img.width, thumb.height / img.height)
  const dx = thumb.left + thumb.width / 2 - (stage.left + stage.width / 2)
  const dy = thumb.top + thumb.height / 2 - (stage.top + stage.height / 2)
  const x = Math.max(0, (stage.width - thumb.width / s) / 2)
  const y = Math.max(0, (stage.height - thumb.height / s) / 2)
  const px = (n: number) => `${n.toFixed(2)}px`
  return {
    transform: `translate(${px(dx)}, ${px(dy)}) scale(${s.toFixed(4)})`,
    clip: `inset(${px(y)} ${px(x)} ${px(y)} ${px(x)} round ${px(radius / s)})`,
  }
}
