import { useCapture } from '../capture/context'

/** El cuaderno casi vacío (U4-05): sin «Últimos días», que están en el Diario; solo el primer paso. */
export function FirstSteps({ expecting }: { expecting: boolean }) {
  const capture = useCapture()
  return (
    <div className="hoy__empty glass">
      <p className="hoy__empty-title">{expecting ? 'Mientras llega…' : 'Aún no habéis apuntado nada.'}</p>
      <p className="muted">
        {expecting ? 'Preparad su ficha y los papeles, o guardad una foto.' : 'Todo empieza con el botón +.'}
      </p>
      <button className="btn btn--primary" onClick={capture.open}>
        Apuntar lo primero
      </button>
    </div>
  )
}
