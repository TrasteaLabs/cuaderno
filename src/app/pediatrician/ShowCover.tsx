import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DRAFT_MARK } from '../../domain/pediatrician'
import { Screen as KeepScreen } from '../../native/screen'
import { useBackHandler } from '../../ui/back'
import { useLayer } from '../../ui/layers'
import { Icon } from '../../ui/icons/Icon'
import { useCover } from '../../ui/motion/cover'

/**
 * «Enseñar» (006 P7, H20; diseño §19): el resumen a pantalla completa para dar el móvil al pediatra. Una cubierta opaca
 * (`useCover`: sube y baja; se cierra con su cruz o con atrás) con la letra un paso más grande y las cifras en 600. Pinta
 * el mismo texto que se comparte (`summaryText`), así que lo que se enseña y lo que sale son lo mismo: el nombre y la
 * edad, el periodo, el párrafo con «Redactado por IA y revisado por nosotros» si lo hay, y los apartados. Mientras está
 * abierta, la pantalla no se apaga (`Screen.keepOn`, plugin propio en Android y `wakeLock` en la web).
 */

/**
 * Las cifras en su peso: las que llevan unidad o decimales, con su signo («8,14 kg», «+0,62 kg», «13 h 20 min», «2,4»).
 * Las fechas («11 nov») y el percentil se quedan en el peso del texto: si todo va en negrita, nada destaca.
 */
const FIGURE = /([+−]?\d+,\d+(?:\s(?:kg|cm)\b)?|[+−]?\d+\s(?:kg|cm|h|min)\b(?:\s\d+\smin\b)?)/g

function withFigures(line: string): ReactNode[] {
  return line.split(FIGURE).map((part, i) => (i % 2 === 1 ? <b key={i}>{part}</b> : part))
}

function Block({ lines }: { lines: string[] }) {
  const [title, ...rest] = lines
  return (
    <>
      <h3>{title}</h3>
      {rest.map((l, i) =>
        l.startsWith('  ') ? (
          <p key={i} className="ped-show__note">
            {l.trim()}
          </p>
        ) : (
          <p key={i}>{withFigures(l.replace(/^- /, ''))}</p>
        ),
      )}
    </>
  )
}

export function ShowCover({ text, onClose }: { text: string; onClose(): void }) {
  const root = useRef<HTMLElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const leave = useCover(root)
  const close = () => leave(onClose)
  useBackHandler(true, close, {})

  useEffect(() => {
    void KeepScreen.keepOn(true)
    return () => void KeepScreen.keepOn(false)
  }, [])
  // Modal de verdad (una capa, 011): lo de detrás no recibe el foco ni el lector de pantalla mientras está abierta.
  useLayer(true, [root], close, () => closeBtn.current)

  const blocks = text.split('\n\n').map((b) => b.split('\n'))
  const [head, ...others] = blocks
  const signature = others.pop()
  const mark = `(${DRAFT_MARK})`
  const draft = others[0]?.at(-1) === mark ? others.shift() : null

  return createPortal(
    <section ref={root} className="ped-show" role="dialog" aria-modal="true" aria-label="Para el pediatra, a pantalla completa">
      <div className="ped-show__top">
        <button ref={closeBtn} type="button" className="icon-btn" aria-label="Cerrar" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      <div className="ped-show__body">
        <h2 className="ped-show__name">{head[0]}</h2>
        {head.slice(1).map((l, i) => (
          <p key={i} className="ped-show__note">
            {l}
          </p>
        ))}
        {draft && (
          <div className="ped-show__draft">
            {draft.slice(0, -1).map((l, i) => (
              <p key={i}>{l}</p>
            ))}
            <p className="ped-show__note">{DRAFT_MARK}</p>
          </div>
        )}
        {others.map((b, i) => (
          <Block key={i} lines={b} />
        ))}
        {signature && <p className="ped-show__note ped-show__sign">{signature.join(' ')}</p>}
      </div>
    </section>,
    document.body,
  )
}
