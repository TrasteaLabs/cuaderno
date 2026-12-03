import type { ReactNode } from 'react'

/** Las piezas de la hoja de un registro que comparten los tipos (y `EntryScreen`). */

export function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="entry__block">
      <h2 className="entry__label">{label}</h2>
      {children}
    </section>
  )
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => v != null && v !== '' && v !== false)
  if (!shown.length) return null
  return (
    <dl className="facts">
      {shown.map(([k, v]) => (
        <div key={k} className="facts__row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Text({ children }: { children?: string }) {
  if (!children) return null
  return <div className="entry__text">{children.split('\n').map((p, i) => (p.trim() ? <p key={i}>{p}</p> : null))}</div>
}
