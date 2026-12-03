/**
 * Composiciones de las páginas del álbum (D34): cuadrado de 21 cm. Todo en % de la página, así la
 * misma composición sirve para la vista previa (cualquier tamaño) y para imprimir (210 mm).
 * El dominio decide qué foto va en qué hueco; la pantalla solo pinta esta geometría.
 */

export type TemplateId =
  | 'cover'
  | 'opening'
  | 'one'
  | 'bleed'
  | 'two'
  | 'two-b'
  | 'three'
  | 'three-b'
  | 'four'
  | 'four-grid'
  | 'firsts'
  | 'daily'
  | 'more'
  | 'letter'
  | 'closing'
  | 'back'

/** Papel de la página: cálido por defecto, y salvia, melocotón o arena para dar ritmo. */
export type Paper = 'paper' | 'sage' | 'peach' | 'sand'

export type DoodleKind = 'leaf' | 'heart' | 'sparkles' | 'sun' | 'moon' | 'star' | 'cloud' | 'flower' | 'bunny' | 'rainbow' | 'balloon' | 'shell' | 'snowflake' | 'plane'

export interface Slot {
  x: number
  y: number
  w: number
  h: number
  rot: number
  /** Marco blanco con sombra (polaroid), sin marco o sin nada (dentro de la tira de fotomatón). */
  frame: 'polaroid' | 'plain' | 'none'
  tape?: boolean
  /** Banda inferior para el pie (como una polaroid). */
  caption?: boolean
}

export interface Box {
  x: number
  y: number
  w: number
  h?: number
}

export interface Geometry {
  title?: Box & { align: 'left' | 'center' }
  slots: Slot[]
  /** Tira de fotomatón (fondo blanco detrás de las fotos pequeñas). */
  strip?: Box & { h: number }
  /** Dónde pueden ir los dibujitos (x, y, tamaño). */
  doodles: { x: number; y: number; s: number }[]
}

/** Grosor del marco y de la banda del pie, en % de la página. */
export const FRAME_PAD = 1.3
export const CAPTION_BAND = 4.8

/** Caja de la foto dentro de su hueco. */
export function innerBox(s: Slot): { w: number; h: number } {
  if (s.frame !== 'polaroid') return { w: s.w, h: s.h }
  return { w: s.w - 2 * FRAME_PAD, h: s.h - 2 * FRAME_PAD - (s.caption ? CAPTION_BAND - FRAME_PAD : 0) }
}

/** Plantillas para un número de fotos (la primera es la que se usa por defecto). */
export function templatesFor(n: number): TemplateId[] {
  if (n <= 1) return ['one', 'bleed']
  if (n === 2) return ['two', 'two-b']
  if (n === 3) return ['three', 'three-b']
  return ['four', 'four-grid']
}

const p = (x: number, y: number, w: number, h: number, rot: number, extra: Partial<Slot> = {}): Slot => ({ x, y, w, h, rot, frame: 'polaroid', ...extra })

/**
 * Geometría de una plantilla. `aspects` son las proporciones (ancho/alto) de las fotos, la grande
 * primero: la página de una sola foto adapta su marco a la foto.
 */
