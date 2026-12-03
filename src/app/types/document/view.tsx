import { DocumentUses } from '../../papers/LinkedDocuments'
import type { TypeView } from '../registry'
import { Facts, Text } from '../view'
import { formatLongDate } from '../../../domain/dates'

export const documentView: TypeView<'document'> = {
  addedOn: true,
  Body: ({ entry: e }) => (
    <>
      <Facts
        items={[
          ['Número', e.data.number ? <span className="mono">{e.data.number}</span> : null],
          ['Expedido', e.data.issuedOn ? formatLongDate(e.data.issuedOn) : null],
          ['Caduca', e.data.expiresOn ? formatLongDate(e.data.expiresOn) : null],
        ]}
      />
      <Text>{e.data.text}</Text>
      <DocumentUses doc={e} />
    </>
  ),
}
