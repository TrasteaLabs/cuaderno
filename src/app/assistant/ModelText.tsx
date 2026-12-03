import { Fragment } from 'react'
import { modelBlocks, type Line } from './modelBlocks'
import './assistant.css'

/**
 * El texto del modelo con su Markdown mínimo (`modelBlocks.ts`): párrafos, negrita y listas. Solo elementos de React con
 * texto dentro: ni HTML del modelo ni enlaces (H17). Lo usan la conversación y la duda guardada.
 */
function LineView({ line }: { line: Line }) {
  return (
    <>
      {line.map((s, i) => (s.strong ? <strong key={i}>{s.text}</strong> : <Fragment key={i}>{s.text}</Fragment>))}
    </>
  )
}

export function ModelText({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {modelBlocks(text).map((b, i) => {
        if (b.kind === 'p')
          return (
            <p key={i} className={className}>
              {b.lines.map((l, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  <LineView line={l} />
                </Fragment>
              ))}
            </p>
          )
        const List = b.kind
        return (
          <List key={i} className={className ? `${className} model-list` : 'model-list'} start={b.kind === 'ol' ? b.start : undefined}>
            {b.items.map((l, j) => (
              <li key={j}>
                <LineView line={l} />
              </li>
            ))}
          </List>
        )
      })}
    </>
  )
}
