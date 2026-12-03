// @vitest-environment jsdom
/**
 * H3 y D82: hojas, diálogos y avisos van en material opaco (`.glass--opaque`), nunca con desenfoque.
 */
import { readFileSync } from 'node:fs'
import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Sheet } from './Sheet'
import { FeedbackProvider, useFeedback } from './feedback'

const base = readFileSync('src/ui/base.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const rules = [...base.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }))

function Trigger({ run }: { run: (f: ReturnType<typeof useFeedback>) => void }) {
  const f = useFeedback()
  return <button onClick={() => run(f)}>abrir</button>
}

describe('superficies opacas', () => {
  it('la hoja es .glass--opaque', () => {
    render(
      <Sheet open onClose={() => {}} title="Elegir">
        x
      </Sheet>,
    )
    expect(screen.getByRole('dialog')).toHaveClass('glass--opaque')
  })

  it('el diálogo de confirmar y el aviso son .glass--opaque', () => {
    render(
      <FeedbackProvider>
        <Trigger
          run={(f) => {
            void f.confirm({ title: '¿Borramos la toma?' })
            f.toast('Guardado')
          }}
        />
      </FeedbackProvider>,
    )
    act(() => screen.getByText('abrir').click())
    expect(screen.getByRole('alertdialog')).toHaveClass('glass--opaque')
    expect(screen.getByRole('status')).toHaveClass('glass--opaque')
  })

  it('ni la hoja, ni el diálogo, ni el aviso, ni la cabecera desenfocan en base.css', () => {
    const offenders = rules.filter((r) => /\.(sheet|dialog|snackbar|topbar)\b/.test(r.sel) && /backdrop-filter:\s*(?!none)/.test(r.body)).map((r) => r.sel)
    expect(offenders).toEqual([])
  })

  it('el aviso es opaco con el relleno de las hojas y su tinta (013), no un color propio', () => {
    const toast = rules.find((r) => r.sel === '.snackbar.glass--opaque')
    // Del todo opaco: --sheet sobre el papel, como la hoja y el diálogo.
    expect(toast?.body).toMatch(/background:\s*linear-gradient\(var\(--sheet\), var\(--sheet\)\), var\(--paper\)/)
    expect(toast?.body).toMatch(/color:\s*var\(--ink\)/)
  })
})
