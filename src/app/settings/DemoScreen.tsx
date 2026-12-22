import { Icon } from '../../ui/icons/Icon'
import { Screen, Section } from '../../ui/Screen'
import { useFeedback } from '../../ui/feedback'
import { useNotebook, type DemoStage } from '../notebook'

/** Ajustes → Cuaderno de prueba (U4-03): abrirlo, volver al real y empezar de cero. */
export function DemoScreen() {
  const { confirm } = useFeedback()
  const { notebook, switchTo, resetDemo } = useNotebook()
  const demo = notebook === 'prueba'

  async function askReset(stage: DemoStage) {
    const ok = await confirm({
      title: stage === 'nacida' ? '¿Empezar de cero con datos de ejemplo?' : '¿Empezar de cero antes de nacer?',
      text: 'Se borra lo apuntado en el cuaderno de prueba; el real no se toca.',
      confirm: 'Empezar de cero',
      cancel: 'Cancelar',
      danger: true,
    })
    if (ok) await resetDemo(stage)
  }

  return (
    <Screen title="">
      <h1 className="page-title">Cuaderno de prueba</h1>
      <Section>
        {demo ? (
          <>
            <p className="muted" style={{ marginTop: 0 }}>
              Todo es inventado. Vuestro cuaderno no cambia.
            </p>
            <button className="btn btn--primary btn--block" onClick={() => switchTo('real')}>
              Volver al cuaderno real
            </button>
            <div className="btn-row btn-row--stack">
              <button className="btn btn--secondary btn--block" onClick={() => void askReset('nacida')}>
                <Icon name="undo" size="md" /> Rehacer con datos
              </button>
              <button className="btn btn--secondary btn--block" onClick={() => void askReset('sin-nacer')}>
                <Icon name="undo" size="md" /> Rehacer antes de nacer
              </button>
            </div>
            <p className="field__hint">«Rehacer antes de nacer» sirve para probar «Ha nacido».</p>
          </>
        ) : (
          <>
            <p className="muted" style={{ marginTop: 0 }}>
              Un cuaderno aparte con datos de ejemplo: no se mezcla con el real.
            </p>
            <button className="btn btn--secondary btn--block" onClick={() => switchTo('prueba')}>
              <Icon name="science" size="md" /> Abrir el cuaderno de prueba
            </button>
          </>
        )}
      </Section>
    </Screen>
  )
}
