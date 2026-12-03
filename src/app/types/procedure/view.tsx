import { LinkedDocuments } from '../../papers/LinkedDocuments'
import { ProcedureGuide } from '../../papers/ProcedureGuide'
import type { TypeView } from '../registry'
import { Block, Facts, Text } from '../view'
import { aidById } from '../../../content/aids'
import { formatLongDate } from '../../../domain/dates'
import { PROCEDURE_STATUS_LABEL } from '../../../domain/kinds'
import { procedureSpec } from '../../../domain/types/procedure'

export const procedureView: TypeView<'procedure'> = {
  kicker: (e) => (aidById(e.data.templateId) ? 'Ayuda' : procedureSpec.label),
  addedOn: true,
  Body: ({ entry: e }) => (
    <>
      <Facts
        items={[
          ['Plazo', e.data.dueDate ? formatLongDate(e.data.dueDate) : null],
          ['Próximo paso', e.data.nextStep],
          ['Resultado', e.data.result],
        ]}
      />
      <Text>{e.data.text}</Text>
      <LinkedDocuments entry={e} />
      <ProcedureGuide p={e} />
      {e.data.history.length > 1 && (
        <Block label="Historial">
          <ul className="history">
            {e.data.history.map((h, i) => (
              <li key={i}>
                <span>{PROCEDURE_STATUS_LABEL[h.status]}</span>
                <span className="faint">{new Date(h.at).toLocaleDateString('es-ES', { dateStyle: 'medium' })}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}
    </>
  ),
}
