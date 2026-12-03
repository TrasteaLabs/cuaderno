/**
 * Reducir una foto a calidad de archivo y sacar su miniatura, en un hilo aparte cuando se puede
 * (`imageWorker.ts`). Si el navegador no tiene `OffscreenCanvas` en los workers, se hace aquí, como antes.
 */

export interface EncodeRequest {
  /** Un archivo (se abre con su orientación EXIF) o una imagen ya abierta, que pasa a ser del worker. */
  source: Blob | ImageBitmap
  /** Trozo de la imagen que se guarda (la cámara recorta a 3:4). */
  crop?: { x: number; y: number; w: number; h: number }
  /** La cámara delantera: como en un espejo, igual que en la vista previa. */
  mirror?: boolean
  maxSide: number
  quality: number
  thumbSide: number
  thumbQuality: number
}

export type EncodeResult = { ok: true; full: Blob; thumb: Blob; width: number; height: number } | { ok: false; error: string }

export interface Encoded {
  full: Uint8Array
  thumb: Uint8Array
  /** El JPEG ya hecho, para enseñarlo sin volver a leerlo. */
  fullBlob: Blob
  width: number
  height: number
}

let worker: Worker | null | undefined
let queue: Promise<unknown> = Promise.resolve()

function getWorker(): Worker | null {
  if (worker !== undefined) return worker
  try {
    worker = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' ? new Worker(new URL('./imageWorker.ts', import.meta.url), { type: 'module' }) : null
  } catch {
    worker = null
  }
  return worker
}

function inWorker(w: Worker, req: EncodeRequest): Promise<EncodeResult> {
  return new Promise((resolve) => {
    const done = (r: EncodeResult) => {
      w.removeEventListener('message', onMessage)
      w.removeEventListener('error', onError)
      resolve(r)
    }
    const onMessage = (e: MessageEvent<EncodeResult>) => done(e.data)
    const onError = (e: ErrorEvent) => done({ ok: false, error: e.message || 'worker' })
    w.addEventListener('message', onMessage)
    w.addEventListener('error', onError)
    w.postMessage(req, req.source instanceof ImageBitmap ? [req.source] : [])
  })
}

function fit(w: number, h: number, max: number) {
  const scale = Math.min(1, max / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) }
}

async function onMain(req: EncodeRequest): Promise<EncodeResult> {
  const bitmap = req.source instanceof ImageBitmap ? req.source : await createImageBitmap(req.source, { imageOrientation: 'from-image' })
  try {
    const draw = (src: CanvasImageSource, sw: number, sh: number, max: number, crop?: EncodeRequest['crop'], mirror = false) => {
      const { w, h } = fit(sw, sh, max)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('No se pudo procesar la imagen')
      ctx.imageSmoothingQuality = 'high'
      if (mirror) {
        ctx.translate(w, 0)
        ctx.scale(-1, 1)
      }
      if (crop) ctx.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h)
      else ctx.drawImage(src, 0, 0, w, h)
      return canvas
    }
    const blobOf = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q))
    const fullCanvas = draw(bitmap, req.crop?.w ?? bitmap.width, req.crop?.h ?? bitmap.height, req.maxSide, req.crop, req.mirror)
    const thumbCanvas = draw(fullCanvas, fullCanvas.width, fullCanvas.height, req.thumbSide)
    const [full, thumb] = await Promise.all([blobOf(fullCanvas, req.quality), blobOf(thumbCanvas, req.thumbQuality)])
    const r: EncodeResult = full && thumb ? { ok: true, full, thumb, width: fullCanvas.width, height: fullCanvas.height } : { ok: false, error: 'No se pudo comprimir la imagen' }
    fullCanvas.width = fullCanvas.height = thumbCanvas.width = thumbCanvas.height = 0
    return r
  } finally {
    bitmap.close()
  }
}

/** Una foto cada vez: dos de 50 MP abiertas a la vez son demasiada memoria para el móvil. */
export function encodeImage(req: EncodeRequest): Promise<Encoded> {
  const run = async (): Promise<Encoded> => {
    const w = getWorker()
    let r: EncodeResult
    if (w) {
      // Si el worker falla con un archivo, se intenta aquí (la imagen abierta ya no se puede reutilizar).
      r = await inWorker(w, req)
      if (!r.ok && !(req.source instanceof ImageBitmap)) r = await onMain(req)
    } else r = await onMain(req)
    if (!r.ok) throw new Error(r.error)
    const [full, thumb] = await Promise.all([r.full.arrayBuffer(), r.thumb.arrayBuffer()])
    return { full: new Uint8Array(full), thumb: new Uint8Array(thumb), fullBlob: r.full, width: r.width, height: r.height }
  }
  const p = queue.then(run, run)
  queue = p.catch(() => undefined)
  return p
}
