import { Capacitor, registerPlugin } from '@capacitor/core'

interface PrinterPlugin {
  savePdf(o: { name: string; fileName: string; widthMm: number; heightMm: number }): Promise<{ uri: string; size: number }>
}

const Printer = registerPlugin<PrinterPlugin>('Printer')

/**
 * La página actual en un PDF con su propio tamaño de página (los álbumes, 21 × 21 cm), sin diálogo.
 * En el móvil devuelve el archivo; en el navegador abre el diálogo de impresión y devuelve null.
 */
export async function savePagePdf(o: { name: string; fileName: string; widthMm: number; heightMm: number }): Promise<{ uri: string; size: number } | null> {
  if (!Capacitor.isNativePlatform()) {
    window.print()
    return null
  }
  return Printer.savePdf(o)
}

/** «su-primer-ano-leo.pdf» */
export function pdfFileName(...parts: string[]): string {
  const slug = parts
    .join(' ')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug || 'album'}.pdf`
}
