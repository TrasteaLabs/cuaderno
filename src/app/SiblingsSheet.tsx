import { useRef } from 'react'
import { Icon } from '../ui/icons/Icon'
import { Sheet } from '../ui/Sheet'
import { useFiles, useFileUrl } from '../ui/photos'
import { useToday } from '../ui/clock'
import { formatAgeOrExpected } from '../domain/age'
import { to, type Path } from '../domain/paths'
import { Row } from '../ui/rows'
import type { Entry } from '../domain/types'
import { useChild, useSiblings } from './child'
import { useNav } from './router'

/** La cara de un niño en una fila: su foto o su inicial, en redondo (rows.css). */
export function ChildFace({ child }: { child: Entry<'child'> }) {
  const { data } = useFiles(child.data.photoFileId ? [child.data.photoFileId] : [])
  const url = useFileUrl(data?.[0])
  return <span className="row__icon row__face">{url ? <img src={url} alt="" /> : <span aria-hidden>{child.data.name.slice(0, 1).toUpperCase()}</span>}</span>
}

/**
 * Los hermanos (017), al tocar la foto con más de un hijo: cada uno con su foto, su nombre y su edad; el abierto, con
 * la marca de hecho. Tocar a otro cierra la hoja y, cuando ha bajado, lo abre (vuelve a Hoy). Debajo, el perfil del
 * abierto (lo que la foto abría antes) y añadir otro hijo.
 */
export function SiblingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const child = useChild()
  const { children, switchTo } = useSiblings()
  const nav = useNav()
  const day = useToday()
  // A quién abrir cuando la hoja termine de bajar: cambiar de niño monta la app de nuevo y se la llevaría a medias.
  const next = useRef<string | null>(null)
  const pick = (id: string) => {
    next.current = id === child.id ? null : id
    onClose()
  }
  const exited = () => {
    const id = next.current
    next.current = null
    if (id) switchTo(id)
  }
  const first = child.data.name.split(' ')[0]
  const go = (path: Path) => {
    onClose()
    nav.push(path)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Elegid a quién ver" onExited={exited} className="siblings-sheet">
      <ul className="list" aria-label="Hijos del cuaderno">
        {children.map((c) => {
          const current = c.id === child.id
          return (
            <li key={c.id}>
              <button className="row" aria-current={current || undefined} onClick={() => pick(c.id)}>
                <ChildFace child={c} />
                <span className="row__main">
                  <span className="row__title">{c.data.name}</span>
                  <span className="row__sub">{formatAgeOrExpected(c.data, day)}</span>
                </span>
                {current && <Icon name="check" size="md" className="siblings-sheet__current" />}
              </button>
            </li>
          )
        })}
      </ul>
      <ul className="list">
        <Row icon={<Icon name="person" size="md" />} title={`Perfil de ${first}`} onClick={() => go(to.profile)} />
        <Row icon={<Icon name="add" size="md" />} title="Añadir otro hijo" onClick={() => go(to.addChild)} />
      </ul>
    </Sheet>
  )
}
