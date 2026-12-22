import { useLayoutEffect, type RefObject } from 'react'

/**
 * La letra de un SVG que se estira al ancho (`viewBox` y `width: 100%`) a su tamaño real (Cristal 1.4 §4; encargo
 * 011). El dibujo se escala con la pantalla, pero la letra no puede bajar de 11 en los ejes ni de 12 en los datos:
 * se apunta en el propio SVG `--svg-k`, lo que mide una unidad del dibujo en píxeles de verdad al revés, y el CSS
 * de su texto multiplica su token por ella (`calc(var(--fs-label-s) * var(--svg-k, 1))`). Sin `ResizeObserver`
 * (jsdom), nada: vale 1.
 */
function svgTextScale(svg: SVGSVGElement): number | null {
  const vb = svg.viewBox?.baseVal
  const w = svg.getBoundingClientRect().width
  if (!vb?.width || !w) return null
  return Math.min(2, Math.max(0.5, vb.width / w))
}

export function useSvgTextScale(ref: RefObject<Element | null>) {
  // Sin dependencias: corre en cada pintado, porque el SVG puede aparecer después (la gráfica estaba vacía y llegan
  // datos sin salir de la pantalla). Un ResizeObserver por gráfica, rehecho en cada pintado: barato.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const svg = el instanceof SVGSVGElement ? el : el.querySelector<SVGSVGElement>('svg[viewBox]')
    if (!svg) return
    const apply = () => {
      const k = svgTextScale(svg)
      if (k != null) svg.style.setProperty('--svg-k', k.toFixed(4))
    }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(svg)
    return () => ro.disconnect()
  })
}

/** El zoom de la letra que apunta `watchTextScale` (`textScale.ts`), de 1 a 2: lo que crecen los márgenes de una gráfica, que son letra (028). */
export const textZoom = () => Math.min(2, Math.max(1, Number(document.documentElement.style.getPropertyValue('--text-zoom')) || 1))
