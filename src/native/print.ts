import { Capacitor, registerPlugin } from '@capacitor/core'

interface PrinterPlugin {
  print(o: { name: string }): Promise<void>
  savePdf(o: { name: string; fileName: string; widthMm: number; heightMm: number }): Promise<{ uri: string; size: number }>
}

const Printer = registerPlugin<PrinterPlugin>('Printer')

/**
 * Abre el diálogo de impresión con la página actual (en Android permite «Guardar como PDF», en A4).
 * En el navegador, el de siempre.
 */
export async function printPage(name: string): Promise<void> {
  if (Capacitor.isNativePlatform()) await Printer.print({ name })
  else window.print()
}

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
