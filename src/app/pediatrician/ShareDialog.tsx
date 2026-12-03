import { Capacitor } from '@capacitor/core'
import { Icon } from '../../ui/icons/Icon'
import { copyText } from '../../ui/clipboard'
import { useFeedback } from '../../ui/feedback'

/**
 * «Compartir» de «Para el pediatra» (006 P7, H20; diseño §20, D32): cada vez, el diálogo de M3 de la casa que dice que
 * sale sin cifrar (no se pregunta si se está seguro: se dice lo que pasa) y, con «Compartir», el texto plano por el menú
 * del sistema (`@capacitor/share` en Android; en la web, `navigator.share` o, sin él, copiarlo y decirlo). No se guarda
 * nada. El texto lo pide al tocar (`getText`), con el párrafo tal como esté en ese momento.
 */

export const SHARE_DIALOG = {
  title: 'Compartir como texto',
  text: 'Sale sin cifrar, a la app que elijáis. Sin fotos ni Ficha.',
  cancel: 'Ahora no',
  confirm: 'Compartir',
}

/** Cerrar el menú sin elegir: no es un fallo (en Android, el plugin lo dice con su texto; en la web, `AbortError`). */
const cancelled = (e: unknown) => (e instanceof Error && e.name === 'AbortError') || /cancel/i.test(String((e as { message?: unknown })?.message ?? ''))

/**
 * Manda el texto por el menú del sistema; `'copied'` si lo ha copiado en su lugar (no hay menú, o ha fallado: Safari sin
 * el gesto a mano, el trozo del plugin sin descargar), `'failed'` si no ha podido ni eso.
 */
export async function shareSummaryText(text: string): Promise<'shared' | 'cancelled' | 'copied' | 'failed'> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import('@capacitor/share')
      await Share.share({ text, dialogTitle: 'Compartir' })
      return 'shared'
    }
    if (typeof navigator.share === 'function') {
      await navigator.share({ text })
      return 'shared'
    }
  } catch (e) {
    if (cancelled(e)) return 'cancelled'
  }
  return (await copyText(text)) ? 'copied' : 'failed'
}

export function ShareButton({ getText }: { getText(): string }) {
  const { confirm, toast } = useFeedback()
  async function share() {
    if (!(await confirm(SHARE_DIALOG))) return
    const r = await shareSummaryText(getText())
    if (r === 'copied') toast('Copiado: pegadlo donde queráis mandarlo.')
    else if (r === 'failed') toast('No he podido abrir el menú de compartir ni copiarlo. Probad con «Enseñar».')
  }
  return (
    <button type="button" className="btn btn--primary" onClick={() => void share()}>
      <Icon name="share" size="sm" />
      Compartir
    </button>
  )
}
