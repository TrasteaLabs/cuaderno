/// <reference lib="webworker" />
/**
 * Prepara una foto fuera del hilo de la pantalla: la abre, la recorta si hace falta y la guarda en
 * JPEG a calidad de archivo y en miniatura. En el hilo principal, `toBlob` espera a un rato libre
 * que con las animaciones de la app tarda en llegar (más de un segundo por foto en el móvil); aquí
 * no espera a nada.
 */
import type { EncodeRequest, EncodeResult } from './imageEncode'

function fit(w: number, h: number, max: number) {
  const scale = Math.min(1, max / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) }
}

async function toJpeg(src: CanvasImageSource, sw: number, sh: number, max: number, quality: number, crop?: EncodeRequest['crop'], mirror = false) {
  const { w, h } = fit(sw, sh, max)
  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Sin lienzo')
  ctx.imageSmoothingQuality = 'high'
  if (mirror) {
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  if (crop) ctx.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h)
  else ctx.drawImage(src, 0, 0, w, h)
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality })
  return { canvas, blob, w, h }
}

self.onmessage = async (e: MessageEvent<EncodeRequest>) => {
  const req = e.data
  let bitmap: ImageBitmap | null = null
  try {
    bitmap = req.source instanceof ImageBitmap ? req.source : await createImageBitmap(req.source, { imageOrientation: 'from-image' })
    const sw = req.crop?.w ?? bitmap.width
    const sh = req.crop?.h ?? bitmap.height
    const full = await toJpeg(bitmap, sw, sh, req.maxSide, req.quality, req.crop, req.mirror)
    bitmap.close()
    bitmap = null
    // La miniatura sale de la foto ya reducida: mucho menos trabajo que desde la original.
    const thumb = await toJpeg(full.canvas, full.w, full.h, req.thumbSide, req.thumbQuality)
    const result: EncodeResult = { ok: true, full: full.blob, thumb: thumb.blob, width: full.w, height: full.h }
    ;(self as unknown as Worker).postMessage(result)
  } catch (err) {
    bitmap?.close()
    ;(self as unknown as Worker).postMessage({ ok: false, error: String(err) } satisfies EncodeResult)
  }
}
