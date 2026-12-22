import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { OptionSheet, PickerAction } from '../../ui/picker'
import { formatCompactDate } from '../../domain/dates'
import { visitKindLabel, visitKindNote } from '../../domain/kinds'
import type { Entry } from '../../domain/types'
import { to } from '../../domain/paths'

/**
 * Los documentos de un trámite o de una consulta (D58): los guardados en Papeles que se usaron o
 * salieron de ahí (el libro de familia para el DNI, el informe de la consulta…). Se enlazan en el
 * sitio, con una hoja; el documento no se copia ni se mueve.
 */
export function LinkedDocuments({ entry }: { entry: Entry<'procedure'> | Entry<'health'> }) {
  const nav = useNav()
  const { store } = useServices()
  const [open, setOpen] = useState(false)
  const ids = entry.data.documentIds ?? []
  // Los documentos de su niño (017): los de un hermano no se enlazan aquí.
  const childId = entry.childId ?? undefined
  const { data: docs } = useLive(({ store }) => store.list<'document'>({ types: ['document'], childId, order: 'asc' }), [childId], ['document'])
  const linked = (docs ?? []).filter((d) => ids.includes(d.id))
  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
    void store.update(entry.id, { data: { ...entry.data, documentIds: next } as never })
  }
  if (docs && docs.length === 0 && ids.length === 0) return null

  return (
    <section className="entry__block">
      <div className="entry__block-head">
        <h2 className="entry__label">Documentos</h2>
        <button className="link-btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
          {linked.length ? 'Cambiar' : 'Enlazar uno'}
        </button>
      </div>
      {linked.length > 0 ? (
        <ul className="list">
          {linked.map((d) => (
            <li key={d.id}>
              <button className="row" onClick={() => nav.push(to.entry(d.id))}>
                <span className="row__icon" aria-hidden>
                  <Icon name="description" size="lg" />
                </span>
                <span className="row__main">
                  <span className="row__title">{d.data.title}</span>
                  {d.data.number && <span className="row__sub mono">{d.data.number}</span>}
                </span>
                <Icon name="chevron_right" size="md" className="faint" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="quiet-note">{entry.type === 'procedure' ? 'Los que os pidieron o los que obtuvisteis con este trámite.' : 'El informe, la receta o lo que os dieron.'}</p>
      )}
      <OptionSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Sus documentos"
        multiple
        options={(docs ?? []).map((d) => ({ value: d.id, label: d.data.title, sub: d.data.number || undefined }))}
        value={ids}
        onChange={toggle}
        after={
          <div className="picker__actions">
            <PickerAction icon={<Icon name="add" size="md" />} label="Guardar uno nuevo" sub="Se guarda en Papeles" onClick={() => nav.push(to.create('document'))} />
          </div>
        }
      />
    </section>
  )
}

/** Dónde se usa un documento (D58): los trámites y las consultas que lo tienen enlazado. */
export function DocumentUses({ doc }: { doc: Entry<'document'> }) {
  const child = useChild()
  const nav = useNav()
  const { data } = useLive(
    async ({ store }) => (await store.list<'procedure' | 'health'>({ types: ['procedure', 'health'], childId: child.id })).filter((e) => (e.data as { documentIds?: string[] }).documentIds?.includes(doc.id)) as (Entry<'procedure'> | Entry<'health'>)[],
    [child.id, doc.id],
    ['procedure', 'health'],
  )
  if (!data?.length) return null
  return (
    <section className="entry__block">
      <h2 className="entry__label">Dónde se usa</h2>
      <ul className="list">
        {data.map((e) => (
          <li key={e.id}>
            <button className="row" onClick={() => nav.push(to.entry(e.id))}>
              <span className="row__main">
                <span className="row__title">{e.type === 'procedure' ? e.data.title : e.data.title || visitKindLabel(e)}</span>
                <span className="row__sub">{e.type === 'procedure' ? 'Trámite' : [visitKindNote(e), e.date && formatCompactDate(e.date)].filter(Boolean).join(' · ')}</span>
              </span>
              <Icon name="chevron_right" size="md" className="faint" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
