import type { TypeView } from '../registry'
import { Facts, Text } from '../view'
import { formatLongDate } from '../../../domain/dates'

export const healthFactView: TypeView<'health_fact'> = {
  Body: ({ entry: e }) => (
    <>
      <Facts items={[['Estado', e.data.status === 'activa' ? 'Vigente' : `Ya no la tiene${e.data.resolvedOn ? ` (desde ${formatLongDate(e.data.resolvedOn)})` : ''}`], ['Reacción', e.data.severity]]} />
      <Text>{e.data.text}</Text>
    </>
  ),
}
