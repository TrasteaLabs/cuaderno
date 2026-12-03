import { useState } from 'react'
import { useChild, useSiblings } from './child'
import { useNav } from './router'
import { useFiles, useFileUrl } from '../ui/photos'
import { to } from '../domain/paths'
import { MonthRing } from '../ui/MonthRing'
import { SiblingsSheet } from './SiblingsSheet'

/**
 * Su foto en la cabecera de Hoy y del expediente, con el anillo salvia; al tocarla, su perfil (D62) o, con hermanos (017), la
 * hoja para cambiar de uno a otro (que lleva también al perfil). Estilos en rows.css.
 * Con `progress` (ya nacida), el anillo del mes encima (encargo 001), que en Hoy avanza al arrancar.
 */
export function ProfilePhoto({ progress }: { progress?: number }) {
  const child = useChild()
  const nav = useNav()
  const siblings = useSiblings().children.length > 1
  const [open, setOpen] = useState(false)
  const { data } = useFiles(child.data.photoFileId ? [child.data.photoFileId] : [])
  const url = useFileUrl(data?.[0])
  const label = siblings ? `${child.data.name} · cambiar de hijo o ver su perfil` : url ? `Foto de ${child.data.name} · ver su perfil` : `Añadir una foto de ${child.data.name}`
  const photo = (
    <button className="tab-header__photo" onClick={() => (siblings ? setOpen(true) : nav.push(to.profile))} aria-label={label} aria-haspopup={siblings ? 'dialog' : undefined}>
      {url ? <img src={url} alt="" /> : <span className="tab-header__initial">{child.data.name.slice(0, 1).toUpperCase()}</span>}
    </button>
  )
  return (
    <>
      {progress == null ? photo : <MonthRing progress={progress}>{photo}</MonthRing>}
      {siblings && <SiblingsSheet open={open} onClose={() => setOpen(false)} />}
    </>
  )
}
