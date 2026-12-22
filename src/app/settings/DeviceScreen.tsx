import { useEffect, useState } from 'react'
import { useServices } from '../services'
import { Screen, Section } from '../../ui/Screen'
import { Switch } from '../../ui/Switch'
import { AuthorPicker } from '../memories/memoryFields'
import { useAuthor } from '../memories/parts'
import { META_GEO } from '../../native/location'

/**
 * Ajustes → Este móvil (U4-03): quién apunta desde aquí (la firma de los recuerdos se pone sola, según
 * el móvil, U4-02) y si se guarda dónde se hacen los recuerdos.
 */
export function DeviceScreen() {
  const [author, saveAuthor] = useAuthor()
  return (
    <Screen title="">
      <h1 className="page-title">Este móvil</h1>
      <Section kicker="Quién apunta desde aquí">
        <p className="muted" style={{ marginTop: 0 }}>
          Lo que apuntéis aquí lleva su firma.
        </p>
        <AuthorPicker value={author} onChange={(v) => void saveAuthor(v)} />
      </Section>
      <Section kicker="Ubicación">
        <GeoSwitch />
      </Section>
    </Screen>
  )
}

/**
 * Guardar dónde se hacen los recuerdos (D35, U3-04): ubicación precisa al guardar un recuerdo de hoy,
 * para el mapa de recuerdos y los álbumes de viajes. Por móvil; Android pide el permiso la primera vez.
 */
function GeoSwitch() {
  const { store } = useServices()
  const [on, setOn] = useState<boolean | null>(null)
  useEffect(() => {
    void store.getMeta(META_GEO).then((v) => setOn(v !== 'no'))
  }, [store])
  if (on === null) return null
  const toggle = async () => {
    await store.setMeta(META_GEO, on ? 'no' : null)
    store.emit(['child'])
    setOn(!on)
  }
  return (
    <ul className="group">
      <li>
        <Switch
          checked={!!on}
          onChange={() => void toggle()}
          label="Guardar dónde se hacen los recuerdos"
          detail="Para el mapa de recuerdos. Se sincroniza cifrada."
        />
      </li>
    </ul>
  )
}
