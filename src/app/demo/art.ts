import primerosDias from './art/bebe-primeros-dias.svg?raw'
import bocaAbajo from './art/bebe-boca-abajo.svg?raw'
import seSienta from './art/bebe-se-sienta.svg?raw'
import gatea from './art/bebe-gatea.svg?raw'
import dePie from './art/bebe-de-pie.svg?raw'
import tarta from './art/tarta.svg?raw'
import cuenco from './art/cuenco.svg?raw'
import pies from './art/pies.svg?raw'
import mano from './art/mano.svg?raw'
import campo from './art/escena-campo.svg?raw'
import atardecer from './art/escena-atardecer.svg?raw'
import saluda from './art/bebe-saluda.svg?raw'
import aplaude from './art/bebe-aplaude.svg?raw'
import habla from './art/bebe-habla.svg?raw'
import diente from './art/bebe-diente.svg?raw'
import carcajada from './art/bebe-carcajada.svg?raw'
import gira from './art/bebe-gira.svg?raw'
import come from './art/bebe-come.svg?raw'
import bano from './art/bebe-bano.svg?raw'
import camina from './art/bebe-camina.svg?raw'

/**
 * Fotos de ejemplo del cuaderno de prueba (D34): dibujos de un bebé según su edad o el hito, en lugar de
 * imágenes con números. Nunca entran en el cuaderno real.
 */

const SOURCES = { primerosDias, bocaAbajo, seSienta, gatea, dePie, tarta, cuenco, pies, mano, campo, atardecer, saluda, aplaude, habla, diente, carcajada, gira, come, bano, camina }
export type ArtKey = keyof typeof SOURCES

/** Escenas que llenan la foto entera (las demás van sobre un fondo de color). */
const SCENES: ArtKey[] = ['campo', 'atardecer']

export interface ArtSpec {
  art: ArtKey
  /** Fondo (si no es una escena). */
  bg?: string
  /** 1 = el dibujo entero; más, más de cerca. */
  zoom?: number
  flip?: boolean
  landscape?: boolean
  /** Un segundo dibujo delante, abajo a la derecha (la tarta, en su cumpleaños). */
  extra?: ArtKey
}

/** El dibujo que corresponde a su edad (en días). */
export function poseFor(days: number): ArtKey {
  if (days < 60) return 'primerosDias'
  if (days < 150) return 'bocaAbajo'
  if (days < 240) return 'seSienta'
  if (days < 330) return 'gatea'
  return 'dePie'
}

/** Variedad para el día a día: lo que hace a cada edad, por turnos. */
export function poseVariety(days: number, i: number): ArtKey {
  const options: ArtKey[] =
    days < 60 ? ['primerosDias'] : days < 150 ? ['bocaAbajo', 'carcajada', 'gira'] : days < 240 ? ['seSienta', 'come', 'bano'] : days < 330 ? ['gatea', 'saluda', 'aplaude', 'bano'] : days < 390 ? ['dePie', 'saluda', 'aplaude', 'habla'] : ['camina', 'dePie', 'habla', 'aplaude']
  return options[i % options.length]
}

export const TONES = ['#eef3ef', '#f6ece4', '#e3e9f1', '#f1e7cf', '#f6e4da', '#dbe7ee', '#e9efe3']

const cache = new Map<ArtKey, HTMLImageElement>()

async function load(key: ArtKey): Promise<HTMLImageElement> {
  const hit = cache.get(key)
  if (hit) return hit
  const url = URL.createObjectURL(new Blob([SOURCES[key]], { type: 'image/svg+xml' }))
  const img = new Image()
  img.src = url
  await img.decode()
  cache.set(key, img)
  return img
}

/** Una «foto» de ejemplo en JPEG: 1920 × 1440 (o al revés: da para una página entera a más de 150 ppp), con su fondo y el dibujo encuadrado. */
export async function artPhoto(spec: ArtSpec): Promise<Blob | null> {
  const W = spec.landscape === false ? 1440 : 1920
  const H = spec.landscape === false ? 1920 : 1440
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const img = await load(spec.art)
  if (SCENES.includes(spec.art)) {
    const s = Math.max(W, H) * (spec.zoom ?? 1)
    ctx.drawImage(img, (W - s) / 2, (H - s) / 2, s, s)
  } else {
    ctx.fillStyle = spec.bg ?? TONES[0]
    ctx.fillRect(0, 0, W, H)
    // Un poco de luz, como en una foto.
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.beginPath()
    ctx.ellipse(W * 0.5, H * 0.38, W * 0.42, H * 0.36, 0, 0, Math.PI * 2)
    ctx.fill()
    const s = Math.min(W, H) * (spec.zoom ?? 0.95)
    // De cerca, centrado en la cara (arriba del dibujo).
    const fy = (spec.zoom ?? 1) > 1.15 ? 0.4 : 0.5
    if (spec.extra) ctx.translate(-Math.min(W, H) * 0.12, 0)
    ctx.save()
    if (spec.flip) {
      ctx.translate(W, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(img, (W - s) / 2, H / 2 - s * fy, s, s)
    ctx.restore()
    if (spec.extra) {
      const e = await load(spec.extra)
      const es = Math.min(W, H) * 0.55
      ctx.drawImage(e, W - es * 0.98, H - es * 0.92, es, es)
    }
  }
  // `toDataURL` es síncrono; `toBlob` en el hilo principal del móvil de pruebas tarda de 2 a 9 s por foto (009, P4).
  const [, b64 = ''] = canvas.toDataURL('image/jpeg', 0.86).split(',')
  if (!b64) return null // `data:,`: el lienzo no se pudo codificar
  const bytes = atob(b64)
  const data = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i)
  return new Blob([data], { type: 'image/jpeg' })
}
