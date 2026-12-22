import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { usePresence } from './presence'
import { useBackHandler } from './back'
import { useLayer } from './layers'

/** Avisos breves (con «Deshacer» opcional) y confirmaciones. */

/** Lo que dura a la vista un aviso con acción («Deshacer»). */
export const UNDO_MS = 6000

interface Toast {
  id: number
  text: string
  /** `opens`: abre una pantalla (los «Deshacer», no). */
  action?: { label: string; run: () => void; opens?: true }
}

interface ConfirmOptions {
  title: string
  text?: string
  confirm?: string
  cancel?: string
  danger?: boolean
  /** Solo hay que enterarse: sin botón de cancelar. */
  notice?: boolean
}

interface Feedback {
  toast(text: string, action?: Toast['action']): void
  confirm(o: ConfirmOptions): Promise<boolean>
  /** Quita el aviso que abre una pantalla: al cambiar de niño, sería la del anterior. */
  dropOpener(): void
}

const FeedbackContext = createContext<Feedback | null>(null)

/** El aviso del proveedor montado, para `__demo.toast` (013): pintarlo a demanda sin apuntar nada. */
let toastSink: Feedback['toast'] | null = null
export function demoToast(text: string, action?: Toast['action']) {
  if (!toastSink) throw new Error('__demo.toast: aún no hay avisos montados')
  toastSink(text, action)
}

export function useFeedback(): Feedback {
  const f = useContext(FeedbackContext)
  if (!f) throw new Error('Sin FeedbackProvider')
  return f
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const showToast = useCallback((text: string, action?: Toast['action']) => {
    clearTimeout(timer.current)
    const id = Date.now()
    setToast({ id, text, action })
    timer.current = setTimeout(() => setToast((t) => (t?.id === id ? null : t)), action ? UNDO_MS : 3200)
  }, [])

  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...o, resolve })), [])
  const dropOpener = useCallback(() => setToast((t) => (t?.action?.opens ? null : t)), [])
  useEffect(() => {
    toastSink = showToast
    return () => {
      if (toastSink === showToast) toastSink = null
    }
  }, [showToast])

  const close = (v: boolean) => {
    dialog?.resolve(v)
    setDialog(null)
  }
  useBackHandler(!!dialog, () => close(false), {})

  // El aviso y el diálogo salen como entraron (D61): siguen pintados, con lo que tenían, mientras se van.
  const lastToast = useRef(toast)
  if (toast) lastToast.current = toast
  const snackRef = useRef<HTMLDivElement>(null)
  const snack = usePresence(!!toast, [snackRef])
  const [lastDialog, setLastDialog] = useState(dialog)
  if (dialog && dialog !== lastDialog) setLastDialog(dialog)
  const dialogRef = useRef<HTMLDivElement>(null)
  const dialogBackdrop = useRef<HTMLDivElement>(null)
  const dlg = usePresence(!!dialog, [dialogRef, dialogBackdrop])
  // Una capa (011): retiene el foco y lo devuelve al cerrar. Si lo que confirma borra, el foco empieza en la salida
  // segura («Cancelar»), no en el botón que borra.
  const cancelRef = useRef<HTMLButtonElement>(null)
  const okRef = useRef<HTMLButtonElement>(null)
  useLayer(!!dialog, [dialogRef, dialogBackdrop], () => close(false), () => (dialog?.danger ? cancelRef.current : okRef.current))
  const shownToast = toast ?? (snack.mounted ? lastToast.current : null)
  const shownDialog = dialog ?? (dlg.mounted ? lastDialog : null)

  return (
    <FeedbackContext.Provider value={{ toast: showToast, confirm, dropOpener }}>
      {children}
      {shownToast &&
        createPortal(
          <div className={`snackbar glass--opaque ${toast ? '' : 'is-leaving'}`} data-layer-keep role="status" key={shownToast.id} ref={snackRef}>
            <span className="snackbar__text">{shownToast.text}</span>
            {shownToast.action && (
              <button
                className="btn btn--primary snackbar__action"
                onClick={() => {
                  shownToast.action?.run()
                  setToast(null)
                }}
              >
                {shownToast.action.label}
              </button>
            )}
          </div>,
          document.body,
        )}
      {shownDialog &&
        createPortal(
          <>
            <div className={`dialog-backdrop ${dialog ? '' : 'is-leaving'}`} ref={dialogBackdrop} onClick={() => dialog && close(false)} />
            <div className={`dialog glass--opaque ${dialog ? '' : 'is-leaving'}`} ref={dialogRef} role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" inert={!dialog || undefined}>
              <h2 className="dialog__title" id="dlg-title">
                {shownDialog.title}
              </h2>
              {shownDialog.text && <p className="dialog__text">{shownDialog.text}</p>}
              <div className="btn-row">
                {!shownDialog.notice && (
                  <button className="btn btn--secondary" ref={cancelRef} onClick={() => close(false)}>
                    {shownDialog.cancel ?? 'Cancelar'}
                  </button>
                )}
                <button className={`btn ${shownDialog.danger ? 'btn--danger' : 'btn--primary'}`} ref={okRef} onClick={() => close(true)}>
                  {shownDialog.confirm ?? 'Aceptar'}
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </FeedbackContext.Provider>
  )
}
