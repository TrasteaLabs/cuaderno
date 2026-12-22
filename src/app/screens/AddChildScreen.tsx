import { useState } from 'react'
import { Screen } from '../../ui/Screen'
import { useFeedback } from '../../ui/feedback'
import { MAX_CHILDREN, useSiblings } from '../child'
import { useAskBeforeLeaving } from '../leaving'
import { useScreenActive } from '../router'
import { ChildForm } from './Onboarding'

/**
 * Añadir otro hijo (017): el alta del primer arranque como pantalla normal, con «Atrás» y sin traer un cuaderno de
 * Drive (ya hay uno). Al guardar se abre el nuevo, desde Hoy. Lo de la casa (contactos, el pediatra, lo que sabe el
 * asistente) ya es suyo también; su día a día, su diario y sus recuerdos empiezan vacíos.
 */
export function AddChildScreen() {
  const { children, switchTo } = useSiblings()
  const { toast } = useFeedback()
  const [dirty, setDirty] = useState(false)
  useAskBeforeLeaving(dirty, useScreenActive())
  const room = MAX_CHILDREN - children.length
  return (
    <Screen title="Añadir otro hijo">
      <div className="editor">
        <ChildForm
          submit="Añadir"
          room={room}
          onDirty={setDirty}
          onCreated={(ids) => {
            setDirty(false)
            toast(ids.length > 1 ? 'Ya están en el cuaderno' : 'Ya está en el cuaderno')
            switchTo(ids[0])
          }}
        />
      </div>
    </Screen>
  )
}