export function geometry(t: TemplateId, aspects: number[] = []): Geometry {
  switch (t) {
    case 'one': {
      const a = aspects[0] ?? 1
      const slot = a < 0.9 ? p(24, 23, 52, 70, -1.5, { tape: true, caption: true }) : a > 1.15 ? p(11, 27, 78, 64, -1.5, { tape: true, caption: true }) : p(17, 24, 66, 70, -1.5, { tape: true, caption: true })
      return { title: { x: 10, y: 5, w: 80, align: 'center' }, slots: [slot], doodles: [{ x: 5, y: 82, s: 12 }, { x: 85, y: 10, s: 7 }] }
    }
    case 'bleed':
      return { title: { x: 58, y: 8, w: 33, align: 'left' }, slots: [{ x: 0, y: 0, w: 100, h: 100, rot: 0, frame: 'none' }], doodles: [] }
    case 'two':
      return { title: { x: 8, y: 7, w: 33, align: 'left' }, slots: [p(8, 42, 46, 51, -2.5, { caption: true }), p(45, 6, 47, 42, 2, { tape: true, caption: true })], doodles: [{ x: 70, y: 80, s: 12 }] }
    case 'two-b':
      return { title: { x: 8, y: 7, w: 80, align: 'left' }, slots: [p(6, 30, 43, 57, -2, { caption: true }), p(52, 27, 42, 57, 2.5, { tape: true, caption: true })], doodles: [{ x: 83, y: 8, s: 8 }, { x: 46, y: 89, s: 7 }] }
    case 'three':
      return { title: { x: 8, y: 7, w: 40, align: 'left' }, slots: [p(8, 38, 40, 48, -2, { tape: true, caption: true }), p(53, 6, 40, 33, 2.5), p(52, 45, 38, 41, 3, { caption: true })], doodles: [{ x: 86, y: 88, s: 9 }] }
    case 'three-b':
      return { title: { x: 8, y: 7, w: 52, align: 'left' }, slots: [p(7, 30, 53, 56, -1.5, { caption: true }), p(65, 7, 29, 37, 2, { caption: true }), p(65, 51, 29, 34, -2)], doodles: [{ x: 4, y: 89, s: 9 }, { x: 59, y: 89, s: 7 }] }
    case 'four':
      return {
        title: { x: 8, y: 7, w: 55, align: 'left' },
        slots: [p(7, 35, 56, 47, -3, { caption: true }), { x: 69.3, y: 9.3, w: 22.4, h: 24.4, rot: 0, frame: 'none' }, { x: 69.3, y: 35, w: 22.4, h: 24.4, rot: 0, frame: 'none' }, { x: 69.3, y: 60.7, w: 22.4, h: 24.4, rot: 0, frame: 'none' }],
        strip: { x: 68, y: 8, w: 25, h: 78.4 },
        doodles: [{ x: 6, y: 86, s: 10 }],
      }
    case 'four-grid':
      return { title: { x: 8, y: 6, w: 84, align: 'left' }, slots: [p(8, 24, 40, 34, -2), p(52, 22, 40, 34, 2, { tape: true }), p(9, 61, 40, 34, 1.5), p(51, 60, 40, 34, -2.5)], doodles: [{ x: 87, y: 7, s: 7 }] }
    case 'more': {
      const n = aspects.length
      const slots =
        n <= 1
          ? [p(25, 26, 50, 62, -2, { caption: true, tape: true })]
          : n === 2
            ? [p(9, 30, 41, 48, -4, { caption: true }), p(52, 27, 40, 48, 3.5, { caption: true, tape: true })]
            : [p(12, 27, 34, 37, -5, { caption: true }), p(54, 25, 34, 37, 4, { caption: true }), p(32, 58, 36, 36, -1, { caption: true, tape: true })]
      return { title: { x: 20, y: 6, w: 60, align: 'center' }, slots, doodles: [{ x: 5, y: 80, s: 12 }, { x: 84, y: 74, s: 10 }] }
    }
    case 'daily': {
      // Su primer mes, día a día: una cuadrícula de fotos cuadradas, de 4 a 6 por fila según cuántas.
      const n = Math.max(1, aspects.length)
      const cols = n <= 12 ? 4 : n <= 20 ? 5 : 6
      const rows = Math.ceil(n / cols)
      const gap = 1.6
      const cell = Math.min((86 - (cols - 1) * gap) / cols, (72 - (rows - 1) * gap) / rows)
      const left = (100 - (cols * cell + (cols - 1) * gap)) / 2
      const top = 22 + (72 - (rows * cell + (rows - 1) * gap)) / 2
      const slots: Slot[] = Array.from({ length: n }, (_, i) => ({ x: left + (i % cols) * (cell + gap), y: top + Math.floor(i / cols) * (cell + gap), w: cell, h: cell, rot: 0, frame: 'none' }))
      return { title: { x: 8, y: 6, w: 84, align: 'left' }, slots, doodles: [{ x: 86, y: 6, s: 8 }] }
    }
    case 'firsts':
      return { title: { x: 53, y: 9, w: 41, align: 'left' }, slots: [{ x: 0, y: 9, w: 45, h: 82, rot: 0, frame: 'plain' }], doodles: [{ x: 87, y: 88, s: 8 }] }
    case 'cover':
    case 'back':
      return { slots: [{ x: 0, y: 0, w: 100, h: 100, rot: 0, frame: 'none' }], doodles: [] }
    case 'letter':
      return { slots: [p(72, 56, 25, 28, 6, { caption: false })], doodles: [{ x: 6, y: 6, s: 10 }] }
    case 'opening':
      return { slots: [], doodles: [{ x: 84, y: 9, s: 7 }] }
    case 'closing':
      return { slots: [], doodles: [{ x: 8, y: 82, s: 9 }, { x: 84, y: 12, s: 6 }] }
  }
}

/** Dibujitos según el álbum: los de siempre y los de cada temporada. */
export const DOODLE_THEMES: Record<string, DoodleKind[]> = {
  default: ['leaf', 'heart', 'sparkles', 'flower', 'cloud', 'sun', 'bunny', 'rainbow', 'star', 'moon'],
  summer: ['sun', 'shell', 'cloud', 'flower', 'heart'],
  xmas: ['star', 'snowflake', 'sparkles', 'heart'],
  birthday: ['balloon', 'sparkles', 'star', 'heart'],
  trip: ['plane', 'sun', 'cloud', 'leaf'],
  may: ['flower', 'sun', 'leaf', 'heart'],
  newborn: ['moon', 'cloud', 'star', 'heart', 'bunny'],
}

/** Número estable a partir de un texto (para elegir dibujitos sin que cambien al volver a abrir). */
export function hashOf(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** ¿Se verá borrosa impresa? Por debajo de 150 ppp en su hueco (21 cm de página). */
export function isLowRes(px: { w: number; h: number }, slot: { w: number; h: number }): boolean {
  const wMm = (slot.w / 100) * 210
  const hMm = (slot.h / 100) * 210
  // La foto cubre el hueco: manda el lado que más se estira.
  const mmPerPx = Math.max(wMm / px.w, hMm / px.h)
  return 25.4 / mmPerPx < 150
}
